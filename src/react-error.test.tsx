import { expect, mock, spyOn, test } from "bun:test";
import { render } from "@testing-library/react";
import { PulsarixWidget } from "./react";

test("a widget that fails to load or mount is reported, not thrown, and leaves no mount", async () => {
  // `mount` throws when it appends its element: the same `.catch` as a failed import handles it.
  const append = spyOn(document.body, "append").mockImplementation(() => {
    throw new Error("append refused");
  });
  const logged = spyOn(console, "error").mockImplementation(() => {});
  const onError = mock((_error: unknown) => {});
  const unhandled = mock(() => {});
  process.on("unhandledRejection", unhandled);
  render(
    <PulsarixWidget
      projectKey="pk_test_1"
      apiBase="https://pulsarix.test"
      launcher={false}
      mode="bundled"
      onError={onError}
    />,
  );
  await new Promise((r) => setTimeout(r, 50));
  process.off("unhandledRejection", unhandled);
  append.mockRestore();
  expect(onError).toHaveBeenCalledTimes(1);
  expect(unhandled).not.toHaveBeenCalled();
  expect(document.querySelectorAll("pulsarix-widget").length).toBe(0);
  expect(JSON.stringify(logged.mock.calls)).not.toContain("pk_test_1");
  logged.mockRestore();
});
