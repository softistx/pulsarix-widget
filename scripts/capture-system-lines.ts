/**
 * Captures the handler, the system lines, the typing dots and a failed message: 360 and 1440
 * px, light and dark.
 *   requests  the list, each row leading with its handler's avatar
 *   typing    a thread with a HANDLED and a STATE line, and the team typing
 *   failed    a reply that failed, with Retry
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
          // The fade-in and the dots must not be caught mid-way.
          reducedMotion: "reduce",
        })
      ).newPage();
      await page.goto(`http://localhost:${server.port}/identified`);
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
      const shoot = (name: string) =>
        page.screenshot({ path: `${out}/${name}-${width}-${scheme}.png` });
      await page
        .getByRole("button", { name: /^(New request|Feedback and requests)/ })
        .click();
      await page.getByRole("menuitem", { name: /My requests/ }).click();
      await page.getByRole("dialog").waitFor();
      await page.getByRole("radio", { name: /^All/ }).click();
      await page.waitForTimeout(800);
      await shoot("requests");

      await page
        .getByRole("button", {
          name: "Open request: The pay button does nothing on the cart page",
        })
        .click();
      await page.getByRole("log").waitFor();
      await page.waitForTimeout(500);
      await fetch(`http://localhost:${server.port}/__typing`, {
        method: "POST",
        body: JSON.stringify({ id: "r1" }),
      });
      await page.getByRole("status", { name: /is typing/ }).waitFor();
      await page.waitForTimeout(1500);
      await shoot("typing");

      await page.getByPlaceholder("Write a reply...").fill("FAIL this one");
      await page.getByRole("button", { name: /Send/ }).click();
      await page.getByRole("button", { name: /retry/i }).waitFor();
      await shoot("failed");
      await page.close();
    }
  }
} finally {
  await browser.close();
  server.stop();
}
