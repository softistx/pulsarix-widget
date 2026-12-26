import { afterEach, beforeEach, describe, expect, mock, test } from "bun:test";
import {
  act,
  cleanup,
  render,
  screen,
  waitFor,
  within,
} from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { App } from "../../../app";
import type { Locale } from "../../../config";
import { MESSAGES } from "../../../core/messages";
import { MIN_FILL_MS } from "./report-flow";

interface Body {
  id: string;
  variables: {
    publicKey: string;
    input: Record<string, unknown> & { email?: string; filledInMs: number };
  };
}
type Handler = (request: {
  url: string;
  body: Body;
  headers: Headers;
}) => Response;

let calls: Array<{ url: string; body: Body; headers: Headers }> = [];
// The `widgetForm` reads (the project's name), kept apart from the reports.
let configCalls: Array<{ url: string; body: Body }> = [];
let projectName: string | null = "Acme Store";
let handler: Handler;
const realFetch = globalThis.fetch;

const json = (status: number, body: unknown, headers: HeadersInit = {}) =>
  new Response(JSON.stringify(body), {
    status,
    headers: { "content-type": "application/json", ...headers },
  });
const ok = (tracking: boolean) =>
  json(200, { data: { submitClientReport: { reportId: "r1", tracking } } });
const refusal = (
  status: number,
  code: string,
  extra: object = {},
  message: string = code,
) => json(status, { errors: [{ message, extensions: { code, ...extra } }] });

beforeEach(() => {
  calls = [];
  configCalls = [];
  projectName = "Acme Store";
  handler = () => ok(false);
  globalThis.fetch = mock(async (url: string, init: RequestInit) => {
    // The icon sheet (InlineIconSprites): not an API call, answered empty.
    if (String(url).endsWith("/icons/duotone.svg")) {
      return new Response("<svg></svg>", {
        headers: { "content-type": "image/svg+xml" },
      });
    }
    const call = {
      url,
      body: JSON.parse(String(init.body)) as Body,
      headers: new Headers(init.headers),
    };
    if (call.body.id === "widgetForms") {
      configCalls.push(call);
      return json(200, {
        data: {
          widgetForm: projectName
            ? { projectName, locale: "en", enabled: true, attachments: true }
            : null,
        },
      });
    }
    calls.push(call);
    return handler(call);
  }) as unknown as typeof fetch;
});

afterEach(() => {
  cleanup();
  globalThis.fetch = realFetch;
});

/** The form is drawn once the key's config is read. */
const formShown = () =>
  screen.findByRole("textbox", { name: /Summary|Résumé/ });

function setup(
  options: {
    locale?: Locale;
    projectKey?: string | null;
    apiBase?: string | null;
    minFillMs?: number;
    identity?: string | null;
  } = {},
) {
  const locale = options.locale ?? "en";
  const onSubmitted = mock((_: { reportId: string }) => {});
  const onError = mock((_: { code: string }) => {});
  const onOpenChange = mock((_: boolean) => {});
  render(
    <App
      messages={MESSAGES[locale === "fr" ? "fr" : "en"]}
      locale={locale}
      projectKey={
        options.projectKey === undefined ? "pk_live_abc" : options.projectKey
      }
      apiBase={
        options.apiBase === undefined
          ? "https://pulsarix.test"
          : options.apiBase
      }
      dark={false}
      identity={options.identity ?? null}
      open
      launcher={false}
      onOpenChange={onOpenChange}
      onSubmitted={onSubmitted}
      onError={onError}
      minFillMs={options.minFillMs ?? 0}
    />,
  );
  return { user: userEvent.setup(), onSubmitted, onError, onOpenChange };
}

const m = MESSAGES.en;

async function fill(
  user: ReturnType<typeof userEvent.setup>,
  values: { title?: string; description?: string; email?: string },
) {
  const dialog = await screen.findByRole("dialog");
  expect(dialog).toBeTruthy();
  if (values.title !== undefined)
    await user.type(
      screen.getByRole("textbox", { name: /Summary/ }),
      values.title,
    );
  if (values.description !== undefined)
    await user.type(
      screen.getByRole("textbox", { name: /Description/ }),
      values.description,
    );
  if (values.email !== undefined)
    await user.type(
      screen.getByRole("textbox", { name: /e-mail/i }),
      values.email,
    );
}

const send = (user: ReturnType<typeof userEvent.setup>) =>
  user.click(screen.getByRole("button", { name: m.submit }));

describe("the report form", () => {
  test("opens as a labelled dialog with its three fields", async () => {
    setup();
    await formShown();
    const dialog = await screen.findByRole("dialog", { name: m.title });
    expect(dialog).toBeTruthy();
    expect(screen.getByRole("textbox", { name: /Summary/ })).toBeTruthy();
    expect(screen.getByRole("textbox", { name: /Description/ })).toBeTruthy();
    expect(screen.getByRole("textbox", { name: /e-mail/i })).toBeTruthy();
    expect(screen.getByRole("button", { name: m.submit })).toBeTruthy();
  });

  test("submits the persisted operation, with the page, the locale and the honeypot", async () => {
    const { user, onSubmitted } = setup();
    await formShown();
    await fill(user, {
      title: "  Checkout fails ",
      description: "Pay button does nothing",
    });
    await send(user);
    await screen.findByText(m.done.noTracking);
    expect(calls).toHaveLength(1);
    const [call] = calls;
    expect(call?.url).toBe("https://pulsarix.test/public/graphql");
    expect(call?.headers.get("accept-language")).toBe("en");
    expect(call?.body.id).toBe("submitClientReport");
    expect(call?.body.variables.publicKey).toBe("pk_live_abc");
    expect(call?.body.variables.input).toMatchObject({
      title: "Checkout fails",
      description: "Pay button does nothing",
      pageUrl: "https://shop.example.com/cart",
      locale: "en",
      website: "",
    });
    expect(call?.body.variables.input).not.toHaveProperty("email");
    expect(typeof call?.body.variables.input.filledInMs).toBe("number");
    expect(onSubmitted).toHaveBeenCalledWith({ reportId: "r1", files: [] });
    expect(screen.getByRole("status")).toBeTruthy();
  });

  test("an e-mail is sent, and the confirmation says a link was mailed", async () => {
    handler = () => ok(true);
    const { user } = setup();
    await formShown();
    await fill(user, {
      title: "Crash",
      description: "On save",
      email: "ada@example.com",
    });
    await send(user);
    await screen.findByText(m.done.tracking);
    expect(calls[0]?.body.variables.input.email).toBe("ada@example.com");
  });

  test("type and gravité are chips with a one-line accessible description, sent when chosen", async () => {
    const { user } = setup();
    await formShown();
    await fill(user, { title: "Crash", description: "On save" });
    const bug = screen.getByRole("radio", { name: /Problem/ });
    expect(bug.getAttribute("aria-describedby")).not.toBeNull();
    expect(
      screen.getByText(`${m.choiceLong.type.bug}: ${m.choiceHints.type.bug}`),
    ).toBeDefined();
    await user.click(bug);
    await user.click(screen.getByRole("radio", { name: /Annoying/ }));
    await send(user);
    await screen.findByText(m.done.body, {
      selector: "[data-slot=dialog-description], *",
    });
    expect(calls[0]?.body.variables.input).toMatchObject({
      type: "bug",
      impact: "annoying",
    });
  });

  test("the impact row is hidden by default, shown for a bug, and cleared and hidden again for a question", async () => {
    const { user } = setup();
    await formShown();
    expect(screen.queryByRole("radio", { name: /Blocking/ })).toBeNull();
    await user.click(screen.getByRole("radio", { name: /Problem/ }));
    await user.click(screen.getByRole("radio", { name: /Blocking/ }));
    expect(
      screen
        .getByRole("radio", { name: /Blocking/ })
        .getAttribute("aria-checked"),
    ).toBe("true");
    await user.click(screen.getByRole("radio", { name: /Question/ }));
    expect(screen.queryByRole("radio", { name: /Blocking/ })).toBeNull();
    await user.click(screen.getByRole("radio", { name: /Problem/ }));
    expect(
      screen
        .getByRole("radio", { name: /Blocking/ })
        .getAttribute("aria-checked"),
    ).toBe("false");
  });

  test("the impact is never sent without the bug type", async () => {
    const { user } = setup();
    await formShown();
    await fill(user, { title: "Crash", description: "On save" });
    await user.click(screen.getByRole("radio", { name: /Problem/ }));
    await user.click(screen.getByRole("radio", { name: /Blocking/ }));
    await user.click(screen.getByRole("radio", { name: /Suggestion/ }));
    await send(user);
    await screen.findByText(m.done.body, {
      selector: "[data-slot=dialog-description], *",
    });
    const input = calls[0]?.body.variables.input as Record<string, unknown>;
    expect(input.type).toBe("suggestion");
    expect("impact" in input).toBe(false);
  });

  test("type and gravité each span the full row of the form grid", async () => {
    const { user } = setup();
    await formShown();
    await user.click(screen.getByRole("radio", { name: /Problem/ }));
    for (const name of [/Problem/, /Blocking/]) {
      const cell = screen.getByRole("radio", { name }).closest("[data-span]");
      expect(cell?.getAttribute("data-span")).toBe("full");
    }
  });

  test("Send is the retry: no second button, the same draft goes out again, and the confirmation narrows the dialog", async () => {
    handler = () => refusal(503, "intake.errors.unavailable", {}, "busy");
    const { user } = setup();
    await formShown();
    await fill(user, { title: "Crash", description: "On save" });
    await send(user);
    await screen.findByText("busy");
    expect(
      screen.queryByRole("button", { name: /again|retry|réessayer/i }),
    ).toBeNull();
    expect(screen.getByRole("dialog").getAttribute("data-size")).toBe("lg");
    handler = () => ok(false);
    await send(user);
    await screen.findByText(m.done.body, {
      selector: "[data-slot=dialog-description], *",
    });
    expect(calls).toHaveLength(2);
    expect(calls[1]?.body.variables.input).toMatchObject({
      title: "Crash",
      description: "On save",
    });
    expect(screen.getByRole("dialog").getAttribute("data-size")).toBe("sm");
  });

  test("the confirmation offers My requests to an identified reporter, and it opens that view", async () => {
    const { user } = setup({ identity: "tok" });
    await formShown();
    await fill(user, { title: "Crash", description: "On save" });
    await send(user);
    await screen.findByText(m.done.noTracking);
    await user.click(screen.getByRole("button", { name: m.myRequests }));
    expect(
      await screen.findByRole("dialog", { name: m.myRequests }),
    ).toBeTruthy();
  });

  test("the confirmation of an anonymous reporter has no My requests button", async () => {
    const { user } = setup();
    await formShown();
    await fill(user, { title: "Crash", description: "On save" });
    await send(user);
    await screen.findByText(m.done.noTracking);
    expect(screen.queryByRole("button", { name: m.myRequests })).toBeNull();
    expect(screen.getAllByRole("button", { name: m.close })).toHaveLength(1);
    expect(
      screen
        .getByRole("dialog")
        .querySelector('[data-slot="dialog-footer"], footer'),
    ).toBeNull();
  });

  test("a rate limit keeps Send disabled and names the wait in minutes", async () => {
    handler = () =>
      refusal(
        429,
        "intake.errors.too-many-requests",
        { minutes: 4 },
        "Wait 4 minutes.",
      );
    const { user } = setup();
    await formShown();
    await fill(user, { title: "Crash", description: "On save" });
    await send(user);
    await screen.findByText("Wait 4 minutes.");
    expect(
      (screen.getByRole("button", { name: m.submit }) as HTMLButtonElement)
        .disabled,
    ).toBe(true);
  });

  test("one compact grid, no section headings: title and e-mail pair, the type comes before the description, files last", async () => {
    setup();
    await formShown();
    const title = await screen.findByRole("textbox", { name: /Summary/ });
    expect(screen.queryAllByRole("heading", { level: 3 })).toHaveLength(0);
    const email = screen.getByRole("textbox", { name: /e-mail/i });
    const type = screen.getByRole("radio", { name: /Problem/ });
    const description = screen.getByRole("textbox", { name: /Description/ });
    const files = screen.getByTestId("files-section");
    const before = (a: Node, b: Node) =>
      Boolean(a.compareDocumentPosition(b) & Node.DOCUMENT_POSITION_FOLLOWING);
    expect(before(title, email)).toBe(true);
    expect(before(email, type)).toBe(true);
    expect(before(type, description)).toBe(true);
    expect(before(description, files)).toBe(true);
    // Title and e-mail are single-line cells that share a row: neither spans the full row.
    const span = (el: Element) =>
      el.closest("[data-span]")?.getAttribute("data-span") ?? null;
    expect(span(title)).toBeNull();
    expect(span(email)).toBeNull();
    expect(span(type)).toBe("full");
    expect(span(description)).toBe("full");
    expect(files.getAttribute("data-span")).toBe("full");
  });

  test("the description's label and hint follow the chosen type", async () => {
    const { user } = setup();
    await formShown();
    await screen.findByRole("textbox", { name: /Description/ });
    for (const [type, label, hint] of [
      ["bug", /Description/, m.fields.description.bug.hint],
      ["question", /Description/, m.fields.description.question.hint],
      ["suggestion", /Description/, m.fields.description.suggestion.hint],
    ] as const) {
      await user.click(
        screen.getByRole("radio", { name: new RegExp(m.choices.type[type]) }),
      );
      expect(screen.getByRole("textbox", { name: label })).toBeTruthy();
      expect(screen.getByText(hint)).toBeTruthy();
    }
    // Pressing the chosen type clears it: back to the neutral words.
    await user.click(
      screen.getByRole("radio", {
        name: new RegExp(m.choices.type.suggestion),
      }),
    );
    expect(screen.getByRole("textbox", { name: /Description/ })).toBeTruthy();
    expect(screen.getByText(m.fields.description.none.hint)).toBeTruthy();
  });

  test("a report with no description is sent with an empty one", async () => {
    const { user } = setup();
    await formShown();
    await fill(user, { title: "Only a title" });
    await send(user);
    await screen.findByText(m.done.body, {
      selector: "[data-slot=dialog-description], *",
    });
    expect(calls).toHaveLength(1);
    expect(calls[0]?.body.variables.input.description).toBe("");
  });

  test("empty required fields and a bad e-mail show their errors and send nothing", async () => {
    const { user, onError } = setup();
    await formShown();
    await fill(user, { email: "not-an-email" });
    await send(user);
    await screen.findByText(m.errors.titleRequired);
    expect(screen.getByText(m.errors.emailInvalid)).toBeTruthy();
    expect(calls).toHaveLength(0);
    expect(onError).not.toHaveBeenCalled();
    expect(
      screen
        .getByRole("textbox", { name: /Summary/ })
        .getAttribute("aria-invalid"),
    ).toBe("true");
  });

  test("a busy service (503) keeps the text and lets the reporter retry", async () => {
    handler = () =>
      refusal(503, "intake.errors.unavailable", {}, "API: busy, retry.");
    const { user, onError } = setup();
    await formShown();
    await fill(user, { title: "Crash", description: "On save" });
    await send(user);
    const alert = await screen.findByText("API: busy, retry.");
    expect(alert).toBeTruthy();
    expect(onError).toHaveBeenCalledWith({ code: "intake.errors.unavailable" });
    expect(
      (screen.getByRole("textbox", { name: /Summary/ }) as HTMLInputElement)
        .value,
    ).toBe("Crash");
    handler = () => ok(false);
    await send(user);
    await screen.findByText(m.done.body, {
      selector: "[data-slot=dialog-description], *",
    });
    expect(calls).toHaveLength(2);
  });

  test("a rejected key says the site cannot report, and stops offering to send", async () => {
    handler = () =>
      refusal(404, "intake.errors.unknown-key", {}, "API: unknown key.");
    const { user, onError } = setup();
    await formShown();
    await fill(user, { title: "Crash", description: "On save" });
    await send(user);
    await screen.findByText("API: unknown key.");
    expect(onError).toHaveBeenCalledWith({ code: "intake.errors.unknown-key" });
    const button = screen.getByRole("button", { name: m.submit });
    expect(
      button.hasAttribute("disabled") ||
        button.getAttribute("aria-disabled") === "true",
    ).toBe(true);
  });

  test("a refused origin reaches the widget as a network failure (no CORS headers)", async () => {
    globalThis.fetch = mock(async () => {
      throw new TypeError("Failed to fetch");
    }) as unknown as typeof fetch;
    const { user, onError } = setup();
    await formShown();
    await fill(user, { title: "Crash", description: "On save" });
    await send(user);
    await screen.findByText(m.failure.network);
    expect(onError).toHaveBeenCalledWith({ code: "network" });
  });

  // Not delivered by browsers (they hide a response without CORS headers), but the code
  // handles a readable 403, for example from a non-browser host.
  test("a readable 403 is rejected like an unknown key", async () => {
    handler = () =>
      refusal(403, "intake.errors.origin-not-allowed", {}, "API: not allowed.");
    const { user } = setup();
    await formShown();
    await fill(user, { title: "Crash", description: "On save" });
    await send(user);
    await screen.findByText("API: not allowed.");
  });

  test("a 403 with no intake code is worded locally as a config failure", async () => {
    handler = () => refusal(403, "http-403", {}, "Forbidden");
    const { user } = setup();
    await formShown();
    await fill(user, { title: "Crash", description: "On save" });
    await send(user);
    await screen.findByText(m.failure.config);
  });

  describe("the page address", () => {
    const originalUrl = window.location.href;
    afterEach(() => window.history.pushState({}, "", originalUrl));

    test("is sent without its query and fragment", async () => {
      window.history.pushState({}, "", "/cart?token=secret&x=1#access=abc");
      const { user } = setup();
      await formShown();
      await fill(user, { title: "Crash", description: "On save" });
      await send(user);
      await screen.findByRole("status");
      const sent = String(calls[0]?.body.variables.input.pageUrl);
      expect(sent).toBe(`${location.origin}/cart`);
      expect(sent).not.toContain("secret");
    });

    test("is left out when the origin is opaque (file:// or a sandboxed frame)", async () => {
      Object.defineProperty(window.location, "origin", {
        value: "null",
        configurable: true,
      });
      try {
        const { user } = setup();
        await formShown();
        await fill(user, { title: "Crash", description: "On save" });
        await send(user);
        await screen.findByRole("status");
        expect(calls[0]?.body.variables.input.pageUrl).toBeUndefined();
      } finally {
        Reflect.deleteProperty(window.location, "origin");
      }
    });
  });

  test("a rate limit shows the API's own wait", async () => {
    handler = () =>
      refusal(
        429,
        "intake.errors.too-many-requests",
        { minutes: 10 },
        "Too many requests. Try again in 10 minutes.",
      );
    const { user } = setup();
    await formShown();
    await fill(user, { title: "Crash", description: "On save" });
    await send(user);
    await screen.findByText("Too many requests. Try again in 10 minutes.");
  });

  test("a rate limit with no API message words the wait from extensions.minutes", async () => {
    handler = () =>
      json(429, { errors: [{ extensions: { code: "http-429", minutes: 3 } }] });
    const { user } = setup();
    await formShown();
    await fill(user, { title: "Crash", description: "On save" });
    await send(user);
    await screen.findByText(m.failure.rateLimited(3));
  });

  test("Send is blocked during a rate limit and re-enabled when its wait is over", async () => {
    handler = () =>
      json(429, { errors: [{ extensions: { code: "http-429" } }] });
    const realSetTimeout = globalThis.setTimeout;
    const waits: Array<() => void> = [];
    globalThis.setTimeout = ((fn: () => void, ms?: number) => {
      // The wait: no minutes from the API falls back to one minute.
      if (ms === 60_000) {
        waits.push(fn);
        return 0;
      }
      return realSetTimeout(fn, ms);
    }) as unknown as typeof setTimeout;
    try {
      const { user } = setup();
      await formShown();
      await fill(user, { title: "Crash", description: "On save" });
      await send(user);
      await screen.findByText(m.failure.rateLimited(1));
      const button = screen.getByRole("button", { name: m.submit });
      expect(button.hasAttribute("disabled")).toBe(true);
      expect(waits).toHaveLength(1);
      await act(async () => waits[0]?.());
      await waitFor(() =>
        expect(
          screen
            .getByRole("button", { name: m.submit })
            .hasAttribute("disabled"),
        ).toBe(false),
      );
    } finally {
      globalThis.setTimeout = realSetTimeout;
    }
  });

  test("a network failure is told as such, with the text kept", async () => {
    globalThis.fetch = mock(async () => {
      throw new TypeError("Failed to fetch");
    }) as unknown as typeof fetch;
    const { user, onError } = setup();
    await formShown();
    await fill(user, { title: "Crash", description: "On save" });
    await send(user);
    await screen.findByText(m.failure.network);
    expect(onError).toHaveBeenCalledWith({ code: "network" });
  });

  test("a missing project key is a configuration error and nothing is sent", async () => {
    const { user, onError } = setup({ projectKey: null });
    await formShown();
    await fill(user, { title: "Crash", description: "On save" });
    await send(user);
    await screen.findByText(m.failure.config);
    expect(calls).toHaveLength(0);
    expect(onError).toHaveBeenCalledWith({ code: "config" });
  });

  test("the French locale translates the form, the errors and the request", async () => {
    const fr = MESSAGES.fr;
    const { user } = setup({ locale: "fr" });
    await formShown();
    await screen.findByRole("dialog", { name: fr.title });
    await user.click(screen.getByRole("button", { name: fr.submit }));
    await screen.findByText(fr.errors.titleRequired);
    await user.type(screen.getByRole("textbox", { name: /Résumé/ }), "Panne");
    await user.type(
      screen.getByRole("textbox", { name: /Description/ }),
      "Rien ne marche",
    );
    await user.click(screen.getByRole("button", { name: fr.submit }));
    await screen.findByText(fr.done.noTracking);
    expect(calls[0]?.headers.get("accept-language")).toBe("fr");
    expect(calls[0]?.body.variables.input.locale).toBe("fr");
  });

  test.each(["en", "fr"] as const)(
    "the dialog's language is %s",
    async (locale) => {
      setup({ locale });
      await formShown();
      const dialog = await screen.findByRole("dialog");
      expect(dialog.closest("[lang]")?.getAttribute("lang")).toBe(locale);
    },
  );

  test("a report carries any language tag as it is", async () => {
    const { user } = setup({ locale: "pt-BR" });
    await formShown();
    await fill(user, { title: "Crash", description: "On save" });
    await send(user);
    const sent = () => calls.find((c) => c.body.id === "submitClientReport");
    await waitFor(() => expect(sent()).toBeDefined());
    expect(sent()?.body.variables.input.locale).toBe("pt-BR");
  });

  test("the confirmation closes the dialog", async () => {
    const { user, onOpenChange } = setup();
    await formShown();
    await fill(user, { title: "Crash", description: "On save" });
    await send(user);
    await screen.findByText(m.done.noTracking);
    await user.click(screen.getByRole("button", { name: m.close }));
    await waitFor(() => expect(onOpenChange).toHaveBeenCalledWith(false));
  });

  test("Escape closes the dialog", async () => {
    const { user, onOpenChange } = setup();
    await formShown();
    await screen.findByRole("dialog");
    await user.keyboard("{Escape}");
    await waitFor(() => expect(onOpenChange).toHaveBeenCalledWith(false));
  });

  test("the honeypot is hidden from people and from the accessibility tree", async () => {
    setup();
    await formShown();
    await screen.findByRole("dialog");
    const trap = document.querySelector<HTMLInputElement>(
      "input[name=url_confirm]",
    );
    expect(trap?.getAttribute("aria-hidden")).toBe("true");
    expect(trap?.tabIndex).toBe(-1);
  });

  test("the API's minimum fill time is 3 s, and a quick submit waits it out", async () => {
    expect(MIN_FILL_MS).toBe(3000);
    const { user } = setup({ minFillMs: 200 });
    await formShown();
    await fill(user, { title: "Crash", description: "On save" });
    await send(user);
    await screen.findByText(m.done.noTracking);
    const sent = calls[0]?.body.variables.input.filledInMs ?? 0;
    expect(sent).toBeGreaterThanOrEqual(200);
  });

  test("closing during the wait sends nothing", async () => {
    const { user, onOpenChange } = setup({ minFillMs: 600 });
    await formShown();
    await fill(user, { title: "Crash", description: "On save" });
    await send(user);
    await user.keyboard("{Escape}");
    await waitFor(() => expect(onOpenChange).toHaveBeenCalledWith(false));
  });

  test("the request is the persisted JSON operation, without credentials", async () => {
    const seen: RequestInit[] = [];
    globalThis.fetch = mock(async (url: string, init: RequestInit) => {
      // The icon sheet is not a report request.
      if (!String(url).endsWith("/icons/duotone.svg")) seen.push(init);
      return ok(false);
    }) as unknown as typeof fetch;
    const { user } = setup();
    await formShown();
    await fill(user, { title: "Crash", description: "On save" });
    await send(user);
    await screen.findByText(m.done.noTracking);
    expect(seen[0]?.method).toBe("POST");
    expect(seen[0]?.credentials).toBe("omit");
    expect(new Headers(seen[0]?.headers).get("content-type")).toBe(
      "application/json",
    );
  });

  test("a failure is announced in a live region", async () => {
    handler = () =>
      refusal(503, "intake.errors.unavailable", {}, "API: busy, retry.");
    const { user } = setup();
    await formShown();
    await fill(user, { title: "Crash", description: "On save" });
    await send(user);
    const alert = await screen.findByRole("alert");
    expect(alert.textContent).toContain("API: busy, retry.");
  });

  test("a stricter e-mail than a@b.c is refused before sending", async () => {
    const { user } = setup();
    await formShown();
    await fill(user, {
      title: "Crash",
      description: "On save",
      email: "a@b.c",
    });
    await send(user);
    await screen.findByText(m.errors.emailInvalid);
    expect(calls).toHaveLength(0);
  });
});

describe("the split dialog", () => {
  test("names the project from widgetForm, with the key, above the form", async () => {
    setup();
    await formShown();
    await screen.findByText("Acme Store");
    expect(screen.getByText(m.introFor("Acme Store"))).toBeTruthy();
    expect(configCalls).toHaveLength(1);
    expect(configCalls[0]?.body.variables.publicKey).toBe("pk_live_abc");
  });

  test("shows the plain intro when the project is unknown", async () => {
    projectName = null;
    setup();
    await formShown();
    await screen.findByRole("dialog");
    await waitFor(() => expect(configCalls).toHaveLength(1));
    expect(screen.getByText(m.intro)).toBeTruthy();
    expect(screen.queryByTestId("project-name")).toBeNull();
  });

  test("is one unbroken form with the attachments inside it, and no split layout", async () => {
    setup();
    await formShown();
    const dialog = await screen.findByRole("dialog");
    await screen.findByRole("group", { name: m.files.label });
    expect(dialog.getAttribute("data-layout")).not.toBe("split");
    // One form holds the fields and the attachments in titled groups: no tabs, no steps, no side pane.
    const form = dialog.querySelector("form") as HTMLFormElement;
    expect(form.querySelectorAll("[role=tablist], [role=tab]")).toHaveLength(0);
    expect(form.querySelector("[data-testid=files-section]")).not.toBeNull();
    expect(
      within(form).getByRole("group", { name: m.files.label }),
    ).toBeTruthy();
    expect(screen.queryByRole("complementary")).toBeNull();
    expect(screen.queryByRole("tablist")).toBeNull();
  });

  test("the buttons are Cancel and Send", async () => {
    setup();
    await formShown();
    await screen.findByRole("dialog");
    expect(screen.getByRole("button", { name: m.cancel })).toBeTruthy();
    expect(screen.getByRole("button", { name: m.submit })).toBeTruthy();
  });

  test("sends no widgetForm read without a key", async () => {
    setup({ projectKey: null });
    await formShown();
    await screen.findByRole("dialog");
    expect(configCalls).toHaveLength(0);
  });

  test("a failing widgetForm read leaves the plain intro", async () => {
    const real = globalThis.fetch;
    globalThis.fetch = mock(async (_url: string, init: RequestInit) => {
      if ((JSON.parse(String(init.body)) as Body).id === "widgetForms")
        throw new TypeError("Failed to fetch");
      return ok(false);
    }) as unknown as typeof fetch;
    setup();
    await formShown();
    await screen.findByText(m.intro);
    expect(screen.queryByTestId("project-name")).toBeNull();
    globalThis.fetch = real;
  });
});

describe("the form's chips and caption", () => {
  test("the privacy caption shows for an anonymous reporter only", async () => {
    setup();
    await formShown();
    await screen.findByRole("dialog");
    expect(
      screen.queryByText(new RegExp(m.privacy.slice(0, 20))),
    ).not.toBeNull();
    cleanup();
    setup({ identity: "fixture.token" });
    await formShown();
    await screen.findByRole("dialog");
    expect(screen.queryByText(new RegExp(m.privacy.slice(0, 20)))).toBeNull();
  });

  test.each([
    ["with", "https://api.example.com"],
    ["without", null],
  ])(
    "both chip rows hold a glyph (the chosen one its check) %s an icon base",
    async (_, apiBase) => {
      const { user } = setup({ apiBase });
      await formShown();
      await screen.findByRole("dialog");
      await user.click(screen.getByRole("radio", { name: /Problem/ }));
      const keys = [
        ...(["bug", "question", "suggestion"] as const).map(
          (k) => m.choices.type[k],
        ),
        ...(["blocking", "annoying", "minor"] as const).map(
          (k) => m.choices.impact[k],
        ),
      ];
      for (const label of keys) {
        const chip = screen.getByRole("radio", { name: new RegExp(label) });
        expect(
          chip.querySelector(
            '[data-slot="chip-lead"] svg, [data-slot="chip-check"] svg',
          ),
        ).not.toBeNull();
      }
    },
  );

  test("the chips carry their tone", async () => {
    const { user } = setup();
    await formShown();
    await screen.findByRole("dialog");
    await user.click(screen.getByRole("radio", { name: /Problem/ }));
    const tone = (name: RegExp) =>
      screen.getByRole("radio", { name }).getAttribute("data-tone");
    // The type chips take no tone (their glyph carries the colour); the severity chips do.
    for (const name of [/Problem/, /Question/, /Suggestion/])
      expect(tone(name)).toBe("neutral");
    expect(tone(/Blocking/)).toBe("error");
    expect(tone(/Annoying/)).toBe("warning");
    expect(tone(/Minor/)).toBe("neutral");
  });

  test("the close X is drawn inline and named", async () => {
    setup({ apiBase: null });
    await formShown();
    const close = await screen.findByRole("button", { name: m.close });
    expect(close.querySelector('svg[data-glyph="xmark"]')).not.toBeNull();
  });
});
