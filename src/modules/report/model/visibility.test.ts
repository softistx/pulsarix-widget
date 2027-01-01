import { describe, expect, test } from "bun:test";
import {
  CONDITIONAL,
  rule,
  when,
  whenAny,
} from "../../../../fixtures/conditional-form";
import {
  DETAILED_BUG,
  formField,
  options,
} from "../../../../fixtures/detailed-bug-form";
import { MESSAGES } from "../../../core/messages";
import {
  type FormContext,
  type FormField,
  type Given,
  type ProjectForm,
  packRows,
  sentFields,
  shownFields,
  shownGroups,
} from "./form";
import { validate } from "./validation";

const errors = MESSAGES.en.errors;
const context = (
  given: Given = {},
  more: Partial<FormContext> = {},
): FormContext => ({
  type: "",
  anonymous: true,
  attachments: true,
  given,
  ...more,
});
const formOf = (...fields: FormField[]): ProjectForm => ({
  ...DETAILED_BUG,
  groups: [
    {
      id: "g",
      title: null,
      help: null,
      types: [],
      condition: null,
      columns: null,
      blocks: [],
      order: [],
      fields,
    },
  ],
});
const ids = (form: ProjectForm, of: FormContext) =>
  shownFields(form, of).map((field) => field.id);

const choice = formField({
  id: "f-area",
  code: "area",
  kind: "multiChoice",
  choices: [
    { id: "o1", code: "login", label: "Login", colour: null },
    { id: "o2", code: "billing", label: "Billing", colour: null },
  ],
});
const number = formField({ id: "f-count", code: "count", kind: "number" });
const date = formField({ id: "f-since", code: "since", kind: "date" });
const text = formField({ id: "f-note", code: "note" });

/** Whether `rules` show a question below `source`, for each of the source's answers. */
const reveals = (
  source: FormField,
  condition: FormField["condition"],
  ...values: (string | string[] | undefined)[]
) =>
  values.map((value) =>
    ids(
      formOf(source, formField({ id: "then", condition })),
      context({
        answers: value === undefined ? {} : { [source.id]: value },
      }),
    ).includes("then"),
  );

describe("conditions on the answers as they would be sent", () => {
  test("in and notIn read the chosen options' codes, not their ids", () => {
    const answers = [undefined, [], ["o1"], ["o2"], ["o1", "o2"]];
    expect(
      reveals(choice, when(rule("area", "in", "billing")), ...answers),
    ).toEqual([false, false, false, true, true]);
    expect(
      reveals(choice, when(rule("area", "notIn", "billing")), ...answers),
    ).toEqual([false, false, true, false, false]);
  });

  test("greaterThan and lessThan compare numbers and dates, strictly", () => {
    const typed = [undefined, "", "x", "4", "5", "5,5"];
    expect(
      reveals(number, when(rule("count", "greaterThan", "5")), ...typed),
    ).toEqual([false, false, false, false, false, true]);
    expect(
      reveals(number, when(rule("count", "lessThan", "5")), ...typed),
    ).toEqual([false, false, false, true, false, false]);
    const days = ["", "2026-13-01", "2026-03-08", "2026-03-09", "2026-03-10"];
    expect(
      reveals(date, when(rule("since", "greaterThan", "2026-03-09")), ...days),
    ).toEqual([false, false, false, false, true]);
    expect(
      reveals(date, when(rule("since", "lessThan", "2026-03-09")), ...days),
    ).toEqual([false, false, true, false, false]);
  });

  test("filled and empty", () => {
    const typed = [undefined, "  ", "a"];
    expect(reveals(text, when(rule("note", "filled")), ...typed)).toEqual([
      false,
      false,
      true,
    ]);
    expect(reveals(text, when(rule("note", "empty")), ...typed)).toEqual([
      true,
      true,
      false,
    ]);
  });

  test("all asks every rule, any asks one", () => {
    const form = formOf(
      number,
      text,
      formField({
        id: "both",
        condition: when(rule("count", "filled"), rule("note", "filled")),
      }),
      formField({
        id: "either",
        condition: whenAny(rule("count", "filled"), rule("note", "filled")),
      }),
    );
    const shown = ids(form, context({ answers: { "f-count": "1" } }));
    expect(shown).toContain("either");
    expect(shown).not.toContain("both");
  });

  test("a rule reads the predefined questions too", () => {
    const form = formOf(
      formField({ id: "title", source: "title", kind: null }),
      formField({ id: "email", source: "email", kind: null }),
      formField({ id: "attachments", source: "attachments", kind: null }),
      formField({
        id: "named",
        condition: when(rule("title", "filled")),
      }),
      formField({ id: "mail", condition: when(rule("email", "filled")) }),
      formField({
        id: "filed",
        condition: when(rule("attachments", "filled")),
      }),
    );
    const given = { title: "Crash", email: "a@b.co" };
    const every = ids(form, context(given, { files: 1 }));
    expect(every).toEqual(expect.arrayContaining(["named", "mail", "filed"]));
    // An identified reporter's e-mail is not asked, and attachments may be off.
    const none = ids(
      form,
      context(given, { files: 1, anonymous: false, attachments: false }),
    );
    expect(none).toEqual(["title", "named"]);
  });

  test("a question that is not asked counts as unanswered below", () => {
    const form = formOf(
      text,
      formField({
        id: "f-second",
        code: "second",
        condition: when(rule("note", "filled")),
      }),
      formField({ id: "third", condition: when(rule("second", "filled")) }),
      formField({ id: "f-secret", code: "secret", hidden: true }),
      formField({ id: "fourth", condition: when(rule("secret", "filled")) }),
    );
    const answers = { "f-second": "kept", "f-secret": "kept" };
    expect(ids(form, context({ answers }))).toEqual(["f-note"]);
    expect(
      ids(form, context({ answers: { ...answers, "f-note": "x" } })),
    ).toEqual(["f-note", "f-second", "third"]);
    // A hidden question the host supplied is sent, so it is read.
    expect(
      ids(form, context({ answers }, { supplied: { "f-secret": "x" } })),
    ).toContain("fourth");
  });

  test("a group shows by its condition; an empty one is left out", () => {
    expect(
      shownGroups(CONDITIONAL, context()).map((group) => group.id),
    ).toEqual(["request", "contact"]);
    const login = context({ answers: { area: "o-login" } });
    expect(shownGroups(CONDITIONAL, login).map((group) => group.id)).toEqual([
      "request",
      "login",
      "contact",
    ]);
    expect(ids(CONDITIONAL, login)).not.toContain("message");
  });

  test("a question not shown is not sent, and its rows are not packed", () => {
    const typed = context({
      answers: { area: "o-other", invoice: "F-1", message: "Boom" },
    });
    const sent = sentFields(CONDITIONAL, typed).map((field) => field.id);
    expect(sent).not.toContain("invoice");
    expect(sent).not.toContain("message");
    const [request] = shownGroups(CONDITIONAL, typed);
    expect(
      packRows(request?.fields ?? []).flatMap((row) =>
        row.cells.map((cell) => cell.field.id),
      ),
    ).not.toContain("invoice");
  });

  test("a required question is demanded, and a value checked, only while shown", () => {
    const rules = { form: CONDITIONAL, anonymous: true, attachments: true };
    const values = {
      title: "Crash",
      description: "Now",
      email: "",
      type: "" as const,
      impact: "" as const,
    };
    expect(validate(values, errors, rules)).toEqual({});
    expect(
      validate({ ...values, answers: { area: "o-billing" } }, errors, rules),
    ).toEqual({ answers: { invoice: errors.required } });

    const form = formOf(
      text,
      formField({
        id: "email",
        source: "email",
        kind: null,
        condition: when(rule("note", "filled")),
      }),
      formField({
        id: "description",
        source: "description",
        kind: null,
        required: true,
        condition: when(rule("note", "filled")),
      }),
    );
    const bad = {
      ...values,
      description: "x".repeat(10_001),
      email: "not an e-mail",
    };
    expect(validate(bad, errors, { ...rules, form })).toEqual({});
    expect(
      validate({ ...bad, answers: { "f-note": "x" } }, errors, {
        ...rules,
        form,
      }),
    ).toEqual({
      description: errors.descriptionTooLong,
      email: errors.emailInvalid,
    });
  });
});

describe("an older API, with no condition and no code", () => {
  const older = (field: FormField): FormField => {
    const { condition: _, code: __, ...rest } = field;
    return rest as FormField;
  };
  const form = formOf(
    older(formField({ id: "type", source: "type", kind: null })),
    older(
      formField({
        id: "steps",
        types: ["bug"],
        choices: options("A"),
      }),
    ),
  );

  test("a list of types still limits a question", () => {
    expect(ids(form, context({}, { type: "" }))).toEqual(["type"]);
    expect(ids(form, context({}, { type: "question" }))).toEqual(["type"]);
    expect(ids(form, context({}, { type: "bug" }))).toEqual(["type", "steps"]);
  });
});
