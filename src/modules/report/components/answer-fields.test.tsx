import { afterEach, beforeEach, describe, expect, mock, test } from "bun:test";
import { cleanup, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { formField, options } from "../../../../fixtures/detailed-bug-form";
import { App } from "../../../app";
import type { HostFields } from "../../../config";
import { MESSAGES } from "../../../core/messages";
import type { FormField, ProjectForm } from "../model/form";

const m = MESSAGES.en;
const five = options("One", "Two", "Three", "Four", "Five");
/** Every report has a title: the form draws it, the tests fill it. */
const TITLE = formField({
  id: "title",
  source: "title",
  kind: null,
  label: "Summary",
});
const COUNT = formField({ id: "count", label: "Count", kind: "number" });
const SINCE = formField({ id: "since", label: "Since", kind: "date" });
const PLAN = formField({
  id: "plan",
  label: "Plan",
  kind: "singleChoice",
  choices: five,
});
const AREAS = formField({
  id: "areas",
  label: "Areas",
  kind: "multiChoice",
  choices: five,
});

let form: ProjectForm;
let inputs: Array<Record<string, unknown>>;
let refusals: Array<{ path: string; message: string }>;
const realFetch = globalThis.fetch;

const json = (status: number, body: unknown) =>
  new Response(JSON.stringify(body), {
    status,
    headers: { "content-type": "application/json" },
  });

beforeEach(() => {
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

async function setup(fields: FormField[], hostValues?: HostFields) {
  form = {
    formVersionId: "v1",
    title: "Tell us",
    intro: null,
    thanks: "Thank you.",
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
        fields: [TITLE, ...fields],
      },
    ],
  };
  const done = () => {};
  render(
    <App
      messages={m}
      locale="en"
      projectKey="pk_live_abc"
      apiBase="https://pulsarix.test"
      dark={false}
      identity="tok"
      fields={hostValues}
      open
      launcher={false}
      onOpenChange={done}
      onSubmitted={done}
      onError={done}
      minFillMs={0}
    />,
  );
  await screen.findByRole("dialog", { name: "Tell us" });
  const user = userEvent.setup();
  await user.type(screen.getByRole("textbox", { name: /Summary/ }), "Crash");
  return user;
}

type User = ReturnType<typeof userEvent.setup>;
const send = (user: User) =>
  user.click(screen.getByRole("button", { name: m.submit }));
const sent = async () => {
  await screen.findByText("Thank you.");
  return inputs[0]?.answers;
};
const number = () => screen.findByRole("textbox", { name: /Count/ });
const segments = () => screen.findAllByRole("spinbutton");
const select = () => screen.findByRole("combobox", { name: /Plan/ });
const autocomplete = () => screen.findByRole("combobox", { name: /Areas/ });

async function typeDay(user: User) {
  const [first] = await segments();
  await user.click(first as HTMLElement);
  await user.keyboard("03092026");
}

async function pick(user: User, input: HTMLElement, option: string) {
  await user.click(input);
  await user.click(await screen.findByRole("option", { name: option }));
}

describe("the number, date and select fields", () => {
  test("typed and picked answers are sent", async () => {
    const user = await setup([COUNT, SINCE, PLAN, AREAS]);
    await user.type(await number(), "12.5");
    await typeDay(user);
    await pick(user, await select(), "Two");
    await pick(user, await autocomplete(), "Three");
    await pick(user, await autocomplete(), "Five");
    await send(user);
    expect(await sent()).toEqual([
      { fieldId: "count", number: 12.5 },
      { fieldId: "since", date: "2026-03-09" },
      { fieldId: "plan", optionIds: ["two"] },
      { fieldId: "areas", optionIds: ["three", "five"] },
    ]);
  });

  test.each([
    ["number", COUNT, number],
    ["date", SINCE, async () => (await segments())[0] as HTMLElement],
    ["select", PLAN, select],
    ["multiSelect", AREAS, autocomplete],
  ] as const)(
    "a required %s is demanded and focused",
    async (_, field, control) => {
      const user = await setup([{ ...field, required: true }]);
      const input = await control();
      await send(user);
      expect(await screen.findByText(m.errors.required)).toBeTruthy();
      await waitFor(() => expect(document.activeElement).toBe(input));
      expect(inputs).toHaveLength(0);
    },
  );

  test.each([
    ["number", COUNT, number],
    ["date", SINCE, async () => (await segments())[0] as HTMLElement],
    ["select", PLAN, select],
    ["multiSelect", AREAS, autocomplete],
  ] as const)(
    "the API's refusal shows under the %s",
    async (_, field, control) => {
      refusals = [{ path: `answers.${field.id}`, message: "Not that one." }];
      const user = await setup([field]);
      await control();
      await send(user);
      expect(await screen.findByText("Not that one.")).toBeTruthy();
    },
  );

  test("the host's values fill them, and are sent as the host's", async () => {
    const hosted = [COUNT, SINCE, PLAN, AREAS].map((field) => ({
      ...field,
      hostKey: field.id,
    }));
    const user = await setup(hosted, {
      count: "7",
      since: "2026-01-31",
      plan: "four",
      areas: ["one", "two"],
    });
    expect(((await number()) as HTMLInputElement).value).toBe("7");
    await segments();
    await select();
    await autocomplete();
    await send(user);
    expect(await sent()).toEqual([
      { fieldId: "count", number: 7, fromHost: true },
      { fieldId: "since", date: "2026-01-31", fromHost: true },
      { fieldId: "plan", optionIds: ["four"], fromHost: true },
      { fieldId: "areas", optionIds: ["one", "two"], fromHost: true },
    ]);
  });
});
