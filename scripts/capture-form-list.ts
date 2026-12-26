/**
 * Captures a key with several forms: the list, then a chosen form, at 360 and 1440 px, light and
 * dark. Usage: bun scripts/capture-form-list.ts <dir>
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
      // A key that says "multi" is answered with several forms.
      await page.route("**/", async (route) => {
        const response = await route.fetch();
        const body = (await response.text()).replace(
          /pk_\w+/g,
          "pk_live_multi",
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
        await page.waitForTimeout(500);
        await page.screenshot({
          path: `${out}/${name}-${width}-${scheme}.png`,
        });
      };
      await page.getByRole("button", { name: /^New request/ }).click();
      const row = page.getByRole("button", { name: /Ask a question/ });
      await row.waitFor();
      await shot("list");
      await row.click();
      await page.getByRole("button", { name: "Back" }).waitFor();
      await shot("form");
      await page.getByRole("button", { name: "Back" }).click();
      await row.waitFor();
      await shot("back");
      await page.close();
    }
  }
} finally {
  await browser.close();
  server.stop(true);
}
console.log(`captures in ${out}`);
