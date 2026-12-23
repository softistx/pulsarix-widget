import { describe, expect, test } from "bun:test";
import { argumentsOf, formatIcu, parseIcu } from "./icu";

const format = (
  message: string,
  values: Record<string, unknown> = {},
  locale = "en",
) => formatIcu(parseIcu(message), new Map(Object.entries(values)), locale);

describe("ICU messages", () => {
  test("an argument is put in as text", () => {
    expect(format("In {project}.", { project: "<b>Acme</b>" })).toBe(
      "In <b>Acme</b>.",
    );
  });

  test("plural takes the exact value first, then the language's category", () => {
    const message =
      "{n, plural, =0 {none} one {# file} few {# pliki} other {# files}}";
    expect(format(message, { n: 0 })).toBe("none");
    expect(format(message, { n: 1 })).toBe("1 file");
    expect(format(message, { n: 2 })).toBe("2 files");
    expect(format(message, { n: 2 }, "pl")).toBe("2 pliki");
  });

  test("# is written in the language's digits and separators", () => {
    expect(format("{n, plural, other {#}}", { n: 1234 }, "de")).toBe("1.234");
  });

  test("select falls to other", () => {
    const message = "{kind, select, bug {Bug} other {Request}}";
    expect(format(message, { kind: "bug" })).toBe("Bug");
    expect(format(message, { kind: "constructor" })).toBe("Request");
  });

  test("apostrophes quote braces and stay themselves elsewhere", () => {
    expect(format("L'équipe '{x}' d''ici")).toBe("L'équipe {x} d'ici");
    expect(format("{n, plural, other {'#' #}}", { n: 2 })).toBe("# 2");
  });

  test("argument names are listed, nested ones included", () => {
    expect(
      argumentsOf(parseIcu("{a} {b, plural, one {{c}} other {#}}")),
    ).toEqual(["a", "b", "c"]);
  });

  test.each([
    "{",
    "}",
    "{}",
    "{n, number}",
    "{n, plural, one {x}}",
    "{n, plural, other {x}",
  ])("refuses %p", (message) => {
    expect(() => parseIcu(message)).toThrow();
  });

  test("a plural of something else than a number throws", () => {
    expect(() => format("{n, plural, other {#}}", { n: "2" })).toThrow();
  });
});
