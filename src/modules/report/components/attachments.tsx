import {
  Alert,
  AttachmentList,
  FormCell,
  Icon,
  IconButton,
} from "@softistx/material/embed";
import {
  DropOverlay,
  type DropRefusal,
  useFileDialog,
} from "@softistx/material/files/drop";
import { I18nProvider } from "@softistx/material/i18n";
import {
  type RefObject,
  useEffect,
  useId,
  useLayoutEffect,
  useRef,
} from "react";
import type { Locale } from "../../../config";
import type { Messages } from "../../../core/messages";
import type { Entry } from "../../files/hooks/use-attachments";
import { ACCEPTED_TYPES, MAX_FILE_BYTES } from "../../files/model/rules";
import { PaneStatus } from "../../screenshot/components/editor-host";
import { AttachMenu } from "./attach-menu";
import { canEdit, editName } from "./edit-name";

export interface AttachmentsControlProps {
  messages: Messages;
  locale: Locale;
  /** Where the capture hides the widget from (the host element is found from it). */
  region: RefObject<HTMLDivElement | null>;
  /** The kept screenshot, then the chosen files, in one list. */
  items: Entry[];
  /** Nothing is added or removed while the report is on its way. */
  locked: boolean;
  /** The screenshot and the files together pass the report's total. */
  overTotal: boolean;
  /** The page can be captured (rendered in the browser, no permission prompt). */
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
 * "Upload a file" (material's file dialog takes the pick, the overlay the drop; without capture the button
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
  // The same rules as a drop: a refused file is shown with its reason. The dialog reports the
  // accepted and the refused files in two calls: they are handed on together, as one drop.
  const picked = useRef<{ accepted: File[]; refused: DropRefusal[] }>({
    accepted: [],
    refused: [],
  });
  const flush = () =>
    queueMicrotask(() => {
      const { accepted, refused } = picked.current;
      if (!accepted.length && !refused.length) return;
      picked.current = { accepted: [], refused: [] };
      drop(accepted, refused);
    });
  const { open, input: fileInput } = useFileDialog({
    multiple: true,
    accept: ACCEPTED_TYPES,
    maxSize: MAX_FILE_BYTES,
    onFiles: (files) => {
      picked.current.accepted.push(...files);
      flush();
    },
    onReject: (refused) => {
      picked.current.refused.push(...refused);
      flush();
    },
  });
  // Deferred a tick: the menu closing would otherwise take the file dialog's focus back.
  const pick = () => setTimeout(open, 0);
  const labelId = useId();
  // The drop target is the form that holds this row: the overlay's containing block (FormGrid's `@container`) is the form.
  const formTarget = useRef<HTMLElement | null>(null);
  useLayoutEffect(() => {
    formTarget.current = region.current?.closest("form") ?? null;
  }, [region]);
  return (
    // A full row of the form grid, a labelled group with no heading or rule. It is the focus target when the editor closes.
    <FormCell
      span="full"
      role="group"
      aria-labelledby={labelId}
      data-testid="files-section"
      ref={region}
      tabIndex={-1}
      className="grid gap-2 outline-none"
    >
      {/* A field-style label, like the other fields': no rule, no heading. Temporary, until
          @softistx/material#6671 (the embed entry exports no field label): hand-styled to match. */}
      <span id={labelId} className="font-medium text-sm leading-none">
        {messages.files.label}
      </span>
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
          // Temporary, until @softistx/material#6679 (the overlay plate is translucent and square). Also until
          // @softistx/material#6649 (DropOverlay's idle overlay inflates scrollHeight): the
          // overlay covers the form (`relative`) and the drop is heard on the same form, so leaving this
          // row never hides the overlay while a drop elsewhere on the form is ignored.
          target={formTarget}
          className="grid gap-3"
        >
          {fileInput}
          <div className="grid justify-items-start gap-3">
            <AttachMenu
              messages={messages}
              canCapture={canCapture}
              locked={locked}
              busy={busy}
              maskText={maskText}
              onMaskText={onMaskText}
              onCapture={onCapture}
              onPick={pick}
            />
            <p className="text-muted-foreground text-xs">
              {messages.files.hint}
            </p>
          </div>
          <PaneStatus messages={messages} busy={busy} notice={notice} />
          <div
            ref={list}
            className="grid min-w-0 grid-cols-[minmax(0,1fr)] gap-4 empty:hidden has-[ul:empty]:hidden"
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
    </FormCell>
  );
}
