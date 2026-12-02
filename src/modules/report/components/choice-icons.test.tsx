import { describe, expect, test } from "bun:test";
import { isValidElement, type ReactElement } from "react";
import { CHOICE_TONES, SHEET_ICONS, TYPE_ICONS } from "./choice-icons";

describe("choice icons", () => {
  test("the three type glyphs are inline SVG paths, never a sheet reference", () => {
    for (const key of ["bug", "question", "suggestion"]) {
      const node = TYPE_ICONS[key] as ReactElement<{ viewBox: string }>;
      expect(isValidElement(node)).toBe(true);
      expect(node.type).toBe("svg");
      expect(node.props.viewBox).toMatch(/^0 0 \d+ 512$/);
    }
  });

  test("the impact glyphs are the only ones that read the sheet", () => {
    expect(Object.keys(SHEET_ICONS).sort()).toEqual([
      "annoying",
      "blocking",
      "minor",
    ]);
    expect(Object.keys(TYPE_ICONS)).not.toContain("blocking");
  });

  test("each type carries its symbolic tone", () => {
    expect(CHOICE_TONES.bug).toBe("error");
    expect(CHOICE_TONES.question).toBe("info");
    expect(CHOICE_TONES.suggestion).toBe("success");
  });

  test("the impact choices: blocking error, annoying warning, minor neutral", () => {
    expect(CHOICE_TONES.blocking).toBe("error");
    expect(CHOICE_TONES.annoying).toBe("warning");
    expect(CHOICE_TONES.minor).toBeUndefined();
  });
});
