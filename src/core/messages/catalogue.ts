import { overlay, type TextEntries } from "./overlay";
import type { Messages } from "./types";

/** The arguments of each function of `Messages`, by its catalogue key (the path). */
export const MESSAGE_PARAMS = {
  launcherUnread: ["count"],
  launcherMoved: ["percent"],
  introFor: ["project"],
  "screenshot.editCapture": ["n"],
  "screenshot.capturedOn": ["url"],
  "failure.rateLimited": ["minutes"],
  "done.attached": ["count"],
  "done.partial": ["failed", "total"],
} as const;

export const messagesWith = (
  english: Messages,
  entries: TextEntries,
  locale: string,
): Messages => overlay(english, entries, MESSAGE_PARAMS, locale);
