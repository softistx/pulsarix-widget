import type { Messages } from "../../../core/messages";
import type { Entry } from "../../files/hooks/use-attachments";

/** "Edit capture 2" for a capture (its place among the captures), the file's name otherwise. */
export function editName(
  item: Entry,
  items: Entry[],
  t: Messages["screenshot"],
): string {
  if (item.pageUrl === undefined) return `${t.edit} ${item.file.name}`;
  const n = items.filter((i) => i.pageUrl !== undefined).indexOf(item) + 1;
  return t.editCapture(n);
}

export const canEdit = (e: Entry) =>
  !e.refusal && e.file.type.startsWith("image/");
