import { afterEach, beforeEach, expect, mock, spyOn, test } from "bun:test";
import { cleanup, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { formField } from "../../../../fixtures/detailed-bug-form";
import { App } from "../../../app";
import type { HostFields } from "../../../config";
import { MESSAGES } from "../../../core/messages";
import type { ProjectForm } from "../model/form";

const m = MESSAGES.en;
const realFetch = globalThis.fetch;
let inputs: Array<Record<string, unknown>> = [];
let refusals: Array<{ path: string; message: string }>;
let warn: ReturnType<typeof spyOn<Console, "warn">>;

const form: ProjectForm = {
  formVersionId: "v1",
  title: "",
  intro: null,
  thanks: null,
  groups: [
    {
      id: "g",
      title: "About",
      help: null,
      types: [],
      condition: null,
      columns: null,
      blocks: [],
      order: [],
      fields: [
        formField({
          id: "title",
          source: "title",
          kind: null,
          label: "Summary",
          required: true,
        }),
        formField({ id: "plan", label: "Plan", hostKey: "plan" }),
        // No control exists for a number: hidden and supplied, it needs none.
        formField({
          id: "seats",
          label: "Seats",
          kind: "number",
          hidden: true,
          required: true,
          hostKey: "seats",
        }),
        formField({
          id: "build",
          label: "Build",
          hidden: true,
          hostKey: "build",
        }),
      ],
    },
  ],
};

const json = (status: number, body: unknown) =>
  new Response(JSON.stringify(body), {
    status,
    headers: { "content-type": "application/json" },
  });

beforeEach(() => {
  inputs = [];
  refusals = [];
  warn = spyOn(console, "warn").mockImplementation(() => {});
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
  warn.mockRestore();
  globalThis.fetch = realFetch;
});

const app = (fields: HostFields) => (
  <App
    messages={m}
    locale="en"
    projectKey="pk_live_abc"
    apiBase="https://pulsarix.test"
    dark={false}
    identity="tok"
    open
    launcher={false}
    onOpenChange={() => {}}
    onSubmitted={() => {}}
    onError={() => {}}
    minFillMs={0}
    fields={fields}
  />
);

const box = (name: RegExp) =>
  screen.getByRole("textbox", { name }) as HTMLInputElement;
const send = (user: ReturnType<typeof userEvent.setup>) =>
  user.click(screen.getByRole("button", { name: m.submit }));
const ready = () => screen.findByRole("textbox", { name: /Plan/ });

test("a visible value can be changed, a hidden one is sent without being drawn", async () => {
  const user = userEvent.setup();
  const view = render(app({ plan: "pro", seats: 5, build: "42" }));
  await ready();
  expect(box(/Plan/).value).toBe("pro");
  expect(screen.queryByRole("textbox", { name: /Seats|Build/ })).toBeNull();
  // The latest hidden value is the one sent.
  view.rerender(app({ plan: "pro", seats: 6, build: "43" }));
  await user.type(box(/Summary/), "Crash");
  await send(user);
  await screen.findByText(m.done.noTracking);
  expect(inputs[0]).toMatchObject({
    formVersionId: "v1",
    answers: [
      { fieldId: "plan", text: "pro", fromHost: true },
      { fieldId: "seats", number: 6, fromHost: true },
      { fieldId: "build", text: "43", fromHost: true },
    ],
  });
});

test("an edited value is the reporter's and a later one does not replace it", async () => {
  const user = userEvent.setup();
  const view = render(app({ plan: "pro", seats: 5 }));
  await ready();
  await user.type(box(/Plan/), " plus");
  view.rerender(app({ plan: "free", seats: 5 }));
  expect(box(/Plan/).value).toBe("pro plus");
  await user.type(box(/Summary/), "Crash");
  await send(user);
  await screen.findByText(m.done.noTracking);
  expect(inputs[0]).toMatchObject({
    answers: [
      { fieldId: "plan", text: "pro plus", fromHost: false },
      { fieldId: "seats", number: 5, fromHost: true },
    ],
  });
});

test("a refused hidden value is named in the alert and the draft kept", async () => {
  refusals = [{ path: "answers.0", message: "Too many seats." }];
  const user = userEvent.setup();
  render(app({ seats: 5 }));
  await ready();
  await user.type(box(/Summary/), "Crash");
  await send(user);
  expect(
    await screen.findByText(`${m.errors.hostRefused} Too many seats.`),
  ).toBeTruthy();
  expect(box(/Summary/).value).toBe("Crash");
});

test("a form with no title, intro or thanks says the widget's own", async () => {
  const user = userEvent.setup();
  render(app({ seats: 5 }));
  await ready();
  expect(screen.getByRole("dialog", { name: m.title })).toBeTruthy();
  await user.type(box(/Summary/), "Crash");
  await send(user);
  expect(await screen.findByText(m.done.body)).toBeTruthy();
});
