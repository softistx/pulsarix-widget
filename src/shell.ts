/**
 * The npm shell behind `mount()`. It must stay tiny: it imports no widget code (only types), so a
 * page that imports the package downloads a few hundred bytes (`scripts/check-size.ts` holds the
 * budget).
 *
 * Hosted mode (default): inject `<apiBase>/widget/v1/loader.js` once per page (with the CSP
 * nonce), wait for the loader and the custom element's definition (10 s at most), check the
 * contract version (`contract.ts`) on both sides, then drive the hosted widget through the
 * loader's API. Calls made before that are queued and replayed in order.
 *
 * Bundled mode (`mode: "bundled"`, and the fallback when the hosted bundle is older than this
 * shell): the full widget is imported lazily from the sibling `./bundled.js` (`./full` in the
 * source).
 *
 * Isolation: nothing here throws into the host. A failed load, a timeout, a contract mismatch or a
 * crash leaves no launcher, logs one `console.warn` and calls `onError`.
 */
import { CONTRACT_VERSION, LOADER_PATH, TAG_NAME } from "./contract";
import type { PulsarixWidgetElement, WidgetEvent } from "./element";
import type { MountOptions, WidgetHandle } from "./mount";

const DEFAULT_TIMEOUT_MS = 10_000;

/** What both modes offer: the handle without its element. */
type Driver = Omit<WidgetHandle, "element">;
type Listener = (event: CustomEvent) => void;
interface Call {
  key?: string;
  run: (driver: Driver) => void;
}

/** The hosted loader's global, as far as the shell needs it. */
interface HostedApi extends Driver {
  contract?: number;
  /** Set by a loader whose widget applies `pageUrl`. */
  pageUrlOption?: boolean;
  init(options: MountOptions & { contract: number }): Promise<void>;
}

/** The bundled fallback, to tell apart from a failure. */
class Fallback extends Error {}

/** One loader injection per page and loader URL, shared by every mount. */
const loaders = new Map<string, Promise<void>>();

const hostedApi = () =>
  (window as unknown as { PulsarixWidget?: HostedApi }).PulsarixWidget;

/** @internal The nonce to use: the option, else the first `script[nonce]` of the document. */
export function nonceOf(option?: string): string | undefined {
  if (option) return option;
  const script = document.querySelector<HTMLScriptElement>("script[nonce]");
  // The attribute is emptied once parsed; the property keeps the value.
  return script?.nonce || script?.getAttribute("nonce") || undefined;
}

function loaderUrl(apiBase: string | undefined): string {
  if (!apiBase) throw new Error("apiBase is required in hosted mode");
  const url = new URL(LOADER_PATH, apiBase);
  if (url.protocol !== "https:" && url.protocol !== "http:")
    throw new Error("apiBase must be an http(s) origin");
  return url.href;
}

/** Injects the loader script once and resolves when it has run. */
function loadLoader(src: string, nonce: string | undefined): Promise<void> {
  if (hostedApi()) return Promise.resolve();
  const known = loaders.get(src);
  if (known) return known;
  const promise = new Promise<void>((resolve, reject) => {
    const script = document.createElement("script");
    script.src = src;
    script.async = true;
    script.referrerPolicy = "origin";
    script.dataset.pulsarixLoader = "";
    if (nonce) {
      script.nonce = nonce;
      script.setAttribute("nonce", nonce);
    }
    script.addEventListener("load", () => resolve());
    script.addEventListener("error", () => {
      script.remove();
      reject(new Error("the loader script could not be loaded"));
    });
    (document.head ?? document.documentElement).append(script);
  });
  // A failed load is forgotten, so a later mount can retry.
  promise.catch(() => loaders.delete(src));
  loaders.set(src, promise);
  return promise;
}

/** @internal Forgets the page's loader state (tests). */
export function resetShell() {
  loaders.clear();
  current = null;
}

let current: { handle: WidgetHandle; alive: () => boolean } | null = null;

/**
 * Mounts the widget. One widget per page: while a mounted one is alive, a second call returns its
 * handle (and warns). Returns at once; the widget appears when it has loaded, and calls made on
 * the handle before are replayed then. Never throws.
 */
export function mount(options: MountOptions): WidgetHandle {
  if (current?.alive()) {
    safeWarn(
      "[pulsarix] the widget is already mounted; the second mount is ignored",
    );
    return current.handle;
  }

  const queue: Call[] = [];
  const listeners: Array<{
    name: WidgetEvent;
    listener: Listener;
    off?: () => void;
  }> = [];
  let driver: Driver | null = null;
  let bundledElement: PulsarixWidgetElement | null = null;
  let dead = false;
  let failed = false;
  let warned = false;
  let hosted: HostedApi | null = null;

  const warnOnce = (message: string) => {
    if (warned) return;
    warned = true;
    safeWarn(message);
  };

  const fail = (error: unknown) => {
    if (dead || failed) return;
    failed = true;
    queue.length = 0;
    warnOnce(`[pulsarix] the widget is not shown: ${reasonOf(error)}`);
    try {
      options.onError?.(error);
    } catch {
      // the host's handler is the host's problem
    }
  };

  /** Runs a call on the driver, or queues it; a crash is one warning, never a throw. */
  const whenReady = (run: (d: Driver) => void, key?: string) => {
    if (dead || failed) return;
    if (!driver) {
      if (key) {
        const old = queue.findIndex((entry) => entry.key === key);
        if (old >= 0) queue.splice(old, 1);
      }
      queue.push({ key, run });
      return;
    }
    try {
      run(driver);
    } catch (error) {
      warnOnce(`[pulsarix] a widget call failed: ${reasonOf(error)}`);
    }
  };

  const attach = (ready: Driver, element: PulsarixWidgetElement | null) => {
    driver = ready;
    bundledElement = element;
    for (const entry of listeners) {
      try {
        entry.off = ready.on(entry.name, entry.listener);
      } catch (error) {
        warnOnce(`[pulsarix] a widget call failed: ${reasonOf(error)}`);
      }
    }
    for (const call of queue.splice(0)) {
      try {
        call.run(ready);
      } catch (error) {
        warnOnce(`[pulsarix] a widget call failed: ${reasonOf(error)}`);
      }
    }
  };

  const startBundled = async () => {
    const { mount: mountFull } = await import("./full");
    if (dead) return;
    const handle = mountFull(options);
    attach(handle, handle.element);
  };

  const startHosted = async () => {
    const timeout = options.timeout ?? DEFAULT_TIMEOUT_MS;
    let timer: ReturnType<typeof setTimeout> | undefined;
    const limit = new Promise<never>((_, reject) => {
      timer = setTimeout(
        () => reject(new Error(`no answer in ${timeout} ms`)),
        timeout,
      );
    });
    const within = <T>(step: Promise<T>) => Promise.race([step, limit]);
    try {
      const src = loaderUrl(options.apiBase);
      await within(loadLoader(src, nonceOf(options.nonce)));
      if (dead) return;
      const api = hostedApi();
      if (!api) throw new Error("the loader did not define the widget API");
      checkContract(api.contract, "the hosted loader");
      // A privacy option is never silently ignored: a hosted widget that does not know it is
      // not used (and one a script tag already started is removed).
      const needsPageUrl = options.pageUrl !== undefined;
      if (needsPageUrl && !api.pageUrlOption) {
        api.destroy();
        throw new Fallback("the hosted loader does not know pageUrl");
      }
      hosted = api;
      const {
        mode: _m,
        nonce: _n,
        timeout: _t,
        onError: _e,
        ...rest
      } = options;
      await within(api.init({ ...rest, contract: CONTRACT_VERSION }));
      if (dead) return;
      await within(customElements.whenDefined(TAG_NAME));
      if (dead) return;
      const element = customElements.get(TAG_NAME) as
        | { contract?: number; pageUrlOption?: boolean }
        | undefined;
      try {
        checkContract(element?.contract, "the hosted element");
        if (needsPageUrl && !element?.pageUrlOption)
          throw new Error("the hosted element does not know pageUrl");
      } catch (error) {
        api.destroy();
        hosted = null;
        throw error;
      }
      attach(api, null);
    } finally {
      clearTimeout(timer);
    }
  };

  const start = async () => {
    try {
      if (typeof document === "undefined") return;
      if (options.mode === "bundled") return await startBundled();
      try {
        await startHosted();
      } catch (error) {
        if (!(error instanceof Fallback)) throw error;
        if (dead) return;
        safeWarn(`[pulsarix] ${error.message}; using the bundled widget`);
        await startBundled();
      }
    } catch (error) {
      if (hosted && !driver) {
        try {
          hosted.destroy();
        } catch {
          // best effort
        }
      }
      fail(error);
    }
  };

  const handle: WidgetHandle = {
    get element() {
      return (bundledElement ??
        document.querySelector(TAG_NAME)) as PulsarixWidgetElement;
    },
    open: () => whenReady((d) => d.open()),
    close: () => whenReady((d) => d.close()),
    setLauncherVisible: (visible) =>
      whenReady((d) => d.setLauncherVisible(visible)),
    holdLauncher() {
      // Each hold counts, so each is queued in order; a release before the load cancels its hold.
      let release: (() => void) | null = null;
      let released = false;
      whenReady((d) => {
        if (!released) release = d.holdLauncher();
      });
      return () => {
        released = true;
        try {
          release?.();
        } catch {
          // the widget is gone
        }
        release = null;
      };
    },
    identify: (token) => whenReady((d) => d.identify(token)),
    setTheme: (theme) => whenReady((d) => d.setTheme(theme), "theme"),
    setLocale: (locale) => whenReady((d) => d.setLocale(locale), "locale"),
    setMetadata: (metadata) =>
      whenReady((d) => d.setMetadata(metadata), "metadata"),
    // A hosted widget older than `fields` has no such setter.
    setFields: (fields) => whenReady((d) => d.setFields?.(fields), "fields"),
    destroy() {
      if (dead) return;
      dead = true;
      queue.length = 0;
      try {
        // Pre-load too: the hosted loader drops a bundle that arrives after it.
        (driver ?? hosted)?.destroy();
      } catch {
        // already gone
      }
      driver = null;
      listeners.length = 0;
    },
    on(name, callback) {
      if (dead || failed) return () => {};
      const entry: (typeof listeners)[number] = {
        name,
        listener: callback,
      };
      listeners.push(entry);
      try {
        if (driver) entry.off = driver.on(name, callback);
      } catch {
        // the widget is gone
      }
      return () => {
        const i = listeners.indexOf(entry);
        if (i >= 0) listeners.splice(i, 1);
        try {
          entry.off?.();
        } catch {
          // the widget is gone
        }
      };
    },
  };

  current = {
    handle,
    // Dead once destroyed, or once the loaded element has left the page (a host that cleared it).
    alive: () =>
      !dead &&
      !failed &&
      (!driver ||
        !!(bundledElement ?? document.querySelector(TAG_NAME))?.isConnected),
  };
  void start();
  return handle;
}

/** Registers the custom element of the bundled widget (loads it first; resolves on its own). */
export function defineWidget(): void {
  import("./full")
    .then((full) => full.defineWidget())
    .catch((error: unknown) => {
      safeWarn(
        `[pulsarix] the widget could not be defined: ${reasonOf(error)}`,
      );
    });
}

/**
 * Compares the other side's contract with this shell's. A side that is older (or silent: bundles
 * from before the contract carry none) falls back to the bundled widget; a newer one cannot be
 * driven by this shell, so nothing is shown.
 */
function checkContract(theirs: number | undefined, who: string) {
  if (theirs === CONTRACT_VERSION) return;
  if (theirs === undefined || theirs < CONTRACT_VERSION)
    throw new Fallback(
      `${who} speaks contract ${theirs ?? "none"}, older than this package's ${CONTRACT_VERSION}`,
    );
  throw new Error(
    `${who} speaks contract ${theirs}, newer than this package's ${CONTRACT_VERSION}: update @softistx/pulsarix-widget`,
  );
}

function reasonOf(error: unknown): string {
  return error instanceof Error ? error.message : "unknown error";
}

function safeWarn(message: string) {
  try {
    console.warn(message);
  } catch {
    // a host that replaced console
  }
}
