/** The report's limits (plan section 11) and the form's resolver. */
import type { FieldErrors, Resolver } from "react-hook-form";
import type { Messages } from "../../../core/messages";
import type { ReportImpact, ReportType } from "../api";
import { answerError, fieldName } from "./answers";
import { type Answers, type ProjectForm, shownFields } from "./form";

export const TITLE_MAX = 200;
export const DESCRIPTION_MAX = 10_000;
export const EMAIL_MAX = 254;

export interface ReportValues {
  title: string;
  description: string;
  email: string;
  /** Optional chips; "" while none is chosen. */
  type: ReportType | "";
  impact: ReportImpact | "";
  /** A project form's custom answers, by field id. */
  answers?: Answers;
  /** The kind each answer was typed for: a newer version keeps those that still match. */
  kinds?: Record<string, string>;
  /** The host value each field took, by field id, as JSON: an answer that differs was edited. */
  host?: Record<string, string>;
}

/** What a project form adds to the built-in rules: the form and what of it is shown. */
export interface FormRules {
  form: ProjectForm;
  anonymous: boolean;
  attachments: boolean;
  /** How many files are ready to send, for a condition on the attachments. */
  files?: number;
}

export type ReportErrors = Partial<
  Record<"title" | "description" | "email" | "type" | "impact", string>
> & { answers?: Record<string, string> };

export const EMAIL = /^[^\s@]+@[^\s@.]+(?:\.[^\s@.]+)*\.[A-Za-z]{2,}$/;

export function validate(
  values: ReportValues,
  messages: Messages["errors"],
  rules?: FormRules | null,
): ReportErrors {
  const errors: ReportErrors = {};
  const title = values.title.trim();
  const description = values.description.trim();
  const email = values.email.trim();
  if (!title) errors.title = messages.titleRequired;
  else if (title.length > TITLE_MAX) errors.title = messages.titleTooLong;
  if (description.length > DESCRIPTION_MAX)
    errors.description = messages.descriptionTooLong;
  if (email && (!EMAIL.test(email) || email.length > EMAIL_MAX))
    errors.email = messages.emailInvalid;
  if (rules) demand(values, messages, rules, errors);
  return errors;
}

/** The project form's own demands: its required fields and its custom answers' shapes. */
function demand(
  values: ReportValues,
  messages: Messages["errors"],
  { form, anonymous, attachments, files }: FormRules,
  errors: ReportErrors,
) {
  const context = {
    type: values.type,
    anonymous,
    attachments,
    files,
    supplied: values.host,
    given: values,
  };
  const shown = shownFields(form, context);
  // A question that is not on screen keeps its value, unchecked: it is not sent.
  for (const own of ["description", "email"] as const)
    if (!shown.some((field) => field.source === own)) delete errors[own];
  for (const field of shown) {
    const name = fieldName(field);
    if (field.source === "custom") {
      const found = answerError(field, values.answers?.[field.id], messages);
      if (found) errors.answers = { ...errors.answers, [field.id]: found };
    } else if (field.required && name && field.source !== "title") {
      const own = name as "description" | "email" | "type" | "impact";
      if (!values[own]?.trim()) errors[own] = messages.required;
    }
  }
}

export function resolverFor(
  messages: Messages["errors"],
  rules?: FormRules | null,
): Resolver<ReportValues> {
  return (values) => {
    const { answers, ...found } = validate(values, messages, rules);
    const refused = (message: string) => ({ type: "validate", message });
    const errors = Object.fromEntries(
      Object.entries(found).map(([name, message]) => [name, refused(message)]),
    ) as Record<string, unknown>;
    if (answers)
      errors.answers = Object.fromEntries(
        Object.entries(answers).map(([id, message]) => [id, refused(message)]),
      );
    return Object.keys(errors).length === 0
      ? { values, errors: {} }
      : { values: {}, errors: errors as FieldErrors<ReportValues> };
  };
}
