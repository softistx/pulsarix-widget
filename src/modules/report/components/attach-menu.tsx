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
import { inlineGlyph } from "../../../core/glyphs";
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
        {inlineGlyph("paperclip", "size-4")}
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
          {inlineGlyph("paperclip", "size-4")}
          {t.attach}
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent
        side="bottom"
        sideOffset={8}
        align="start"
        collisionPadding={{ top: 8, right: 24, bottom: 88, left: 24 }}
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
        {/* Temporary, until material#6472: DropdownMenuCheckboxItem draws no unchecked box, so the
            row stays hand-made. It keeps the menu open; the 20 px box fills the icon column
            the other rows use, so the three labels share one start. */}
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
