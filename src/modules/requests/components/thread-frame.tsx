import {
  Badge,
  Button,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  IconButton,
} from "@softistx/material/embed";
import { inlineGlyph } from "../../../core/glyphs";
import type { RequestDetail } from "../api";
import type { RequestsMessages } from "../model/messages";
import { STATE_TONE } from "../model/state-tone";

/** The discreet back control: a slim chevron, no container, leading the title. */
export function BackButton({
  label,
  onBack,
}: {
  label: string;
  onBack: () => void;
}) {
  return (
    <IconButton
      variant="ghost"
      className="-ms-2 size-11 shrink-0"
      tooltip={label}
      aria-label={label}
      onClick={onBack}
    >
      {inlineGlyph("chevron-left", "size-4")}
    </IconButton>
  );
}

/**
 * The back chevron, the title, the state badge and the date of the request, then Resolve or Reopen
 * according to the request's state (a filled action at the top, like "New request" in the list).
 */
export function ThreadHeader({
  text,
  detail,
  title,
  formatDate,
  acting,
  onBack,
  onResolve,
  onReopen,
}: {
  text: RequestsMessages;
  detail: RequestDetail | null;
  title: string;
  formatDate: (iso: string) => string;
  acting: boolean;
  onBack: () => void;
  onResolve: () => void;
  onReopen: () => void;
}) {
  const t = text.thread;
  const state = detail?.publicState;
  const canResolve =
    Boolean(detail) && state !== "declined" && state !== "resolved";
  const canReopen = state === "resolved" && Boolean(detail?.canReopen);
  return (
    <DialogHeader>
      <div className="flex min-w-0 items-center gap-1 pe-12">
        <BackButton label={t.back} onBack={onBack} />
        <DialogTitle
          title={detail?.title ?? title}
          className="min-w-0 max-sm:line-clamp-2 max-sm:text-lg"
        >
          {detail?.title ?? title}
        </DialogTitle>
      </div>
      <DialogDescription className="flex flex-wrap items-center gap-2">
        {state ? (
          <Badge variant="soft" tone={STATE_TONE[state]}>
            {text.states[state]}
          </Badge>
        ) : null}
        {detail ? formatDate(detail.createdAt) : null}
      </DialogDescription>
      {canResolve ? (
        <Button
          type="button"
          variant="filled"
          className="mt-2 min-h-11 w-full sm:w-auto! sm:self-start"
          loading={acting}
          onClick={onResolve}
        >
          {inlineGlyph("check", "size-4")}
          {t.resolve}
        </Button>
      ) : null}
      {canReopen ? (
        <Button
          type="button"
          variant="filled"
          className="mt-2 min-h-11 w-full sm:w-auto! sm:self-start"
          loading={acting}
          onClick={onReopen}
        >
          {inlineGlyph("rotate-left", "size-4")}
          {t.reopen}
        </Button>
      ) : null}
    </DialogHeader>
  );
}
