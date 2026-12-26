/**
 * The host's `fields`, resolved against the project's form: each value in the shape its field
 * holds, and what applying them changes in the report being typed.
 */
import {
  type HostFields,
  type HostFieldValue,
  warnIgnoredField,
} from "../../../config";
import {
  ANSWER_MAX,
  type FieldName,
  fieldName,
  isDate,
  toNumber,
} from "./answers";
import type { AnswerValue, FormField, ProjectForm } from "./form";
import {
  DESCRIPTION_MAX,
  EMAIL,
  EMAIL_MAX,
  type ReportValues,
  TITLE_MAX,
} from "./validation";

/** The host's values that fit, by field id. */
export type HostValues = ReadonlyMap<string, AnswerValue>;

/** A value as its field holds it; `undefined` when it does not fit, `""` when it is no value. */
type Resolved = AnswerValue | undefined;

const textOf = (value: HostFieldValue, max: number): string | undefined => {
  if (Array.isArray(value)) return undefined;
  const text = String(value).trim();
  return text.length <= max ? text : undefined;
};

/** A text that must also pass `fits`; an empty one stays "no value". */
const checked = (
  value: HostFieldValue,
  max: number,
  fits: (text: string) => boolean,
): Resolved => {
  const text = textOf(value, max);
  return text && !fits(text) ? undefined : text;
};

/** An option by its id, or by its label in the shown language. */
const optionId = (field: FormField, given: string): string | undefined => {
  const wanted = given.trim().toLocaleLowerCase();
  const found =
    field.choices.find((choice) => choice.id === given) ??
    field.choices.find(
      (choice) => choice.label.trim().toLocaleLowerCase() === wanted,
    );
  return found?.id;
};

/** A multiple choice: the matching options in the form's order; the rest is dropped and said. */
function options(
  field: FormField,
  key: string,
  value: HostFieldValue,
): Resolved {
  if (typeof value === "number") return undefined;
  const given = Array.isArray(value) ? value : [value];
  if (!given.length) return "";
  const found = given.map((one) => optionId(field, one));
  const ids = field.choices
    .map((choice) => choice.id)
    .filter((id) => found.includes(id));
  if (!ids.length) return undefined;
  if (found.includes(undefined)) warnIgnoredField(key);
  return ids;
}

function custom(
  field: FormField,
  key: string,
  value: HostFieldValue,
): Resolved {
  switch (field.kind) {
    case "multiChoice":
      return options(field, key, value);
    case "singleChoice":
      return typeof value === "string" ? optionId(field, value) : undefined;
    case "number":
      return checked(value, ANSWER_MAX, (text) =>
        Number.isFinite(toNumber(text)),
      );
    case "date":
      return checked(value, ANSWER_MAX, isDate);
    default:
      return textOf(value, ANSWER_MAX);
  }
}

function resolve(
  field: FormField,
  key: string,
  value: HostFieldValue,
): Resolved {
  switch (field.source) {
    case "custom":
      return custom(field, key, value);
    case "title":
      return textOf(value, TITLE_MAX);
    case "description":
      return textOf(value, DESCRIPTION_MAX);
    case "email":
      return checked(value, EMAIL_MAX, (text) => EMAIL.test(text));
    case "type":
    case "impact":
      return field.choices.find((choice) => choice.id === value)?.id;
    default:
      return undefined;
  }
}

/** Never throws: a value that does not fit its field is left out, and its key said once. */
export function resolveHost(
  form: ProjectForm | null,
  fields: HostFields = {},
  {
    elsewhere,
    warn = warnIgnoredField,
  }: {
    /** Keys another of the key's forms takes: not unknown here. */
    elsewhere?: ReadonlySet<string>;
    warn?: (key: string) => void;
  } = {},
): HostValues {
  const values = new Map<string, AnswerValue>();
  if (!form) return values;
  const unknown = new Set(Object.keys(fields));
  for (const field of form.groups.flatMap((group) => group.fields)) {
    const key = field.hostKey;
    if (!key || !Object.hasOwn(fields, key)) continue;
    unknown.delete(key);
    const resolved = resolve(field, key, fields[key] as HostFieldValue);
    if (resolved === undefined) warn(key);
    else if (resolved.length) values.set(field.id, resolved);
  }
  for (const key of unknown) if (!elsewhere?.has(key)) warn(key);
  return values;
}

export interface HostChange {
  name: FieldName;
  value: AnswerValue;
}

const current = (values: ReportValues, field: FormField): AnswerValue =>
  field.source === "custom"
    ? (values.answers?.[field.id] ?? "")
    : (values[field.source as "title"] ?? "");

/**
 * What the host's values change in the report being typed. A field takes its value while the
 * reporter has not typed in it: it is empty or as prefilled, or still holds the previous host
 * value (which a withdrawn value takes back). `host` records what each field took.
 */
export function applyHost(
  form: ProjectForm,
  values: ReportValues,
  host: HostValues,
  prefill: { email: string; title: string } = { email: "", title: "" },
): { changes: HostChange[]; host: Record<string, string> } {
  const changes: HostChange[] = [];
  const taken = { ...values.host };
  for (const field of form.groups.flatMap((group) => group.fields)) {
    const name = fieldName(field);
    if (!name) continue;
    const next = host.get(field.id);
    const before = taken[field.id];
    const value = current(values, field);
    const initial =
      field.source === "title" || field.source === "email"
        ? prefill[field.source]
        : "";
    const untouched =
      before === undefined
        ? !value.length || value === initial
        : JSON.stringify(value) === before;
    if (!untouched) {
      // What was typed stays; a hidden field so typed is no longer the host's.
      if (field.hidden) delete taken[field.id];
      continue;
    }
    if (next !== undefined) {
      taken[field.id] = JSON.stringify(next);
      changes.push({ name, value: next });
    } else if (before !== undefined) {
      delete taken[field.id];
      const empty = field.kind === "multiChoice" ? [] : initial;
      changes.push({ name, value: empty });
    }
  }
  return { changes, host: taken };
}
