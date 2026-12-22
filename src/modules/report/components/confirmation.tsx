import {
  Alert,
  Button,
  DialogBody,
  DialogClose,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@softistx/material/embed";
import type { Ref } from "react";
import { inlineGlyph } from "../../../core/glyphs";
import { ButtonIcon } from "../../../core/icon-sheets";
import type { Messages } from "../../../core/messages";
import type { UploadFailure } from "../../files/model/upload";

/** What became of one file: sent, or why not. */
export type UploadOutcome = {
  name: string;
  role: "screenshot" | "file";
  type: string;
  size: number;
} & ({ ok: true } | { ok: false; reason: UploadFailure });

export function Confirmation({
  messages,
  tracking,
  uploads,
  thanks,
  doneRef,
  onRequests,
}: {
  messages: Messages;
  tracking: boolean;
  uploads: UploadOutcome[];
  /** A project form's own thank-you line. */
  thanks?: string | null;
  doneRef: Ref<HTMLDivElement>;
  onRequests?: () => void;
}) {
  const failed = uploads.flatMap((upload) => (upload.ok ? [] : [upload]));
  const sent = uploads.length - failed.length;
  return (
    <>
      <DialogHeader>
        {/* Temporary, until @softistx/material#6672 (the X reads the icon sheet): drawn inline. */}
        <DialogClose aria-label={messages.close}>
          {inlineGlyph("xmark")}
        </DialogClose>
        <DialogTitle>{messages.done.title}</DialogTitle>
        <DialogDescription>{thanks || messages.done.body}</DialogDescription>
      </DialogHeader>
      <DialogBody>
        {/* Not a form: no footer. The main action leads the body, full width in a narrow
            container and auto width from 640 px; Close is the header X. */}
        {onRequests ? (
          <div className="@container mb-4">
            <Button
              type="button"
              variant="filled"
              className="min-h-11 w-full @min-[640px]:w-auto"
              onClick={onRequests}
            >
              <ButtonIcon name="list-ul" />
              {messages.myRequests}
            </Button>
          </div>
        ) : null}
        <div ref={doneRef} tabIndex={-1} role="status" className="outline-none">
          <Alert
            variant={tracking ? "success" : "info"}
            // Temporary, until @softistx/material#6672 (Alert status icons read the sheet): inline.
            icon={inlineGlyph(tracking ? "circle-check" : "circle-info")}
            description={
              tracking ? messages.done.tracking : messages.done.noTracking
            }
          />
          {uploads.length > 0 && failed.length === 0 ? (
            <p className="mt-3 text-muted-foreground text-sm">
              {messages.done.attached(sent)}
            </p>
          ) : null}
          {failed.length > 0 ? (
            <Alert
              className="mt-3"
              variant="warning"
              title={messages.done.partialTitle}
              description={
                <>
                  <span className="block">
                    {messages.done.partial(failed.length, uploads.length)}
                  </span>
                  <ul className="mt-2 grid gap-1">
                    {failed.map((upload, index) => (
                      // biome-ignore lint/suspicious/noArrayIndexKey: a static list; two files may share a name
                      <li key={`${index}-${upload.name}`}>
                        <span className="font-medium">{upload.name}</span>
                        {": "}
                        {messages.files.reasons[upload.reason]}
                      </li>
                    ))}
                  </ul>
                </>
              }
            />
          ) : null}
        </div>
      </DialogBody>
    </>
  );
}
