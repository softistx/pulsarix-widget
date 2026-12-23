import { type RefObject, useRef, useState } from "react";
import type { Locale } from "../../../config";
import { replyToRequest } from "../api";
import type { RequestsMessages } from "../model/messages";
import { filesOversize, uploadFiles } from "../model/reply-files";
import { useThreadAction } from "./use-thread-action";

export interface UseReplyOptions {
  text: RequestsMessages;
  locale: Locale;
  apiBase: string;
  projectKey: string;
  identity: string;
  requestId: string;
  read: () => Promise<void>;
  aborted: RefObject<AbortController>;
  /** The host set `pageUrl`: see `putFile`. */
  privateUploads?: boolean;
}

/** A message of the reporter that the API may not have yet: shown at once, then sent or failed. */
export interface PendingMessage {
  key: string;
  body: string;
  files: File[];
  status: "sending" | "sent" | "failed";
  at: string;
  /** The id the API gave the stored message: the thread drops this entry once it shows it. */
  messageId?: string;
}

/** The composer's state, the reply upload, and the resolve or reopen action of one thread. */
export function useReply({
  text,
  locale,
  apiBase,
  projectKey,
  identity,
  requestId,
  read,
  aborted,
  privateUploads,
}: UseReplyOptions) {
  const t = text.thread;
  const [value, setValue] = useState("");
  const [files, setFiles] = useState<File[]>([]);
  const [note, setNote] = useState<string | null>(null);
  const [problem, setProblem] = useState<string | null>(null);
  const call = { apiBase, publicKey: projectKey, identity, locale };

  const [pending, setPending] = useState<PendingMessage[]>([]);
  const counter = useRef(0);
  /** The replies the API already created, by pending key: a retry never creates a second one. */
  const created = useRef(
    new Map<string, Awaited<ReturnType<typeof replyToRequest>>>(),
  );
  const mark = (key: string, status: PendingMessage["status"]) =>
    setPending((all) =>
      all.map((entry) => (entry.key === key ? { ...entry, status } : entry)),
    );

  /** Sends one pending message; a failure leaves it `failed`, for `retry` to resend as it is. */
  const deliver = async ({ key, body, files: attached }: PendingMessage) => {
    mark(key, "sending");
    try {
      let reply = created.current.get(key);
      if (!reply) {
        reply = await replyToRequest({
          ...call,
          id: requestId,
          body,
          files: attached.map((file) => ({
            role: "file" as const,
            name: file.name,
            type: file.type,
            size: file.size,
          })),
          signal: aborted.current.signal,
        });
        created.current.set(key, reply);
        const { messageId } = reply;
        setPending((all) =>
          all.map((entry) =>
            entry.key === key ? { ...entry, messageId } : entry,
          ),
        );
      }
      const failed = await uploadFiles({
        apiBase,
        files: attached,
        tickets: reply.files,
        signal: aborted.current.signal,
        privateUploads,
      });
      if (aborted.current.signal.aborted) return;
      mark(key, "sent");
      if (failed.length) setNote(t.filesFailed(failed.join(", ")));
      // The thread now holds the message itself; if the read failed, the entry stays and the
      // thread hides it once the stored message (its messageId) arrives.
      const refreshed = await read().then(
        () => true,
        () => false,
      );
      if (refreshed)
        setPending((all) => all.filter((entry) => entry.key !== key));
    } catch {
      if (aborted.current.signal.aborted) return;
      mark(key, "failed");
    }
  };

  const send = (body: string, attached: File[]) => {
    setProblem(null);
    setNote(null);
    const trimmed = body.trim();
    if (!trimmed) return setProblem(t.needText);
    if (filesOversize(attached)) return setProblem(t.errors.files);
    counter.current += 1;
    const entry: PendingMessage = {
      key: `pending-${counter.current}`,
      body: trimmed,
      files: attached,
      status: "sending",
      at: new Date().toISOString(),
    };
    // The message shows at once; the composer is free for the next one.
    setPending((all) => [...all, entry]);
    setValue("");
    setFiles([]);
    return deliver(entry);
  };

  const retry = (key: string) => {
    const entry = pending.find((item) => item.key === key);
    if (entry && entry.status === "failed") return deliver(entry);
  };

  const { acting, change } = useThreadAction({
    text,
    call,
    requestId,
    read,
    aborted,
    setProblem,
  });

  return {
    value,
    setValue,
    files,
    setFiles,
    pending,
    retry,
    note,
    acting,
    problem,
    send,
    change,
  };
}
