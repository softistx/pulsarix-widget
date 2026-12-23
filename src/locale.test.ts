/** Any BCP 47 tag: English shows at once, another language's texts arrive from the API. */

import { afterEach, describe, expect, mock, test } from "bun:test";
import { waitFor } from "@testing-library/react";
import { bundledLanguage, localeTagOf } from "./config";
import { mount, type WidgetHandle } from "./mount";

let handle: WidgetHandle | null = null;
const realFetch = globalThis.fetch;
let asked: string[] = [];
let projects = 0;

afterEach(() => {
  handle?.destroy();
  handle = null;
  globalThis.fetch = realFetch;
  document.head.innerHTML = "";
});

/** `answer` gives the entries of a language, or throws to fail the call. */
function serve(answer: (language: string) => Promise<object>) {
  asked = [];
  globalThis.fetch = mock(async (_url: string, init: RequestInit) => {
    const body = JSON.parse(String(init.body)) as {
      id: string;
      variables: { language?: string };
    };
    if (body.id !== "widgetTexts")
      return Response.json({ data: { widgetForm: null } });
    const language = String(body.variables.language);
    asked.push(language);
    const entries = await answer(language);
    return Response.json({
      data: { widgetTexts: { language, version: "1", entries } },
    });
  }) as unknown as typeof fetch;
}

/** A project key of its own per test: the texts are cached by language and key. */
function open(locale: string) {
  projects += 1;
  handle = mount({
    apiBase: "https://pulsarix.test",
    projectKey: `pk_locale_${projects}`,
    locale,
  });
  handle.open();
  return handle;
}

const rootOf = (h: WidgetHandle) =>
  h.element.shadowRoot?.querySelector(".pulsarix-root");
const text = () => (handle ? (rootOf(handle)?.textContent ?? "") : "");
const settle = () => new Promise((resolve) => setTimeout(resolve, 30));

describe("tags", () => {
  test("are canonicalised, and anything else is no tag", () => {
    expect(localeTagOf("pt-br")).toBe("pt-BR");
    expect(localeTagOf("FR")).toBe("fr");
    expect(localeTagOf("not a tag")).toBeNull();
    expect(localeTagOf("")).toBeNull();
    expect(localeTagOf(null)).toBeNull();
  });

  test("a region of a bundled language takes its texts", () => {
    expect(bundledLanguage("fr-CA")).toBe("fr");
    expect(bundledLanguage("en-GB")).toBe("en");
    expect(bundledLanguage("pt-BR")).toBeNull();
  });
});

describe("a language from the API", () => {
  test("is laid over English when it arrives", async () => {
    let release = () => {};
    const held = new Promise<void>((resolve) => {
      release = resolve;
    });
    serve(async () => {
      await held;
      return { title: "Neue Anfrage" };
    });
    const h = open("de");
    await waitFor(() => expect(text()).toContain("New request"));
    expect(rootOf(h)?.getAttribute("lang")).toBe("de");
    release();
    await waitFor(() => expect(text()).toContain("Neue Anfrage"));
    expect(asked).toEqual(["de"]);
  });

  test.each(["fr-CA", "en-GB"])("is not asked for %s", async (locale) => {
    serve(async () => ({}));
    const h = open(locale);
    await settle();
    expect(asked).toEqual([]);
    expect(rootOf(h)?.getAttribute("lang")).toBe(locale);
    expect(text()).toContain(
      locale === "fr-CA" ? "Nouvelle demande" : "New request",
    );
  });

  test("is ignored when the locale changed meanwhile", async () => {
    let release = () => {};
    const held = new Promise<void>((resolve) => {
      release = resolve;
    });
    serve(async () => {
      await held;
      return { title: "Neue Anfrage" };
    });
    const h = open("de");
    await waitFor(() => expect(asked).toEqual(["de"]));
    h.setLocale("fr");
    release();
    await settle();
    expect(text()).toContain("Nouvelle demande");
    expect(text()).not.toContain("Neue Anfrage");
  });

  test("keeps English when the call fails, and shows no error", async () => {
    serve(async () => {
      throw new Error("down");
    });
    open("es");
    await waitFor(() => expect(asked).toEqual(["es"]));
    await settle();
    expect(text()).toContain("New request");
    const alerts =
      handle?.element.shadowRoot?.querySelectorAll('[role="alert"]');
    expect([...(alerts ?? [])].map((a) => a.textContent).join("")).toBe("");
  });
});
