/** The "Detailed bug" preset, with one field of each kind the widget draws: specs and captures. */
import type {
  FormField,
  FormGroup,
  ProjectForm,
} from "../src/modules/report/model/form";
import type { FormBlock } from "../src/modules/report/model/items";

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
    span: null,
    newLine: false,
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

/** A group, by default as a form without a grid has it. */
export const formGroup = (
  group: Partial<FormGroup> & Pick<FormGroup, "id">,
): FormGroup => ({
  title: null,
  help: null,
  types: [],
  condition: null,
  columns: null,
  blocks: [],
  order: [],
  fields: [],
  ...group,
});

export const formBlock = (
  block: Partial<FormBlock> & Pick<FormBlock, "id" | "kind">,
): FormBlock => ({ tone: null, text: null, condition: null, ...block });

export const DETAILED_BUG: ProjectForm = {
  formVersionId: "v1",
  title: "Report a bug",
  intro: "Tell us what happened and how to reproduce it.",
  thanks: "Thanks, we will look into it.",
  groups: [
    {
      id: "request",
      columns: null,
      blocks: [],
      order: [],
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
      columns: null,
      blocks: [],
      order: [],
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
      columns: null,
      blocks: [],
      order: [],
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
      columns: null,
      blocks: [],
      order: [],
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
    formGroup({
      id: "environment",
      title: "Environment",
      columns: 3,
      order: [
        "heading",
        "intro",
        "server",
        "region",
        "release",
        "window",
        "customer",
        "cluster",
        "shard",
        "rule",
        "info",
        "warning",
        "important",
        "log",
      ],
      blocks: [
        formBlock({ id: "heading", kind: "heading", text: "Where it happens" }),
        formBlock({
          id: "intro",
          kind: "text",
          text: "Copy these from the **About** screen. *All optional.*\n\n- the server name\n- the [status page](https://example.com/status) of your region",
        }),
        formBlock({ id: "rule", kind: "separator" }),
        formBlock({
          id: "info",
          kind: "callout",
          tone: "info",
          text: "Logs older than a week are **not** kept.",
        }),
        formBlock({
          id: "warning",
          kind: "callout",
          tone: "warning",
          text: "Never paste a password or an access token.",
        }),
        formBlock({
          id: "important",
          kind: "callout",
          tone: "important",
          text: "More than five people affected: call your contact too.",
          condition: {
            match: "all",
            rules: [
              { question: "people", operator: "greaterThan", values: ["5"] },
            ],
          },
        }),
      ],
      fields: [
        formField({ id: "server", label: "Server" }),
        formField({ id: "region", label: "Region" }),
        formField({ id: "release", label: "Release" }),
        formField({ id: "window", label: "Window title", span: 2 }),
        formField({ id: "customer", label: "Customer code" }),
        formField({ id: "cluster", label: "Cluster", newLine: true }),
        formField({ id: "shard", label: "Shard" }),
        formField({ id: "log", label: "Log extract", multiline: true }),
      ],
    }),
    ...DETAILED_BUG.groups.slice(2),
  ],
};
