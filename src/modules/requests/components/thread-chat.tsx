import {
  ChatMarkdown,
  ChatMessage,
  ChatMessageSeparator,
  ChatThread,
  NonceProvider,
} from "@softistx/material/embed";
import { type RefObject, useEffect, useRef } from "react";
import { ACCEPTED_TYPES } from "../../files/model/rules";
import type { Handler, RequestDetail } from "../api";
import type { PendingMessage } from "../hooks/use-reply";
import type { RequestsMessages } from "../model/messages";
import { pageNonce } from "../model/nonce";
import { eventText, timelineOf } from "../model/timeline";
import { HandlerAvatar } from "./handler-avatar";
import { SystemLine } from "./system-line";
import { type ThumbnailSource, thumbnailPreview } from "./thread-files";

export interface Composer {
  value: string;
  onValueChange: (value: string) => void;
  files: File[];
  onFilesChange: (files: File[]) => void;
  onSend: (body: string, attached: File[]) => void;
  /** The reporter's messages the API may not have yet, with their state. */
  pending: PendingMessage[];
  onRetry: (key: string) => void;
}

/**
 * Opens the transcript on its latest message, and keeps it there while the content settles
 * (the team's markdown arrives in a lazy chunk and grows the bubbles) until the reader scrolls.
 */
function useOpenAtLatest(ref: RefObject<HTMLDivElement | null>) {
  useEffect(() => {
    const host = ref.current;
    // `role="log"` is the content; its parent, material's scroll-area viewport, is what scrolls.
    const log = host?.querySelector<HTMLElement>('[role="log"]');
    const viewport =
      host?.querySelector<HTMLElement>('[data-slot="scroll-area-viewport"]') ??
      log;
    if (!host || !log || !viewport) return;
    let following = true;
    const toEnd = () => {
      if (following) viewport.scrollTop = viewport.scrollHeight;
    };
    const stop = () => {
      following = false;
    };
    toEnd();
    viewport.addEventListener("wheel", stop, { passive: true });
    viewport.addEventListener("touchstart", stop, { passive: true });
    viewport.addEventListener("keydown", stop);
    const observer =
      typeof ResizeObserver === "undefined" ? null : new ResizeObserver(toEnd);
    observer?.observe(log);
    for (const child of log.children) observer?.observe(child);
    const timer = setTimeout(stop, 4000);
    return () => {
      clearTimeout(timer);
      observer?.disconnect();
      viewport.removeEventListener("wheel", stop);
      viewport.removeEventListener("touchstart", stop);
      viewport.removeEventListener("keydown", stop);
    };
  }, [ref]);
}

/** The request's own description followed by its replies, with the composer when replies are open. */
export function ThreadChat({
  text,
  detail,
  composer,
  formatDate,
  formatTime,
  thumbnails,
  typist,
}: {
  text: RequestsMessages;
  detail: RequestDetail;
  composer: Composer;
  formatDate: (iso: string) => string;
  formatTime: (iso: string) => string;
  thumbnails: ThumbnailSource;
  /** The member writing to this request, while they write. */
  typist: Handler | null;
}) {
  const t = text.thread;
  const host = useRef<HTMLDivElement>(null);
  useOpenAtLatest(host);
  const resolve = thumbnailPreview(thumbnails, detail);
  // The description is optional: with neither text nor files there is no opening message to show.
  const opening =
    detail.description.trim() || detail.files.length > 0
      ? [
          {
            __typename: "RequestMessage" as const,
            id: "original",
            from: "reporter" as const,
            body: detail.description,
            at: detail.createdAt,
            files: detail.files,
          },
        ]
      : [];
  const items = [...opening, ...timelineOf(detail)];
  // A pending message the thread already holds (matched by the id the API returned) is not shown twice.
  const stored = new Set(items.map((item) => item.id));
  const pending = composer.pending.filter(
    (entry) => !entry.messageId || !stored.has(entry.messageId),
  );
  // "Sent" marks the reporter's last message while the team has not answered it.
  const last = items[items.length - 1];
  const sentId =
    pending.length === 0 &&
    last?.__typename === "RequestMessage" &&
    last.from === "reporter"
      ? last.id
      : null;
  return (
    <NonceProvider nonce={pageNonce()}>
      <div ref={host} className="contents">
        <ChatThread
          surface="card"
          className={
            detail.canReply
              ? "h-[min(460px,58dvh)] max-sm:h-[42dvh]"
              : "h-auto max-h-[min(460px,58dvh)] max-sm:max-h-[42dvh]"
          }
          messageListProps={{
            itemCount: items.length + pending.length + 1,
            isTyping: typist !== null,
            typingLabel: typist ? t.typing(typist.name) : undefined,
            typingAvatar: typist ? (
              <HandlerAvatar handler={typist} source={thumbnails} />
            ) : undefined,
          }}
          composerPlacement="auto"
          composerProps={
            detail.canReply
              ? {
                  value: composer.value,
                  onValueChange: composer.onValueChange,
                  attachments: composer.files,
                  onAttachmentsChange: composer.onFilesChange,
                  onSend: composer.onSend,
                  placeholder: t.placeholder,
                  sendLabel: t.send,
                  attachmentLabel: t.attach,
                  attachmentSources: ["photo", "file"],
                  accept: ACCEPTED_TYPES.join(","),
                  maxFiles: 3,
                  maxLength: 4000,
                }
              : undefined
          }
          footer={
            detail.canReply ? undefined : (
              <p className="m-0 px-4 py-3 text-muted-foreground text-sm">
                {t.readOnly}
              </p>
            )
          }
        >
          <ChatMessageSeparator label={formatDate(detail.createdAt)} />
          {/* The team's replies are markdown (a lazy chunk, plain text until it arrives); what the
            reporter typed stays plain text, never markdown and never auto-linked. */}
          {items.map((item) =>
            item.__typename === "RequestEvent" ? (
              <SystemLine
                key={item.id}
                text={eventText(text.events, item)}
                time={formatTime(item.at)}
                avatar={
                  item.kind === "HANDLED" && item.handler ? (
                    <HandlerAvatar handler={item.handler} source={thumbnails} />
                  ) : undefined
                }
              />
            ) : (
              <ChatMessage
                key={item.id}
                variant={item.from === "reporter" ? "user" : "assistant"}
                author={item.from === "reporter" ? t.you : t.team}
                avatarFallback={t.team.charAt(0)}
                timestamp={
                  item.id === sentId
                    ? `${formatTime(item.at)} \u00b7 ${t.sent}`
                    : formatTime(item.at)
                }
                text={item.from === "reporter" ? item.body : undefined}
                attachments={item.files.map((file) => ({
                  id: file.id,
                  name: file.name,
                  // A file with a thumbnail is an image; any other keeps material's name chip.
                  type: file.thumbnailUrl ? "image/*" : undefined,
                }))}
                resolvePreview={resolve}
              >
                {item.from === "reporter" ? undefined : (
                  <ChatMarkdown
                    content={item.body}
                    math={false}
                    mermaid={false}
                    flow={false}
                  />
                )}
              </ChatMessage>
            ),
          )}
          {pending.map((entry) => (
            <ChatMessage
              key={entry.key}
              variant="user"
              author={t.you}
              status={entry.status}
              timestamp={
                entry.status === "sent"
                  ? `${formatTime(entry.at)} \u00b7 ${t.sent}`
                  : formatTime(entry.at)
              }
              text={entry.body}
              attachments={entry.files.map((file) => ({ name: file.name }))}
              onRetry={() => composer.onRetry(entry.key)}
            />
          ))}
        </ChatThread>
      </div>
    </NonceProvider>
  );
}
