import { adoptStyles } from "@softistx/material/embed";
import { createRoot, type Root } from "react-dom/client";
import { App } from "./app";
import {
  bundledLanguage,
  type HostFields,
  identityOf,
  type Locale,
  localeTagOf,
  OBSERVED_ATTRIBUTES,
  type PageUrlOption,
  readConfig,
  type ThemeMode,
  type WidgetConfig,
} from "./config";
import { CONTRACT_VERSION, TAG_NAME } from "./contract";
import { MESSAGES } from "./core/messages";
import { createHostFollower } from "./core/theme/inherit";
import { themeCssFor, themeNameFor } from "./core/theme/theme";
import widgetCss from "./generated/widget-css";

export { TAG_NAME };

const THEMES: readonly string[] = ["light", "dark", "auto"];

/** Values of the project form's fields, by the field's host key. */
export type MountFields = HostFields;

/** Flat strings stored with each report. */
export type MountMetadata = Record<string, string | number | boolean>;

export type WidgetEvent =
  | "pulsarix:ready"
  | "pulsarix:open"
  | "pulsarix:close"
  | "pulsarix:submit"
  | "pulsarix:reply"
  | "pulsarix:unread"
  | "pulsarix:erase"
  | "pulsarix:error";

/**
 * `<pulsarix-widget>`: an open shadow root holding material's stylesheet, the
 * generated theme and the React tree. Nothing is added to the page's document:
 * no style element, no global, no portal in `document.body`.
 */
export class PulsarixWidgetElement extends HTMLElement {
  /** The version of the contract the npm shell checks (see `contract.ts`). */
  static readonly contract = CONTRACT_VERSION;
  /** Says this element applies `pageUrl`; an older one would ignore it. */
  static readonly pageUrlOption = true;
  static observedAttributes = [...OBSERVED_ATTRIBUTES];

  #root: Root | null = null;
  #shadow: ShadowRoot | null = null;
  #open = false;
  #releaseBase: (() => void) | null = null;
  #releaseTheme: (() => void) | null = null;
  #themeFor: string | null = null;
  #media: MediaQueryList | null = null;
  #onScheme = () => this.#render();
  // `setTheme("light" | "dark")` was called: the widget's mode is that one, whatever the host says.
  #pinnedMode = false;
  #host = createHostFollower(
    document,
    () => ({
      inherit: this.config.inheritTheme,
      accent: this.config.accentColor !== null,
    }),
    () => this.#render(),
  );

  /**
   * The token given by `identify()` / `mount({ identity })`. It is kept here, not written as an
   * attribute, so it does not sit in the page's DOM; only a declarative `data-identity` does.
   */
  #identity: string | null = null;
  #launcherVisible = true;
  #pageUrl: PageUrlOption | undefined;

  /**
   * The `pageUrl` option (see `mount()`). The property wins over the `page-url` attribute, which
   * can only say "send none": any value of it does.
   */
  get pageUrl(): PageUrlOption | undefined {
    if (this.#pageUrl !== undefined) return this.#pageUrl;
    return this.hasAttribute("page-url") ? false : undefined;
  }

  set pageUrl(value: PageUrlOption | undefined) {
    this.#pageUrl = value;
    this.#render();
  }

  get config(): WidgetConfig {
    const config = readConfig((name) => this.getAttribute(name));
    return this.#identity
      ? { ...config, identity: identityOf(this.#identity) ?? config.identity }
      : config;
  }

  get isOpen(): boolean {
    return this.#open;
  }

  connectedCallback() {
    if (this.#root) return;
    // Set before the element was defined, `pageUrl` is an own property hiding the accessor.
    if (Object.hasOwn(this, "pageUrl")) {
      const early = this.pageUrl;
      delete (this as { pageUrl?: PageUrlOption }).pageUrl;
      this.pageUrl = early;
    }
    this.#shadow = this.shadowRoot ?? this.attachShadow({ mode: "open" });
    this.#releaseBase = adoptStyles(this.#shadow, widgetCss);
    this.#root = createRoot(this.#shadow);
    this.#media = window.matchMedia?.("(prefers-color-scheme: dark)") ?? null;
    this.#media?.addEventListener("change", this.#onScheme);
    this.#host.sync();
    this.#render();
    // Async: a listener added right after `mount()` returns still hears it.
    queueMicrotask(() => {
      this.#emit("pulsarix:ready");
      if (!this.config.projectKey)
        this.#emit("pulsarix:error", { code: "config" });
    });
  }

  disconnectedCallback() {
    this.#media?.removeEventListener("change", this.#onScheme);
    this.#media = null;
    this.#host.stop();
    this.#root?.unmount();
    this.#root = null;
    this.#releaseTheme?.();
    this.#releaseBase?.();
    this.#releaseTheme = this.#releaseBase = null;
    this.#themeFor = null;
    this.#pinnedMode = false;
    this.#open = false;
  }

  attributeChangedCallback(name: string) {
    // A `theme` written as an attribute (mount, markup) is the host's own choice again: it no
    // longer pins the mode a previous `setTheme` set.
    if (name === "theme") this.#pinnedMode = false;
    if (!this.#root) return;
    this.#host.sync();
    this.#render();
  }

  /**
   * Signs the reporter in with the identity token the host's server signed, or out with `null`
   * (on the host's sign-out): the dialog then shows or drops New request and My requests.
   */
  identify(token: string | null) {
    this.#identity = token || null;
    if (!token) this.removeAttribute("identity"); // drops a declarative `data-identity` too
    this.#render();
  }

  /** Shows or hides the launcher only; an open dialog stays. */
  setLauncherVisible(visible: boolean) {
    this.#launcherVisible = visible;
    this.#render();
  }

  /**
   * Changes the widget's own light or dark mode at run time. No remount: an open dialog and its
   * draft stay as they are. `"auto"` follows the OS (`prefers-color-scheme`), never the host
   * page's own mode: pass `"light"` or `"dark"` to follow the host's. With `inheritTheme`, an
   * explicit `"light"` or `"dark"` wins over the host's mode, `"auto"` gives it back to the host.
   */
  setTheme(theme: ThemeMode) {
    if (!THEMES.includes(theme)) return;
    // An explicit mode beats the inherited host mode; `"auto"` hands the choice back to it.
    this.setAttribute("theme", theme);
    this.#pinnedMode = theme !== "auto";
    this.#render();
  }

  /**
   * Changes the language at run time (any BCP 47 tag); the dialog and its draft stay. What is not
   * a tag is ignored.
   */
  setLocale(locale: Locale) {
    const tag = localeTagOf(locale);
    if (tag) this.setAttribute("locale", tag);
  }

  /**
   * Replaces the metadata sent with the next report (the same limits as `mount()`); `null` or
   * `{}` clears it. A report already sent is not changed, and the draft stays.
   */
  setMetadata(metadata: MountMetadata | null) {
    if (
      metadata &&
      typeof metadata === "object" &&
      Object.keys(metadata).length
    )
      this.setAttribute("metadata", JSON.stringify(metadata));
    else this.removeAttribute("metadata");
  }

  /**
   * Replaces the form field values the host gives (the same shape as `mount()`); `null` or `{}`
   * clears them. What the reporter typed is kept.
   */
  setFields(fields: MountFields | null) {
    if (fields && typeof fields === "object" && Object.keys(fields).length)
      this.setAttribute("fields", JSON.stringify(fields));
    else this.removeAttribute("fields");
  }

  open() {
    this.#setOpen(true);
  }

  close() {
    this.#setOpen(false);
  }

  #setOpen(next: boolean) {
    if (this.#open === next) return;
    this.#open = next;
    this.#render();
    this.#emit(next ? "pulsarix:open" : "pulsarix:close");
  }

  #emit(name: WidgetEvent, detail: object = {}) {
    this.dispatchEvent(new CustomEvent(name, { detail, composed: true }));
  }

  #render() {
    if (!this.#root || !this.#shadow) return;
    const config = this.config;
    const themeKey = config.accentColor ?? "";
    if (this.#themeFor !== themeKey) {
      this.#releaseTheme?.();
      this.#releaseTheme = adoptStyles(
        this.#shadow,
        themeCssFor(config.accentColor),
      );
      this.#themeFor = themeKey;
    }
    // With the host's tokens, the widget's scheme is the host's (they are its current mode's
    // values); the `theme` option then only decides when the host does not say.
    const dark = this.#pinnedMode
      ? config.theme === "dark"
      : (this.#host.current.dark ??
        (config.theme === "dark" ||
          (config.theme === "auto" && !!this.#media?.matches)));
    // The widget's own resolved scheme drives `color-scheme` (base.css); nothing is inherited.
    this.setAttribute("data-resolved-theme", dark ? "dark" : "light");
    this.#root.render(
      <App
        themeName={themeNameFor(config.accentColor)}
        hostTokens={this.#host.current.tokens}
        messages={MESSAGES[bundledLanguage(config.locale) ?? "en"]}
        locale={config.locale}
        projectKey={config.projectKey}
        apiBase={config.apiBase}
        dark={dark}
        open={this.#open}
        launcher={this.getAttribute("launcher") !== "false"}
        launcherMode={config.launcherMode}
        launcherVisible={this.#launcherVisible}
        maskText={config.maskText}
        attachments={config.attachments}
        prefill={config.prefill}
        metadata={config.metadata}
        fields={config.fields}
        privacyUrl={config.privacyUrl}
        pageUrl={this.pageUrl}
        identity={config.identity}
        placement={config.launcher}
        onOpenChange={(next) => this.#setOpen(next)}
        onSubmitted={(detail) => this.#emit("pulsarix:submit", detail)}
        onReply={(detail) => this.#emit("pulsarix:reply", detail)}
        onUnreadChange={(detail) => this.#emit("pulsarix:unread", detail)}
        onErase={(detail) => this.#emit("pulsarix:erase", detail)}
        onError={(detail) => this.#emit("pulsarix:error", detail)}
      />,
    );
  }
}

export function defineWidget(): void {
  if (!customElements.get(TAG_NAME))
    customElements.define(TAG_NAME, PulsarixWidgetElement);
}

defineWidget();
