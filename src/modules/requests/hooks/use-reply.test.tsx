import { afterEach, beforeEach, describe, expect, test } from "bun:test";
import { act, cleanup, renderHook, waitFor } from "@testing-library/react";
import { REQUESTS_MESSAGES } from "../model/messages";
import { useReply } from "./use-reply";

const originalFetch = globalThis.fetch;
let bodies: { id: string; variables: { input?: { body: string } } }[];
let outcomes: ("ok" | "fail")[];
let gate: Promise<void> | null;

beforeEach(() => {
  bodies = [];
  outcomes = [];
  gate = null;
  globalThis.fetch = (async (_url: string, init: RequestInit) => {
    bodies.push(JSON.parse(String(init.body)));
    if (outcomes.shift() === "fail") return new Response("{}", { status: 503 });
    return new Response(
      JSON.stringify({
        data: { replyToRequest: { messageId: "m9", files: [] } },
      }),
      { status: 200 },
    );
  }) as unknown as typeof fetch;
});
afterEach(() => {
  cleanup();
  globalThis.fetch = originalFetch;
});

function setup() {
  const aborted = { current: new AbortController() };
  let reads = 0;
  const hook = renderHook(() =>
    useReply({
      text: REQUESTS_MESSAGES.en,
      locale: "en",
      apiBase: "https://api.example.com",
      projectKey: "pk_live_x",
      identity: "tok",
      requestId: "r1",
      read: async () => {
        reads += 1;
        await gate;
      },
      aborted,
    }),
  );
  return { ...hook, reads: () => reads };
}

describe("useReply: a message's states", () => {
  test("shows at once, goes sending, sent, then hands over to the thread", async () => {
    const { result, reads } = setup();
    let release: () => void = () => {};
    gate = new Promise<void>((resolve) => {
      release = resolve;
    });
    outcomes = ["ok"];
    let done: Promise<void> | undefined;
    act(() => {
      done = result.current.send("  Hello  ", []) as Promise<void>;
    });
    // Optimistic: in the list and the composer is free before the API answers.
    expect(result.current.pending).toHaveLength(1);
    expect(result.current.pending[0]).toMatchObject({
      body: "Hello",
      status: "sending",
    });
    await waitFor(() => expect(result.current.pending[0]?.status).toBe("sent"));
    expect(reads()).toBe(1);
    release();
    await act(async () => {
      await done;
    });
    expect(result.current.pending).toHaveLength(0);
  });

  test("fails, then retry resends the same content", async () => {
    const { result } = setup();
    outcomes = ["fail", "ok"];
    await act(async () => {
      await result.current.send("Same words", []);
    });
    expect(result.current.pending[0]).toMatchObject({
      body: "Same words",
      status: "failed",
    });
    // No page-level alert: the message itself carries the failure and its retry.
    expect(result.current.problem).toBeNull();
    const key = result.current.pending[0]?.key ?? "";
    await act(async () => {
      await result.current.retry(key);
    });
    expect(result.current.pending).toHaveLength(0);
    expect(bodies.map((b) => b.variables.input?.body)).toEqual([
      "Same words",
      "Same words",
    ]);
  });

  test("an empty message is refused before anything shows", async () => {
    const { result } = setup();
    await act(async () => {
      await result.current.send("   ", []);
    });
    expect(result.current.pending).toHaveLength(0);
    expect(result.current.problem).toBe(REQUESTS_MESSAGES.en.thread.needText);
  });
});
