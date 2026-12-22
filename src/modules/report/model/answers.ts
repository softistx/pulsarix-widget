/** The custom answers: what refuses them in the browser, what is sent, and where the API refuses. */
import type { FieldIssue } from "../../../core/api/api";
import type { Messages } from "../../../core/messages";
import type { ReportInput } from "../api";
import type { Answers, AnswerValue, FormField } from "./form";

export const ANSWER_MAX = 2000;

const DATE = /^\d{4}-\d{2}-\d{2}$/;

const toNumber = (text: string) => Number(text.trim().replace(",", "."));

const isDate = (text: string) => {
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

/** The answered custom fields among those shown, in form order. */
export function sentAnswers(
  fields: FormField[],
  answers: Answers = {},
): SentAnswer[] {
  return fields.flatMap<SentAnswer>((field) => {
    const value = answers[field.id];
    if (field.source !== "custom" || value === undefined || isEmpty(value))
      return [];
    // A hidden field reads as the host's unless said otherwise: this one was typed.
    const own = { fieldId: field.id, ...(field.hidden && { fromHost: false }) };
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
 * no field comes back as `rest`.
 */
export function placeRefusals(
  issues: FieldIssue[],
  fields: FormField[],
  sent: SentAnswer[],
): { placed: { name: FieldName; message: string }[]; rest: string[] } {
  const placed: { name: FieldName; message: string }[] = [];
  const rest: string[] = [];
  for (const issue of issues) {
    const path = issue.path.replace(/^input\./, "");
    const [head, key = ""] = path.split(".");
    const field =
      head === "answers"
        ? fields.find(
            (one) =>
              one.id === (/^\d+$/.test(key) ? sent[Number(key)]?.fieldId : key),
          )
        : fields.find((one) => one.source === path);
    const name = field ? fieldName(field) : null;
    if (name) placed.push({ name, message: issue.message });
    else rest.push(issue.message);
  }
  return { placed, rest };
}
