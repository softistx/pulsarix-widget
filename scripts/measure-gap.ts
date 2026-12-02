import { chromium } from "playwright-core";
import { serveFixture } from "./serve-fixture";

const server = serveFixture(0);
const browser = await chromium.launch();
const page = await (
  await browser.newContext({ viewport: { width: 1440, height: 900 } })
).newPage();
await page.goto(`http://localhost:${server.port}/`);
await page.waitForFunction(() =>
  document
    .querySelector("pulsarix-widget")
    ?.shadowRoot?.querySelector("button"),
);
await page
  .getByRole("button", { name: /^(New request|Feedback and requests)/ })
  .click();
await page.getByRole("dialog").waitFor();
await page.waitForTimeout(500);
const rows = await page.evaluate(() => {
  const root = document.querySelector("pulsarix-widget")!.shadowRoot!;
  const hint = [...root.querySelectorAll("p")].find((p) =>
    /Up to 3 files/.test(p.textContent ?? ""),
  )!;
  const cancel = [...root.querySelectorAll("button")].find(
    (b) => b.textContent?.trim() === "Cancel",
  )!;
  const out: unknown[] = [];
  let el: Element | null = hint;
  const chain: Element[] = [];
  while (el && el !== root.querySelector("[role=dialog]")) {
    chain.push(el);
    el = el.parentElement;
  }
  const dlg = root.querySelector("[role=dialog]")!;
  chain.push(dlg);
  const desc = (e: Element) => {
    const r = e.getBoundingClientRect();
    const c = getComputedStyle(e);
    return {
      tag: e.tagName + "." + String(e.className).slice(0, 60),
      top: Math.round(r.top),
      bottom: Math.round(r.bottom),
      mt: c.marginTop,
      mb: c.marginBottom,
      pt: c.paddingTop,
      pb: c.paddingBottom,
      gap: c.rowGap,
      disp: c.display,
    };
  };
  for (const e of chain) out.push(desc(e));
  out.push("--- grid kids");
  const g = hint.parentElement!.parentElement!;
  for (const k of g.children)
    out.push(
      k.tagName +
        "." +
        String(k.className).slice(0, 40) +
        " h=" +
        k.getBoundingClientRect().height +
        " html=" +
        k.innerHTML.slice(0, 80),
    );
  out.push("--- dialog children");
  for (const e of dlg.children) {
    out.push(desc(e));
    for (const k of e.children) out.push("   " + JSON.stringify(desc(k)));
  }
  out.push(
    "cancel " +
      JSON.stringify(desc(cancel)) +
      " hint bottom " +
      hint.getBoundingClientRect().bottom,
  );
  return out;
});
for (const r of rows)
  console.log(typeof r === "string" ? r : JSON.stringify(r));
await browser.close();
server.stop?.();
process.exit(0);
