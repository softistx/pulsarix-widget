import type {
  LauncherMode,
  LauncherPlacement,
  Locale,
  PageUrlOption,
  ThemeMode,
} from "./config";
import {
  defineWidget,
  type MountFields,
  type MountMetadata,
  type PulsarixWidgetElement,
  TAG_NAME,
  type WidgetEvent,
} from "./element";

export interface MountOptions {
  projectKey: string;
  /**
   * Any BCP 47 tag (`en` by default). English and French are bundled; another language's texts
   * come from the API, English showing until then.
   */
  locale?: Locale;
  theme?: "light" | "dark" | "auto";
  accentColor?: string;
  /**
   * Wear the host app's `@softistx/material` theme (colours, radius, light or dark) and follow
   * its changes; a token the host lacks keeps the widget's own. `true` by default; an explicit
   * `accentColor` still wins over the host's primary. `false` keeps the widget's own look.
   */
  inheritTheme?: boolean;
  /** Origin of the pulsarix host (`https://pulsarix.example.com`); the loader fills it in. */
  apiBase?: string;
  /**
   * The edge tab: `false` for none, `"auto"`, `"pill"` and `"icon"` (kept for compatibility) for the
   * default one, or `{ side, offset }` for its starting edge (`"right"` default or `"left"`) and
   * height (a fraction from 0, top, to 1, bottom; 0.72 default). The reporter can move it along the
   * edge, and what they chose wins.
   */
  launcher?: boolean | LauncherMode | Partial<LauncherPlacement>;
  /** The screenshot's "Mask the text on the page" option starts on. */
  maskText?: boolean;
  /** `false` hides the screenshot and file controls (`data-attachments="false"`). */
  attachments?: boolean;
  /** Starting values of the form; the reporter can change them. */
  prefill?: { email?: string; title?: string };
  /** Flat strings stored with each report (20 entries, 2 KB at most; the rest is dropped). */
  metadata?: MountMetadata;
  /**
   * Values of the project form's fields, by the field's host key: a starting value in a visible
   * field, the value of a hidden one.
   */
  fields?: MountFields;
  /**
   * The page address sent with a report and each screenshot. By default the page's origin and
   * path. `false`: none leaves the browser. A function: it gets that address (no query, no
   * fragment) when a capture is taken and when the report is sent, and what it returns is sent
   * (cut at any `?` or `#`); `undefined`, or a throw, sends none. Needs widget 0.14.0.
   */
  pageUrl?: PageUrlOption;
  /** Link to your own privacy page, shown after the privacy line (http or https). */
  privacyUrl?: string;
  /**
   * The identity token your server signed for the signed-in user (`<payload>.<signature>`).
   * With it the widget shows New request and My requests; change it later with `identify()`.
   */
  identity?: string;
  /** Where to append the element; `document.body` by default. */
  target?: Element;
  /**
   * `"hosted"` (default): load the widget the pulsarix host serves, so a widget fix reaches the
   * page at its next load without a new package version. `"bundled"`: use the full widget shipped
   * in this package (pinned to its version). A hosted load that fails never throws into the page.
   */
  mode?: "hosted" | "bundled";
  /**
   * The CSP nonce of the injected loader script (hosted mode). By default the first
   * `script[nonce]` of the document.
   */
  nonce?: string;
  /** Hosted mode: how long to wait for the loader and the element, in ms (10 000 by default). */
  timeout?: number;
  /** Called once when the widget could not load or mount (it is also logged, without values). */
  onError?: (error: unknown) => void;
}

export interface WidgetHandle {
  element: PulsarixWidgetElement;
  open(): void;
  close(): void;
  /** Shows or hides the launcher only; an open dialog is never closed or hidden by it. */
  setLauncherVisible(visible: boolean): void;
  /**
   * Hides the launcher until the returned function is called, for a host's own sticky bar.
   * Ref-counted: the launcher stays hidden while any hold is open, and shows again once every
   * hold is released and `setLauncherVisible` is not `false`. Releasing twice does nothing.
   */
  holdLauncher(): () => void;
  /** Signs the reporter in with a signed identity token, or out with `null`. */
  identify(token: string | null): void;
  /** Light or dark now, without a remount; `"auto"` follows the OS, not the host page. */
  setTheme(theme: ThemeMode): void;
  /**
   * Switches the language. The widget's strings change at once; `@softistx/material`'s built-in labels
   * follow when the form is idle (typed fields, type and impact kept, attachments dropped), never
   * during a send, on the confirmation or on the requests view.
   */
  setLocale(locale: Locale): void;
  /** Replaces the metadata sent with the next report (`null` clears it). */
  setMetadata(metadata: MountMetadata | null): void;
  /** Replaces the form field values the host gives (`null` clears them). */
  setFields(fields: MountFields | null): void;
  destroy(): void;
  on(name: WidgetEvent, callback: (event: CustomEvent) => void): () => void;
}

let current: WidgetHandle | null = null;

/**
 * Mounts the widget. One widget per page: while a mounted one is still attached, a second call
 * returns its handle (and warns) instead of adding another element.
 */
export function mount(options: MountOptions): WidgetHandle {
  if (current?.element.isConnected) {
    // The one option a second call still applies: it only ever says what not to send.
    if (options.pageUrl !== undefined)
      current.element.pageUrl = options.pageUrl;
    console.warn(
      "[pulsarix] the widget is already mounted; the second mount is ignored",
    );
    return current;
  }
  defineWidget();
  // An older widget already defined on this page would ignore the option: show nothing instead.
  const defined = customElements.get(TAG_NAME) as { pageUrlOption?: boolean };
  if (options.pageUrl !== undefined && !defined.pageUrlOption)
    throw new Error("the widget on this page does not know the pageUrl option");
  const element = document.createElement(TAG_NAME) as PulsarixWidgetElement;
  applyOptions(element, options);
  if (options.identity) element.identify(options.identity);
  (options.target ?? document.body).append(element);
  // The launcher shows only when the host did not hide it and no hold is open.
  let wanted = true;
  let holds = 0;
  const applyLauncher = () => element.setLauncherVisible(wanted && holds === 0);
  const handle: WidgetHandle = {
    element,
    open: () => element.open(),
    close: () => element.close(),
    setLauncherVisible(visible) {
      wanted = visible;
      applyLauncher();
    },
    holdLauncher() {
      let open = true;
      holds++;
      applyLauncher();
      return () => {
        if (!open) return;
        open = false;
        holds--;
        applyLauncher();
      };
    },
    identify: (token) => element.identify(token),
    setTheme: (theme) => element.setTheme(theme),
    setLocale: (locale) => element.setLocale(locale),
    setMetadata: (metadata) => element.setMetadata(metadata),
    setFields: (fields) => element.setFields(fields),
    destroy: () => element.remove(),
    on(name, callback) {
      const listener = (event: Event) => callback(event as CustomEvent);
      element.addEventListener(name, listener);
      return () => element.removeEventListener(name, listener);
    },
  };
  current = handle;
  return handle;
}

/** Writes the `mount()` options onto the element as the attributes `readConfig` reads. */
export function applyOptions(element: HTMLElement, options: MountOptions) {
  const put = (name: string, value: string | null | undefined | false) => {
    if (value) element.setAttribute(name, value);
  };
  put("project-key", options.projectKey);
  put("locale", options.locale);
  put("theme", options.theme);
  put("accent-color", options.accentColor);
  put("inherit-theme", options.inheritTheme === false && "false");
  put("api-base", options.apiBase);
  put("mask-text", options.maskText && "true");
  put("attachments", options.attachments === false && "false");
  put("privacy-url", options.privacyUrl);
  // A function cannot be an attribute: a property, set before the element can send anything.
  if (options.pageUrl !== undefined)
    (element as PulsarixWidgetElement).pageUrl = options.pageUrl;
  put("prefill-email", options.prefill?.email);
  put("prefill-title", options.prefill?.title);
  put("metadata", options.metadata && JSON.stringify(options.metadata));
  put("fields", options.fields && JSON.stringify(options.fields));
  const { launcher } = options;
  put(
    "launcher",
    launcher === false
      ? "false"
      : typeof launcher === "string"
        ? launcher
        : null,
  );
  if (launcher && typeof launcher === "object") {
    put("launcher-side", launcher.side);
    if (launcher.offset !== undefined)
      put("launcher-offset", String(launcher.offset));
  }
}
