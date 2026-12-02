import { describe, expect, test } from "bun:test";
import type { ReactElement } from "react";
import { CHOICE_ICONS } from "./choice-icons";

const colorOf = (key: string): string =>
  (CHOICE_ICONS[key] as ReactElement<{ style: { color: string } }>).props.style
    .color;

describe("choice icons", () => {
  test("each type glyph carries its symbolic theme tone", () => {
    expect(colorOf("bug")).toBe("var(--color-error-indicator)");
    expect(colorOf("question")).toBe("var(--color-info-indicator)");
    expect(colorOf("suggestion")).toBe("var(--color-warning-indicator)");
  });

  test("the impact glyphs keep their state tones", () => {
    expect(colorOf("blocking")).toBe("var(--color-error-indicator)");
    expect(colorOf("annoying")).toBe("var(--color-warning-indicator)");
    expect(colorOf("minor")).toBe("var(--color-info-indicator)");
  });
});
