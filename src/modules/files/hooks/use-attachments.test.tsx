import { afterEach, describe, expect, test } from "bun:test";
import { act, cleanup, renderHook } from "@testing-library/react";
import { MESSAGES } from "../../../core/messages";
import { type Entry, useAttachments } from "./use-attachments";

afterEach(cleanup);

const file = (name: string) => new File(["x"], name, { type: "text/plain" });

describe("a kept list of files", () => {
  test("the next mount starts from it, with ids of its own", () => {
    const kept: { current: Entry[] } = { current: [] };
    const mount = () =>
      renderHook(() => useAttachments(MESSAGES.en.files, kept));
    const first = mount();
    act(() => {
      first.result.current.add([file("a.txt"), file("b.txt")], []);
    });
    act(() => first.result.current.remove("file-0"));
    first.unmount();

    const second = mount();
    expect(second.result.current.entries.map((e) => e.file.name)).toEqual([
      "b.txt",
    ]);
    act(() => {
      second.result.current.add([file("c.txt")], []);
    });
    expect(second.result.current.entries.map((e) => e.id)).toEqual([
      "file-1",
      "file-2",
    ]);
  });
});
