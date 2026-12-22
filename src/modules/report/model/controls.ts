/** Which control draws a field: the one place a missing control plugs into. */
import type { FormField, ProjectForm } from "./form";

/** Above this many options, a choice is a select, not chips. */
export const MAX_CHIPS = 4;

export type ControlKind =
  | "title"
  | "email"
  | "type"
  | "impact"
  | "description"
  | "attachments"
  | "text"
  | "textarea"
  | "chips"
  | "multiChips";

/** Null: the widget has no control for this field yet (number, date, a select). */
export function controlFor(field: FormField): ControlKind | null {
  if (field.source !== "custom") return field.source;
  const few = field.choices.length <= MAX_CHIPS;
  switch (field.kind) {
    case "text":
      return field.multiline ? "textarea" : "text";
    case "singleChoice":
      return few ? "chips" : null;
    case "multiChoice":
      return few ? "multiChips" : null;
    default:
      return null;
  }
}

export const isSingleLine = (control: ControlKind): boolean =>
  control === "title" || control === "email" || control === "text";

/**
 * The form the widget can draw in full, else null: the built-in form, so no field is ever
 * silently missing and no report claims a form version the reporter did not see.
 * Temporary: until the embed entry has these fields (number, date, select, softistx/material#7943).
 */
export function usableForm(
  form: ProjectForm | null,
  supplied: ReadonlyMap<string, unknown> = new Map(),
): ProjectForm | null {
  if (!form) return null;
  const drawable = form.groups.every((group) =>
    group.fields.every(
      (field) =>
        // A hidden field needs no control, unless the reporter must fill it.
        (field.hidden && (!field.required || supplied.has(field.id))) ||
        controlFor(field) !== null,
    ),
  );
  return drawable ? form : null;
}
