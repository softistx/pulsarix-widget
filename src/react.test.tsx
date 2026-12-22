import {
  afterEach,
  beforeEach,
  describe,
  expect,
  mock,
  setDefaultTimeout,
  spyOn,
  test,
} from "bun:test";
import { act, render, waitFor } from "@testing-library/react";
import { StrictMode } from "react";
import { CONTRACT_VERSION } from "./contract";
import { defineWidget } from "./element";
import type { WidgetHandle } from "./mount";
import { PulsarixWidget, type PulsarixWidgetProps, usePulsarix } from "./react";
import { resetShell } from "./shell";

const realFetch = globalThis.fetch;
const widgets = () => document.querySelectorAll("pulsarix-widget");

beforeEach(() => {
  globalThis.fetch = mock(
    async () =>
      new Response(JSON.stringify({ data: { widgetForm: null } }), {
        status: 200,
        headers: { "content-type": "application/json" },
      }),
  ) as unknown as typeof fetch;
});
afterEach(() => {
  document.body.innerHTML = "";
  globalThis.fetch = realFetch;
});

const base: PulsarixWidgetProps = {
  projectKey: "pk_test_1",
  apiBase: "https://pulsarix.test",
  launcher: false,
  mode: "bundled",
};

/** Renders the component and captures the handle it reports. */
function setup(strict = false) {
  let handle: WidgetHandle | null = null;
  const onReady = (h: WidgetHandle) => {
    handle = h;
  };
  const tree = (props: PulsarixWidgetProps) => {
    const el = <PulsarixWidget {...props} onReady={onReady} />;
    return strict ? <StrictMode>{el}</StrictMode> : el;
  };
  const view = render(tree(base));
  return {
    handle: () => handle as WidgetHandle | null,
    rerender: (props: PulsarixWidgetProps) => view.rerender(tree(props)),
    unmount: () => view.unmount(),
  };
}

// The first mount imports the whole widget bundle; a slow CI runner needs more than
// waitFor's default 1 s (the remount specs failed there at 1 s).
const SLOW = { timeout: 10_000 };
setDefaultTimeout(20_000);

describe("PulsarixWidget", () => {
  test("mounts one element and removes it on unmount", async () => {
    const t = setup();
    await waitFor(() => expect(widgets().length).toBe(1), SLOW);
    expect(widgets()[0]?.getAttribute("project-key")).toBe("pk_test_1");
    t.unmount();
    expect(widgets().length).toBe(0);
  });

  test("a prop change calls the setters and does not remount", async () => {
    const t = setup();
    await waitFor(() => expect(t.handle()).not.toBeNull(), SLOW);
    expect(widgets().length).toBe(1);
    const first = t.handle() as WidgetHandle;
    const setTheme = mock(first.element.setTheme.bind(first.element));
    const setLocale = mock(first.element.setLocale.bind(first.element));
    const setMetadata = mock(first.element.setMetadata.bind(first.element));
    const identify = mock(first.element.identify.bind(first.element));
    first.element.setTheme = setTheme;
    first.element.setLocale = setLocale;
    first.element.setMetadata = setMetadata;
    first.element.identify = identify;

    act(() =>
      t.rerender({
        ...base,
        theme: "dark",
        locale: "fr",
        metadata: { org: "acme" },
        identity: "a.b",
      }),
    );
    expect(setTheme).toHaveBeenCalledWith("dark");
    expect(setLocale).toHaveBeenCalledWith("fr");
    expect(setMetadata).toHaveBeenCalledWith({ org: "acme" });
    expect(identify).toHaveBeenCalledWith("a.b");

    act(() =>
      t.rerender({
        ...base,
        theme: "dark",
        locale: "fr",
        metadata: { org: "acme" },
      }),
    );
    expect(identify).toHaveBeenLastCalledWith(null);
    expect(setTheme).toHaveBeenCalledTimes(1);
    expect(widgets().length).toBe(1);
    expect(widgets()[0]).toBe(first.element);
    expect(t.handle()).toBe(first);
  });

  test("a launcherVisible change hides and shows the launcher", async () => {
    const t = setup();
    await waitFor(() => expect(t.handle()).not.toBeNull(), SLOW);
    expect(widgets().length).toBe(1);
    const h = t.handle() as WidgetHandle;
    const spy = mock(h.element.setLauncherVisible.bind(h.element));
    h.element.setLauncherVisible = spy;
    act(() => t.rerender({ ...base, launcherVisible: false }));
    expect(spy).toHaveBeenLastCalledWith(false);
    act(() => t.rerender({ ...base, launcherVisible: true }));
    expect(spy).toHaveBeenLastCalledWith(true);
  });

  test("a project key change remounts", async () => {
    const t = setup();
    await waitFor(() => expect(t.handle()).not.toBeNull(), SLOW);
    expect(widgets().length).toBe(1);
    const first = t.handle() as WidgetHandle;
    act(() => t.rerender({ ...base, projectKey: "pk_test_2" }));
    await waitFor(() => expect(t.handle()).not.toBe(first), SLOW);
    await waitFor(() => expect(widgets().length).toBe(1), SLOW);
    expect(first.element.isConnected).toBe(false);
    expect(widgets().length).toBe(1);
    expect(widgets()[0]?.getAttribute("project-key")).toBe("pk_test_2");
  });

  test("an API base change remounts", async () => {
    const t = setup();
    await waitFor(() => expect(t.handle()).not.toBeNull(), SLOW);
    expect(widgets().length).toBe(1);
    const first = t.handle() as WidgetHandle;
    act(() => t.rerender({ ...base, apiBase: "https://other.test" }));
    await waitFor(() => expect(t.handle()).not.toBe(first), SLOW);
    await waitFor(() => expect(widgets().length).toBe(1), SLOW);
    expect(widgets().length).toBe(1);
  });

  test("StrictMode's double effect leaves exactly one widget", async () => {
    const t = setup(true);
    await waitFor(() => expect(t.handle()).not.toBeNull(), SLOW);
    await new Promise((r) => setTimeout(r, 20));
    expect(widgets().length).toBe(1);
    t.unmount();
    expect(widgets().length).toBe(0);
  });

  test("an unmount before the widget has loaded mounts nothing", async () => {
    const t = setup();
    t.unmount();
    await new Promise((r) => setTimeout(r, 20));
    expect(widgets().length).toBe(0);
  });
});

const seen: Array<WidgetHandle | null> = [];
function Probe() {
  seen.push(usePulsarix(base));
  return null;
}

describe("usePulsarix", () => {
  test("returns null first, then the handle", async () => {
    seen.length = 0;
    render(<Probe />);
    expect(seen[0]).toBeNull();
    await waitFor(() => expect(seen.at(-1)).not.toBeNull(), SLOW);
  });
});

describe("hosted mode (the default)", () => {
  const hostedProps = {
    projectKey: "pk_test_1",
    apiBase: "https://pulsarix.test",
    launcher: false,
  } as const;
  const log: string[] = [];
  const fake = () => ({
    contract: CONTRACT_VERSION,
    init: mock(async (options: { projectKey: string }) => {
      log.push(`init:${options.projectKey}`);
    }),
    open: () => log.push("open"),
    close: () => log.push("close"),
    setLauncherVisible: (v: boolean) => log.push(`visible:${v}`),
    holdLauncher: () => () => {},
    identify: (t: string | null) => log.push(`identify:${t}`),
    setTheme: (t: string) => log.push(`theme:${t}`),
    setLocale: (l: string) => log.push(`locale:${l}`),
    setMetadata: () => log.push("metadata"),
    destroy: () => log.push("destroy"),
    on: () => () => {},
  });
  const g = window as unknown as { PulsarixWidget?: unknown };

  beforeEach(() => {
    log.length = 0;
    // The hosted loader has already run: no script is injected.
    g.PulsarixWidget = fake();
    defineWidget();
  });
  afterEach(() => {
    Reflect.deleteProperty(g, "PulsarixWidget");
    resetShell();
  });

  test("drives the hosted widget, applies prop changes and destroys it on unmount", async () => {
    const view = render(<PulsarixWidget {...hostedProps} />);
    await waitFor(() => expect(log).toContain("init:pk_test_1"), SLOW);
    expect(widgets().length).toBe(0); // the fake loader adds no element: nothing local
    view.rerender(<PulsarixWidget {...hostedProps} theme="dark" />);
    await waitFor(() => expect(log).toContain("theme:dark"), SLOW);
    view.unmount();
    expect(log.at(-1)).toBe("destroy");
  });

  test("a loader that cannot be injected reports through onError and never throws", async () => {
    Reflect.deleteProperty(g, "PulsarixWidget");
    (
      window as unknown as {
        happyDOM: { settings: { disableJavaScriptFileLoading: boolean } };
      }
    ).happyDOM.settings.disableJavaScriptFileLoading = true;
    const warn = spyOn(console, "warn").mockImplementation(() => {});
    const onError = mock((_error: unknown) => {});
    render(<PulsarixWidget {...hostedProps} onError={onError} />);
    await waitFor(() => expect(onError).toHaveBeenCalledTimes(1), SLOW);
    expect(warn).toHaveBeenCalledTimes(1);
    expect(JSON.stringify(warn.mock.calls)).not.toContain("pk_test_1");
    warn.mockRestore();
  });
});
