import { describe, expect, test } from "bun:test";
import { isValidElement, type ReactElement } from "react";
import { CHOICE_TONES, IMPACT_ICONS, TYPE_ICONS } from "./choice-icons";

describe("choice icons", () => {
  test("both rows are inline SVG glyphs, never a sheet reference", () => {
    for (const icons of [TYPE_ICONS, IMPACT_ICONS]) {
      for (const node of Object.values(icons) as ReactElement<{
        viewBox: string;
      }>[]) {
        expect(isValidElement(node)).toBe(true);
        expect(node.type).toBe("svg");
        expect(node.props.viewBox).toMatch(/^0 0 \d+ 512$/);
      }
    }
    expect(Object.keys(IMPACT_ICONS).sort()).toEqual([
      "annoying",
      "blocking",
      "minor",
    ]);
  });

  test("the type glyphs carry their symbolic colour, the chips take no tone", () => {
    const color = (key: string) =>
      (TYPE_ICONS[key] as ReactElement<{ className: string }>).props.className;
    expect(color("bug")).toContain("text-error");
    expect(color("question")).toContain("text-info");
    expect(color("suggestion")).toContain("text-success");
    for (const key of ["bug", "question", "suggestion", "minor"]) {
      expect(CHOICE_TONES[key]).toBeUndefined();
    }
  });

  test("the severity choices: blocking error, annoying warning, minor neutral", () => {
    expect(CHOICE_TONES.blocking).toBe("error");
    expect(CHOICE_TONES.annoying).toBe("warning");
  });
});
