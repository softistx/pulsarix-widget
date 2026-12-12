import { CaptureScreenError, captureScreen } from "@softistx/material/capture";

/** The longest side of the flattened export the widget keeps (plan W2b). */
export const MAX_EXPORT_SIDE = 2_560;

export type CaptureFailure =
  | "denied"
  | "unavailable"
  | "maskUnavailable"
  | "failed";

/**
 * Whether the page can be captured here. Since material 3.428 `captureScreen` renders the DOM
 * (`mode: "auto"`) with no permission prompt, so neither `getDisplayMedia` nor a desktop is needed:
 * a phone captures too. It only needs a document that can draw to a canvas. A `display-capture`
 * permissions policy (a framed widget) blocks the screen-share fallback alone, never the DOM
 * rendering, so it no longer hides the option. When this is false the pane offers the upload alone.
 */
export function captureAvailable(): boolean {
  return (
    typeof document !== "undefined" &&
    typeof HTMLCanvasElement !== "undefined" &&
    typeof document.createElement === "function"
  );
}

/** The host element of the shadow root `node` lives in, or null outside a shadow root. */
export function hostOf(node: Node | null): HTMLElement | null {
  const root = node?.getRootNode();
  return root instanceof ShadowRoot ? (root.host as HTMLElement) : null;
}

/**
 * Takes one screenshot of the page with the widget out of it. The page is rendered in the browser
 * with no prompt (`mode: "auto"`, the default; the screen share is only its fallback). The host is
 * hidden with `visibility` rather than `data-capture-exclude`: it must also be out of the frame in
 * the fallback, where material cannot exclude it. It stays mounted, so the form keeps its state and
 * focus can come back, and is restored whatever happens. The host is also excluded from `maskText`,
 * since its own text is not in the frame.
 */
export async function captureWithHostHidden(
  host: HTMLElement | null,
  maskText: boolean,
): Promise<Blob> {
  const previous = host
    ? {
        value: host.style.getPropertyValue("visibility"),
        priority: host.style.getPropertyPriority("visibility"),
      }
    : null;
  host?.style.setProperty("visibility", "hidden", "important");
  try {
    return await captureScreen({
      maskText,
      unmaskSelector: "[data-capture-unmask], pulsarix-widget",
      type: "image/png",
      maxSide: MAX_EXPORT_SIDE,
    });
  } finally {
    if (host && previous) {
      if (previous.value)
        host.style.setProperty("visibility", previous.value, previous.priority);
      else host.style.removeProperty("visibility");
    }
  }
}

/** Maps what `captureScreen` throws to the message key the pane shows. */
export function failureOf(error: unknown): CaptureFailure {
  if (error instanceof CaptureScreenError) {
    if (error.code === "denied") return "denied";
    if (error.code === "unsupported") return "unavailable";
    if (error.code === "mask-unavailable") return "maskUnavailable";
  }
  return "failed";
}
