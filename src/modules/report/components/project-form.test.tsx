import { afterEach, beforeEach, describe, expect, mock, test } from "bun:test";
import { cleanup, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import {
  DETAILED_BUG,
  formField,
} from "../../../../fixtures/detailed-bug-form";
import { App } from "../../../app";
import { MESSAGES } from "../../../core/messages";
import type { FormField, ProjectForm } from "../model/form";

const m = MESSAGES.en;
let form: ProjectForm | null;
let inputs: Array<Record<string, unknown>> = [];
let refusals: Array<{ path: string; message: string }>;
const realFetch = globalThis.fetch;

const json = (status: number, body: unknown) =>
  new Response(JSON.stringify(body), {
    status,
    headers: { "content-type": "application/json" },
  });

beforeEach(() => {
  form = DETAILED_BUG;
  inputs = [];
  refusals = [];
  globalThis.fetch = mock(async (url: string, init?: RequestInit) => {
    if (String(url).endsWith(".svg"))
      return new Response("<svg></svg>", {
        headers: { "content-type": "image/svg+xml" },
      });
    const body = JSON.parse(String(init?.body));
    if (body.id === "widgetForms")
      return json(200, {
        data: {
          widgetForm: {
            projectName: "Acme",
            locale: "en",
            enabled: true,
            attachments: false,
            form,
          },
        },
      });
    inputs.push(body.variables.input);
    if (refusals.length)
      return json(400, {
        errors: [
          {
            message: "Invalid input",
            extensions: {
              code: "validation.errors.invalid-input",
              fields: refusals,
            },
          },
        ],
      });
    return json(200, {
      data: { submitClientReport: { reportId: "r1", tracking: false } },
    });
  }) as unknown as typeof fetch;
});

afterEach(() => {
  cleanup();
  globalThis.fetch = realFetch;
});

function setup(identity: string | null = null) {
  const draft = () => {};
  render(
    <App
      messages={m}
      locale="en"
      projectKey="pk_live_abc"
      apiBase="https://pulsarix.test"
      dark={false}
      identity={identity}
      open
      launcher={false}
      onOpenChange={draft}
      onSubmitted={draft}
      onError={draft}
      minFillMs={0}
    />,
  );
  return userEvent.setup();
}

const box = (name: RegExp) => screen.getByRole("textbox", { name });
const send = (user: ReturnType<typeof userEvent.setup>) =>
  user.click(screen.getByRole("button", { name: m.submit }));

describe("a project form", () => {
  test("its title, intro, groups and type-limited fields are drawn", async () => {
    const user = setup();
    await screen.findByRole("dialog", { name: "Report a bug" });
    expect(screen.getByText(DETAILED_BUG.intro as string)).toBeTruthy();
    expect(screen.getByRole("heading", { name: "Your request" })).toBeTruthy();
    expect(screen.queryByRole("heading", { name: "To reproduce" })).toBeNull();
    expect(box(/Your e-mail/)).toBeTruthy();
    await user.click(screen.getByRole("radio", { name: /Problem/ }));
    expect(screen.getByRole("heading", { name: "To reproduce" })).toBeTruthy();
    expect(box(/Steps/)).toBeTruthy();
    expect(screen.getByRole("radio", { name: "Latest" })).toBeTruthy();
    // Several choices at once.
    expect(screen.getByRole("checkbox", { name: "Tablet" })).toBeTruthy();
  });

  test("an identified reporter has no e-mail field", async () => {
    setup("tok");
    await screen.findByRole("dialog", { name: "Report a bug" });
    expect(screen.queryByRole("textbox", { name: /e-mail/i })).toBeNull();
  });

  test("required answers are demanded, the first one focused, and nothing is sent", async () => {
    const user = setup();
    await screen.findByRole("dialog", { name: "Report a bug" });
    await user.type(box(/Summary/), "Crash");
    await send(user);
    expect(await screen.findByText(m.errors.required)).toBeTruthy();
    await waitFor(() =>
      expect(document.activeElement).toBe(box(/What happened/)),
    );
    expect(inputs).toHaveLength(0);
  });

  test("the version and the shown answers are sent, then the form's thanks", async () => {
    const user = setup("tok");
    await screen.findByRole("dialog", { name: "Report a bug" });
    await user.type(box(/Summary/), "Crash");
    await user.type(box(/What happened/), "On save");
    await user.click(screen.getByRole("radio", { name: /Problem/ }));
    await user.type(box(/Steps/), "Click save");
    await user.click(screen.getByRole("radio", { name: "Older" }));
    await user.click(screen.getByRole("checkbox", { name: "Phone" }));
    await user.click(screen.getByRole("checkbox", { name: "Computer" }));
    await send(user);
    await screen.findByText(DETAILED_BUG.thanks as string);
    expect(inputs[0]).toMatchObject({
      formVersionId: "v1",
      title: "Crash",
      description: "On save",
      type: "bug",
      answers: [
        { fieldId: "steps", text: "Click save" },
        { fieldId: "version", optionIds: ["older"] },
        { fieldId: "devices", optionIds: ["phone", "computer"] },
      ],
    });
  });

  test("an API refusal shows under its field", async () => {
    refusals = [{ path: "answers.0", message: "That browser is unknown." }];
    form = {
      ...DETAILED_BUG,
      groups: [
        {
          id: "g",
          title: null,
          help: null,
          types: [],
          condition: null,
          columns: null,
          blocks: [],
          order: [],
          fields: [
            ...(DETAILED_BUG.groups[0]?.fields.slice(0, 1) ?? []),
            formField({ id: "browser", label: "Browser" }),
          ],
        },
      ],
    };
    const user = setup("tok");
    await screen.findByRole("dialog", { name: "Report a bug" });
    await user.type(box(/Summary/), "Crash");
    await user.type(box(/Browser/), "Lynx");
    await send(user);
    expect(await screen.findByText("That browser is unknown.")).toBeTruthy();
    expect(box(/Browser/).getAttribute("aria-invalid")).toBe("true");
  });

  test("a field kind from a newer API shows the built-in form and claims no version", async () => {
    form = {
      ...DETAILED_BUG,
      groups: [
        {
          id: "g",
          title: null,
          help: null,
          types: [],
          condition: null,
          columns: null,
          blocks: [],
          order: [],
          fields: [
            formField({ id: "rank", kind: "rating" as FormField["kind"] }),
          ],
        },
      ],
    };
    const user = setup("tok");
    await screen.findByText("Acme");
    expect(screen.getByRole("dialog", { name: m.title })).toBeTruthy();
    await user.type(box(/Summary/), "Crash");
    await user.type(box(/Description/), "On save");
    await send(user);
    await screen.findByText(m.done.noTracking);
    expect(inputs[0]).not.toHaveProperty("formVersionId");
    expect(inputs[0]).not.toHaveProperty("answers");
  });
});

describe("while the project is being read", () => {
  /** Holds the `widgetForm` answer back until the returned function is called. */
  function held() {
    const answered = globalThis.fetch;
    let release = () => {};
    const gate = new Promise<void>((resolve) => {
      release = resolve;
    });
    globalThis.fetch = mock(async (url: string, init?: RequestInit) => {
      if (String(init?.body).includes('"widgetForms"')) await gate;
      return answered(url, init);
    }) as unknown as typeof fetch;
    return () => release();
  }
  const placeholder = () => screen.queryByTestId("form-placeholder");
  const title = () => screen.queryByRole("textbox", { name: /Summary/ });
  const busy = () =>
    screen.getByRole("dialog").querySelector("[aria-busy=true]");

  test("a slow answer shows a placeholder, then the project form", async () => {
    const release = held();
    setup();
    await screen.findByRole("dialog");
    expect(placeholder()).toBeTruthy();
    expect(busy()).toBeTruthy();
    expect(title()).toBeNull();
    expect(screen.getByRole("button", { name: m.cancel })).toBeTruthy();
    expect(screen.getByRole("button", { name: m.close })).toBeTruthy();
    release();
    await screen.findByRole("dialog", { name: "Report a bug" });
    expect(placeholder()).toBeNull();
    expect(title()).toBeTruthy();
  });

  test("a failed read gives the built-in form", async () => {
    globalThis.fetch = mock(async () =>
      json(500, {}),
    ) as unknown as typeof fetch;
    setup();
    expect(
      await screen.findByRole("textbox", { name: /Summary/ }),
    ).toBeTruthy();
    expect(screen.getByRole("dialog", { name: m.title })).toBeTruthy();
    expect(placeholder()).toBeNull();
  });

  test("no answer in time gives the built-in form, which a late one does not replace", async () => {
    const release = held();
    const user = setup();
    await screen.findByRole("textbox", { name: /Summary/ }, { timeout: 4000 });
    await user.type(box(/Summary/), "Crash");
    release();
    await new Promise((resolve) => setTimeout(resolve, 50));
    expect(screen.getByRole("dialog", { name: m.title })).toBeTruthy();
    expect((box(/Summary/) as HTMLInputElement).value).toBe("Crash");
    expect(screen.queryByText("Acme")).toBeNull();
  }, 10_000);
});
