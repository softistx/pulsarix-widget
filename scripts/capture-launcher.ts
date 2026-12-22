/**
 * Captures the edge-tab launcher in the host fixture, at 360 and 1440 px, light and dark:
 *   - at rest (peeking), on hover with its tooltip, with the dialog open (anonymous reporter);
 *   - the identified reporter's tab with its unread badge, and its menu;
 *   - the tab on the left edge, and after a drag.
 * It also checks the tab's size, that a drag never opens the dialog, and the keyboard move.
 */
import { mkdirSync } from "node:fs";
import { chromium } from "playwright-core";
import { closeDialog } from "./close-dialog";
import { serveFixture } from "./serve-fixture";

/**
 * The WCAG contrast of an element's text over its own fill (a translucent fill is composited over
 * `behind`). Colours resolve through a canvas, so `color-mix` and `oklch` tokens read as sRGB.
 * Runs in the page.
 */
const contrastOf = (
  el: Element | null,
  behind: string,
  fallback = "#808080",
) => {
  if (!el) return null;
  const ctx = document.createElement("canvas").getContext("2d", {
    willReadFrequently: true,
  }) as CanvasRenderingContext2D;
  const rgba = (css: string) => {
    ctx.clearRect(0, 0, 1, 1);
    ctx.fillStyle = "#000";
    ctx.fillStyle = css;
    ctx.fillRect(0, 0, 1, 1);
    const d = ctx.getImageData(0, 0, 1, 1).data;
    return [
      d[0] as number,
      d[1] as number,
      d[2] as number,
      (d[3] as number) / 255,
    ];
  };
  const cs = getComputedStyle(el);
  const fill = rgba(cs.backgroundColor);
  let back = rgba(behind);
  if (back[3] === 0) back = rgba(fallback); // a transparent `behind` falls back
  const bg = [0, 1, 2].map(
    (i) =>
      (fill[i] as number) * (fill[3] as number) +
      (back[i] as number) * (1 - (fill[3] as number)),
  );
  const fg = rgba(cs.color);
  const text = [0, 1, 2].map(
    (i) =>
      (fg[i] as number) * (fg[3] as number) + bg[i]! * (1 - (fg[3] as number)),
  );
  const lum = (c: number[]) => {
    const [r, g, b] = c.map((v) => {
      const x = (v as number) / 255;
      return x <= 0.03928 ? x / 12.92 : ((x + 0.055) / 1.055) ** 2.4;
    }) as [number, number, number];
    return 0.2126 * r + 0.7152 * g + 0.0722 * b;
  };
  const [hi, lo] = [lum(bg), lum(text)].sort((a, b) => b - a) as [
    number,
    number,
  ];
  return {
    fill: cs.backgroundColor,
    text: cs.color,
    ratio: Math.round(((hi + 0.05) / (lo + 0.05)) * 100) / 100,
  };
};

const out = process.argv[2] ?? "captures";
mkdirSync(out, { recursive: true });
const server = serveFixture(0);
const browser = await chromium.launch();
let failed = false;
const check = (ok: boolean, what: string) => {
  console.log(`${ok ? "ok  " : "FAIL"} ${what}`);
  if (!ok) failed = true;
};

try {
  for (const [width, height] of [
    [360, 780],
    [1440, 900],
  ] as const) {
    for (const scheme of ["light", "dark"] as const) {
      /** `unread` overrides the count the stub reports, to show a long badge. */
      const visit = async (path: string, unread?: number) => {
        const page = await (
          await browser.newContext({
            viewport: { width, height },
            colorScheme: scheme,
            hasTouch: false,
          })
        ).newPage();
        if (unread !== undefined)
          await page.route("**/public/graphql", async (route) => {
            const response = await route.fetch();
            const body = await response.json();
            if (body?.data?.myRequests) body.data.myRequests.unread = unread;
            await route.fulfill({ response, json: body });
          });
        await page.goto(`http://localhost:${server.port}${path}`);
        await page.waitForFunction(() =>
          document
            .querySelector("pulsarix-widget")
            ?.shadowRoot?.querySelector("[data-launcher=tab]"),
        );
        await page.evaluate(
          (s) =>
            document.querySelector("pulsarix-widget")?.setAttribute("theme", s),
          scheme,
        );
        await page.waitForTimeout(300);
        return page;
      };
      const shoot = (page: Awaited<ReturnType<typeof visit>>, name: string) =>
        page.screenshot({ path: `${out}/${name}-${width}-${scheme}.png` });
      const tab = (page: Awaited<ReturnType<typeof visit>>) =>
        page.getByRole("button", {
          name: /^(New request|Feedback and requests)/,
        });
      const inShadow = <T>(
        page: Awaited<ReturnType<typeof visit>>,
        fn: (root: ShadowRoot) => T,
      ) =>
        page.evaluate(
          `(() => { const contrastOf = ${contrastOf.toString()}; return (${fn.toString()})(document.querySelector("pulsarix-widget").shadowRoot); })()`,
        ) as Promise<T>;

      // Anonymous: rest, hover with the tooltip, the dialog open.
      let page = await visit("/");
      const box = await tab(page).boundingBox();
      // Wide: 50 px wide, 6 px off screen at rest, 44 x 44 visible. Phone (<= 600 px): 24 x 44, no peek.
      const wide = width > 600;
      const tabW = wide ? 44 : 24;
      const visible = box
        ? Math.min(box.x + box.width, width) - Math.max(box.x, 0)
        : 0;
      check(
        !!box &&
          Math.round(box.width) === tabW + (wide ? 6 : 0) &&
          Math.round(visible) === tabW &&
          Math.round(box.height) === 44,
        `the tab shows ${tabW} x 44 of ${box?.width} x ${box?.height} at ${width} px (${visible} visible)`,
      );
      await page.mouse.move(2, 2);
      await shoot(page, "rest");
      await tab(page).hover();
      await page.waitForTimeout(600);
      await shoot(page, "hover");
      // Keyboard focus on the right-docked tab: the two-tone ring and the key hint.
      await page.mouse.move(2, 2);
      await page.keyboard.press("Shift");
      await tab(page).focus();
      await page.waitForTimeout(600);
      await shoot(page, "focus");
      await page.evaluate(() =>
        (document.activeElement as HTMLElement | null)?.blur(),
      );
      // A drag moves it and never opens the dialog.
      const before = await tab(page).boundingBox();
      if (before) {
        await page.mouse.move(before.x + 20, before.y + 20);
        await page.mouse.down();
        await page.mouse.move(before.x + 20, before.y - 120, { steps: 8 });
        await page.mouse.up();
      }
      const after = await tab(page).boundingBox();
      check(
        !!before && !!after && after.y < before.y - 100,
        "dragging moves the tab up",
      );
      check(
        (await page.getByRole("dialog").count()) === 0,
        "a drag does not open the dialog",
      );
      await tab(page).focus();
      await page.keyboard.press("Alt+ArrowDown");
      const keyed = await tab(page).boundingBox();
      check(
        !!after && !!keyed && keyed.y > after.y,
        "Alt+ArrowDown moves the tab down",
      );
      await page.reload();
      await page.waitForFunction(() =>
        document
          .querySelector("pulsarix-widget")
          ?.shadowRoot?.querySelector("[data-launcher=tab]"),
      );
      const restored = await tab(page).boundingBox();
      check(
        !!keyed && !!restored && Math.abs(restored.y - keyed.y) < 1,
        "the position is restored after a reload",
      );
      await page.evaluate(() => localStorage.clear());
      await page.reload();
      await page.waitForFunction(() =>
        document
          .querySelector("pulsarix-widget")
          ?.shadowRoot?.querySelector("[data-launcher=tab]"),
      );
      await page.evaluate(
        (s) =>
          document.querySelector("pulsarix-widget")?.setAttribute("theme", s),
        scheme,
      );
      // A mouse press (pointerdown is cancelled for the drag) still leaves focus on the tab.
      const pressBox = await tab(page).boundingBox();
      if (pressBox) {
        await page.mouse.move(
          pressBox.x + pressBox.width / 2,
          pressBox.y + pressBox.height / 2,
        );
        await page.mouse.down();
        const pressed = await page.evaluate(
          () =>
            document
              .querySelector("pulsarix-widget")
              ?.shadowRoot?.activeElement?.getAttribute("aria-label") ?? null,
        );
        await page.mouse.up();
        check(
          !!pressed?.startsWith("New request"),
          "a mouse press leaves focus on the tab",
        );
        await page.getByRole("dialog").waitFor();
        await closeDialog(page);
      }
      await tab(page).click();
      await page.getByRole("dialog").waitFor();
      await page.waitForTimeout(500);
      await shoot(page, "dock");
      await closeDialog(page);
      const focused = await page.evaluate(
        () =>
          document
            .querySelector("pulsarix-widget")
            ?.shadowRoot?.activeElement?.getAttribute("aria-label") ?? null,
      );
      check(
        !!focused?.startsWith("New request"),
        "Escape returns focus to the tab",
      );
      await page.close();

      // Identified: the unread badge, the menu; and the left edge.
      page = await visit("/identified");
      await page
        .getByRole("button", { name: /Feedback and requests, 3/ })
        .waitFor();
      await page.mouse.move(2, 2);
      await shoot(page, "identified");
      // The library draws the bubble's ring; the open menu hides the bubble, so it is read here.
      const ring = await inShadow(page, (root) => {
        const bubble = root.querySelector(
          '[data-slot="count-badge"] > [aria-hidden="true"]',
        );
        return bubble ? getComputedStyle(bubble).boxShadow : "";
      });
      check(
        / 0px 0px 0px 2px/.test(ring),
        `the count bubble has its 2 px ring in ${scheme}`,
      );
      await tab(page).click();
      await page.getByRole("menuitem", { name: /My requests/ }).waitFor();
      await page.waitForTimeout(300);
      await shoot(page, "menu");
      // What the library draws: the menu's badge and the duotone layer of its icons.
      const probe = await inShadow(page, (root) => {
        const icon = root.querySelector('svg[data-slot="icon"]');
        return {
          menuBadge: contrastOf(
            root.querySelector('[role="menuitem"] [data-slot="badge"]'),
            getComputedStyle(root.querySelector('[role="menuitem"]') as Element)
              .backgroundColor,
          ),
          secondary: icon
            ? getComputedStyle(icon).getPropertyValue("--fa-secondary-opacity")
            : null,
        };
      });
      console.log("probe", scheme, width, JSON.stringify(probe));
      check(
        !!probe.menuBadge && probe.menuBadge.ratio >= 4.5,
        `the menu badge text is at least 4.5:1 on its fill (${probe.menuBadge?.ratio}) in ${scheme}`,
      );
      // Keyboard focus on a menu row (opened with Enter, first row focused).
      await page.keyboard.press("Escape");
      await page.waitForTimeout(300);
      await page.keyboard.press("Shift");
      await tab(page).focus();
      await page.keyboard.press("Enter");
      await page.getByRole("menuitem", { name: /My requests/ }).waitFor();
      await page.keyboard.press("ArrowDown");
      await page.waitForTimeout(300);
      await shoot(page, "menurow");
      await page.evaluate(() =>
        document
          .querySelector("pulsarix-widget")
          ?.setAttribute("launcher-side", "left"),
      );
      await page.keyboard.press("Escape");
      await page.waitForTimeout(500);
      await page.mouse.move(width - 2, height - 2);
      await shoot(page, "left");
      await page.close();

      // A two-digit and a 99+ count: the bubble stays legible, inside the viewport, and overhangs
      // on the content side of the tab (the phone tab is only 24 px wide).
      for (const [count, label, shown] of [
        [12, "badge-12", "12"],
        [150, "badge-99plus", "99+"],
      ] as const) {
        page = await visit("/identified", count);
        await page
          .getByRole("button", {
            name: new RegExp(`Feedback and requests, ${count}`),
          })
          .waitFor();
        await page.mouse.move(width / 2, 2);
        await page.waitForTimeout(300);
        await shoot(page, label);
        const geometry = await inShadow(page, (root) => {
          const rect = (el: Element | null) => {
            const r = el?.getBoundingClientRect();
            return r
              ? {
                  x: r.x,
                  y: r.y,
                  w: r.width,
                  h: r.height,
                  text: el?.textContent,
                }
              : null;
          };
          const bubble = root.querySelector(
            '[data-slot="count-badge"] > [aria-hidden="true"]',
          );
          return {
            bubble: rect(bubble),
            tab: rect(root.querySelector(".pulsarix-tab-button")),
            font: bubble ? getComputedStyle(bubble).fontSize : null,
            contrast: contrastOf(bubble, "#808080"),
          };
        });
        const b = geometry.bubble;
        const t = geometry.tab;
        console.log("badge", count, width, JSON.stringify(geometry));
        check(
          !!b && b.text === shown && b.w >= 16 && b.h >= 16,
          `the ${count} badge reads "${shown}" and is at least 16 px at ${width} px`,
        );
        check(
          !!b && b.x >= 0 && b.x + b.w <= width && b.y >= 0,
          `the ${count} badge is inside the viewport at ${width} px`,
        );
        // The phone tab is 24 px wide: there the bubble must overhang it on the content side.
        check(
          width > 600 || (!!b && !!t && b.x < t.x),
          `the ${count} badge overhangs the tab on the content side at ${width} px`,
        );
        check(
          !!b && b.h >= 16 && b.w >= b.h && geometry.font === "11px",
          `the ${count} badge is 11 px and at least as wide as high at ${width} px`,
        );
        console.log(
          "badge contrast",
          count,
          scheme,
          width,
          JSON.stringify(geometry.contrast),
        );
        check(
          !!geometry.contrast && geometry.contrast.ratio >= 4.5,
          `the ${count} badge text is at least 4.5:1 on its fill (${geometry.contrast?.ratio}) in ${scheme}`,
        );
        const name = await tab(page).getAttribute("aria-label");
        check(
          !!name?.includes(String(count)),
          `the tab's accessible name carries the count: "${name}"`,
        );
        await page.close();
      }

      // The tab on a dark host page, with the light and the dark widget (the same scheme loop).
      page = await visit("/dark");
      await page.mouse.move(2, 2);
      await shoot(page, "darkhost");
      await page.keyboard.press("Shift");
      await tab(page).focus();
      await page.waitForTimeout(600);
      await shoot(page, "darkhost-focus");
      await page.close();
      page = await visit("/dark-identified");
      await page.mouse.move(2, 2);
      await shoot(page, "darkhost-identified");
      await page.close();
    }
  }
} finally {
  await browser.close();
  server.stop(true);
}
process.exit(failed ? 1 : 0);
