import {
  Button,
  Checkbox,
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
  Icon,
} from "@softistx/material/embed";
import { useHasIcons } from "../../../core/icon-sheets";
import type { Messages } from "../../../core/messages";

export interface AttachMenuProps {
  messages: Messages;
  /** The page can be captured (`getDisplayMedia`). */
  canCapture: boolean;
  locked: boolean;
  busy: boolean;
  maskText: boolean;
  onMaskText: (value: boolean) => void;
  onCapture: () => void;
  /** Opens the file picker (deferred a tick by the caller). */
  onPick: () => void;
}

/**
 * The ONE "Attach" button: a menu of "Capture this page" and "Upload a file" with the capture's mask
 * option as a checkable row; without capture the button picks a file directly.
 */
export function AttachMenu({
  messages,
  canCapture,
  locked,
  busy,
  maskText,
  onMaskText,
  onCapture,
  onPick: pick,
}: AttachMenuProps) {
  const t = messages.screenshot;
  const icons = useHasIcons();
  if (!canCapture)
    return (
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
    );
  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button
          type="button"
          variant="tonal"
          className="min-h-11"
          disabled={locked}
        >
          {icons ? <Icon name="paperclip" aria-hidden="true" /> : null}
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
            <Icon name="camera" className="size-5" aria-hidden="true" />
          ) : null}
          <span>{t.add}</span>
        </DropdownMenuItem>
        <DropdownMenuItem className="pulsarix-tab-item" onSelect={pick}>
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
  );
}
