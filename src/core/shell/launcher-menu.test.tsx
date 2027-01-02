import { afterEach, describe, expect, test } from "bun:test";
import { cleanup, render, screen } from "@testing-library/react";
import { IconSheets } from "../icon-sheets";
import { MESSAGES } from "../messages";
import { LauncherMenu } from "./launcher-menu";

afterEach(cleanup);

function show(apiBase: string | null) {
  render(
    <IconSheets apiBase={apiBase}>
      <LauncherMenu
        messages={MESSAGES.en}
        side="right"
        label="Menu"
        unread={0}
        open
        onOpenChange={() => {}}
        trigger={<button type="button">tab</button>}
        onReport={() => {}}
        onRequests={() => {}}
      />
    </IconSheets>,
  );
  return screen.getAllByRole("menuitem");
}

describe("the launcher menu", () => {
  test.each([
    ["with an icon sheet base", "https://pulsarix.test"],
    ["with no sheet to load", null],
  ])("draws an inline icon before each label %s", (_, apiBase) => {
    const items = show(apiBase);
    expect(items).toHaveLength(2);
    for (const item of items)
      expect(item.querySelector("svg[data-glyph]")).not.toBeNull();
  });
});
