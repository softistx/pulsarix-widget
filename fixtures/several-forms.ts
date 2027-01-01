/** A key that offers several forms: specs and captures. */
import type { ListedForm } from "../src/modules/report/model/form";
import { EVERY_KIND, formField } from "./detailed-bug-form";

/** A short form: a summary and a description, and one field of its own. */
function shortForm(
  id: string,
  title: string,
  intro: string | null,
  extra: string,
): ListedForm {
  return {
    id,
    formVersionId: `${id}-v1`,
    title,
    intro,
    thanks: null,
    groups: [
      {
        id: "request",
        title: "Your request",
        help: null,
        types: [],
        condition: null,
        columns: null,
        blocks: [],
        order: [],
        fields: [
          formField({
            id: "title",
            source: "title",
            kind: null,
            label: "Summary",
            required: true,
          }),
          formField({
            id: "description",
            source: "description",
            kind: null,
            label: "Details",
            required: true,
          }),
          formField({ id: `${id}-extra`, label: extra, hostKey: id }),
        ],
      },
    ],
  };
}

export const QUESTION = shortForm(
  "question",
  "Ask a question",
  "Anything about how the product works.",
  "Which screen?",
);

export const IDEA = shortForm(
  "idea",
  "Suggest an idea",
  null,
  "Who is it for?",
);

export const SEVERAL: ListedForm[] = [
  { ...EVERY_KIND, id: "bug" },
  QUESTION,
  IDEA,
];
