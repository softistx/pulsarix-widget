import {
  Button,
  DropdownMenu,
  DropdownMenuCheckboxItem,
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
  /** The page can be captured (rendered in the browser, no permission prompt). */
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
      <Button type="button" variant="tonal" disabled={locked} onClick={pick}>
        {inlineGlyph("paperclip", "size-4")}
        {t.attach}
      </Button>
    );
  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button type="button" variant="tonal" disabled={locked}>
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
        <DropdownMenuItem disabled={busy} onSelect={onCapture}>
          {icons ? (
            <Icon name="camera" className="size-5" aria-hidden="true" />
          ) : null}
          {t.add}
        </DropdownMenuItem>
        <DropdownMenuItem onSelect={pick}>
          {icons ? (
            <Icon
              name="arrow-up-from-bracket"
              className="size-5"
              aria-hidden="true"
            />
          ) : null}
          {t.upload}
        </DropdownMenuItem>
        <DropdownMenuSeparator />
        <DropdownMenuCheckboxItem
          className="ps-7"
          checked={maskText}
          description={t.maskTextHint}
          disabled={busy || locked}
          onCheckedChange={onMaskText}
          onSelect={(event) => event.preventDefault()}
        >
          {t.maskText}
        </DropdownMenuCheckboxItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
