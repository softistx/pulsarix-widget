import type { ReactNode } from "react";
import { inlineGlyph } from "../../../core/glyphs";

/*
 * Both chip rows (type and severity) draw the same INLINE Font Awesome Free 7.3.1 solid glyphs (see
 * `core/glyphs.tsx`): they never depend on the remote icon sheet, so the rows match with and without it
 * and a chip never has an empty slot. The type glyphs carry the symbolic colour themselves (a token
 * class on the glyph, the chip keeps its neutral/primary fill); the severity chips keep their tone.
 */
/** The type glyphs, coloured by token. */
export const TYPE_ICONS: Record<string, ReactNode> = {
  bug: inlineGlyph("bug", `size-5 text-error pulsarix-type-glyph`),
  question: inlineGlyph(
    "circle-question",
    `size-5 text-info pulsarix-type-glyph`,
  ),
  suggestion: inlineGlyph(
    "lightbulb",
    `size-5 text-success pulsarix-type-glyph`,
  ),
};

/** The severity glyphs: they take the chip's own colour (its tone). */
export const IMPACT_ICONS: Record<string, ReactNode> = {
  blocking: inlineGlyph("ban"),
  annoying: inlineGlyph("triangle-exclamation"),
  minor: inlineGlyph("circle-info"),
};

/** The symbolic tone of the severity chips (blocking error, annoying warning, minor neutral). The type chips take none: their glyph carries the colour. */
export const CHOICE_TONES: Partial<Record<string, "error" | "warning">> = {
  blocking: "error",
  annoying: "warning",
};
