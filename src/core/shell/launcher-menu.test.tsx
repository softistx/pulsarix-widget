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
  test("draws an icon before each label when the icon sheet has a base", () => {
    for (const item of show("https://pulsarix.test"))
      expect(item.querySelector("[data-slot=icon], svg")).not.toBeNull();
  });

  test("leaves the icon, and its empty slot, out when there is no sheet to load", () => {
    const items = show(null);
    expect(items).toHaveLength(2);
    for (const item of items) {
      expect(item.querySelector("[data-slot=icon], svg")).toBeNull();
      expect(item.firstElementChild?.tagName).toBe("SPAN");
    }
  });
});
