import { Icon } from "@softistx/material/embed";
import type { ReactNode } from "react";
import type { IconName } from "../../../core/icons";

/*
 * The type chips (bug, question, suggestion) draw INLINE glyphs: they never depend on the remote icon
 * sheet (`<apiBase>/widget/v1/icons/`), so a chip never has an empty slot and the tone survives a sheet
 * that fails to load. The glyphs are Font Awesome Free 7.3.1 solid (https://fontawesome.com/license/free,
 * icons CC BY 4.0) with `fill="currentColor"`: they take the chip's text colour, which is the option's
 * `tone` (a soft tint unselected, the filled tone selected). No Pro path is ever committed here.
 */
const TYPE_GLYPHS = {
  bug: {
    box: "0 0 576 512",
    d: "M192 96c0-53 43-96 96-96s96 43 96 96l0 3.6c0 15.7-12.7 28.4-28.4 28.4l-135.1 0c-15.7 0-28.4-12.7-28.4-28.4l0-3.6zm345.6 12.8c10.6 14.1 7.7 34.2-6.4 44.8l-97.8 73.3c5.3 8.9 9.3 18.7 11.8 29.1l98.8 0c17.7 0 32 14.3 32 32s-14.3 32-32 32l-96 0 0 32c0 2.6-.1 5.3-.2 7.9l83.4 62.5c14.1 10.6 17 30.7 6.4 44.8s-30.7 17-44.8 6.4l-63.1-47.3c-23.2 44.2-66.5 76.2-117.7 83.9L312 280c0-13.3-10.7-24-24-24s-24 10.7-24 24l0 230.2c-51.2-7.7-94.5-39.7-117.7-83.9L83.2 473.6c-14.1 10.6-34.2 7.7-44.8-6.4s-7.7-34.2 6.4-44.8l83.4-62.5c-.1-2.6-.2-5.2-.2-7.9l0-32-96 0c-17.7 0-32-14.3-32-32s14.3-32 32-32l98.8 0c2.5-10.4 6.5-20.2 11.8-29.1L44.8 153.6c-14.1-10.6-17-30.7-6.4-44.8s30.7-17 44.8-6.4L192 184c12.3-5.1 25.8-8 40-8l112 0c14.2 0 27.7 2.8 40 8l108.8-81.6c14.1-10.6 34.2-7.7 44.8 6.4z",
  },
  question: {
    box: "0 0 512 512",
    d: "M256 512a256 256 0 1 0 0-512 256 256 0 1 0 0 512zm0-336c-17.7 0-32 14.3-32 32 0 13.3-10.7 24-24 24s-24-10.7-24-24c0-44.2 35.8-80 80-80s80 35.8 80 80c0 47.2-36 67.2-56 74.5l0 3.8c0 13.3-10.7 24-24 24s-24-10.7-24-24l0-8.1c0-20.5 14.8-35.2 30.1-40.2 6.4-2.1 13.2-5.5 18.2-10.3 4.3-4.2 7.7-10 7.7-19.6 0-17.7-14.3-32-32-32zM224 368a32 32 0 1 1 64 0 32 32 0 1 1 -64 0z",
  },
  suggestion: {
    box: "0 0 384 512",
    d: "M292.9 384c7.3-22.3 21.9-42.5 38.4-59.9 32.7-34.4 52.7-80.9 52.7-132.1 0-106-86-192-192-192S0 86 0 192c0 51.2 20 97.7 52.7 132.1 16.5 17.4 31.2 37.6 38.4 59.9l201.7 0zM288 432l-192 0 0 16c0 44.2 35.8 80 80 80l32 0c44.2 0 80-35.8 80-80l0-16zM184 112c-39.8 0-72 32.2-72 72 0 13.3-10.7 24-24 24s-24-10.7-24-24c0-66.3 53.7-120 120-120 13.3 0 24 10.7 24 24s-10.7 24-24 24z",
  },
} as const;

type TypeKey = keyof typeof TYPE_GLYPHS;

const typeGlyph = (key: TypeKey): ReactNode => (
  <svg
    viewBox={TYPE_GLYPHS[key].box}
    className="size-5 shrink-0"
    fill="currentColor"
    aria-hidden="true"
    focusable="false"
  >
    <path d={TYPE_GLYPHS[key].d} />
  </svg>
);

/** The impact glyphs still come from the duotone sheet (shown only when the sheet has a base, see `useHasIcons`). */
const sheetGlyph = (name: IconName): ReactNode => (
  <Icon name={name} className="size-5" aria-hidden="true" />
);

/** Glyphs that need no sheet: the three types. Always shown. */
export const TYPE_ICONS: Record<string, ReactNode> = {
  bug: typeGlyph("bug"),
  question: typeGlyph("question"),
  suggestion: typeGlyph("suggestion"),
};

/** Glyphs drawn from the remote sheet: the impact row. Left out when the sheet has no base. */
export const SHEET_ICONS: Record<string, ReactNode> = {
  blocking: sheetGlyph("ban"),
  annoying: sheetGlyph("triangle-exclamation"),
  minor: sheetGlyph("circle-info"),
};

/** The symbolic tone of each choice (problem = error, question = info, suggestion = success; impact: blocking error, annoying warning, minor neutral). It sits on the whole chip, so it reads unselected (a soft tint) and selected (filled), with or without an icon. */
export const CHOICE_TONES: Partial<
  Record<string, "error" | "info" | "success" | "warning">
> = {
  bug: "error",
  question: "info",
  suggestion: "success",
  blocking: "error",
  annoying: "warning",
};
