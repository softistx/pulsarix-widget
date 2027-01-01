import { afterEach, beforeEach, describe, expect, spyOn, test } from "bun:test";
import { formField, options } from "../../../../fixtures/detailed-bug-form";
import type { ProjectForm } from "./form";
import { applyHost, resolveHost } from "./host-values";
import type { ReportValues } from "./validation";

const form: ProjectForm = {
  formVersionId: "v1",
  title: "",
  intro: null,
  thanks: null,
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
      fields: [
        formField({
          id: "title",
          source: "title",
          kind: null,
          hostKey: "h-title",
        }),
        formField({ id: "text", hostKey: "h-text" }),
        formField({ id: "count", kind: "number", hostKey: "h-count" }),
        formField({ id: "since", kind: "date", hostKey: "h-date" }),
        formField({
          id: "one",
          kind: "singleChoice",
          hostKey: "h-one",
          choices: options("Latest", "Older"),
        }),
        formField({
          id: "many",
          kind: "multiChoice",
          hostKey: "h-many",
          hidden: true,
          choices: options("Phone", "Tablet"),
        }),
      ],
    },
  ],
};

let warn: ReturnType<typeof spyOn<Console, "warn">>;
beforeEach(() => {
  warn = spyOn(console, "warn").mockImplementation(() => {});
});
afterEach(() => warn.mockRestore());

const blank: ReportValues = {
  title: "",
  description: "",
  type: "",
  impact: "",
  email: "",
};

describe("resolveHost", () => {
  test("each value takes its field's shape", () => {
    const host = resolveHost(form, {
      "h-title": "  Crash  ",
      "h-text": 12,
      "h-count": " 4 ",
      "h-date": "2026-03-01",
      "h-one": "LATEST",
      "h-many": ["tablet", "Phone"],
    });
    expect(Object.fromEntries(host)).toEqual({
      title: "Crash",
      text: "12",
      count: "4",
      since: "2026-03-01",
      one: "latest",
      many: ["phone", "tablet"],
    });
    expect(warn).not.toHaveBeenCalled();
  });

  test("a value that does not fit is left out and its key said once, never the value", () => {
    const fields = {
      "h-count": "secret-count",
      "h-date": "01/03/2026",
      "h-one": "secret-option",
      "h-many": ["phone", "secret-device"],
      "h-unknown": "secret",
      "h-text": "   ",
    };
    const host = resolveHost(form, fields);
    resolveHost(form, fields);
    expect(Object.fromEntries(host)).toEqual({ many: ["phone"] });
    const said = warn.mock.calls.map(([line]) => String(line));
    expect(said).toHaveLength(5);
    expect(said.join()).not.toContain("secret");
  });

  test("the built-in form takes nothing", () => {
    expect(resolveHost(null, { "h-text": "x" }).size).toBe(0);
  });
});

describe("applyHost", () => {
  const host = resolveHost(form, { "h-text": "v1", "h-many": "Phone" });

  test("fills empty fields, follows a new value and takes a withdrawn one back", () => {
    const first = applyHost(form, blank, host);
    expect(first.changes).toEqual([
      { name: "answers.text", value: "v1" },
      { name: "answers.many", value: ["phone"] },
    ]);
    const filled = {
      ...blank,
      answers: { text: "v1", many: ["phone"] },
      host: first.host,
    };
    const next = applyHost(form, filled, resolveHost(form, { "h-text": "v2" }));
    expect(next.changes).toEqual([
      { name: "answers.text", value: "v2" },
      { name: "answers.many", value: [] },
    ]);
    expect(next.host).toEqual({ text: JSON.stringify("v2") });
  });

  test("what the reporter typed stays", () => {
    const typed = {
      ...blank,
      answers: { text: "mine" },
      host: { text: JSON.stringify("v1") },
    };
    const applied = applyHost(form, typed, host);
    expect(applied.changes.map((change) => change.name)).toEqual([
      "answers.many",
    ]);
    // Kept, so the answer is known to differ from the host's.
    expect(applied.host.text).toBe(JSON.stringify("v1"));
  });

  test("a prefilled title gives way to the field's value", () => {
    const applied = applyHost(
      form,
      { ...blank, title: "Prefilled" },
      resolveHost(form, { "h-title": "Given" }),
      { email: "", title: "Prefilled" },
    );
    expect(applied.changes).toEqual([{ name: "title", value: "Given" }]);
  });
});
