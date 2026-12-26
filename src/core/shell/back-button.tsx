import { IconButton } from "@softistx/material/embed";
import { inlineGlyph } from "../glyphs";

/** The discreet back control: a slim chevron, no container, leading the title. */
export function BackButton({
  label,
  onBack,
  disabled,
}: {
  label: string;
  onBack: () => void;
  disabled?: boolean;
}) {
  return (
    <IconButton
      variant="ghost"
      className="-ms-2 size-11 shrink-0"
      tooltip={label}
      aria-label={label}
      onClick={onBack}
      disabled={disabled}
    >
      {inlineGlyph("chevron-left", "size-4")}
    </IconButton>
  );
}
