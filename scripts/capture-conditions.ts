/**
 * Captures a form with display conditions before and after the answers that reveal its questions:
 * 360 and 1440 px, light and dark.
 * Usage: bun scripts/capture-conditions.ts <dir>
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
      // A key that says "conditions" is answered with the conditional form.
      await page.route("**/", async (route) => {
        const response = await route.fetch();
        const body = (await response.text()).replace(
          /pk_\w+/g,
          "pk_live_conditions",
        );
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
          path: `${out}/conditions-${name}-${width}-${scheme}.png`,
        });
      };
      await page.getByRole("button", { name: /^New request/ }).click();
      const dialog = page.getByRole("dialog", { name: "Report a problem" });
      await dialog.waitFor();
      await shot("before");
      await dialog.getByRole("radio", { name: "Billing" }).click();
      await dialog.getByRole("textbox", { name: /Invoice number/ }).waitFor();
      await shot("billing");
      await dialog.getByRole("textbox", { name: /People affected/ }).fill("12");
      await dialog
        .getByRole("textbox", { name: /workaround/ })
        .scrollIntoViewIfNeeded();
      await shot("workaround");
      await dialog.getByRole("radio", { name: "Login" }).click();
      await dialog.getByRole("textbox", { name: "Browser" }).fill("Firefox");
      await dialog
        .getByRole("textbox", { name: "Error message" })
        .scrollIntoViewIfNeeded();
      await shot("login");
      await page.close();
    }
  }
} finally {
  await browser.close();
  server.stop(true);
}
console.log(`captures in ${out}`);
