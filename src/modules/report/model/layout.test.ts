import { describe, expect, test } from "bun:test";
import {
  formBlock,
  formField,
  formGroup,
  options,
} from "../../../../fixtures/detailed-bug-form";
import type { FormGroup, ProjectForm } from "./form";
import { packRows, sentFields, shownGroups } from "./form";
import { itemId, itemsOf } from "./items";
import { columnsOf, gridCells, widthRuns } from "./layout";

const context = { type: "", anonymous: true, attachments: true };
const formOf = (...groups: FormGroup[]): ProjectForm => ({
  formVersionId: "v1",
  title: "T",
  intro: null,
  thanks: null,
  groups,
});
const ids = (group: FormGroup) => itemsOf(group).map(itemId);
const a = formField({ id: "a" });
const b = formField({ id: "b" });
const title = formBlock({ id: "h", kind: "heading", text: "Title" });
/** A group as an API without the grid sends it. */
const older = (() => {
  const { columns, blocks, order, ...group } = formGroup({
    id: "g",
    fields: [a, b],
  });
  return group as FormGroup;
})();

describe("the items of a group", () => {
  test("follow `order`, what it leaves out last", () => {
    const group = formGroup({
      id: "g",
      fields: [a, b],
      blocks: [title],
      order: ["h", "b"],
    });
    expect(ids(group)).toEqual(["h", "b", "a"]);
  });

  test("are the questions with an older API", () => {
    expect(ids(older)).toEqual(["a", "b"]);
    expect(columnsOf(older)).toBeNull();
    expect(widthRuns(older)).toEqual([{ rows: packRows([a, b]) }]);
    expect(shownGroups(formOf(older), context)[0]?.fields).toHaveLength(2);
  });
});

describe("a group with columns", () => {
  test("caps spans, and gives wide questions and blocks the whole row", () => {
    const many = options("A", "B", "C", "D", "E");
    const group = formGroup({
      id: "g",
      columns: 3,
      blocks: [title],
      fields: [
        formField({ id: "plain" }),
        formField({ id: "two", span: 2, newLine: true }),
        formField({ id: "over", span: 4 }),
        formField({ id: "long", multiline: true, newLine: true }),
        formField({
          id: "chips",
          kind: "singleChoice",
          choices: many.slice(0, 3),
        }),
        formField({ id: "list", kind: "singleChoice", choices: many }),
        formField({ id: "many", kind: "multiChoice", choices: many, span: 2 }),
      ],
    });
    const cells = gridCells(group, 3).map((cell) => [
      "field" in cell ? cell.field.id : cell.block.id,
      cell.span,
      cell.newLine,
    ]);
    expect(cells).toEqual([
      ["plain", 1, false],
      ["two", 2, true],
      ["over", 3, false],
      ["long", 3, false],
      ["chips", 3, false],
      ["list", 1, false],
      ["many", 2, false],
      ["h", 3, false],
    ]);
  });

  test("takes 1 to 4 columns", () => {
    expect(columnsOf(formGroup({ id: "g", columns: 9 }))).toBe(4);
    expect(columnsOf(formGroup({ id: "g", columns: 1 }))).toBe(1);
  });
});

describe("blocks", () => {
  test("split the runs packed by width", () => {
    const group = formGroup({
      id: "g",
      fields: [a, b],
      blocks: [title],
      order: ["a", "h", "b"],
    });
    expect(widthRuns(group)).toEqual([
      { rows: packRows([a]) },
      { block: title },
      { rows: packRows([b]) },
    ]);
  });

  test("keep a group without questions, and are never sent", () => {
    const form = formOf(formGroup({ id: "g", blocks: [title] }));
    expect(shownGroups(form, context)[0]?.blocks).toEqual([title]);
    expect(sentFields(form, context)).toEqual([]);
  });

  test("follow their condition, and one with nothing to draw is left out", () => {
    const note = formBlock({
      id: "n",
      kind: "callout",
      text: "Many",
      condition: {
        match: "all",
        rules: [{ question: "a", operator: "greaterThan", values: ["5"] }],
      },
    });
    const form = formOf(
      formGroup({
        id: "g",
        fields: [formField({ id: "a", kind: "number" })],
        blocks: [
          note,
          formBlock({ id: "empty", kind: "text", text: " " }),
          formBlock({ id: "unknown", kind: "video" as "text", text: "x" }),
        ],
        order: ["a", "n", "empty", "unknown"],
      }),
    );
    const shown = (answer: string) =>
      shownGroups(form, {
        ...context,
        given: { answers: { a: answer } },
      })[0]?.blocks.map((block) => block.id);
    expect(shown("2")).toEqual([]);
    expect(shown("9")).toEqual(["n"]);
  });
});
