import {
  Alert,
  AttachmentList,
  Button,
  Checkbox,
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
  FormCell,
  Icon,
  IconButton,
} from "@softistx/material/embed";
import {
  DropOverlay,
  type DropRefusal,
  filterFiles,
} from "@softistx/material/files/drop";
import { I18nProvider } from "@softistx/material/i18n";
import { type Ref, useEffect, useRef } from "react";
import type { Locale } from "../../../config";
import { useHasIcons } from "../../../core/icon-sheets";
import type { Messages } from "../../../core/messages";
import type { Entry } from "../../files/hooks/use-attachments";
import { ACCEPTED_TYPES, MAX_FILE_BYTES } from "../../files/model/rules";
import { PaneStatus } from "../../screenshot/components/editor-host";
import { canEdit, editName } from "./edit-name";
import { Section } from "./fields";

export interface AttachmentsControlProps {
  messages: Messages;
  locale: Locale;
  /** Where the capture hides the widget from (the host element is found from it). */
  region: Ref<HTMLDivElement>;
  /** The kept screenshot, then the chosen files, in one list. */
  items: Entry[];
  /** Nothing is added or removed while the report is on its way. */
  locked: boolean;
  /** The screenshot and the files together pass the report's total. */
  overTotal: boolean;
  /** The page can be captured (`getDisplayMedia`). */
  canCapture: boolean;
  busy: boolean;
  notice: string | null;
  maskText: boolean;
  onMaskText: (value: boolean) => void;
  onCapture: () => void;
  onDrop: (accepted: File[], refused: DropRefusal[]) => void;
  onRemove: (id: string) => void;
  /** Reopens an image in the editor. */
  onEdit: (id: string) => void;
}

/** The caption names the page's host: the full address is cut to nothing on a phone row. */
const hostOf = (url: string) => {
  try {
    return new URL(url).host || url;
  } catch {
    return url;
  }
};

/**
 * The report's attachments, in ONE titled section: ONE "Attach" button that opens a menu of "Capture this page" and
 * "Upload a file" (the hidden input below takes both a pick and a drop; without capture the button
 * picks a file directly), the capture's mask
 * switch when capture is possible, and one list holding the captures and the uploaded files
 * together, in the order they were added. Files can also be dropped on the section (the i18n
 * provider gives the overlay the widget's locale, `initialLanguage` keeps it from reading the
 * host's `localStorage`).
 */
export function AttachmentsControl({
  messages,
  locale,
  region,
  items,
  locked,
  overTotal,
  canCapture,
  busy,
  notice,
  maskText,
  onMaskText,
  onCapture,
  onDrop,
  onRemove,
  onEdit,
}: AttachmentsControlProps) {
  const t = messages.screenshot;
  const input = useRef<HTMLInputElement>(null);
  const icons = useHasIcons();
  // Deferred a tick: the menu closing would otherwise take the file dialog's focus back.
  const pick = () => setTimeout(() => input.current?.click(), 0);
  const remove = locked ? undefined : onRemove;
  const list = useRef<HTMLDivElement>(null);
  const scrollToRefused = useRef(false);
  const drop = (accepted: File[], refused: DropRefusal[]) => {
    scrollToRefused.current = refused.length > 0;
    onDrop(accepted, refused);
  };
  // A refused file is shown with its reason: bring the first one into view.
  useEffect(() => {
    if (!scrollToRefused.current) return;
    scrollToRefused.current = false;
    const reason = items.find((i) => i.refusal)?.refusal;
    if (!reason) return;
    const row = [...(list.current?.querySelectorAll("*") ?? [])].find(
      (el) => el.textContent === reason,
    );
    row?.scrollIntoView?.({ block: "nearest" });
  }, [items]);
  return (
    // The section is a direct child of the form's grid, so the rule above it is drawn. It is the
    // focus target when the editor closes.
    <Section
      title={messages.files.label}
      description={messages.files.sectionHint}
      role="group"
      data-testid="files-section"
      ref={region}
      tabIndex={-1}
      body="stack"
      className="outline-none"
    >
      <I18nProvider
        key={locale}
        initialLanguage={locale}
        supportedLanguages={["en", "fr"]}
        defaultLanguage={locale}
      >
        <DropOverlay
          disabled={locked}
          accept={ACCEPTED_TYPES}
          maxSize={MAX_FILE_BYTES}
          title={messages.files.dropTitle}
          description={messages.files.hint}
          onDrop={drop}
          className="grid gap-3"
        >
          <input
            ref={input}
            type="file"
            multiple
            hidden
            accept={ACCEPTED_TYPES.join(",")}
            data-testid="attachments-input"
            onChange={(event) => {
              const files = [...(event.currentTarget.files ?? [])];
              event.currentTarget.value = "";
              // The same rules as a drop: a refused file is shown with its reason.
              if (files.length) {
                const { accepted, refused } = filterFiles(files, {
                  accept: ACCEPTED_TYPES,
                  maxSize: MAX_FILE_BYTES,
                });
                drop(accepted, refused);
              }
            }}
          />
          <FormCell span="full">
            <div className="grid justify-items-start gap-3">
              {canCapture ? (
                <DropdownMenu>
                  <DropdownMenuTrigger asChild>
                    <Button
                      type="button"
                      variant="tonal"
                      className="min-h-11"
                      disabled={locked}
                    >
                      {icons ? (
                        <Icon name="paperclip" aria-hidden="true" />
                      ) : null}
                      {t.attach}
                    </Button>
                  </DropdownMenuTrigger>
                  <DropdownMenuContent
                    side="bottom"
                    sideOffset={8}
                    align="start"
                    collisionPadding={{ top: 8, right: 8, bottom: 88, left: 8 }}
                    aria-label={t.attach}
                  >
                    <DropdownMenuItem
                      className="pulsarix-tab-item"
                      disabled={busy}
                      onSelect={onCapture}
                    >
                      {icons ? (
                        <Icon
                          name="camera"
                          className="size-5"
                          aria-hidden="true"
                        />
                      ) : null}
                      <span>{t.add}</span>
                    </DropdownMenuItem>
                    <DropdownMenuItem
                      className="pulsarix-tab-item"
                      onSelect={pick}
                    >
                      {icons ? (
                        <Icon
                          name="arrow-up-from-bracket"
                          className="size-5"
                          aria-hidden="true"
                        />
                      ) : null}
                      <span>{t.upload}</span>
                    </DropdownMenuItem>
                    <DropdownMenuSeparator />
                    {/* The capture's option lives in the capture path: a checkable row that keeps the
                        menu open (the embed entry ships no checkbox item). */}
                    <DropdownMenuItem
                      className="pulsarix-tab-item"
                      role="menuitemcheckbox"
                      aria-checked={maskText}
                      disabled={busy || locked}
                      onSelect={(event) => {
                        event.preventDefault();
                        onMaskText(!maskText);
                      }}
                    >
                      <Checkbox
                        checked={maskText}
                        aria-hidden="true"
                        tabIndex={-1}
                        className="pointer-events-none"
                      />
                      <span className="grid">
                        <span>{t.maskText}</span>
                        <span className="text-muted-foreground text-xs">
                          {t.maskTextHint}
                        </span>
                      </span>
                    </DropdownMenuItem>
                  </DropdownMenuContent>
                </DropdownMenu>
              ) : (
                <Button
                  type="button"
                  variant="tonal"
                  className="min-h-11"
                  disabled={locked}
                  onClick={pick}
                >
                  {icons ? <Icon name="paperclip" aria-hidden="true" /> : null}
                  {t.attach}
                </Button>
              )}
              <p className="text-muted-foreground text-sm">
                {messages.files.hint}
              </p>
            </div>
          </FormCell>
          <PaneStatus messages={messages} busy={busy} notice={notice} />
          <div
            ref={list}
            className="grid min-w-0 grid-cols-[minmax(0,1fr)] gap-4 empty:hidden"
          >
            <AttachmentList
              items={items.map((item) => ({
                id: item.id,
                file: item.file,
                progress: item.progress,
                refusal: item.refusal,
                caption: item.pageUrl
                  ? t.capturedOn(hostOf(item.pageUrl))
                  : undefined,
              }))}
              onRemove={remove}
              thumbnailSize={56}
              className="w-full min-w-0 max-w-none"
              renderActions={(row) => {
                const item = items.find((i) => i.id === row.id);
                if (!item || locked || busy || !canEdit(item)) return null;
                return (
                  <IconButton
                    variant="tonal"
                    size="sm"
                    tooltip={editName(item, items, t)}
                    onClick={() => onEdit(item.id)}
                  >
                    <Icon name="pen" aria-hidden="true" />
                  </IconButton>
                );
              }}
            />
          </div>
          {overTotal ? (
            <Alert
              variant="warning"
              description={messages.files.totalBlocked}
            />
          ) : null}
        </DropOverlay>
      </I18nProvider>
    </Section>
  );
}
