/**
 * The loader: a few hundred bytes of classic script. It defines `window.PulsarixWidget`
 * (the only global), queues calls, and imports the hashed ESM bundle from the same
 * directory on the first `init`. The bundle's file name is injected at build time;
 * the loader itself is served with a short cache so a new release is picked up.
 */
import { CONTRACT_VERSION } from "./contract";

declare const __WIDGET_FILE__: string;

interface InitOptions {
  projectKey: string;
  locale?: string;
  theme?: string;
  accentColor?: string;
  inheritTheme?: boolean;
  apiBase?: string;
  launcher?: boolean | string | { side?: string; offset?: number | string };
  maskText?: boolean;
  attachments?: boolean;
  privacyUrl?: string;
  pageUrl?: false | ((url: URL) => string | undefined);
  prefill?: { email?: string; title?: string };
  metadata?: unknown;
  fields?: unknown;
  identity?: string;
  target?: Element;
  contract?: number;
}

interface Handle {
  element: { pageUrl?: InitOptions["pageUrl"] };
  open(): void;
  close(): void;
  setLauncherVisible(visible: boolean): void;
  holdLauncher(): () => void;
  identify(token: string | null): void;
  setTheme(theme: string): void;
  setLocale(locale: string): void;
  setMetadata(metadata: unknown): void;
  setFields(fields: unknown): void;
  destroy(): void;
  on(name: string, cb: (e: CustomEvent) => void): () => void;
}

function parseJson(text: string | undefined): unknown {
  if (!text) return undefined;
  try {
    return JSON.parse(text);
  } catch {
    return undefined;
  }
}

const script = document.currentScript as HTMLScriptElement | null;
const base = script?.src ? new URL(".", script.src).href : "";

let handle: Handle | null = null;
let loading: Promise<void> | null = null;
// Bumped by `destroy`: a bundle that resolves after it must not mount.
let generation = 0;
const queue: Array<{ key?: string; run: (h: Handle) => void }> = [];
const listeners: Array<[string, (e: CustomEvent) => void]> = [];

/**
 * Runs `fn` now, or once the bundle has loaded. A keyed call (a setter) replaces the one still
 * queued under its key: only the last value of a setter matters. The others replay in order.
 */
function whenReady(fn: (h: Handle) => void, key?: string) {
  if (handle) return fn(handle);
  if (key) {
    const old = queue.findIndex((entry) => entry.key === key);
    if (old >= 0) queue.splice(old, 1);
  }
  queue.push({ key, run: fn });
}

function init(given: InitOptions): Promise<void> {
  if (loading) {
    // The one option a later call still applies (a script tag may have started the widget).
    const { pageUrl } = given;
    if (pageUrl !== undefined)
      whenReady((h) => {
        h.element.pageUrl = pageUrl;
      }, "pageUrl");
    return loading;
  }
  // A caller newer than this bundle cannot be driven: refuse, never half-mount.
  if (given.contract !== undefined && given.contract > CONTRACT_VERSION) {
    console.warn("[pulsarix] this widget is older than the page asks for");
    return Promise.resolve();
  }
  // The API is the host that served this loader, unless the integrator says otherwise.
  const options = {
    ...given,
    apiBase: given.apiBase ?? (base ? new URL(base).origin : undefined),
  };
  const mine = generation;
  loading = import(/* @vite-ignore */ base + __WIDGET_FILE__)
    .then((mod: { mount: (o: InitOptions) => Handle }) => {
      if (mine !== generation) return;
      handle = mod.mount(options);
      for (const [name, cb] of listeners) handle.on(name, cb);
      for (const entry of queue.splice(0)) entry.run(handle);
    })
    .catch((error: unknown) => {
      if (mine === generation) loading = null;
      console.warn("[pulsarix] the widget could not be loaded", error);
    });
  return loading;
}

window.PulsarixWidget = {
  contract: CONTRACT_VERSION,
  pageUrlOption: true,
  init,
  open: () => whenReady((h) => h.open()),
  close: () => whenReady((h) => h.close()),
  setLauncherVisible: (visible: boolean) =>
    whenReady((h) => h.setLauncherVisible(visible)),
  holdLauncher() {
    // Holds are not keyed (each counts), so each is queued in order; a release that comes before
    // the bundle loads cancels its queued hold.
    let release: (() => void) | null = null;
    let released = false;
    whenReady((h) => {
      if (!released) release = h.holdLauncher();
    });
    return () => {
      released = true;
      release?.();
      release = null;
    };
  },
  identify: (token: string | null) => whenReady((h) => h.identify(token)),
  setTheme: (theme: string) => whenReady((h) => h.setTheme(theme), "theme"),
  setLocale: (locale: string) =>
    whenReady((h) => h.setLocale(locale), "locale"),
  setMetadata: (metadata: unknown) =>
    whenReady((h) => h.setMetadata(metadata), "metadata"),
  setFields: (fields: unknown) =>
    whenReady((h) => h.setFields(fields), "fields"),
  destroy: () => {
    generation++;
    handle?.destroy();
    handle = null;
    loading = null;
    listeners.length = 0;
    queue.length = 0;
  },
  on(name, cb) {
    const entry: [string, (e: CustomEvent) => void] = [name, cb];
    listeners.push(entry);
    const off = handle?.on(name, cb);
    return () => {
      const i = listeners.indexOf(entry);
      if (i >= 0) listeners.splice(i, 1);
      off?.();
    };
  },
};

const data = script?.dataset;
if (data?.projectKey) {
  void init({
    projectKey: data.projectKey,
    locale: data.locale,
    theme: data.theme,
    accentColor: data.accentColor,
    inheritTheme: data.inheritTheme === "false" ? false : undefined,
    apiBase: data.apiBase,
    launcher:
      data.launcher === "false"
        ? false
        : data.launcherSide || data.launcherOffset
          ? { side: data.launcherSide, offset: data.launcherOffset }
          : data.launcher,
    maskText: data.maskText === "true" ? true : undefined,
    attachments: data.attachments === "false" ? false : undefined,
    privacyUrl: data.privacyUrl,
    // An attribute can only say "send none"; a function goes through `init` or `mount()`.
    pageUrl: data.pageUrl === undefined ? undefined : false,
    prefill:
      data.prefillEmail || data.prefillTitle
        ? { email: data.prefillEmail, title: data.prefillTitle }
        : undefined,
    metadata: parseJson(data.metadata),
    fields: parseJson(data.fields),
    identity: data.identity,
  });
}
