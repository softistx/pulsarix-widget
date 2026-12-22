import { describe, expect, test } from "bun:test";
import {
  DETAILED_BUG,
  formField,
  options,
} from "../../../../fixtures/detailed-bug-form";
import { MESSAGES } from "../../../core/messages";
import { answerError, placeRefusals, sentAnswers } from "./answers";
import { controlFor, usableForm } from "./controls";
import {
  type FormField,
  fullRow,
  keptAnswers,
  type ProjectForm,
  shownFields,
  shownGroups,
} from "./form";
import { withForm } from "./send";
import { validate } from "./validation";

const errors = MESSAGES.en.errors;
const anyone = { type: "", anonymous: true, attachments: true };
const ids = (fields: FormField[]) => fields.map((field) => field.id);
const formOf = (...fields: FormField[]): ProjectForm => ({
  ...DETAILED_BUG,
  groups: [{ id: "g", title: null, help: null, types: [], fields }],
});

const count = formField({ id: "count", kind: "number" });
const since = formField({ id: "since", kind: "date" });
const five = options("A", "B", "C", "D", "E");

describe("what a form shows", () => {
  test("a group and a field limited to a type show only for it", () => {
    expect(shownGroups(DETAILED_BUG, anyone).map((g) => g.id)).toEqual([
      "request",
      "contact",
    ]);
    expect(ids(shownFields(DETAILED_BUG, anyone))).not.toContain("impact");
    const bug = ids(shownFields(DETAILED_BUG, { ...anyone, type: "bug" }));
    expect(bug).toContain("impact");
    expect(bug).toContain("steps");
  });

  test("an identified reporter has no e-mail, and a group left empty is not drawn", () => {
    const groups = shownGroups(DETAILED_BUG, {
      type: "",
      anonymous: false,
      attachments: false,
    });
    expect(groups.map((group) => group.id)).toEqual(["request"]);
  });

  test("a hidden field is drawn only when required", () => {
    const form = formOf(
      formField({ id: "a", hidden: true }),
      formField({ id: "b", hidden: true, required: true }),
    );
    expect(ids(shownFields(form, anyone))).toEqual(["b"]);
  });

  test("single-line fields pair up, long ones and a lone one take the row", () => {
    const fields = ["a", "b", "c"].map((id) => formField({ id }));
    expect([...fullRow(fields)]).toEqual(["c"]);
    const long = formField({ id: "long", multiline: true });
    const [a, b, c] = fields as [FormField, FormField, FormField];
    expect([...fullRow([a, long, b, c])]).toEqual(["a", "long"]);
  });
});

describe("the controls", () => {
  test("four options are chips, five are a select", () => {
    const four = five.slice(0, 4);
    const drawn = (
      kind: "singleChoice" | "multiChoice",
      choices: typeof five,
    ) => controlFor(formField({ id: "x", kind, choices }));
    expect(drawn("singleChoice", four)).toBe("chips");
    expect(drawn("multiChoice", four)).toBe("multiChips");
    expect(drawn("singleChoice", five)).toBe("select");
    expect(drawn("multiChoice", five)).toBe("multiSelect");
  });

  test("numbers, dates and selects pair up; a multi choice takes the row", () => {
    const one = formField({ id: "one", kind: "singleChoice", choices: five });
    const many = formField({ id: "many", kind: "multiChoice", choices: five });
    expect([...fullRow([count, since])]).toEqual([]);
    expect([...fullRow([count, many, one])]).toEqual(["count", "many", "one"]);
  });

  test("a kind from a newer API falls the whole form back to the built-in one", () => {
    const unknown = { ...count, kind: "rating" as FormField["kind"] };
    expect(usableForm(DETAILED_BUG)).toBe(DETAILED_BUG);
    expect(usableForm(null)).toBeNull();
    expect(usableForm(formOf(count))).not.toBeNull();
    expect(usableForm(formOf(since))).not.toBeNull();
    expect(usableForm(formOf(unknown))).toBeNull();
    expect(
      usableForm(formOf({ ...unknown, hidden: true, required: true })),
    ).toBe(null);
    expect(usableForm(formOf({ ...unknown, hidden: true }))).not.toBeNull();
  });
});

describe("answers", () => {
  test("each kind is sent in its own member, and empty ones are left out", () => {
    const fields = [
      formField({ id: "text" }),
      count,
      since,
      formField({ id: "one", kind: "singleChoice", choices: five }),
      formField({ id: "many", kind: "multiChoice", choices: five }),
      formField({ id: "blank" }),
      formField({ id: "none", kind: "multiChoice", choices: five }),
      formField({ id: "host", hidden: true, required: true }),
    ];
    expect(
      sentAnswers(fields, {
        text: " hi ",
        count: "1,5",
        since: "2026-02-28",
        one: "a",
        many: ["b", "c"],
        blank: "  ",
        none: [],
        host: "typed",
      }),
    ).toEqual([
      { fieldId: "text", text: "hi" },
      { fieldId: "count", number: 1.5 },
      { fieldId: "since", date: "2026-02-28" },
      { fieldId: "one", optionIds: ["a"] },
      { fieldId: "many", optionIds: ["b", "c"] },
      { fieldId: "host", fromHost: false, text: "typed" },
    ]);
  });

  test("a value is refused when required, too long, not a number or a bad date", () => {
    const required = formField({ id: "x", required: true });
    expect(answerError(required, " ", errors)).toBe(errors.required);
    expect(answerError(required, [], errors)).toBe(errors.required);
    expect(answerError(required, "x".repeat(2001), errors)).toBe(
      errors.textTooLong,
    );
    expect(answerError(count, "ten", errors)).toBe(errors.notNumber);
    expect(answerError(count, "10", errors)).toBeNull();
    expect(answerError(since, "2026-02-30", errors)).toBe(errors.badDate);
    expect(answerError(since, "2026-02-28", errors)).toBeNull();
    expect(answerError(since, "", errors)).toBeNull();
  });

  test("the form's required fields are demanded, only while shown", () => {
    const values = {
      title: "t",
      description: "",
      email: "",
      type: "" as const,
      impact: "" as const,
    };
    const rules = {
      form: DETAILED_BUG,
      anonymous: true,
      attachments: true,
    };
    expect(validate(values, errors, rules)).toEqual({
      description: errors.required,
    });
    expect(validate({ ...values, type: "bug" }, errors, rules).answers).toEqual(
      {
        steps: errors.required,
      },
    );
  });

  test("a draft keeps the answers whose field still exists with the same kind", () => {
    const form = formOf(
      formField({ id: "same" }),
      formField({ id: "changed", kind: "number" }),
      formField({
        id: "one",
        kind: "singleChoice",
        choices: options("A"),
      }),
      formField({
        id: "many",
        kind: "multiChoice",
        choices: options("A", "B"),
      }),
    );
    expect(
      keptAnswers(
        form,
        {
          same: "kept",
          changed: "text",
          one: "gone",
          many: ["a", "gone"],
          removed: "x",
        },
        { same: "text", changed: "text" },
      ).answers,
    ).toEqual({ same: "kept", changed: "", one: "", many: ["a"] });
  });
});

test("the input carries the version, the answers and only the predefined fields shown", () => {
  const form = formOf(formField({ id: "browser" }));
  const input = withForm(
    {
      title: "t",
      description: "stale",
      email: "stale@example.com",
      type: "bug",
      impact: "blocking",
      pageUrl: "https://a.test/",
      locale: "en",
      website: "",
      filledInMs: 1,
      files: [],
    },
    {
      title: "t",
      description: "stale",
      email: "",
      type: "bug",
      impact: "blocking",
      answers: { browser: "Firefox" },
    },
    "v1",
    shownFields(form, anyone),
  );
  expect(input).toEqual({
    title: "t",
    description: "",
    email: "",
    pageUrl: "https://a.test/",
    locale: "en",
    website: "",
    filledInMs: 1,
    files: [],
    formVersionId: "v1",
    answers: [{ fieldId: "browser", text: "Firefox" }],
  });
});

test("the API's refused paths are placed under their fields", () => {
  const fields = shownFields(DETAILED_BUG, { ...anyone, type: "bug" });
  const issue = (path: string) => ({ path, message: path });
  expect(
    placeRefusals(
      [
        issue("answers.0"),
        issue("input.answers.steps"),
        issue("title"),
        issue("files"),
        issue("formVersionId"),
      ],
      fields,
      [{ fieldId: "browser", text: "x" }],
    ),
  ).toEqual({
    placed: [
      { name: "answers.browser", message: "answers.0" },
      { name: "answers.steps", message: "input.answers.steps" },
      { name: "title", message: "title" },
    ],
    rest: ["files", "formVersionId"],
    supplied: [],
  });
});
