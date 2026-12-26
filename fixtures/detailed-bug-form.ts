/** The "Detailed bug" preset, with one field of each kind the widget draws: specs and captures. */
import type { FormField, ProjectForm } from "../src/modules/report/model/form";

/** What the API sends for a part limited to request types. */
export const ofTypes = (...types: string[]) =>
  types.length
    ? {
        match: "all" as const,
        rules: [{ question: "type", operator: "in" as const, values: types }],
      }
    : null;

export function formField(
  field: Partial<FormField> & Pick<FormField, "id">,
): FormField {
  return {
    source: "custom",
    kind: "text",
    required: false,
    hidden: false,
    multiline: false,
    width: "auto",
    code: field.id,
    types: [],
    condition: ofTypes(...(field.types ?? [])),
    hostKey: null,
    label: field.id,
    help: null,
    choices: [],
    ...field,
  };
}

const builtIn = (
  source: Exclude<FormField["source"], "custom">,
  label: string,
  more: Partial<FormField> = {},
) => formField({ id: source, source, kind: null, label, ...more });

export const options = (...labels: string[]) =>
  labels.map((label) => {
    const id = label.toLowerCase();
    return { id, code: id, label, colour: null };
  });

export const DETAILED_BUG: ProjectForm = {
  formVersionId: "v1",
  title: "Report a bug",
  intro: "Tell us what happened and how to reproduce it.",
  thanks: "Thanks, we will look into it.",
  groups: [
    {
      id: "request",
      title: "Your request",
      help: null,
      types: [],
      condition: null,
      fields: [
        builtIn("title", "Summary", { required: true }),
        builtIn("type", "Type", {
          choices: [
            { id: "bug", code: "bug", label: "Problem", colour: null },
            {
              id: "question",
              code: "question",
              label: "Question",
              colour: null,
            },
          ],
        }),
        builtIn("impact", "Impact", {
          types: ["bug"],
          choices: [
            {
              id: "blocking",
              code: "blocking",
              label: "Blocking",
              colour: null,
            },
            {
              id: "annoying",
              code: "annoying",
              label: "Annoying",
              colour: null,
            },
          ],
        }),
        builtIn("description", "What happened?", { required: true }),
      ],
    },
    {
      id: "reproduce",
      title: "To reproduce",
      help: "The more precise, the faster the fix.",
      types: ["bug"],
      condition: ofTypes("bug"),
      fields: [
        formField({
          id: "steps",
          label: "Steps",
          multiline: true,
          required: true,
        }),
        formField({ id: "expected", label: "Expected", multiline: true }),
        formField({
          id: "version",
          label: "Version",
          kind: "singleChoice",
          choices: options("Latest", "Previous", "Older"),
        }),
        formField({
          id: "devices",
          label: "Devices",
          kind: "multiChoice",
          choices: options("Phone", "Tablet", "Computer"),
        }),
        formField({ id: "browser", label: "Browser" }),
      ],
    },
    {
      id: "contact",
      title: "Contact",
      help: null,
      types: [],
      condition: null,
      fields: [
        builtIn("email", "Your e-mail"),
        builtIn("attachments", "Screenshots and files"),
      ],
    },
  ],
};

/** "Detailed bug" with a group of the number, date and list fields, for the captures. */
export const EVERY_KIND: ProjectForm = {
  ...DETAILED_BUG,
  formVersionId: "v2",
  groups: [
    ...DETAILED_BUG.groups.slice(0, 2),
    {
      id: "context",
      title: "Context",
      help: null,
      types: [],
      condition: null,
      fields: [
        formField({ id: "since", label: "Since when", kind: "date" }),
        formField({ id: "people", label: "People affected", kind: "number" }),
        formField({ id: "device", label: "Device", width: "third" }),
        formField({ id: "system", label: "System", width: "third" }),
        formField({ id: "build", label: "Build", width: "third" }),
        formField({
          id: "screen",
          label: "Screen or page",
          width: "twoThirds",
        }),
        formField({ id: "zoom", label: "Zoom", width: "third" }),
        formField({ id: "account", label: "Account", width: "half" }),
        formField({ id: "network", label: "Network", width: "half" }),
        formField({ id: "reference", label: "Reference", width: "full" }),
        formField({
          id: "area",
          label: "Area",
          kind: "singleChoice",
          required: true,
          choices: options("Home", "Billing", "Reports", "Settings", "Search"),
        }),
        formField({
          id: "teams",
          label: "Teams",
          kind: "multiChoice",
          choices: options("Sales", "Support", "Finance", "Design", "Legal"),
        }),
      ],
    },
    ...DETAILED_BUG.groups.slice(2),
  ],
};
