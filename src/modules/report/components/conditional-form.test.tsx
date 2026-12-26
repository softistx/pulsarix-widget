import { afterEach, beforeEach, describe, expect, mock, test } from "bun:test";
import { cleanup, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { CONDITIONAL } from "../../../../fixtures/conditional-form";
import { App } from "../../../app";
import { MESSAGES } from "../../../core/messages";

const m = MESSAGES.en;
let inputs: Array<Record<string, unknown>> = [];
const realFetch = globalThis.fetch;

const json = (body: unknown) =>
  new Response(JSON.stringify(body), {
    headers: { "content-type": "application/json" },
  });

beforeEach(() => {
  inputs = [];
  globalThis.fetch = mock(async (url: string, init?: RequestInit) => {
    if (String(url).endsWith(".svg"))
      return new Response("<svg></svg>", {
        headers: { "content-type": "image/svg+xml" },
      });
    const body = JSON.parse(String(init?.body));
    if (body.id === "widgetForms")
      return json({
        data: {
          widgetForm: {
            projectName: "Acme",
            locale: "en",
            enabled: true,
            attachments: false,
            form: CONDITIONAL,
          },
        },
      });
    inputs.push(body.variables.input);
    return json({
      data: { submitClientReport: { reportId: "r1", tracking: false } },
    });
  }) as unknown as typeof fetch;
});

afterEach(() => {
  cleanup();
  globalThis.fetch = realFetch;
});

async function setup() {
  const nothing = () => {};
  render(
    <App
      messages={m}
      locale="en"
      projectKey="pk_live_abc"
      apiBase="https://pulsarix.test"
      dark={false}
      identity={null}
      open
      launcher={false}
      onOpenChange={nothing}
      onSubmitted={nothing}
      onError={nothing}
      minFillMs={0}
    />,
  );
  await screen.findByRole("dialog", { name: CONDITIONAL.title });
  return userEvent.setup();
}

const box = (name: RegExp) => screen.getByRole("textbox", { name });
const absent = (name: RegExp) => screen.queryByRole("textbox", { name });
const radio = (name: string) => screen.getByRole("radio", { name });
const send = (user: ReturnType<typeof userEvent.setup>) =>
  user.click(screen.getByRole("button", { name: m.submit }));

describe("a form with display conditions", () => {
  test("questions and groups show with the answers; what was typed comes back", async () => {
    const user = await setup();
    expect(absent(/Invoice number/)).toBeNull();
    expect(screen.queryByRole("heading", { name: "Signing in" })).toBeNull();
    await user.click(radio("Billing"));
    await user.type(box(/Invoice number/), "F-12");
    await user.click(radio("Login"));
    expect(absent(/Invoice number/)).toBeNull();
    expect(screen.getByRole("heading", { name: "Signing in" })).toBeTruthy();
    expect(absent(/Error message/)).toBeNull();
    await user.click(radio("Billing"));
    expect((box(/Invoice number/) as HTMLInputElement).value).toBe("F-12");
    expect(screen.queryByRole("heading", { name: "Signing in" })).toBeNull();
  });

  test("the field typed in keeps the focus, and the revealed one is next", async () => {
    const user = await setup();
    await user.click(radio("Login"));
    const browser = box(/Browser/);
    await user.type(browser, "Firefox");
    expect(document.activeElement).toBe(browser);
    await user.tab();
    expect(document.activeElement).toBe(box(/Error message/));
    const people = box(/People affected/);
    await user.type(people, "12");
    expect(document.activeElement).toBe(people);
    expect(box(/workaround/)).toBeTruthy();
    await user.clear(people);
    expect(document.activeElement).toBe(people);
    expect(absent(/workaround/)).toBeNull();
  });

  test("a required question is demanded only while shown, and nothing hidden is sent", async () => {
    const user = await setup();
    await user.type(box(/Summary/), "Crash");
    await user.type(box(/What happened/), "On save");
    await user.click(radio("Billing"));
    await send(user);
    expect(await screen.findByText(m.errors.required)).toBeTruthy();
    await waitFor(() =>
      expect(document.activeElement).toBe(box(/Invoice number/)),
    );
    expect(inputs).toHaveLength(0);
    await user.click(radio("Login"));
    await user.type(box(/Browser/), "Firefox");
    await user.type(box(/Error message/), "Boom");
    // Typed, then hidden again: none of it leaves.
    await user.click(radio("Other"));
    await send(user);
    await waitFor(() => expect(inputs).toHaveLength(1));
    expect(inputs[0]?.answers).toEqual([
      { fieldId: "area", optionIds: ["o-other"] },
    ]);
  });
});
