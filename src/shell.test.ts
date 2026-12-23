import {
  afterEach,
  beforeEach,
  describe,
  expect,
  mock,
  spyOn,
  test,
} from "bun:test";
import { CONTRACT_VERSION, TAG_NAME } from "./contract";
import { defineWidget as defineReal } from "./element";
import type { WidgetHandle } from "./mount";
import { mount, resetShell } from "./shell";

const g = window as unknown as { PulsarixWidget?: unknown };
const realFetch = globalThis.fetch;
const settle = () => new Promise((resolve) => setTimeout(resolve, 0));
const scripts = () => injected;
const BASE = { projectKey: "pk_test_1", apiBase: "https://pulsarix.test" };

let handle: WidgetHandle | null = null;
let calls: string[] = [];
let inits: unknown[] = [];

/** What the hosted loader defines once it has run, with a contract of our choosing. */
function hostedLoader(
  contract: number | undefined,
  over: Record<string, unknown> = {},
) {
  g.PulsarixWidget = {
    contract,
    init: mock(async (options: unknown) => {
      inits.push(options);
      defineReal();
    }),
    open: () => calls.push("open"),
    close: () => calls.push("close"),
    setLauncherVisible: (v: boolean) => calls.push(`visible:${v}`),
    holdLauncher: () => {
      calls.push("hold");
      return () => calls.push("release");
    },
    identify: (t: string | null) => calls.push(`identify:${t}`),
    setTheme: (t: string) => calls.push(`theme:${t}`),
    setLocale: (l: string) => calls.push(`locale:${l}`),
    setMetadata: (m: unknown) => calls.push(`metadata:${JSON.stringify(m)}`),
    destroy: () => calls.push("destroy"),
    on: (name: string) => {
      calls.push(`on:${name}`);
      return () => calls.push(`off:${name}`);
    },
    ...over,
  };
}
/** The injected script has run: the loader's global exists and `load` fires. */
function finishLoad(contract: number | undefined) {
  hostedLoader(contract);
  scripts()[0]?.dispatchEvent(new Event("load"));
}

let injected: HTMLScriptElement[] = [];
let append: ReturnType<typeof spyOn<HTMLElement, "append">>;

beforeEach(() => {
  // The injected script is captured, never fetched: the specs fire `load` and `error` themselves.
  injected = [];
  append = spyOn(document.head, "append").mockImplementation(((
    ...nodes: HTMLScriptElement[]
  ) => {
    injected.push(...nodes);
  }) as never);
  calls = [];
  inits = [];
  globalThis.fetch = mock(
    async () =>
      new Response(JSON.stringify({ data: { widgetForm: null } }), {
        status: 200,
        headers: { "content-type": "application/json" },
      }),
  ) as unknown as typeof fetch;
});
afterEach(() => {
  append.mockRestore();
  handle?.destroy();
  handle = null;
  document.head.innerHTML = "";
  document.body.innerHTML = "";
  Reflect.deleteProperty(g, "PulsarixWidget");
  resetShell();
  globalThis.fetch = realFetch;
});

describe("hosted mode", () => {
  test("injects the hosted loader once, with the option nonce", async () => {
    handle = mount({ ...BASE, nonce: "abc123" });
    const [script] = scripts();
    expect(scripts().length).toBe(1);
    expect(script?.src).toBe("https://pulsarix.test/widget/v1/loader.js");
    expect(script?.getAttribute("nonce")).toBe("abc123");
    expect(script?.async).toBe(true);
    // A second mount after a destroy reuses the pending script instead of adding another.
    handle.destroy();
    handle = mount({ ...BASE });
    expect(scripts().length).toBe(1);
  });

  test("reads the nonce of the first script[nonce] by default", () => {
    const own = document.createElement("script");
    own.setAttribute("nonce", "from-page");
    document.body.append(own);
    handle = mount(BASE);
    expect(scripts()[0]?.getAttribute("nonce")).toBe("from-page");
  });

  test("adds no nonce when the page has none", () => {
    handle = mount(BASE);
    expect(scripts()[0]?.hasAttribute("nonce")).toBe(false);
  });

  test("queues calls made before the load and replays them in order, last setter wins", async () => {
    handle = mount({ ...BASE, theme: "light" });
    handle.open();
    handle.identify("a.b");
    handle.setTheme("light");
    handle.setLocale("fr");
    handle.setTheme("dark");
    const release = handle.holdLauncher();
    const off = handle.on("pulsarix:open", () => {});
    expect(calls).toEqual([]);
    finishLoad(CONTRACT_VERSION);
    await settle();
    await settle();
    expect(inits.length).toBe(1);
    expect(inits[0]).toMatchObject({
      projectKey: "pk_test_1",
      apiBase: "https://pulsarix.test",
      contract: CONTRACT_VERSION,
    });
    expect(inits[0]).not.toHaveProperty("mode");
    expect(inits[0]).not.toHaveProperty("nonce");
    expect(calls).toEqual([
      "on:pulsarix:open",
      "open",
      "identify:a.b",
      "locale:fr",
      "theme:dark",
      "hold",
    ]);
    // After the load, calls go straight through.
    handle.close();
    release();
    off();
    expect(calls.slice(-3)).toEqual(["close", "release", "off:pulsarix:open"]);
  });

  test("a hold released before the load is never taken", async () => {
    handle = mount(BASE);
    handle.holdLauncher()();
    finishLoad(CONTRACT_VERSION);
    await settle();
    await settle();
    expect(calls).not.toContain("hold");
  });

  test("destroy before the load drives nothing", async () => {
    handle = mount(BASE);
    handle.open();
    handle.destroy();
    finishLoad(CONTRACT_VERSION);
    await settle();
    await settle();
    expect(inits.length).toBe(0);
    expect(calls).toEqual([]);
  });

  test("a second mount while one is alive returns the first handle", () => {
    const warn = spyOn(console, "warn").mockImplementation(() => {});
    handle = mount(BASE);
    expect(mount(BASE)).toBe(handle);
    expect(warn).toHaveBeenCalledTimes(1);
    warn.mockRestore();
  });

  test("never injects a script on the server", () => {
    const real = globalThis.document;
    // biome-ignore lint/suspicious/noExplicitAny: simulating a server
    (globalThis as any).document = undefined;
    let result: WidgetHandle | undefined;
    try {
      result = mount(BASE);
      result.open();
      result.destroy();
    } finally {
      globalThis.document = real;
    }
    expect(scripts().length).toBe(0);
  });
});

describe("isolation", () => {
  test("a timeout warns once, calls onError, and later calls do nothing", async () => {
    const warn = spyOn(console, "warn").mockImplementation(() => {});
    const onError = mock((_e: unknown) => {});
    handle = mount({ ...BASE, timeout: 20, onError });
    handle.open();
    await new Promise((r) => setTimeout(r, 60));
    expect(warn).toHaveBeenCalledTimes(1);
    expect(String(warn.mock.calls[0]?.[0])).not.toContain("pk_test_1");
    expect(onError).toHaveBeenCalledTimes(1);
    expect(() => {
      handle?.open();
      handle?.setTheme("dark");
      handle?.holdLauncher()();
      handle?.on("pulsarix:open", () => {})();
      handle?.destroy();
    }).not.toThrow();
    expect(warn).toHaveBeenCalledTimes(1);
    expect(document.querySelector(TAG_NAME)).toBeNull();
    warn.mockRestore();
  });

  test("a script that fails to load warns once and mounts nothing", async () => {
    const warn = spyOn(console, "warn").mockImplementation(() => {});
    const onError = mock((_e: unknown) => {});
    handle = mount({ ...BASE, onError });
    scripts()[0]?.dispatchEvent(new Event("error"));
    await settle();
    expect(warn).toHaveBeenCalledTimes(1);
    expect(onError).toHaveBeenCalledTimes(1);
    // The failed script is forgotten: a later mount tries again.
    handle.destroy();
    handle = mount(BASE);
    expect(scripts().length).toBe(2);
    warn.mockRestore();
  });

  test("a missing apiBase warns once and never throws", async () => {
    const warn = spyOn(console, "warn").mockImplementation(() => {});
    expect(() => {
      handle = mount({ projectKey: "pk_test_1" });
    }).not.toThrow();
    await settle();
    expect(warn).toHaveBeenCalledTimes(1);
    expect(scripts().length).toBe(0);
    warn.mockRestore();
  });

  test("a crash in a driven call is one warning, not a throw", async () => {
    const warn = spyOn(console, "warn").mockImplementation(() => {});
    handle = mount(BASE);
    hostedLoader(CONTRACT_VERSION, {
      open() {
        throw new Error("boom");
      },
    });
    scripts()[0]?.dispatchEvent(new Event("load"));
    await settle();
    await settle();
    expect(() => {
      handle?.open();
      handle?.open();
    }).not.toThrow();
    expect(warn).toHaveBeenCalledTimes(1);
    warn.mockRestore();
  });

  test("an init that rejects leaves no launcher and one warning", async () => {
    const warn = spyOn(console, "warn").mockImplementation(() => {});
    handle = mount(BASE);
    hostedLoader(CONTRACT_VERSION, {
      init: async () => {
        throw new Error("bundle refused");
      },
    });
    scripts()[0]?.dispatchEvent(new Event("load"));
    await settle();
    await settle();
    expect(warn).toHaveBeenCalledTimes(1);
    expect(calls).toContain("destroy");
    warn.mockRestore();
  });
});

describe("contract", () => {
  test("a hosted loader newer than the shell: nothing shown, one warning", async () => {
    const warn = spyOn(console, "warn").mockImplementation(() => {});
    const onError = mock((_e: unknown) => {});
    handle = mount({ ...BASE, onError });
    finishLoad(CONTRACT_VERSION + 1);
    await settle();
    await settle();
    expect(inits.length).toBe(0);
    expect(warn).toHaveBeenCalledTimes(1);
    expect(String(warn.mock.calls[0]?.[0])).toContain("update");
    expect(onError).toHaveBeenCalledTimes(1);
    expect(document.querySelector(TAG_NAME)).toBeNull();
    warn.mockRestore();
  });

  for (const hosted of [CONTRACT_VERSION - 1, undefined]) {
    test(`a shell newer than the hosted loader (${hosted ?? "no contract"}) falls back to the bundled widget`, async () => {
      const warn = spyOn(console, "warn").mockImplementation(() => {});
      handle = mount({ ...BASE, launcher: false });
      handle.setTheme("dark");
      finishLoad(hosted);
      await new Promise((r) => setTimeout(r, 50));
      expect(inits.length).toBe(0);
      const element = document.querySelector(TAG_NAME);
      expect(element).not.toBeNull();
      expect(handle.element).toBe(element as never);
      expect(warn).toHaveBeenCalledTimes(1);
      expect(String(warn.mock.calls[0]?.[0])).toContain("bundled");
      warn.mockRestore();
    });
  }

  test("a hosted element older than the shell is destroyed and the bundled widget takes over", async () => {
    const warn = spyOn(console, "warn").mockImplementation(() => {});
    defineReal();
    const ctor = customElements.get(TAG_NAME) as unknown as {
      contract: number;
    };
    handle = mount({ ...BASE, launcher: false });
    finishLoad(CONTRACT_VERSION);
    ctor.contract = CONTRACT_VERSION - 1;
    try {
      await new Promise((r) => setTimeout(r, 50));
    } finally {
      ctor.contract = CONTRACT_VERSION;
    }
    expect(calls).toContain("destroy");
    expect(document.querySelectorAll(TAG_NAME).length).toBe(1);
    warn.mockRestore();
  });

  test("the loader refuses a caller newer than itself", async () => {
    const warn = spyOn(console, "warn").mockImplementation(() => {});
    (globalThis as unknown as { __WIDGET_FILE__: string }).__WIDGET_FILE__ =
      "./never.js";
    const path = "./loader";
    await import(path);
    const api = (
      window as unknown as {
        PulsarixWidget: {
          contract: number;
          init(o: unknown): Promise<void>;
          destroy(): void;
        };
      }
    ).PulsarixWidget;
    expect(api.contract).toBe(CONTRACT_VERSION);
    await api.init({ projectKey: "pk", contract: CONTRACT_VERSION + 1 });
    expect(warn).toHaveBeenCalledTimes(1);
    api.destroy();
    warn.mockRestore();
    Reflect.deleteProperty(globalThis, "__WIDGET_FILE__");
  });
});

describe("bundled mode", () => {
  test("imports the full widget locally and injects no script", async () => {
    handle = mount({ ...BASE, mode: "bundled", launcher: false });
    handle.setTheme("dark");
    await new Promise((r) => setTimeout(r, 50));
    expect(scripts().length).toBe(0);
    const element = document.querySelector(TAG_NAME) as HTMLElement;
    expect(element).not.toBeNull();
    expect(handle.element).toBe(element as never);
    expect(element.getAttribute("project-key")).toBe("pk_test_1");
    handle.destroy();
    expect(document.querySelector(TAG_NAME)).toBeNull();
  });

  test("a mount that throws reports once and never throws into the host", async () => {
    const warn = spyOn(console, "warn").mockImplementation(() => {});
    const append = spyOn(document.body, "append").mockImplementation(() => {
      throw new Error("append refused");
    });
    const onError = mock((_e: unknown) => {});
    handle = mount({ ...BASE, mode: "bundled", onError });
    await new Promise((r) => setTimeout(r, 50));
    append.mockRestore();
    expect(onError).toHaveBeenCalledTimes(1);
    expect(warn).toHaveBeenCalledTimes(1);
    warn.mockRestore();
  });
});

describe("the pageUrl option in hosted mode", () => {
  const run = async (over: Record<string, unknown>) => {
    handle = mount({ ...BASE, pageUrl: false });
    hostedLoader(CONTRACT_VERSION, over);
    scripts()[0]?.dispatchEvent(new Event("load"));
    for (let i = 0; i < 10; i++) await settle();
  };

  test("the injected script sends only the origin as its referrer", () => {
    handle = mount(BASE);
    expect(scripts()[0]?.referrerPolicy).toBe("origin");
  });

  test("a hosted loader that knows it receives the option", async () => {
    await run({ pageUrlOption: true });
    // The element here is the real one, already defined by this file.
    expect(inits[0]).toMatchObject({ pageUrl: false });
    expect(calls).not.toContain("destroy");
  });

  test("an older hosted loader is not used: the bundled widget applies it", async () => {
    const warn = spyOn(console, "warn").mockImplementation(() => {});
    await run({});
    await handle?.element;
    expect(inits).toEqual([]);
    expect(calls).toContain("destroy");
    expect(String(warn.mock.calls[0]?.[0])).toContain(
      "does not know pageUrl; using the bundled widget",
    );
    warn.mockRestore();
  });
});
