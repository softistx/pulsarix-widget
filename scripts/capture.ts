/**
 * Captures the widget in the host fixture: 360 and 1440 px, light and dark.
 * Per combination: closed, the open form, its validation errors, a busy refusal (503), a rate limit (429), the confirmation.
 * Also a warning alert (a partial attachment failure), and checks that focus returns to the launcher when the dialog closes.
 */
import { mkdirSync } from "node:fs";
import { chromium } from "playwright-core";
import { chooseFiles, fillAndSend, openWidget, png } from "./files-test";
import { serveFixture } from "./serve-fixture";

const out = process.argv[2] ?? "captures";
mkdirSync(out, { recursive: true });
const server = serveFixture(0);
const browser = await chromium.launch();
let failed = false;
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
      const shot = (name: string) =>
        page.screenshot({ path: `${out}/${name}-${width}-${scheme}.png` });
      const widget = page.locator("pulsarix-widget");
      await shot("closed");
      await page
        .getByRole("button", {
          name: /^(New request|Feedback and requests)/,
        })
        .click();
      await page.getByRole("dialog").waitFor();
      await page.waitForTimeout(500);
      await shot("form");
      // The anonymous form must fit without an inner scroll (body scrollHeight vs clientHeight).
      console.log(
        `SCROLL form ${width}x${height}-${scheme}`,
        JSON.stringify(
          await widget.evaluate((el) => {
            const body = el.shadowRoot?.querySelector(
              '[data-slot="dialog-body"]',
            );
            return {
              overflow: (body?.scrollHeight ?? 0) - (body?.clientHeight ?? 0),
            };
          }),
        ),
      );
      // A file dragged over the empty form: the overlay covers the whole form, the drop is heard on the attachments row.
      await widget.evaluate((el) => {
        const row = el.shadowRoot?.querySelector(
          '[data-testid="files-section"]',
        );
        const data = new DataTransfer();
        data.items.add(new File(["x"], "shot.png", { type: "image/png" }));
        row?.dispatchEvent(
          new DragEvent("dragenter", {
            bubbles: true,
            cancelable: true,
            dataTransfer: data,
          }),
        );
      });
      await page.waitForTimeout(400);
      await shot("drag-over");
      await widget.evaluate((el) => {
        el.shadowRoot
          ?.querySelector('[data-testid="files-section"]')
          ?.dispatchEvent(new DragEvent("dragleave", { bubbles: true }));
      });
      await page.getByRole("button", { name: "Send", exact: true }).click();
      await page.getByText("Enter a title.").waitFor();
      await page.waitForTimeout(300);
      await shot("errors");
      await page.getByRole("textbox", { name: /Title/ }).fill("Checkout busy");
      await page
        .getByRole("textbox", { name: /Your request/ })
        .fill("The pay button does nothing on the cart page.");
      await page.getByRole("button", { name: "Send", exact: true }).click();
      await page.getByText("Your request was not sent").waitFor();
      await page.waitForTimeout(300);
      await shot("failure");
      // Probe: does the failure alert's scrollIntoView move the dialog box itself (header and
      // footer out of place) beside the scrolling body?
      console.log(
        `PROBE ${width}-${scheme}`,
        JSON.stringify(
          await widget.evaluate((el) => {
            const root = el.shadowRoot;
            const box = root?.querySelector('[data-slot="dialog-content"]');
            const header = root?.querySelector('[data-slot="dialog-header"]');
            const body = root?.querySelector('[data-slot="dialog-body"]');
            const footer = root?.querySelector('[data-slot="dialog-footer"]');
            const top = box?.getBoundingClientRect().top ?? 0;
            return {
              boxScrollTop: box?.scrollTop,
              boxScrollable:
                (box?.scrollHeight ?? 0) - (box?.clientHeight ?? 0),
              headerOffset: (header?.getBoundingClientRect().top ?? 0) - top,
              footerBottomGap:
                (box?.getBoundingClientRect().bottom ?? 0) -
                (footer?.getBoundingClientRect().bottom ?? 0),
              bodyScrollTop: body?.scrollTop,
            };
          }),
        ),
      );
      await page
        .getByRole("textbox", { name: /Title/ })
        .fill("Checkout limited");
      await page.getByRole("button", { name: "Send", exact: true }).click();
      await page.getByText("Try again in 10 minutes").waitFor();
      await page.waitForTimeout(300);
      await shot("ratelimit");
      // A rate limit holds Send off: close and open the form again for the next steps.
      await page.keyboard.press("Escape");
      await page.getByRole("dialog").waitFor({ state: "detached" });
      await page
        .getByRole("button", {
          name: /^(New request|Feedback and requests)/,
        })
        .click();
      await page.getByRole("dialog").waitFor();
      // The chosen cards (Report a problem, Blocking), then a card with keyboard focus (Annoying).
      for (const name of [/^Report a problem/, /^Blocking/]) {
        const radio = page.getByRole("radio", { name });
        await radio.scrollIntoViewIfNeeded();
        await radio.check({ force: true });
      }
      // The pointer rests on the last card clicked: move it away so no hover tint reaches the shot.
      await page.mouse.move(0, 0);
      await page.waitForTimeout(200);
      await shot("choices-selected");
      await shot("type-bug");
      console.log(
        `SCROLL type-bug ${width}x${height}-${scheme}`,
        JSON.stringify(
          await widget.evaluate((el) => {
            const body = el.shadowRoot?.querySelector(
              '[data-slot="dialog-body"]',
            );
            return {
              overflow: (body?.scrollHeight ?? 0) - (body?.clientHeight ?? 0),
            };
          }),
        ),
      );
      await page
        .getByRole("radio", { name: /^Ask a question/ })
        .check({ force: true });
      await page.mouse.move(0, 0);
      await page.waitForTimeout(300);
      await shot("type-question");
      await page
        .getByRole("radio", { name: /^Make a suggestion/ })
        .check({ force: true });
      await page.mouse.move(0, 0);
      await page.waitForTimeout(300);
      await shot("type-suggestion");
      await page
        .getByRole("radio", { name: /^Report a problem/ })
        .check({ force: true });
      await page
        .getByRole("radio", { name: /^Blocking/ })
        .check({ force: true });
      await page.mouse.move(0, 0);
      await page.waitForTimeout(300);
      await page.getByRole("radio", { name: /^Blocking/ }).focus();
      await page.keyboard.press("ArrowDown");
      await page.waitForTimeout(200);
      await shot("choices-focus");
      await page.getByRole("textbox", { name: /Title/ }).fill("Checkout fails");
      await page
        .getByRole("textbox", { name: /What happened/ })
        .fill("The pay button does nothing on the cart page.");
      await page
        .getByRole("textbox", { name: /e-mail/i })
        .fill("ada@example.com");
      await page.getByRole("button", { name: "Send", exact: true }).click();
      await page.getByText("We e-mailed you a link").waitFor();
      await page.waitForTimeout(300);
      await shot("done");
      await page.keyboard.press("Escape");
      await page.getByRole("dialog").waitFor({ state: "detached" });
      const focused = await widget.evaluate(
        (el) =>
          el.shadowRoot?.activeElement?.getAttribute("aria-label") ?? null,
      );
      if (focused !== "New request") {
        failed = true;
        console.error(`focus did not return to the launcher (${focused})`);
      }
      // The warning alert (a file the API could not take): its text contrast in light and dark.
      const warn = await openWidget(
        browser,
        `http://localhost:${server.port}/`,
        { width, height, scheme },
      );
      await chooseFiles(warn.page, [
        png("trace.png"),
        png("fail-me.png", 4096),
      ]);
      await fillAndSend(warn.page);
      await warn.page.getByText("Some files were not attached").waitFor();
      await warn.page.waitForTimeout(400);
      await warn.page.screenshot({
        path: `${out}/warning-${width}-${scheme}.png`,
      });
      await warn.context.close();
      await page.close();
    }
  }
  // The confirmation of an identified reporter (My requests), and the form in French.
  for (const [width, height] of [
    [360, 780],
    [1440, 900],
  ] as const) {
    for (const scheme of ["light", "dark"] as const) {
      const context = await browser.newContext({
        viewport: { width, height },
        colorScheme: scheme,
      });
      const page = await context.newPage();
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
      await page
        .getByRole("button", {
          name: /^(New request|Feedback and requests)/,
        })
        .click();
      await page
        .getByRole("menuitem", { name: /New request/ })
        .first()
        .click()
        .catch(() => {});
      await page.getByRole("dialog").waitFor();
      await page.getByRole("textbox", { name: /Title/ }).fill("Checkout fails");
      await page
        .getByRole("textbox", { name: /Your request/ })
        .fill("The pay button does nothing on the cart page.");
      await page.getByRole("button", { name: "Send", exact: true }).click();
      await page.getByRole("button", { name: "My requests" }).waitFor();
      await page.waitForTimeout(300);
      await page.screenshot({
        path: `${out}/done-identified-${width}-${scheme}.png`,
      });
      await context.close();
      const fr = await (
        await browser.newContext({
          viewport: { width, height },
          colorScheme: scheme,
        })
      ).newPage();
      await fr.goto(`http://localhost:${server.port}/`);
      await fr.waitForFunction(() =>
        document
          .querySelector("pulsarix-widget")
          ?.shadowRoot?.querySelector("button"),
      );
      await fr.evaluate((s) => {
        const el = document.querySelector("pulsarix-widget");
        el?.setAttribute("theme", s);
        el?.setAttribute("locale", "fr");
      }, scheme);
      await fr.getByRole("button", { name: "Nouvelle demande" }).click();
      await fr.getByRole("dialog").waitFor();
      await fr.waitForTimeout(500);
      await fr.screenshot({ path: `${out}/form-fr-${width}-${scheme}.png` });
      await fr.getByRole("button", { name: "Envoyer", exact: true }).click();
      await fr.getByText("Saisissez un titre.").waitFor();
      await fr.waitForTimeout(300);
      await fr.screenshot({ path: `${out}/errors-fr-${width}-${scheme}.png` });
      await fr.context().close();
    }
  }
} finally {
  await browser.close();
  server.stop(true);
}
if (failed) process.exit(1);
console.log(`captures in ${out}`);
