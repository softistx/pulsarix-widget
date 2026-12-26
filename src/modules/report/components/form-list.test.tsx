import { afterEach, beforeEach, describe, expect, mock, test } from "bun:test";
import { cleanup, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { IDEA, QUESTION } from "../../../../fixtures/several-forms";
import { App } from "../../../app";
import { MESSAGES } from "../../../core/messages";
import type { ListedForm } from "../model/form";

const m = MESSAGES.en;
let answer: { forms?: ListedForm[]; form?: ListedForm | null };
let reads: string[] = [];
let inputs: Array<Record<string, unknown>> = [];
const realFetch = globalThis.fetch;

const json = (body: unknown) =>
  new Response(JSON.stringify(body), {
    headers: { "content-type": "application/json" },
  });

beforeEach(() => {
  answer = { forms: [QUESTION, IDEA] };
  reads = [];
  inputs = [];
  globalThis.fetch = mock(async (url: string, init?: RequestInit) => {
    if (String(url).endsWith(".svg"))
      return new Response("<svg></svg>", {
        headers: { "content-type": "image/svg+xml" },
      });
    const body = JSON.parse(String(init?.body));
    if (body.id.startsWith("widgetForm")) {
      reads.push(body.id);
      return json({
        data: {
          widgetForm: {
            projectName: "Acme",
            locale: "en",
            enabled: true,
            attachments: false,
            ...answer,
          },
        },
      });
    }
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

function setup(fields?: Record<string, string>) {
  const noop = () => {};
  render(
    <App
      messages={m}
      locale="en"
      projectKey="pk_live_abc"
      apiBase="https://pulsarix.test"
      dark={false}
      identity="tok"
      fields={fields}
      open
      launcher={false}
      onOpenChange={noop}
      onSubmitted={noop}
      onError={noop}
      minFillMs={0}
    />,
  );
  return userEvent.setup();
}

const row = (title: string) =>
  screen.getByRole("button", { name: new RegExp(title) });
const box = (name: RegExp) =>
  screen.getByRole("textbox", { name }) as HTMLInputElement;
const back = () => screen.getByRole("button", { name: m.back });
const heading = (name: string) => screen.getByRole("heading", { name });

describe("a key with several forms", () => {
  test("lists them in order, with their intro, and reads once", async () => {
    setup();
    await screen.findByRole("button", { name: /Ask a question/ });
    const rows = screen
      .getAllByRole("listitem")
      .map((item) => item.textContent);
    expect(rows).toEqual([`${QUESTION.title}${QUESTION.intro}`, IDEA.title]);
    expect(screen.queryByRole("textbox")).toBeNull();
    expect(screen.queryByRole("button", { name: m.submit })).toBeNull();
    expect(screen.queryByRole("button", { name: m.cancel })).toBeNull();
    expect(screen.queryByRole("button", { name: m.back })).toBeNull();
    expect(reads).toEqual(["widgetForms"]);
    await waitFor(() => expect(document.activeElement).toBe(heading(m.title)));
  });

  test("a row opens its form; back returns to the row; each keeps its text", async () => {
    const user = setup();
    await user.click(await screen.findByRole("button", { name: /Ask a/ }));
    await waitFor(() =>
      expect(document.activeElement).toBe(heading(QUESTION.title)),
    );
    await user.type(box(/Summary/), "How?");
    await user.click(back());
    await waitFor(() =>
      expect(document.activeElement).toBe(row(QUESTION.title)),
    );
    await user.click(row(IDEA.title));
    expect(box(/Summary/).value).toBe("");
    await user.type(box(/Summary/), "Dark mode");
    await user.click(back());
    await user.click(row(QUESTION.title));
    expect(box(/Summary/).value).toBe("How?");
  });

  test("sends the chosen form's version and its host value", async () => {
    const user = setup({ idea: "Admins" });
    await user.click(await screen.findByRole("button", { name: /Suggest/ }));
    expect(box(/Who is it for/).value).toBe("Admins");
    await user.type(box(/Summary/), "Dark mode");
    await user.type(box(/Details/), "Please");
    await user.click(screen.getByRole("button", { name: m.submit }));
    await waitFor(() => expect(inputs).toHaveLength(1));
    expect(inputs[0]?.formVersionId).toBe("idea-v1");
    expect(inputs[0]?.title).toBe("Dark mode");
  });
});

describe("no choice to make", () => {
  test("one form opens directly, without a way back", async () => {
    answer = { forms: [QUESTION] };
    setup();
    await screen.findByRole("dialog", { name: QUESTION.title });
    expect(box(/Summary/)).toBeTruthy();
    expect(screen.queryByRole("button", { name: m.back })).toBeNull();
  });

  test("an answer without `forms` shows its `form`", async () => {
    answer = { form: QUESTION };
    setup();
    await screen.findByRole("dialog", { name: QUESTION.title });
    expect(screen.queryByRole("button", { name: m.back })).toBeNull();
  });

  test("an empty list is the built-in form", async () => {
    answer = { forms: [] };
    setup();
    await screen.findByRole("dialog", { name: m.title });
    await waitFor(() => expect(box(/Title|Summary/)).toBeTruthy());
    expect(screen.queryByRole("listitem")).toBeNull();
  });

  test("a form this version cannot draw is left out", async () => {
    const [group] = IDEA.groups;
    const odd = {
      ...IDEA,
      groups: [
        {
          ...group,
          fields: [{ ...group?.fields[0], source: "custom", kind: "video" }],
        },
      ],
    } as unknown as ListedForm;
    answer = { forms: [QUESTION, odd] };
    setup();
    await screen.findByRole("dialog", { name: QUESTION.title });
    expect(screen.queryByRole("button", { name: m.back })).toBeNull();
  });
});
