/** The custom answers: what refuses them in the browser, what is sent, and where the API refuses. */
import type { FieldIssue } from "../../../core/api/api";
import type { Messages } from "../../../core/messages";
import type { ReportInput } from "../api";
import type { Answers, AnswerValue, FormField } from "./form";

export const ANSWER_MAX = 2000;

const DATE = /^\d{4}-\d{2}-\d{2}$/;

export const toNumber = (text: string) => Number(text.trim().replace(",", "."));

export const isDate = (text: string) => {
  if (!DATE.test(text)) return false;
  const date = new Date(`${text}T00:00:00Z`);
  return !Number.isNaN(date.getTime()) && date.toISOString().startsWith(text);
};

const isEmpty = (value: AnswerValue | undefined) =>
  value === undefined ||
  (Array.isArray(value) ? value.length === 0 : !value.trim());

/** Why a custom field's value is refused, or null. */
export function answerError(
  field: FormField,
  value: AnswerValue | undefined,
  messages: Messages["errors"],
): string | null {
  if (isEmpty(value)) return field.required ? messages.required : null;
  if (typeof value !== "string") return null;
  if (field.kind === "text" && value.trim().length > ANSWER_MAX)
    return messages.textTooLong;
  if (field.kind === "number" && !Number.isFinite(toNumber(value)))
    return messages.notNumber;
  if (field.kind === "date" && !isDate(value)) return messages.badDate;
  return null;
}

type SentAnswer = NonNullable<ReportInput["answers"]>[number];

/**
 * The answered custom fields among those sent, in form order. `host` holds the fields that took a
 * host value: `fromHost` is true while the answer is still that value.
 */
export function sentAnswers(
  fields: FormField[],
  answers: Answers = {},
  host: Record<string, string> = {},
): SentAnswer[] {
  return fields.flatMap<SentAnswer>((field) => {
    const value = answers[field.id];
    if (field.source !== "custom" || value === undefined || isEmpty(value))
      return [];
    // A hidden field reads as the host's unless said otherwise: without a value taken from the
    // host, it was typed.
    const given = host[field.id];
    const fromHost =
      given === undefined
        ? field.hidden
          ? false
          : undefined
        : given === JSON.stringify(value);
    const own = {
      fieldId: field.id,
      ...(fromHost !== undefined && { fromHost }),
    };
    if (Array.isArray(value)) return [{ ...own, optionIds: value }];
    if (field.kind === "singleChoice") return [{ ...own, optionIds: [value] }];
    if (field.kind === "number") return [{ ...own, number: toNumber(value) }];
    if (field.kind === "date") return [{ ...own, date: value }];
    return [{ ...own, text: value.trim() }];
  });
}

export type FieldName =
  "title" | "description" | "email" | "type" | "impact" | `answers.${string}`;

export const fieldName = (field: FormField): FieldName | null => {
  if (field.source === "custom") return `answers.${field.id}`;
  return field.source === "attachments" ? null : field.source;
};

/**
 * The API's refused paths, mapped to the fields on screen: `answers.<index of the sent answer>`,
 * `answers.<field id>` for one that was not sent, or a predefined field's own name. What maps to
 * no field comes back as `rest`, and what refuses a value the host supplied to a field that is
 * not drawn (`unseen`) as `supplied`.
 */
export function placeRefusals(
  issues: FieldIssue[],
  fields: FormField[],
  sent: SentAnswer[],
  unseen: FormField[] = [],
): {
  placed: { name: FieldName; message: string }[];
  rest: string[];
  supplied: string[];
} {
  const placed: { name: FieldName; message: string }[] = [];
  const rest: string[] = [];
  const supplied: string[] = [];
  for (const issue of issues) {
    const path = issue.path.replace(/^input\./, "");
    const [head, key = ""] = path.split(".");
    const id = /^\d+$/.test(key) ? sent[Number(key)]?.fieldId : key;
    const refused = (one: FormField) =>
      head === "answers" ? one.id === id : one.source === path;
    if (unseen.some(refused)) {
      supplied.push(issue.message);
      continue;
    }
    const field = fields.find(refused);
    const name = field ? fieldName(field) : null;
    if (name) placed.push({ name, message: issue.message });
    else rest.push(issue.message);
  }
  return { placed, rest, supplied };
}

/** A date answer ("2026-03-09") as the local day the date field shows; undefined when unset. */
export const dayOf = (text: string): Date | undefined => {
  if (!isDate(text)) return undefined;
  const [year = 0, month = 1, day = 1] = text.split("-").map(Number);
  const date = new Date(2000, month - 1, day, 12);
  date.setFullYear(year);
  return date;
};

/** The date field's local day as the answer the API takes; "" when emptied. */
export const dayText = (date: Date | undefined): string => {
  if (!date) return "";
  const pad = (part: number, size = 2) => String(part).padStart(size, "0");
  return `${pad(date.getFullYear(), 4)}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
};
