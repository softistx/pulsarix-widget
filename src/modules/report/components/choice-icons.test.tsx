import { describe, expect, test } from "bun:test";
import type { ReactElement } from "react";
import { CHOICE_ICONS } from "./choice-icons";

const colorOf = (key: string): string =>
  (CHOICE_ICONS[key] as ReactElement<{ style: { color: string } }>).props.style
    .color;

describe("choice icons", () => {
  test("each type glyph carries its symbolic theme tone", () => {
    expect(colorOf("bug")).toBe("var(--error-text)");
    expect(colorOf("question")).toBe("var(--info-text)");
    expect(colorOf("suggestion")).toBe("var(--warning-text)");
  });

  test("the impact glyphs keep their state tones", () => {
    expect(colorOf("blocking")).toBe("var(--error-text)");
    expect(colorOf("annoying")).toBe("var(--warning-text)");
    expect(colorOf("minor")).toBe("var(--info-text)");
  });
});
