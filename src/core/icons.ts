/**
 * The one list of Font Awesome duotone icons the widget draws. `choice-icons.tsx` takes its names
 * from here and `scripts/icon-sprite.ts` cuts the reduced sprite (dist/icons/duotone.svg) from
 * exactly these. An icon used anywhere in the widget is added here first.
 */
export const ICON_NAMES = [
  "bug",
  "question",
  "lightbulb",
  "ban",
  "triangle-exclamation",
  "info",
  // Alert tone icons and the Dialog close X, drawn from the sprite since material 3.320 / #6190.
  "circle-info",
  "circle-check",
  "circle-exclamation",
  "xmark",
  // Not drawn here yet: the requests view (#180) uses it, and the sheet is cut from this one list.
  "list-ul",
  "circle-question",
  "camera",
  "paperclip",
  "arrow-up-from-bracket",
  "pen",
  // The requests list: a request nobody handles yet.
  "inbox",
  // The launcher menu's "New request" entry.
  "plus",
  // material's ChatComposer (3.366): Send and Stop, the "+" menu chevron, and the voice and segment buttons the guard sees in its chunk.
  "arrow-up",
  "stop",
  "chevron-down",
  "microphone",
  "brackets-curly",
  // material's ImageEditor (the screenshot editor): tool rail, shape and markup tools, rotate, crop,
  // layer order and delete. Listed by scripts/icon-guard.test.ts against the installed material.
  "arrow-pointer",
  "arrow-rotate-left",
  "arrow-rotate-right",
  "arrow-up-right",
  "bring-front",
  "circle-1",
  "clone",
  "crop-simple",
  "draw-circle",
  "draw-square",
  "eraser",
  "eye-slash",
  "font",
  "highlighter",
  "image-slash",
  "rotate-left",
  "rotate-right",
  "slash",
  "trash-can",
  "trash-can-xmark",
  // ChatThread / ChatMessage: retry, copy, row menu, reactions, reply, pin, delete.
  "arrows-rotate",
  "check",
  "copy",
  "ellipsis-vertical",
  "face-smile-plus",
  "reply",
  "thumbtack",
  "thumbtack-slash",
  "trash",
  // material 3.393 (ChatComposer): the recording lock hint, slide up while holding the mic.
  "chevron-up",
  "lock",
] as const;

export type IconName = (typeof ICON_NAMES)[number];

/**
 * The status marks material draws from the `solid` sheet (dist/icons/solid.svg), since 3.356.0
 * (#6843): its status components (Alert, Toast, Badge, ListTile accent, upload rows...) draw
 * `circle-check`, `circle-xmark`, `circle-exclamation`, `triangle-exclamation`, `circle-info`,
 * `clock`, `ban`, `circle-half-stroke`, `badge-check`, `hourglass`, `hourglass-half` and
 * `arrows-rotate` solid. Only the marks the widget's material chunks really draw are listed: the
 * Alert tones (info, success, warning, error) and the thread's `arrows-rotate`. `scripts/icon-guard.test.ts` fails when a scanned
 * chunk draws another of those marks. Without the sheet these marks are blank.
 */
export const SOLID_ICON_NAMES = [
  "circle-info",
  "circle-check",
  "triangle-exclamation",
  "circle-exclamation",
  // The chat thread's retry and regenerate rows name it; the guard cannot tell which style a literal
  // name draws, so it is kept in both sheets.
  "arrows-rotate",
] as const;

const ABSOLUTE_BASE =
  /^(?:https:\/\/[a-z0-9-]+(?:\.[a-z0-9-]+)*|http:\/\/localhost)(?::\d{1,5})?(?:\/[\w./~-]*)?$/i;

/**
 * Where InlineIconSprites fetches the widget's sheet: `<apiBase>/widget/v1/icons/`, or null.
 * material throws `IconRefError("base")` (and the widget would unmount) for a base that is not
 * root-relative or https (http only on localhost) with a path of `[\w./~-]`; the same rule is
 * applied here so that such a host gets blank icons instead. No `apiBase`: no fetch from the host
 * page's own origin.
 */
export function iconBase(apiBase: string | null | undefined): string | null {
  if (!apiBase) return null;
  const base = `${apiBase.replace(/\/+$/, "")}/widget/v1/icons/`;
  return base.length <= 256 && !base.includes("..") && ABSOLUTE_BASE.test(base)
    ? base
    : null;
}
