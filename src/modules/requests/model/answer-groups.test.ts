import { expect, test } from "bun:test";
import type { RequestAnswer } from "../api";
import { answerGroups } from "./answer-groups";

const answer = (
  fieldId: string,
  more: Partial<RequestAnswer> = {},
): RequestAnswer => ({
  fieldId,
  source: "custom",
  group: "To reproduce",
  label: fieldId,
  kind: "text",
  text: null,
  number: null,
  date: null,
  options: [],
  ...more,
});

test("custom answers are grouped in order, each value in the widget's language", () => {
  const groups = answerGroups(
    [
      answer("title", { source: "title" }),
      answer("steps", { text: "Click\nsave" }),
      answer("devices", { options: ["Phone", "Tablet"] }),
      answer("seats", { group: null, number: 1234.5 }),
      answer("since", { group: null, date: "2026-03-01" }),
      answer("blank", { group: null }),
    ],
    "fr",
  );
  expect(groups.map((group) => group.title)).toEqual(["To reproduce", null]);
  expect(groups[0]?.lines.map((line) => line.value)).toEqual([
    "Click\nsave",
    "Phone, Tablet",
  ]);
  expect(groups[1]?.lines.map((line) => line.value)).toEqual([
    new Intl.NumberFormat("fr").format(1234.5),
    "1 mars 2026",
  ]);
});

test("no custom answer, nothing to draw", () => {
  expect(answerGroups([answer("title", { source: "title" })], "en")).toEqual(
    [],
  );
});
