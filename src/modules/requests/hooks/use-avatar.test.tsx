import { afterEach, describe, expect, test } from "bun:test";
import { cleanup, renderHook, waitFor } from "@testing-library/react";
import type { ThumbnailSource } from "../components/thread-files";
import { releaseAvatars, useAvatar } from "./use-avatar";

afterEach(() => {
  cleanup();
  releaseAvatars();
});

const PATH = "/public/requests/r1/handler-avatar?v=1";

function source(status: number, calls: string[]): ThumbnailSource {
  return {
    apiBase: "https://api.example.com",
    projectKey: "pk_live_x",
    identity: "tok",
    locale: "en",
    fetch: (async (url: string) => {
      calls.push(url);
      if (status === 0) throw new Error("offline");
      return status === 200
        ? new Response(new Blob(["x"], { type: "image/png" }))
        : new Response("", { status });
    }) as unknown as typeof fetch,
  };
}

describe("avatar cache", () => {
  test("a hit shares one fetch between mounts", async () => {
    const calls: string[] = [];
    const src = source(200, calls);
    const first = renderHook(() => useAvatar(src, PATH));
    await waitFor(() => expect(first.result.current).not.toBeNull());
    const second = renderHook(() => useAvatar(src, PATH));
    await waitFor(() => expect(second.result.current).not.toBeNull());
    expect(calls).toHaveLength(1);
    expect(second.result.current).toBe(first.result.current);
  });

  test("a 404 or a failure is cached: no refetch on the next mount", async () => {
    for (const status of [404, 0]) {
      releaseAvatars();
      const calls: string[] = [];
      const src = source(status, calls);
      const first = renderHook(() => useAvatar(src, PATH));
      await waitFor(() => expect(calls).toHaveLength(1));
      first.unmount();
      const second = renderHook(() => useAvatar(src, PATH));
      await new Promise((resolve) => setTimeout(resolve, 20));
      expect(second.result.current).toBeNull();
      expect(calls).toHaveLength(1);
    }
  });

  test("releaseAvatars clears the cache", async () => {
    const calls: string[] = [];
    const src = source(404, calls);
    renderHook(() => useAvatar(src, PATH));
    await waitFor(() => expect(calls).toHaveLength(1));
    releaseAvatars();
    renderHook(() => useAvatar(src, PATH));
    await waitFor(() => expect(calls).toHaveLength(2));
  });

  test("no path, no fetch", async () => {
    const calls: string[] = [];
    const { result } = renderHook(() => useAvatar(source(200, calls), null));
    await new Promise((resolve) => setTimeout(resolve, 10));
    expect(result.current).toBeNull();
    expect(calls).toHaveLength(0);
  });
});
