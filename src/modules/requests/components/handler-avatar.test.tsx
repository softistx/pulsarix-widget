import { afterEach, describe, expect, test } from "bun:test";
import { cleanup, render, screen, waitFor } from "@testing-library/react";
import { releaseAvatars } from "../hooks/use-avatar";
import { HandlerAvatar } from "./handler-avatar";

afterEach(() => {
  cleanup();
  releaseAvatars();
});

const source = (
  status: number,
  calls: { url: string; headers: unknown }[],
) => ({
  apiBase: "https://api.example.com",
  projectKey: "pk_live_x",
  identity: "tok",
  locale: "en",
  fetch: (async (url: string, init: RequestInit) => {
    calls.push({ url, headers: init.headers });
    return status === 200
      ? new Response(new Blob(["x"], { type: "image/png" }))
      : new Response("", { status });
  }) as unknown as typeof fetch,
});

describe("HandlerAvatar", () => {
  test("shows the initials when the route answers 404", async () => {
    const calls: { url: string; headers: unknown }[] = [];
    render(
      <HandlerAvatar
        handler={{
          name: "Awa Diop",
          avatarUrl: "/public/requests/r1/handler-avatar?v=2",
          isOrganisation: false,
        }}
        source={source(404, calls)}
      />,
    );
    await waitFor(() => expect(calls).toHaveLength(1));
    expect(screen.getByText("AD")).toBeTruthy();
    expect(document.querySelector("img")).toBeNull();
  });

  test("fetches the picture with the identity header and the key, never as img src", async () => {
    const calls: { url: string; headers: unknown }[] = [];
    URL.createObjectURL = () => "blob:avatar";
    URL.revokeObjectURL = () => {};
    render(
      <HandlerAvatar
        handler={{
          name: "Awa",
          avatarUrl: "/public/requests/r1/handler-avatar?v=2",
          isOrganisation: false,
        }}
        source={source(200, calls)}
      />,
    );
    await waitFor(() => expect(calls).toHaveLength(1));
    expect(calls[0]?.url).toBe(
      "https://api.example.com/public/requests/r1/handler-avatar?v=2&key=pk_live_x",
    );
    expect(JSON.stringify(calls[0]?.headers)).toContain("tok");
  });

  test("no picture path (the organisation): initials, no request", () => {
    const calls: { url: string; headers: unknown }[] = [];
    render(
      <HandlerAvatar
        handler={{ name: "Acme", avatarUrl: null, isOrganisation: true }}
        source={source(200, calls)}
      />,
    );
    expect(screen.getByText("A")).toBeTruthy();
    expect(calls).toHaveLength(0);
  });
});
