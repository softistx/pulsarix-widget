import { Icon } from "@softistx/material/embed";
import type { CSSProperties, ReactNode } from "react";
import type { IconName } from "../../../core/icons";

/** The duotone sprite icons of the type and impact cards (names in core/icons.ts; the tone is a theme `--color-<tone>-indicator` token (3:1 on a card) (the type glyphs carry their symbolic tone: bug error, question info, suggestion warning; the impact row uses error, warning and info for its states) (embed.css ships no such utility classes) on the icon only, the selected card stays primary; the reduced sheet is built by scripts/icon-sprite.ts and served at /widget/v1/icons/). */
const glyph = (name: IconName, tone: string): ReactNode => (
  <Icon
    name={name}
    className="size-5"
    // Temporary, until @softistx/material#5680 (ChoiceCardGroup: per-option icon tone with 3:1
    // duotone contrast): the tone is set here.
    style={
      {
        color: `var(--color-${tone}-indicator)`,
      } as CSSProperties
    }
    aria-hidden="true"
  />
);

export const CHOICE_ICONS: Record<string, ReactNode> = {
  bug: glyph("bug", "error"),
  question: glyph("circle-question", "info"),
  suggestion: glyph("lightbulb", "warning"),
  blocking: glyph("ban", "error"),
  annoying: glyph("triangle-exclamation", "warning"),
  minor: glyph("circle-info", "info"),
};
