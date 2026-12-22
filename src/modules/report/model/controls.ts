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
  | "multiChips"
  | "number"
  | "date"
  | "select"
  | "multiSelect";

/** Null: a kind this widget version does not know (a newer API). */
export function controlFor(field: FormField): ControlKind | null {
  if (field.source !== "custom") return field.source;
  const few = field.choices.length <= MAX_CHIPS;
  switch (field.kind) {
    case "text":
      return field.multiline ? "textarea" : "text";
    case "singleChoice":
      return few ? "chips" : "select";
    case "multiChoice":
      return few ? "multiChips" : "multiSelect";
    case "number":
    case "date":
      return field.kind;
    default:
      return null;
  }
}

const SINGLE_LINE: readonly ControlKind[] = [
  "title",
  "email",
  "text",
  "number",
  "date",
  "select",
];

export const isSingleLine = (control: ControlKind): boolean =>
  SINGLE_LINE.includes(control);

/**
 * The form the widget can draw in full, else null: the built-in form, so no field is ever
 * silently missing and no report claims a form version the reporter did not see. It happens
 * when the API has a field kind this widget version does not know.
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
