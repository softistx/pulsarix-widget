import { afterEach, describe, expect, mock, test } from "bun:test";

const captureScreen = mock(async (_options: unknown) => new Blob(["x"]));
mock.module("@softistx/material/capture", () => ({
  CaptureScreenError: class extends Error {
    constructor(
      readonly code: string,
      message: string,
    ) {
      super(message);
    }
  },
  captureScreen,
}));

const { captureAvailable, captureWithHostHidden, MAX_EXPORT_SIDE } =
  await import("./capture");

afterEach(() => {
  captureScreen.mockClear();
});

describe("captureAvailable", () => {
  test("is offered without getDisplayMedia, since the page is rendered in the DOM", () => {
    Object.defineProperty(navigator, "mediaDevices", {
      value: undefined,
      configurable: true,
    });
    expect(navigator.mediaDevices?.getDisplayMedia).toBeUndefined();
    expect(captureAvailable()).toBe(true);
  });

  test("is not blocked by a display-capture permissions policy", () => {
    Object.defineProperty(document, "permissionsPolicy", {
      value: { allowsFeature: () => false },
      configurable: true,
    });
    expect(captureAvailable()).toBe(true);
    Reflect.deleteProperty(document, "permissionsPolicy");
  });
});

describe("captureWithHostHidden", () => {
  test("hides the host during the capture, restores it, and bounds the image", async () => {
    const host = document.createElement("div");
    let during = "";
    captureScreen.mockImplementationOnce(async () => {
      during = host.style.getPropertyValue("visibility");
      return new Blob(["x"]);
    });
    await captureWithHostHidden(host, true);
    expect(during).toBe("hidden");
    expect(host.style.getPropertyValue("visibility")).toBe("");
    expect(captureScreen).toHaveBeenCalledWith(
      expect.objectContaining({ maskText: true, maxSide: MAX_EXPORT_SIDE }),
    );
    expect(captureScreen.mock.calls[0]?.[0]).not.toHaveProperty("mode");
  });
});
