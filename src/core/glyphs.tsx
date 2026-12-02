import type { ReactNode } from "react";

/*
 * Chrome glyphs drawn inline, so they never depend on the remote icon sheet (`<apiBase>/widget/v1/icons/`):
 * the close X, the Attach paperclip and the confirmation's status marks. Font Awesome Free 7.3.1 solid
 * (https://fontawesome.com/license/free, icons CC BY 4.0), `fill="currentColor"`. No Pro path is ever committed.
 * Temporary, until @softistx/material#6672 (DialogClose and Alert status icons blank without the sheet).
 */
const PATHS = {
  xmark: {
    box: "0 0 384 512",
    d: "M55.1 73.4c-12.5-12.5-32.8-12.5-45.3 0s-12.5 32.8 0 45.3L147.2 256 9.9 393.4c-12.5 12.5-12.5 32.8 0 45.3s32.8 12.5 45.3 0L192.5 301.3 329.9 438.6c12.5 12.5 32.8 12.5 45.3 0s12.5-32.8 0-45.3L237.8 256 375.1 118.6c12.5-12.5 12.5-32.8 0-45.3s-32.8-12.5-45.3 0L192.5 210.7 55.1 73.4z",
  },
  paperclip: {
    box: "0 0 512 512",
    d: "M224.6 12.8c56.2-56.2 147.4-56.2 203.6 0s56.2 147.4 0 203.6l-164 164c-34.4 34.4-90.1 34.4-124.5 0s-34.4-90.1 0-124.5L292.5 103.3c12.5-12.5 32.8-12.5 45.3 0s12.5 32.8 0 45.3L185 301.3c-9.4 9.4-9.4 24.6 0 33.9s24.6 9.4 33.9 0l164-164c31.2-31.2 31.2-81.9 0-113.1s-81.9-31.2-113.1 0l-164 164c-53.1 53.1-53.1 139.2 0 192.3s139.2 53.1 192.3 0L428.3 284.3c12.5-12.5 32.8-12.5 45.3 0s12.5 32.8 0 45.3L343.4 459.6c-78.1 78.1-204.7 78.1-282.8 0s-78.1-204.7 0-282.8l164-164z",
  },
  "circle-check": {
    box: "0 0 512 512",
    d: "M256 512a256 256 0 1 1 0-512 256 256 0 1 1 0 512zM374 145.7c-10.7-7.8-25.7-5.4-33.5 5.3L221.1 315.2 169 263.1c-9.4-9.4-24.6-9.4-33.9 0s-9.4 24.6 0 33.9l72 72c5 5 11.8 7.5 18.8 7s13.4-4.1 17.5-9.8L379.3 179.2c7.8-10.7 5.4-25.7-5.3-33.5z",
  },
  "circle-info": {
    box: "0 0 512 512",
    d: "M256 512a256 256 0 1 0 0-512 256 256 0 1 0 0 512zM224 160a32 32 0 1 1 64 0 32 32 0 1 1 -64 0zm-8 64l48 0c13.3 0 24 10.7 24 24l0 88 8 0c13.3 0 24 10.7 24 24s-10.7 24-24 24l-80 0c-13.3 0-24-10.7-24-24s10.7-24 24-24l24 0 0-64-24 0c-13.3 0-24-10.7-24-24s10.7-24 24-24z",
  },
} as const;

export type InlineGlyph = keyof typeof PATHS;

export const inlineGlyph = (
  name: InlineGlyph,
  className = "size-5",
): ReactNode => (
  <svg
    viewBox={PATHS[name].box}
    className={`${className} shrink-0`}
    fill="currentColor"
    aria-hidden="true"
    focusable="false"
    data-glyph={name}
  >
    <path d={PATHS[name].d} />
  </svg>
);
