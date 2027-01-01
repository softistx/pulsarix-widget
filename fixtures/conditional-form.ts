/** A form whose questions and group show by the answers above them: specs and captures. */
import type {
  FormField,
  FormGroup,
  ProjectForm,
} from "../src/modules/report/model/form";
import { formField, options } from "./detailed-bug-form";

type Condition = NonNullable<FormField["condition"]>;
type Rule = Condition["rules"][number];

export const rule = (
  question: string,
  operator: Rule["operator"],
  ...values: string[]
): Rule => ({ question, operator, values });

export const when = (...rules: Rule[]): Condition => ({ match: "all", rules });
export const whenAny = (...rules: Rule[]): Condition => ({
  match: "any",
  rules,
});

const builtIn = (
  source: Exclude<FormField["source"], "custom">,
  label: string,
  more: Partial<FormField> = {},
) => formField({ id: source, source, kind: null, label, ...more });

const group = (
  id: string,
  title: string,
  fields: FormField[],
  condition: Condition | null = null,
): FormGroup => ({
  id,
  title,
  help: null,
  types: [],
  condition,
  columns: null,
  blocks: [],
  order: [],
  fields,
});

/** Choices whose stored ids differ from the codes the rules name, as the API's do. */
const coded = (...labels: string[]) =>
  options(...labels).map((choice) => ({ ...choice, id: `o-${choice.code}` }));

export const CONDITIONAL: ProjectForm = {
  formVersionId: "v3",
  title: "Report a problem",
  intro: "We only ask what your answers call for.",
  thanks: null,
  groups: [
    group("request", "Your request", [
      builtIn("title", "Summary", { required: true }),
      formField({
        id: "area",
        label: "Area",
        kind: "singleChoice",
        choices: coded("Login", "Billing", "Other"),
      }),
      formField({
        id: "invoice",
        label: "Invoice number",
        required: true,
        condition: when(rule("area", "in", "billing")),
      }),
      formField({ id: "people", label: "People affected", kind: "number" }),
      formField({ id: "since", label: "Since when", kind: "date" }),
      formField({
        id: "workaround",
        label: "Is there a workaround?",
        multiline: true,
        condition: whenAny(
          rule("people", "greaterThan", "5"),
          rule("since", "lessThan", "2026-12-01"),
        ),
      }),
      builtIn("description", "What happened?", { required: true }),
    ]),
    group(
      "login",
      "Signing in",
      [
        formField({ id: "browser", label: "Browser" }),
        formField({
          id: "message",
          label: "Error message",
          condition: when(rule("browser", "filled")),
        }),
      ],
      when(rule("area", "in", "login")),
    ),
    group("contact", "Contact", [
      builtIn("email", "Your e-mail"),
      builtIn("attachments", "Screenshots and files"),
    ]),
  ],
};
