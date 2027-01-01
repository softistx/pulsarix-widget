/** The project's published form: which of its groups and fields are drawn, and how they sit on the grid. */
import type { WidgetFormQuery } from "../../../core/api/public";
import { controlFor, isSingleLine } from "./controls";
import { isDrawn } from "./items";
import { visibleIds } from "./visibility";

export type ProjectForm = NonNullable<WidgetFormQuery["widgetForm"]["form"]>;

/** One of several forms a key offers. */
export type ListedForm = ProjectForm & { id: string };
export type FormGroup = ProjectForm["groups"][number];
export type FormField = FormGroup["fields"][number];

/** A custom field's typed value: a text, a number and a date as typed, the chosen option ids. */
export type AnswerValue = string | string[];
export type Answers = Record<string, AnswerValue>;

export interface FormContext {
  /** The chosen request type; "" while none is. */
  type: string;
  /** No identity: the e-mail field is asked. */
  anonymous: boolean;
  /** The key and the page take attachments. */
  attachments: boolean;
  /** The fields that took a host value, by id (`ReportValues.host`). */
  supplied?: Record<string, string>;
  /** What is typed or chosen, which the display conditions read. */
  given?: Given;
  /** How many files are ready to send. */
  files?: number;
}

export interface Given {
  title?: string;
  description?: string;
  email?: string;
  impact?: string;
  answers?: Answers;
}

const has = (record: Record<string, string> | undefined, id: string) =>
  !!record && Object.hasOwn(record, id);

/**
 * The groups, with their fields whose conditions hold and pass `keep` and their blocks whose
 * conditions hold; a group left with neither is left out.
 */
function groupsOf(
  form: ProjectForm,
  context: FormContext,
  keep: (field: FormField) => boolean,
): FormGroup[] {
  const { anonymous, attachments } = context;
  const visible = visibleIds(form, context);
  return form.groups.flatMap((group) => {
    const fields = group.fields.filter(
      (field) =>
        visible.has(field.id) &&
        keep(field) &&
        (field.source !== "email" || anonymous) &&
        (field.source !== "attachments" || attachments),
    );
    const blocks = (group.blocks ?? []).filter(
      (block) => visible.has(block.id) && isDrawn(block),
    );
    return fields.length || blocks.length ? [{ ...group, fields, blocks }] : [];
  });
}

/**
 * The groups and fields to draw: those whose conditions hold, without the hidden fields (a required
 * one the host gave no value is still asked), the e-mail of an identified reporter or attachments
 * that are off.
 */
export const shownGroups = (
  form: ProjectForm,
  context: FormContext,
): FormGroup[] =>
  groupsOf(
    form,
    context,
    (field) =>
      !field.hidden || (field.required && !has(context.supplied, field.id)),
  );

export const shownFields = (
  form: ProjectForm,
  context: FormContext,
): FormField[] => shownGroups(form, context).flatMap((group) => group.fields);

/** The fields a report carries: those drawn, and the hidden ones the host supplied. */
export const sentFields = (
  form: ProjectForm,
  context: FormContext,
): FormField[] =>
  groupsOf(
    form,
    context,
    (field) =>
      !field.hidden || field.required || has(context.supplied, field.id),
  ).flatMap((group) => group.fields);

export interface FormRow {
  /** The columns of the row's grid. */
  columns: 2 | 3;
  cells: { field: FormField; span: 1 | 2 | "full" }[];
}

/** The row families a single-line field can share. */
type Family = "auto" | "half" | "third";
type OpenRow = { row: FormRow; family: Family; free: number };

/** The family, the columns taken and the grid of a stored width; `full` has no family. */
const SHARES = {
  auto: { family: "auto", span: 1, columns: 2 },
  half: { family: "half", span: 1, columns: 2 },
  third: { family: "third", span: 1, columns: 3 },
  twoThirds: { family: "third", span: 2, columns: 3 },
} as const;

/** A width this version does not know, or none (an older or a newer API), is `auto`. */
const shareOf = ({ width }: FormField) =>
  width === "full"
    ? null
    : Object.hasOwn(SHARES, width ?? "")
      ? SHARES[width as keyof typeof SHARES]
      : SHARES.auto;

/**
 * The rows of a group, in the order of its questions. A question that is not single-line takes its
 * row whatever its width; `half` shares 2 columns, `third` and `twoThirds` 3, `auto` pairs with
 * the next `auto` one. A width that does not fit the open row, or of another family, opens a row,
 * and an `auto` one left alone takes the whole of it.
 */
export function packRows(fields: FormField[]): FormRow[] {
  const rows: FormRow[] = [];
  /** The row the next single-line field may still join. */
  let last = null as OpenRow | null;
  for (const field of fields) {
    const control = controlFor(field);
    if (!control) continue;
    const share = isSingleLine(control) ? shareOf(field) : null;
    if (!share) {
      rows.push({ columns: 2, cells: [{ field, span: "full" }] });
      last = null;
      continue;
    }
    if (last?.family !== share.family || last.free < share.span) {
      const row: FormRow = { columns: share.columns, cells: [] };
      rows.push(row);
      last = { row, family: share.family, free: share.columns };
    }
    last.row.cells.push({ field, span: share.span });
    last.free -= share.span;
  }
  for (const { cells } of rows) {
    const [first] = cells;
    if (cells.length === 1 && first && shareOf(first.field) === SHARES.auto)
      first.span = "full";
  }
  return rows;
}

/** The kept answers whose field still exists with the same kind, and the kinds of the form. */
export function keptAnswers(
  form: ProjectForm,
  answers: Answers = {},
  kinds: Record<string, string> = {},
): { answers: Answers; kinds: Record<string, string> } {
  const next: { answers: Answers; kinds: Record<string, string> } = {
    answers: {},
    kinds: {},
  };
  for (const field of form.groups.flatMap((group) => group.fields)) {
    if (field.source !== "custom" || !field.kind) continue;
    next.kinds[field.id] = field.kind;
    const kept =
      (kinds[field.id] ?? field.kind) === field.kind
        ? answers[field.id]
        : undefined;
    const ids = field.choices.map((choice) => choice.id);
    if (field.kind === "multiChoice")
      next.answers[field.id] = Array.isArray(kept)
        ? kept.filter((id) => ids.includes(id))
        : [];
    else {
      const text = typeof kept === "string" ? kept : "";
      next.answers[field.id] =
        field.kind === "singleChoice" && !ids.includes(text) ? "" : text;
    }
  }
  return next;
}
