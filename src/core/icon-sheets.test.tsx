import { afterEach, describe, expect, test } from "bun:test";
import { Icon } from "@softistx/material/embed";
import { cleanup, render, screen, waitFor } from "@testing-library/react";
import { IconSheets, useHasIcons } from "./icon-sheets";

const realFetch = globalThis.fetch;
afterEach(() => {
  cleanup();
  globalThis.fetch = realFetch;
});

function Probe() {
  return <p data-testid="has">{String(useHasIcons())}</p>;
}

describe("IconSheets", () => {
  test("icons turn unavailable when the sprite sheet fails to load", async () => {
    globalThis.fetch = (() =>
      Promise.reject(new TypeError("network"))) as never;
    render(
      <IconSheets apiBase="https://api.example.com">
        <Icon name="pen" aria-hidden="true" />
        <Probe />
      </IconSheets>,
    );
    expect(screen.getByTestId("has").textContent).toBe("true");
    await waitFor(() =>
      expect(screen.getByTestId("has").textContent).toBe("false"),
    );
  });

  test("no base means no icons", () => {
    render(
      <IconSheets apiBase={null}>
        <Probe />
      </IconSheets>,
    );
    expect(screen.getByTestId("has").textContent).toBe("false");
  });
});
