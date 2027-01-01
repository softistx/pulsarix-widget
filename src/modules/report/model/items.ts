/** A group's questions and blocks in the order they are drawn. */
import type { FormField, FormGroup } from "./form";

export type FormBlock = NonNullable<FormGroup["blocks"]>[number];
export type FormItem = { field: FormField } | { block: FormBlock };

export const itemId = (item: FormItem): string =>
  "field" in item ? item.field.id : item.block.id;

/** A kind this version knows, with something to draw: only a separator needs no text. */
export const isDrawn = ({ kind, text }: FormBlock): boolean =>
  kind === "separator" ||
  (["text", "heading", "callout"].includes(kind) && !!text?.trim());

/**
 * The group's `order`; what it does not name follows, questions first. An older API sends neither
 * `order` nor `blocks`: the questions are then the items.
 */
export function itemsOf({ fields, blocks, order }: FormGroup): FormItem[] {
  const left = new Map<string, FormItem>([
    ...fields.map((field) => [field.id, { field }] as const),
    ...(blocks ?? []).map((block) => [block.id, { block }] as const),
  ]);
  const ordered = (order ?? []).flatMap((id) => {
    const item = left.get(id);
    left.delete(id);
    return item ? [item] : [];
  });
  return [...ordered, ...left.values()];
}
