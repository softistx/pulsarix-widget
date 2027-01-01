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
  keptAnswers,
  type ProjectForm,
  packRows,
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
});

/** Each row as `columns: id*span, …`. */
const rows = (...fields: FormField[]) =>
  packRows(fields).map(
    ({ columns, cells }) =>
      `${columns}: ${cells.map((c) => `${c.field.id}*${c.span}`).join(" ")}`,
  );
const wide = (id: string, width: FormField["width"]) =>
  formField({ id, width });

describe("the rows", () => {
  test("two autos pair, a lone one takes the row, a long one is never shared", () => {
    const [a, b, c] = ["a", "b", "c"].map((id) => formField({ id }));
    if (!a || !b || !c) throw new Error("fields");
    expect(rows(a, b, c)).toEqual(["2: a*1 b*1", "2: c*full"]);
    const long = formField({ id: "long", multiline: true, width: "third" });
    expect(rows(a, long, b, c)).toEqual([
      "2: a*full",
      "2: long*full",
      "2: b*1 c*1",
    ]);
  });

  test("halves pair, a lone half stays a half, and auto does not join it", () => {
    expect(
      rows(wide("a", "half"), wide("b", "half"), wide("c", "half")),
    ).toEqual(["2: a*1 b*1", "2: c*1"]);
    expect(rows(wide("a", "auto"), wide("b", "half"))).toEqual([
      "2: a*full",
      "2: b*1",
    ]);
    expect(rows(wide("a", "half"), wide("b", "auto"))).toEqual([
      "2: a*1",
      "2: b*full",
    ]);
  });

  test("thirds and two thirds share three columns while they fit", () => {
    expect(
      rows(
        wide("a", "third"),
        wide("b", "third"),
        wide("c", "third"),
        wide("d", "twoThirds"),
        wide("e", "third"),
      ),
    ).toEqual(["3: a*1 b*1 c*1", "3: d*2 e*1"]);
    expect(rows(wide("a", "twoThirds"), wide("b", "twoThirds"))).toEqual([
      "3: a*2",
      "3: b*2",
    ]);
  });

  test("another family and full start a new row", () => {
    expect(
      rows(
        wide("a", "third"),
        wide("b", "half"),
        wide("c", "full"),
        wide("d", "half"),
      ),
    ).toEqual(["3: a*1", "2: b*1", "2: c*full", "2: d*1"]);
  });

  test("a missing or unknown width is auto", () => {
    expect(
      rows(
        wide("a", undefined as unknown as FormField["width"]),
        wide("b", "quarter" as FormField["width"]),
        wide("c", "toString" as FormField["width"]),
      ),
    ).toEqual(["2: a*1 b*1", "2: c*full"]);
  });

  test("numbers, dates and selects pair; a multi choice takes the row", () => {
    const one = formField({ id: "one", kind: "singleChoice", choices: five });
    const many = formField({ id: "many", kind: "multiChoice", choices: five });
    expect(rows(count, since)).toEqual(["2: count*1 since*1"]);
    expect(rows(count, many, one)).toEqual([
      "2: count*full",
      "2: many*full",
      "2: one*full",
    ]);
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
