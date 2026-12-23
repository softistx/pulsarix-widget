import { afterEach, describe, expect, spyOn, test } from "bun:test";
import type { PulsarixWidgetElement } from "./element";
import { mount, type WidgetHandle } from "./mount";

let handle: WidgetHandle | null = null;
afterEach(() => {
  handle?.destroy();
  handle = null;
  document.head.innerHTML = "";
});

const settle = () => new Promise((resolve) => setTimeout(resolve, 0));

describe("mount", () => {
  test("adds one element with an open shadow root and emits ready", async () => {
    handle = mount({ projectKey: "pk_live_abc", apiBase: "https://p.test" });
    const ready: Event[] = [];
    handle.on("pulsarix:ready", (e) => ready.push(e));
    await settle();
    expect(document.querySelectorAll("pulsarix-widget").length).toBe(1);
    expect(handle.element.shadowRoot).not.toBeNull();
    expect(ready.length).toBe(1);
  });

  test("identify keeps the token out of the DOM; a malformed token reads as none; data-identity still works", () => {
    handle = mount({ projectKey: "pk_live_abc", identity: "a.b" });
    expect(handle.element.hasAttribute("identity")).toBe(false);
    expect(handle.element.config.identity).toBe("a.b");
    handle.identify("c.d");
    expect(handle.element.hasAttribute("identity")).toBe(false);
    expect(handle.element.config.identity).toBe("c.d");
    handle.identify("not a token");
    expect(handle.element.config.identity).toBeNull();
    handle.identify(null);
    expect(handle.element.config.identity).toBeNull();
    handle.element.setAttribute("identity", "e.f");
    expect(handle.element.config.identity).toBe("e.f");
    handle.identify(null);
    expect(handle.element.hasAttribute("identity")).toBe(false);
  });

  test("a second mount returns the first handle and adds no element", () => {
    const warn = spyOn(console, "warn").mockImplementation(() => {});
    handle = mount({ projectKey: "pk_live_abc" });
    const second = mount({ projectKey: "pk_live_other" });
    expect(second).toBe(handle);
    expect(document.querySelectorAll("pulsarix-widget").length).toBe(1);
    expect(warn).toHaveBeenCalledTimes(1);
    warn.mockRestore();
  });

  test("mounts again after destroy", () => {
    handle = mount({ projectKey: "pk_live_abc" });
    const first = handle;
    handle.destroy();
    handle = mount({ projectKey: "pk_live_abc" });
    expect(handle).not.toBe(first);
    expect(document.querySelectorAll("pulsarix-widget").length).toBe(1);
  });

  test("a missing project key reports a config error", async () => {
    handle = mount({ projectKey: "" });
    const codes: string[] = [];
    handle.on("pulsarix:error", (e) => codes.push(e.detail.code));
    await settle();
    expect(codes).toEqual(["config"]);
  });

  test("open and close emit their events once", async () => {
    handle = mount({ projectKey: "pk_live_abc", launcher: false });
    const seen: string[] = [];
    handle.on("pulsarix:open", () => seen.push("open"));
    handle.on("pulsarix:close", () => seen.push("close"));
    handle.open();
    handle.open();
    handle.close();
    expect(seen).toEqual(["open", "close"]);
    expect(handle.element.isOpen).toBe(false);
  });

  test("the off function stops a listener", () => {
    handle = mount({ projectKey: "pk_live_abc", launcher: false });
    const seen: string[] = [];
    const off = handle.on("pulsarix:open", () => seen.push("open"));
    off();
    handle.open();
    expect(seen).toEqual([]);
  });

  test("removal cleans up: adopted sheets released, state reset", async () => {
    handle = mount({ projectKey: "pk_live_abc" });
    await settle();
    const shadow = handle.element.shadowRoot as ShadowRoot;
    handle.open();
    handle.destroy();
    expect(document.querySelectorAll("pulsarix-widget").length).toBe(0);
    expect(handle.element.isOpen).toBe(false);
    expect(shadow.adoptedStyleSheets?.length ?? 0).toBe(0);
  });

  test("pulsarix:error is a composed CustomEvent carrying { code }", async () => {
    handle = mount({ projectKey: "" });
    const events: CustomEvent[] = [];
    handle.element.addEventListener("pulsarix:error", (e) =>
      events.push(e as CustomEvent),
    );
    await settle();
    expect(events).toHaveLength(1);
    expect(events[0]).toBeInstanceOf(CustomEvent);
    expect(events[0]?.composed).toBe(true);
    expect(events[0]?.detail).toEqual({ code: "config" });
  });

  test("open and close events are composed and carry a detail object", () => {
    handle = mount({ projectKey: "pk_live_abc", launcher: false });
    const events: CustomEvent[] = [];
    for (const name of ["pulsarix:open", "pulsarix:close"] as const)
      handle.element.addEventListener(name, (e) =>
        events.push(e as CustomEvent),
      );
    handle.open();
    handle.close();
    expect(events.map((e) => e.type)).toEqual([
      "pulsarix:open",
      "pulsarix:close",
    ]);
    for (const event of events) {
      expect(event.composed).toBe(true);
      expect(event.detail).toEqual({});
    }
  });

  test("prefill, metadata and privacyUrl reach the element's config", () => {
    handle = mount({
      projectKey: "pk_live_abc",
      launcher: false,
      privacyUrl: "https://acme.test/privacy",
      prefill: { email: "ada@example.com", title: "Hello" },
      metadata: { plan: "pro", seats: 3 },
    });
    expect(handle.element.config).toMatchObject({
      privacyUrl: "https://acme.test/privacy",
      prefill: { email: "ada@example.com", title: "Hello" },
      metadata: [
        { key: "plan", value: "pro" },
        { key: "seats", value: "3" },
      ],
    });
  });
  test("fields reach the config, and setFields replaces or clears them", () => {
    handle = mount({
      projectKey: "pk_live_abc",
      launcher: false,
      fields: { plan: "pro", seats: 3 },
    });
    expect(handle.element.config.fields).toEqual({ plan: "pro", seats: 3 });
    handle.setFields({ plan: ["a"] });
    expect(handle.element.config.fields).toEqual({ plan: ["a"] });
    handle.setFields(null);
    expect(handle.element.config.fields).toEqual({});
    expect(handle.element.hasAttribute("fields")).toBe(false);
  });
});

describe("the launcher options", () => {
  const box = () =>
    handle?.element.shadowRoot?.querySelector<HTMLElement>("[data-launcher]") ??
    null;

  test("the launcher option's side and offset reach the element and the tab", async () => {
    handle = mount({
      projectKey: "pk_live_abc",
      launcher: { side: "left", offset: 0.25 },
    });
    expect(handle.element.config.launcher).toEqual({
      side: "left",
      offset: 0.25,
    });
    await settle();
    expect(box()?.dataset.side).toBe("left");
  });

  test("without the option the tab is on the right, halfway down", async () => {
    handle = mount({ projectKey: "pk_live_abc" });
    expect(handle.element.config.launcher).toEqual({
      side: "right",
      offset: 0.72,
    });
    await settle();
    expect(box()?.dataset.side).toBe("right");
    expect(handle.element.hasAttribute("style")).toBe(false);
  });

  test("a bad side or offset falls back to the defaults", () => {
    handle = mount({
      projectKey: "pk_live_abc",
      launcher: { side: "top" as "left", offset: Number.NaN },
    });
    expect(handle.element.config.launcher).toEqual({
      side: "right",
      offset: 0.72,
    });
  });

  test("the launcher option reaches the element (every mode is the tab); false keeps its old meaning", async () => {
    handle = mount({ projectKey: "pk_live_abc", launcher: "icon" });
    expect(handle.element.config.launcherMode).toBe("icon");
    await settle();
    expect(box()?.dataset.launcher).toBe("tab");
    handle.destroy();
    handle = mount({ projectKey: "pk_live_abc", launcher: false });
    await settle();
    expect(box()).toBeNull();
  });

  test("setLauncherVisible hides and shows the launcher only", async () => {
    handle = mount({ projectKey: "pk_live_abc", apiBase: "https://p.test" });
    await settle();
    expect(box()?.hidden).toBe(false);
    handle.setLauncherVisible(false);
    await settle();
    expect(box()?.hidden).toBe(true);
    handle.open();
    await settle();
    expect(handle.element.isOpen).toBe(true);
    expect(box()?.hidden).toBe(true);
    handle.close();
    handle.setLauncherVisible(true);
    await settle();
    expect(box()?.hidden).toBe(false);
  });

  describe("holdLauncher", () => {
    const hidden = () => box()?.hidden;

    test("hides the launcher until released, then shows it", async () => {
      handle = mount({ projectKey: "pk_live_abc", apiBase: "https://p.test" });
      await settle();
      const release = handle.holdLauncher();
      await settle();
      expect(hidden()).toBe(true);
      release();
      await settle();
      expect(hidden()).toBe(false);
    });

    test("nested holds keep it hidden until the last one is released", async () => {
      handle = mount({ projectKey: "pk_live_abc", apiBase: "https://p.test" });
      const a = handle.holdLauncher();
      const b = handle.holdLauncher();
      await settle();
      a();
      await settle();
      expect(hidden()).toBe(true);
      b();
      await settle();
      expect(hidden()).toBe(false);
    });

    test("a double release counts once", async () => {
      handle = mount({ projectKey: "pk_live_abc", apiBase: "https://p.test" });
      const a = handle.holdLauncher();
      const b = handle.holdLauncher();
      a();
      a();
      await settle();
      expect(hidden()).toBe(true);
      b();
      await settle();
      expect(hidden()).toBe(false);
    });

    test("combines with setLauncherVisible: visible only when neither hides it", async () => {
      handle = mount({ projectKey: "pk_live_abc", apiBase: "https://p.test" });
      handle.setLauncherVisible(false);
      const release = handle.holdLauncher();
      await settle();
      release();
      await settle();
      expect(hidden()).toBe(true);
      handle.setLauncherVisible(true);
      await settle();
      expect(hidden()).toBe(false);
      const again = handle.holdLauncher();
      handle.setLauncherVisible(true);
      await settle();
      expect(hidden()).toBe(true);
      again();
      await settle();
      expect(hidden()).toBe(false);
    });

    test("never closes an open dialog", async () => {
      handle = mount({ projectKey: "pk_live_abc", apiBase: "https://p.test" });
      handle.open();
      handle.holdLauncher();
      await settle();
      expect(handle.element.isOpen).toBe(true);
      expect(hidden()).toBe(true);
    });
  });
});

describe("the pageUrl option on the element", () => {
  test("the page-url attribute, whatever its value, sends none", () => {
    const element = document.createElement(
      "pulsarix-widget",
    ) as PulsarixWidgetElement;
    expect(element.pageUrl).toBeUndefined();
    element.setAttribute("page-url", "true");
    expect(element.pageUrl).toBe(false);
  });

  test("mount() sets it on the element before it is in the page", () => {
    const template = () => "https://app.test/x";
    handle = mount({ projectKey: "pk_live_abc", pageUrl: template });
    expect(handle.element.pageUrl).toBe(template);
    expect(handle.element.hasAttribute("page-url")).toBe(false);
  });

  test("a second mount still applies it: it only says what not to send", () => {
    const warn = spyOn(console, "warn").mockImplementation(() => {});
    handle = mount({ projectKey: "pk_live_abc" });
    mount({ projectKey: "pk_live_abc", pageUrl: false });
    expect(handle.element.pageUrl).toBe(false);
    warn.mockRestore();
  });

  test("a property written before the element is defined survives its upgrade", () => {
    class Late extends (customElements.get(
      "pulsarix-widget",
    ) as CustomElementConstructor) {}
    const element = document.createElement("pulsarix-widget-late");
    Object.assign(element, { pageUrl: false });
    document.body.append(element);
    customElements.define("pulsarix-widget-late", Late);
    customElements.upgrade(element);
    expect(Object.hasOwn(element, "pageUrl")).toBe(false);
    expect((element as PulsarixWidgetElement).pageUrl).toBe(false);
    element.remove();
  });
});
