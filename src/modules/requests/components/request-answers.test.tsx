import { afterEach, expect, mock, test } from "bun:test";
import { cleanup, render, screen, waitFor } from "@testing-library/react";
import { RequestAnswers } from "./request-answers";

const realFetch = globalThis.fetch;

afterEach(() => {
  cleanup();
  globalThis.fetch = realFetch;
});

function answer(status: number, body: unknown) {
  const fetched = mock(
    async () =>
      new Response(JSON.stringify(body), {
        status,
        headers: { "content-type": "application/json" },
      }),
  );
  globalThis.fetch = fetched as unknown as typeof fetch;
  const view = render(
    <RequestAnswers
      locale="en"
      apiBase="https://pulsarix.test"
      projectKey="pk_live_abc"
      identity="tok"
      requestId="r1"
    />,
  );
  return { fetched, view };
}

test("the reporter reads each custom answer under its group", async () => {
  answer(200, {
    data: {
      requestAnswers: [
        {
          fieldId: "steps",
          source: "custom",
          group: null,
          label: "Steps",
          kind: "text",
          text: "Click save",
          number: null,
          date: null,
          options: [],
        },
      ],
    },
  });
  expect(await screen.findByText("Click save")).toBeTruthy();
  expect(screen.getByRole("heading", { name: "Details" })).toBeTruthy();
  expect(screen.getByText("Steps")).toBeTruthy();
});

test("no answers, or a failed read, draws nothing", async () => {
  for (const [status, body] of [
    [200, { data: { requestAnswers: [] } }],
    [500, {}],
  ] as const) {
    const { fetched, view } = answer(status, body);
    await waitFor(() => expect(fetched).toHaveBeenCalled());
    await new Promise((resolve) => setTimeout(resolve, 20));
    expect(view.container.textContent).toBe("");
    view.unmount();
  }
});
