import { afterEach, describe, expect, test } from "bun:test";
import { act, cleanup, renderHook } from "@testing-library/react";
import { TYPING_HOLD_MS, typingDelay, useTyping } from "./use-typing";

const awa = { name: "Awa", avatarUrl: null, isOrganisation: false };
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

afterEach(cleanup);

describe("typingDelay", () => {
  test("is the API's deadline, never more than 3 s after the frame", () => {
    expect(typingDelay(1_000, 0)).toBe(1_000);
    expect(typingDelay(10_000, 0)).toBe(TYPING_HOLD_MS);
    expect(typingDelay(0, 500)).toBe(0);
  });
});

describe("useTyping", () => {
  test("hides the typist at expiresAt", async () => {
    const { result } = renderHook(() => useTyping(() => 0));
    act(() => result.current.show(awa, 40));
    expect(result.current.typist?.name).toBe("Awa");
    await act(() => sleep(80));
    expect(result.current.typist).toBeNull();
  });

  test("a frame that is already over shows nothing; hide clears at once", () => {
    const { result } = renderHook(() => useTyping(() => 100));
    act(() => result.current.show(awa, 50));
    expect(result.current.typist).toBeNull();
    act(() => result.current.show(awa, 100 + 2_000));
    expect(result.current.typist).not.toBeNull();
    act(() => result.current.hide());
    expect(result.current.typist).toBeNull();
  });

  test("a new frame restarts the wait", async () => {
    const { result } = renderHook(() => useTyping(() => 0));
    act(() => result.current.show(awa, 60));
    await act(() => sleep(40));
    act(() => result.current.show(awa, 60));
    await act(() => sleep(40));
    expect(result.current.typist).not.toBeNull();
    await act(() => sleep(60));
    expect(result.current.typist).toBeNull();
  });
});
