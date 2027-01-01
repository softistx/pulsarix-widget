import { afterEach, beforeEach, expect, mock, test } from "bun:test";
import { cleanup, render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { EVERY_KIND } from "../../../../fixtures/detailed-bug-form";
import { App } from "../../../app";
import { MESSAGES } from "../../../core/messages";

const m = MESSAGES.en;
const realFetch = globalThis.fetch;

const json = (body: unknown) =>
  new Response(JSON.stringify(body), {
    headers: { "content-type": "application/json" },
  });

beforeEach(() => {
  globalThis.fetch = mock(async (url: string) => {
    if (String(url).endsWith(".svg"))
      return new Response("<svg></svg>", {
        headers: { "content-type": "image/svg+xml" },
      });
    return json({
      data: {
        widgetForm: {
          projectName: "Acme",
          locale: "en",
          enabled: true,
          attachments: false,
          form: EVERY_KIND,
        },
      },
    });
  }) as unknown as typeof fetch;
});

afterEach(() => {
  cleanup();
  globalThis.fetch = realFetch;
});

test("a form's blocks are drawn as elements, and follow their conditions", async () => {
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
  await screen.findByRole("dialog", { name: EVERY_KIND.title });
  const user = userEvent.setup();

  // Under the group's title, one level down.
  expect(
    screen.getByRole("heading", { level: 4, name: "Where it happens" }),
  ).toBeTruthy();
  const link = screen.getByRole("link", { name: "status page" });
  expect(link.getAttribute("href")).toBe("https://example.com/status");
  expect(link.getAttribute("target")).toBe("_blank");
  expect(link.getAttribute("rel")).toBe("noopener noreferrer");
  const info = screen.getByRole("note", { name: m.tones.info });
  expect(within(info).getByText("not").tagName).toBe("STRONG");
  expect(screen.getByRole("note", { name: m.tones.warning })).toBeTruthy();
  expect(screen.queryByRole("note", { name: m.tones.important })).toBeNull();

  await user.type(
    screen.getByRole("textbox", { name: /People affected/ }),
    "12",
  );
  expect(screen.getByRole("note", { name: m.tones.important })).toBeTruthy();
});
