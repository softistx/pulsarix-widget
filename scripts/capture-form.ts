/**
 * Captures a project's own form with a field of every kind: 360 and 1440 px, light and dark.
 * Per combination: the form filled down to its last group, the date's calendar, the open list,
 * the search with two picks, and the required list refused.
 * Usage: bun scripts/capture-form.ts <dir>
 */
import { mkdirSync } from "node:fs";
import { chromium } from "playwright-core";
import { serveFixture } from "./serve-fixture";

const out = process.argv[2] ?? "captures";
mkdirSync(out, { recursive: true });
const server = serveFixture(0);
const browser = await chromium.launch();
try {
  for (const [width, height] of [
    [360, 780],
    [1440, 900],
  ] as const) {
    for (const scheme of ["light", "dark"] as const) {
      const page = await (
        await browser.newContext({
          viewport: { width, height },
          colorScheme: scheme,
        })
      ).newPage();
      // A key that says "form" is answered with the project form.
      await page.route("**/", async (route) => {
        const response = await route.fetch();
        const body = (await response.text()).replace(/pk_\w+/g, "pk_live_form");
        await route.fulfill({ response, body });
      });
      await page.goto(`http://localhost:${server.port}/`);
      await page.waitForFunction(() =>
        document
          .querySelector("pulsarix-widget")
          ?.shadowRoot?.querySelector("button"),
      );
      await page.evaluate(
        (s) =>
          document.querySelector("pulsarix-widget")?.setAttribute("theme", s),
        scheme,
      );
      const shot = async (name: string) => {
        await page.waitForTimeout(400);
        await page.screenshot({
          path: `${out}/form-${name}-${width}-${scheme}.png`,
        });
      };
      await page.getByRole("button", { name: /^New request/ }).click();
      const dialog = page.getByRole("dialog", { name: "Report a bug" });
      await dialog.waitFor();
      await shot("top");
      const since = dialog.getByRole("spinbutton").first();
      await since.scrollIntoViewIfNeeded();
      await since.click();
      await page.keyboard.type("03092026");
      await dialog.getByRole("textbox", { name: /People affected/ }).fill("12");
      await shot("context");
      // The set widths, down to the full one.
      await dialog
        .getByRole("textbox", { name: "Reference" })
        .scrollIntoViewIfNeeded();
      await shot("widths");
      // The group on its own 3 columns, its blocks among the questions.
      for (const [name, label] of [
        ["grid", "Server"],
        ["notes", "Log extract"],
      ] as const) {
        await dialog
          .getByRole("textbox", { name: label })
          .scrollIntoViewIfNeeded();
        await shot(name);
      }
      await dialog
        .getByRole("button", { name: /calendar|date/i })
        .first()
        .click();
      await shot("calendar");
      await page.keyboard.press("Escape");
      const area = dialog.getByRole("combobox", { name: /Area/ });
      await area.click();
      await page.getByRole("option", { name: "Reports" }).waitFor();
      await shot("list");
      await page.keyboard.press("Escape");
      const teams = dialog.getByRole("combobox", { name: /Teams/ });
      for (const team of ["Support", "Legal"]) {
        // Typing opens the list; a click would close one a pick left open.
        await teams.fill(team);
        await page.getByRole("option", { name: team }).click();
      }
      await shot("search");
      await page.keyboard.press("Tab");
      await dialog.getByRole("button", { name: /^Send/ }).click();
      await area.scrollIntoViewIfNeeded();
      await shot("refused");
      await page.close();
    }
  }
} finally {
  await browser.close();
  server.stop(true);
}
console.log(`captures in ${out}`);
