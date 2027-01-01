/** Which questions of a form its display conditions show, from the answers as they would be sent. */
import { isDate, toNumber } from "./answers";
import {
  type Answer,
  type Condition,
  shownQuestions,
} from "./conditions.rules";
import type { FormContext, FormField, ProjectForm } from "./form";
import { itemsOf } from "./items";

/** An older API sends no `condition` and no `code`: a list of types is then the whole condition. */
type Asked = {
  condition?: Condition | null;
  types: string[];
};

const conditionOf = ({ condition, types }: Asked): Condition | null =>
  condition !== undefined
    ? condition
    : types.length
      ? {
          match: "all",
          rules: [{ question: "type", operator: "in", values: types }],
        }
      : null;

const codeOf = (field: { code?: string; source: string; id: string }) =>
  field.code ?? (field.source === "custom" ? field.id : field.source);

/** A custom answer as the API reads it: option codes, a number, a date or a text. */
function customAnswer(field: FormField, context: FormContext): Answer {
  const value = context.given?.answers?.[field.id];
  if (value === undefined) return null;
  if (field.kind === "singleChoice" || field.kind === "multiChoice") {
    // The form stores option ids; a rule names their codes.
    const chosen = typeof value === "string" ? [value] : value;
    return field.choices.flatMap((choice) =>
      chosen.includes(choice.id) ? [choice.code ?? choice.id] : [],
    );
  }
  if (typeof value !== "string" || !value.trim()) return null;
  if (field.kind === "number") {
    const number = toNumber(value);
    return Number.isFinite(number) ? number : null;
  }
  if (field.kind === "date") return isDate(value) ? value : null;
  return value.trim();
}

/** What a question is answered with; one the report would not carry is unanswered. */
function answerOf(field: FormField, context: FormContext): Answer {
  if (field.hidden && !field.required) {
    const { supplied } = context;
    if (!supplied || !Object.hasOwn(supplied, field.id)) return null;
  }
  const given = context.given;
  switch (field.source) {
    case "custom":
      return customAnswer(field, context);
    case "title":
      return given?.title?.trim();
    case "description":
      return given?.description?.trim();
    case "email":
      return context.anonymous ? given?.email?.trim() : null;
    case "type":
      return context.type ? [context.type] : null;
    case "impact":
      return given?.impact ? [given.impact] : null;
    default:
      return context.attachments && context.files ? "attached" : null;
  }
}

/**
 * The ids of the fields and blocks whose conditions, and whose group's, hold. A block reads the
 * answers of the questions above it and answers nothing.
 */
export const visibleIds = (
  form: ProjectForm,
  context: FormContext,
): Set<string> =>
  shownQuestions(
    form.groups.map((group) => ({
      condition: conditionOf(group),
      fields: itemsOf(group).map((item) =>
        "field" in item
          ? {
              id: item.field.id,
              code: codeOf(item.field),
              condition: conditionOf(item.field),
              field: item.field,
            }
          : {
              id: item.block.id,
              code: `block:${item.block.id}`,
              condition: item.block.condition ?? null,
              field: null,
            },
      ),
    })),
    {
      type: context.type ? [context.type] : null,
      answerOf: ({ field }) => (field ? answerOf(field, context) : null),
    },
  );
