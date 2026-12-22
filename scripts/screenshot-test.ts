/**
 * The screenshot slice's acceptance (W2b), run in Chromium with fake display media:
 *   - "Capture this page" renders the page itself (no screen share), with the widget host hidden
 *     meanwhile, restores it, and leaves no object URL behind;
 *   - when the page cannot be rendered, one screen share is the fallback: asked with the host
 *     hidden, its track stopped once the frame is read;
 *   - the editor (a lazy chunk) annotates; the exported pixels under a "Redact" box are one
 *     uniform colour, and the export is at most 2560 px on its longest side;
 *   - "Upload a file" (beside "Capture this page") works, refuses what it cannot take
 *     and a phone offers both;
 *   - a refused screen share says so and keeps the upload; a thumbnail's remove button drops the image;
 *   - an identified reporter reaches the same form through the FAB's menu, with no tabs.
 * A browser test: local only, never in CI (see "Browser tests" in the owner's rules).
 */
import {
  type Browser,
  type BrowserContext,
  chromium,
  type Page,
} from "playwright-core";
import { closeDialog } from "./close-dialog";
import { serveFixture } from "./serve-fixture";

/** The one Attach button opens a menu; a choice of it is a menu item. */
async function pickAttach(page: Page, item: string) {
  await page.getByRole("button", { name: "Attach", exact: true }).click();
  await page.getByRole("menuitem", { name: item }).click();
}

const failures: string[] = [];
const check = (ok: boolean, message: string) => {
  console.log(`${ok ? "PASS" : "FAIL"}  ${message}`);
  if (!ok) failures.push(message);
};

/** Fake display media: Chromium serves a test pattern as the "screen" and never asks. */
export const FAKE_MEDIA_ARGS = [
  "--use-fake-ui-for-media-stream",
  "--use-fake-device-for-media-stream",
  "--auto-select-desktop-capture-source=Entire screen",
];

/** Records what the page asks of the media API and of object URLs; reads nothing of the widget. */
const SPY = `
  window.__spy = { calls: [], streams: [], urls: { created: 0, revoked: 0 } };
  const real = navigator.mediaDevices?.getDisplayMedia?.bind(navigator.mediaDevices);
  if (real) {
    navigator.mediaDevices.getDisplayMedia = async (constraints) => {
      const host = document.querySelector("pulsarix-widget");
      window.__spy.calls.push(host ? getComputedStyle(host).visibility : "none");
      const stream = await real(constraints);
      window.__spy.streams.push(stream);
      return stream;
    };
  }
  window.__spy.blobs = [];
  window.__spy.encoded = [];
  const toBlob = HTMLCanvasElement.prototype.toBlob;
  HTMLCanvasElement.prototype.toBlob = function (cb, type, quality) {
    const widget = document.querySelector("pulsarix-widget");
    window.__spy.encoded.push(widget ? getComputedStyle(widget).visibility : "none");
    return toBlob.call(this, (b) => { if (b) window.__spy.blobs.push(b); cb(b); }, type, quality);
  };
  const create = URL.createObjectURL.bind(URL);
  const revoke = URL.revokeObjectURL.bind(URL);
  URL.createObjectURL = (o) => { window.__spy.urls.created++; return create(o); };
  URL.revokeObjectURL = (u) => { window.__spy.urls.revoked++; return revoke(u); };
`;

const REFUSE = `
  navigator.mediaDevices.getDisplayMedia = async () => {
    throw new DOMException("Permission denied", "NotAllowedError");
  };
`;

/** Makes the in-page render fail (its lazy chunk cannot load), so the screen share is the fallback. */
const breakPageRender = (context: BrowserContext) =>
  context.route(/\/snapdom\.[^/]*\.js$/, (route) => route.abort());

const PHONE_UA =
  "Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/130.0 Mobile Safari/537.36";

async function open(
  browser: Browser,
  options: {
    width?: number;
    height?: number;
    userAgent?: string;
    init?: string;
    breakRender?: boolean;
    /** The fixture page; `/` by default, `/identified` for an identified reporter (FAB menu). */
    path?: string;
  },
  base: string,
): Promise<{ page: Page; context: BrowserContext; errors: string[] }> {
  const context = await browser.newContext({
    viewport: { width: options.width ?? 1440, height: options.height ?? 900 },
    userAgent: options.userAgent,
  });
  await context.addInitScript(SPY);
  if (options.init) await context.addInitScript(options.init);
  if (options.breakRender) await breakPageRender(context);
  const page = await context.newPage();
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(String(e)));
  await page.goto(`${base}${options.path ?? "/"}`);
  await page.waitForFunction(() =>
    document
      .querySelector("pulsarix-widget")
      ?.shadowRoot?.querySelector("button"),
  );
  await page
    .getByRole("button", { name: /^(New request|Feedback and requests)/ })
    .click();
  if (options.path === "/identified")
    await page.getByRole("menuitem", { name: "New request" }).click();
  await page.getByRole("dialog").waitFor();
  await page.waitForTimeout(400);
  return { page, context, errors };
}

/** A PNG with some structure, made in the page (a canvas), as bytes. */
async function pngBytes(page: Page, width: number, height: number) {
  const base64 = await page.evaluate(
    async ({ width, height }) => {
      const canvas = document.createElement("canvas");
      canvas.width = width;
      canvas.height = height;
      const ctx = canvas.getContext("2d") as CanvasRenderingContext2D;
      ctx.fillStyle = "#1f6feb";
      ctx.fillRect(0, 0, width, height);
      ctx.fillStyle = "#f5c518";
      ctx.fillRect(width * 0.1, height * 0.1, width * 0.3, height * 0.4);
      ctx.fillStyle = "#e03131";
      ctx.fillRect(width * 0.5, height * 0.5, width * 0.4, height * 0.4);
      const blob: Blob = await new Promise((resolve) =>
        canvas.toBlob((b) => resolve(b as Blob), "image/png"),
      );
      const bytes = new Uint8Array(await blob.arrayBuffer());
      let text = "";
      for (const b of bytes) text += String.fromCharCode(b);
      return btoa(text);
    },
    { width, height },
  );
  return Buffer.from(base64, "base64");
}

/** A drawing tool of the editor, by its label (a toggle, not a plain button). */
const tool = (page: Page, name: string) =>
  page.locator(
    `pulsarix-widget [aria-label="${name}"], pulsarix-widget [aria-label$=": ${name}"]`,
  );
const stage = (page: Page) => page.locator("pulsarix-widget canvas").first();
/** The last image the page encoded (the kept export), as a count of the thumbnails shown. */
const thumbs = (page: Page) =>
  page.locator("pulsarix-widget [data-slot='attachment']");

/**
 * The sprite icons the widget draws now, and those missing from the hosted sheets. material
 * namespaces the ids of a sheet (`<prefix><style>--arrow-pointer`): the style picks the sheet
 * (duotone, or solid for the status marks since 3.356), the last part is the name.
 */
async function spriteIcons(
  page: Page,
): Promise<{ used: number; unknown: string[] }> {
  const used = await page.evaluate(() => {
    const root = document.querySelector("pulsarix-widget")?.shadowRoot;
    return [...(root?.querySelectorAll("use") ?? [])].map(
      (u) => u.getAttribute("href") ?? u.getAttribute("xlink:href") ?? "",
    );
  });
  const sheets = {
    duotone: await Bun.file("dist/icons/duotone.svg").text(),
    solid: await Bun.file("dist/icons/solid.svg").text(),
  };
  const unknown = used
    .map((href) => {
      const id = href.split("#").pop() ?? "";
      const style = id.split("--")[0]?.endsWith("solid") ? "solid" : "duotone";
      return { style, name: id.split("--").pop() ?? "" } as const;
    })
    .filter(
      ({ style, name }) => name && !sheets[style].includes(`id="${name}"`),
    )
    .map(({ style, name }) => `${style}:${name}`);
  return { used: used.length, unknown: [...new Set(unknown)] };
}

/** Draws on the editor's stage between two fractions of the image, with the mouse. */
async function drag(page: Page, from: [number, number], to: [number, number]) {
  const box = await stage(page).boundingBox();
  if (!box) throw new Error("no stage");
  await page.mouse.move(
    box.x + box.width * from[0],
    box.y + box.height * from[1],
  );
  await page.mouse.down();
  await page.mouse.move(
    box.x + box.width * ((from[0] + to[0]) / 2),
    box.y + box.height * ((from[1] + to[1]) / 2),
    { steps: 4 },
  );
  await page.mouse.move(box.x + box.width * to[0], box.y + box.height * to[1], {
    steps: 4,
  });
  await page.mouse.up();
}

/** The last encoded image (the kept export): its size and the colours inside a region. */
function regionOf(
  page: Page,
  fractions: [number, number, number, number],
  inset: number,
) {
  return page.evaluate(
    async ({ fractions, inset }) => {
      const blobs = (window as unknown as { __spy: { blobs: Blob[] } }).__spy
        .blobs;
      const blob = blobs[blobs.length - 1] as Blob;
      const bitmap = await createImageBitmap(blob);
      const canvas = document.createElement("canvas");
      canvas.width = bitmap.width;
      canvas.height = bitmap.height;
      const ctx = canvas.getContext("2d") as CanvasRenderingContext2D;
      ctx.drawImage(bitmap, 0, 0);
      const [fx0, fy0, fx1, fy1] = fractions as [
        number,
        number,
        number,
        number,
      ];
      const x0 = Math.round(canvas.width * fx0) + inset;
      const y0 = Math.round(canvas.height * fy0) + inset;
      const x1 = Math.round(canvas.width * fx1) - inset;
      const y1 = Math.round(canvas.height * fy1) - inset;
      const data = ctx.getImageData(x0, y0, x1 - x0, y1 - y0).data;
      const colours = new Set<number>();
      for (let i = 0; i < data.length; i += 4)
        colours.add(
          ((data[i] as number) << 24) |
            ((data[i + 1] as number) << 16) |
            ((data[i + 2] as number) << 8) |
            (data[i + 3] as number),
        );
      return {
        width: canvas.width,
        height: canvas.height,
        pixels: data.length / 4,
        distinct: colours.size,
        alpha: data[3],
      };
    },
    { fractions, inset },
  );
}

const spy = (page: Page) =>
  page.evaluate(() => {
    const s = (
      window as unknown as {
        __spy: {
          calls: string[];
          streams: MediaStream[];
          encoded: string[];
          urls: { created: number; revoked: number };
        };
      }
    ).__spy;
    return {
      calls: s.calls,
      encoded: s.encoded,
      streams: s.streams.length,
      live: s.streams
        .flatMap((m) => m.getTracks())
        .filter((t) => t.readyState !== "ended").length,
      urls: s.urls,
    };
  });

const server = serveFixture(0);
const base = `http://localhost:${server.port}`;
const browser = await chromium.launch({ args: FAKE_MEDIA_ARGS });
try {
  // 1. Capture, annotate, hide, keep.
  {
    const { page, context, errors } = await open(browser, {}, base);
    await page
      .getByRole("textbox", { name: /Summary/ })
      .fill("Checkout broken");
    await page.evaluate(() => {
      (
        document.querySelector("pulsarix-widget") as HTMLElement & {
          __kept?: boolean;
        }
      ).__kept = true;
    });
    await pickAttach(page, "Capture this page");
    await tool(page, "Redact").waitFor();
    await page.waitForTimeout(500);
    const during = await spy(page);
    check(
      during.calls.length === 0,
      "a capture renders the page itself: no screen share is asked",
    );
    check(
      during.encoded[0] === "hidden",
      `the host is hidden while the page is captured (${during.encoded[0]})`,
    );
    const restored = await page.evaluate(() => {
      const host = document.querySelector("pulsarix-widget") as HTMLElement & {
        __kept?: boolean;
      };
      return {
        visibility: getComputedStyle(host).visibility,
        kept: host.__kept,
        inline: host.style.visibility,
      };
    });
    check(
      restored.visibility === "visible" &&
        restored.inline === "" &&
        restored.kept === true,
      "the host is restored (same element, no inline style left)",
    );

    // A pen stroke, then a "Redact" box over the middle of the picture.
    await tool(page, "Pen").click();
    await drag(page, [0.1, 0.12], [0.35, 0.2]);
    await tool(page, "Redact").click();
    // The editor's tool state has no text any more (material 3.329): give it a moment to settle.
    await page.waitForTimeout(500);
    check(
      (await page
        .locator("pulsarix-widget")
        .getByText(/pixelate/i)
        .count()) === 0,
      "the Redact tool offers no pixelate option (solid masking only)",
    );
    await drag(page, [0.4, 0.3], [0.75, 0.85]);
    // Every sprite icon the open editor draws is in the hosted sheet (a blank tool rail otherwise).
    const icons = await spriteIcons(page);
    check(
      icons.unknown.length === 0,
      `the editor's sprite icons are all in the hosted sheets (duotone and solid) (${icons.used} drawn, missing: ${icons.unknown.join(", ") || "none"})`,
    );
    await page.getByRole("button", { name: "Attach" }).click();
    await thumbs(page).first().waitFor();
    const hidden = await regionOf(page, [0.4, 0.3, 0.75, 0.85], 6);
    check(
      hidden.distinct === 1 && hidden.alpha === 255 && hidden.pixels > 10_000,
      `the pixels under the Redact box are one opaque colour (${hidden.distinct} colour, ${hidden.pixels} px)`,
    );
    const stroke = await regionOf(page, [0.08, 0.1, 0.37, 0.22], 0);
    check(
      stroke.distinct > 1,
      "the pen stroke outside the box is kept (the export is annotated, not blanked)",
    );
    check(
      Math.max(hidden.width, hidden.height) <= 2560,
      `the export is at most 2560 px (${hidden.width}x${hidden.height})`,
    );
    const after = await spy(page);
    check(
      after.calls.length === 0,
      "saving the editor asks for no screen share",
    );
    check(
      (await page.getByRole("textbox", { name: /Summary/ }).inputValue()) ===
        "Checkout broken",
      "the form kept its text (the host was hidden, not unmounted)",
    );
    check(
      (await thumbs(page).count()) === 1,
      "the kept export is one thumbnail in the attachments list",
    );
    check(
      await page
        .getByText("Captured on ", { exact: false })
        .first()
        .isVisible(),
      "the attachment shows the page it was captured on",
    );
    // A second capture is a second attachment (no Retake: remove one, add another).
    await pickAttach(page, "Capture this page");
    await tool(page, "Redact").waitFor();
    await page.getByRole("button", { name: "Cancel" }).click();
    await page.getByRole("dialog").waitFor();
    const again = await spy(page);
    check(
      again.calls.length === 0,
      "a second capture asks for no screen share either",
    );
    check(
      (await thumbs(page).count()) === 2,
      "cancelling the editor keeps the raw capture beside the first",
    );
    for (let left = await thumbs(page).count(); left > 0; left--)
      await page
        .locator("pulsarix-widget [data-testid='files-section']")
        .getByRole("button", { name: /remove|delete/i })
        .first()
        .click();
    await page.waitForFunction(
      () =>
        !document
          .querySelector("pulsarix-widget")
          ?.shadowRoot?.querySelector("[data-slot='attachment']"),
    );
    const done = await spy(page);
    check(
      done.urls.created === done.urls.revoked,
      `no object URL left once the thumbnail is removed (${done.urls.created} created, ${done.urls.revoked} revoked)`,
    );
    check(
      errors.length === 0,
      `no page errors${errors.length ? `: ${errors[0]}` : ""}`,
    );
    await context.close();
  }

  // 2. Upload: a wrong type is refused, an image is a plain attachment.
  {
    const { page, context } = await open(browser, {}, base);
    await page
      .locator('pulsarix-widget [data-slot="file-dialog-input"]')
      .setInputFiles({
        name: "notes.txt",
        mimeType: "text/plain",
        buffer: Buffer.from("not an image"),
      });
    check(
      await page
        .getByText("Not accepted: use a PNG, JPEG, WebP or PDF.")
        .isVisible(),
      "an upload that is not an image is refused with a message",
    );
    await page
      .locator('pulsarix-widget [data-slot="file-dialog-input"]')
      .setInputFiles({
        name: "wide.png",
        mimeType: "image/png",
        buffer: await pngBytes(page, 4000, 2000),
      });
    // An uploaded image opens the editor right away; cancelling keeps it as chosen.
    await tool(page, "Redact").waitFor();
    check(true, "an uploaded image opens in the editor");
    await page.getByRole("button", { name: "Cancel" }).click();
    await thumbs(page).first().waitFor();
    const n = await thumbs(page).count();
    check(n >= 1, `an uploaded image is kept as an attachment (${n} listed)`);
    check(
      (await page.getByRole("button", { name: /^Edit / }).count()) === 1,
      "Edit reopens it",
    );
    check(
      (await spy(page)).calls.length === 0,
      "an upload never asks for the screen",
    );
    await context.close();
  }

  // 2b. The page cannot be rendered: one screen share instead, with the host hidden.
  {
    const { page, context } = await open(browser, { breakRender: true }, base);
    await pickAttach(page, "Capture this page");
    await tool(page, "Redact").waitFor();
    const shared = await spy(page);
    check(
      shared.calls.length === 1,
      `fallback: one getDisplayMedia call for one capture (${shared.calls.length})`,
    );
    check(
      shared.calls[0] === "hidden",
      `fallback: the host is hidden when the share starts (${shared.calls[0]})`,
    );
    check(shared.live === 0, "fallback: no media track left live");
    await page.getByRole("button", { name: "Cancel" }).click();
    await thumbs(page).first().waitFor();
    check(
      await page.evaluate(
        () =>
          (document.querySelector("pulsarix-widget") as HTMLElement).style
            .visibility === "",
      ),
      "fallback: the host is restored",
    );
    await context.close();
  }

  // 3. A refused screen share says so and keeps the upload.
  {
    const { page, context } = await open(
      browser,
      { init: REFUSE, breakRender: true },
      base,
    );
    await pickAttach(page, "Capture this page");
    await page.getByText("The capture was refused.").waitFor();
    check(
      await page
        .getByRole("status")
        .filter({ hasText: "The capture was refused." })
        .isVisible(),
      "after a refusal the alert says so",
    );
    // The alert's status mark is drawn from the solid sheet (material 3.356): it must resolve.
    const alertIcons = await spriteIcons(page);
    check(
      alertIcons.unknown.length === 0,
      `the refusal alert's status mark is in the hosted sheets (${alertIcons.used} drawn, missing: ${alertIcons.unknown.join(", ") || "none"})`,
    );
    check(
      await page
        .getByRole("button", { name: "Attach", exact: true })
        .first()
        .isEnabled(),
      "after a refusal the upload is still offered",
    );
    await context.close();
  }

  // 4. The identified reporter: the FAB opens a menu, "New request" opens the same one form
  // (no tabs), and "My requests" is its own view without the attachments control.
  for (const [width, height] of [
    [1440, 900],
    [360, 780],
  ] as const) {
    const { page, context } = await open(
      browser,
      { width, height, path: "/identified" },
      base,
    );
    check(
      (await page.getByRole("tab").count()) === 0,
      `identified, ${width}px: the dialog has no tabs`,
    );
    check(
      await page
        .getByRole("button", { name: "Attach", exact: true })
        .isVisible(),
      `identified, ${width}px: the attachments control is in the form`,
    );
    const box = await page.getByRole("dialog").boundingBox();
    check(
      !!box && box.width <= width && box.x >= 0,
      `identified, ${width}px: the dialog fits the window`,
    );
    // The dialog body scrolls: bring the control into view first.
    await page
      .getByRole("button", { name: "Attach", exact: true })
      .scrollIntoViewIfNeeded();
    const upload = await page
      .getByRole("button", { name: "Attach", exact: true })
      .boundingBox();
    // (On a phone the body scrolls: only the wide layout is checked.)
    check(
      width < 1000 ||
        (!!box &&
          !!upload &&
          upload.y >= box.y &&
          upload.y + upload.height <= box.y + box.height &&
          upload.x >= box.x &&
          upload.x + upload.width <= box.x + box.width),
      `identified, ${width}px: the attachments control is inside the dialog`,
    );
    await closeDialog(page);
    await page
      .getByRole("button", {
        name: /^(New request|Feedback and requests)/,
      })
      .click();
    await page.getByRole("menuitem", { name: /My requests/ }).click();
    await page.getByText("The pay button does nothing").waitFor();
    check(
      (await page
        .getByRole("button", { name: "Attach", exact: true })
        .count()) === 0,
      `identified, ${width}px: My requests drops the attachments control`,
    );
    await context.close();
  }

  // 5. A phone: the page is captured there too (no screen share exists), beside the upload.
  {
    const { page, context } = await open(
      browser,
      { width: 360, height: 780, userAgent: PHONE_UA },
      base,
    );
    await page.getByRole("button", { name: "Attach", exact: true }).click();
    check(
      await page.getByRole("menuitem", { name: "Upload a file" }).isVisible(),
      "Attach (upload) is offered on a phone",
    );
    await page.getByRole("menuitem", { name: "Capture this page" }).click();
    await tool(page, "Redact").waitFor();
    const phone = await spy(page);
    check(
      phone.calls.length === 0 && phone.encoded[0] === "hidden",
      "a phone captures the page without a screen share, the host hidden",
    );
    await page.getByRole("button", { name: "Cancel" }).click();
    await thumbs(page).first().waitFor();
    check(true, "the phone capture is kept as an attachment");
    await context.close();
  }

  // 6. A host <dialog> opened with showModal() (`dialog:modal`) hides the launcher; show() does not.
  {
    const context = await browser.newContext({
      viewport: { width: 1440, height: 900 },
    });
    const page = await context.newPage();
    await page.goto(`${base}/`);
    const tab = () =>
      page.evaluate(() => {
        const el = document
          .querySelector("pulsarix-widget")
          ?.shadowRoot?.querySelector<HTMLElement>("[data-launcher=tab]");
        return el ? !el.hidden : null;
      });
    await page.waitForFunction(() =>
      document
        .querySelector("pulsarix-widget")
        ?.shadowRoot?.querySelector("[data-launcher=tab]"),
    );
    check((await tab()) === true, "the launcher shows with no host modal");
    await page.evaluate(() => {
      const d = document.createElement("dialog");
      d.id = "host-dialog";
      d.textContent = "Host dialog";
      document.body.append(d);
      d.show();
    });
    await page.waitForTimeout(100);
    check(
      (await tab()) === true,
      "a host <dialog> opened with show() (not modal) keeps the launcher",
    );
    await page.evaluate(() => {
      const d = document.getElementById("host-dialog") as HTMLDialogElement;
      d.close();
      d.showModal();
    });
    await page.waitForFunction(
      () =>
        document
          .querySelector("pulsarix-widget")
          ?.shadowRoot?.querySelector<HTMLElement>("[data-launcher=tab]")
          ?.hidden === true,
    );
    check(true, "a host <dialog> opened with showModal() hides the launcher");
    await page.evaluate(() =>
      (document.getElementById("host-dialog") as HTMLDialogElement).close(),
    );
    await page.waitForFunction(
      () =>
        document
          .querySelector("pulsarix-widget")
          ?.shadowRoot?.querySelector<HTMLElement>("[data-launcher=tab]")
          ?.hidden === false,
    );
    check(true, "closing the modal <dialog> shows the launcher again");
    await context.close();
  }
} finally {
  await browser.close();
  server.stop(true);
}

if (failures.length) {
  console.error(`\n${failures.length} check(s) failed`);
  process.exit(1);
}
console.log("\nscreenshot test: all checks passed");
