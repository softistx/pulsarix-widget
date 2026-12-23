/**
 * React binding of `@softistx/pulsarix-widget/react`: `<PulsarixWidget />` and `usePulsarix()`.
 *
 * Nothing here touches `window` or `document` at import or during render, so it is safe to import
 * in a server-rendered tree. The widget is mounted inside the effect, on the client, through the
 * package's shell (`./index`: hosted by default, `mode: "bundled"` for the full widget). In the
 * built package that import is left external and points at `dist/index.js`, so React is never
 * bundled and the widget is never duplicated.
 */
import { useEffect, useRef, useState } from "react";
import type { MountOptions, WidgetHandle } from "./mount";

export type { MountOptions, WidgetHandle } from "./mount";

export interface PulsarixOptions extends Omit<MountOptions, "identity"> {
  /**
   * The identity token the host's server signed for the signed-in user, or `null` or nothing when
   * signed out. A change calls `identify()`; it never remounts.
   */
  identity?: string | null | undefined;
  /** `false` hides the launcher, `true` shows it again; read at run time, never remounts. */
  launcherVisible?: boolean | undefined;
}

/** What the live widget currently shows, to apply only real changes. */
interface Applied {
  theme: MountOptions["theme"];
  locale: MountOptions["locale"];
  metadata: string;
  fields: string;
  identity: string | null;
  launcherVisible: boolean;
}

const snapshot = (options: PulsarixOptions): Applied => ({
  theme: options.theme,
  locale: options.locale,
  metadata: JSON.stringify(options.metadata ?? null),
  fields: JSON.stringify(options.fields ?? null),
  identity: options.identity ?? null,
  launcherVisible: options.launcherVisible ?? true,
});

/**
 * Mounts the widget once the component is on the client and returns its handle (`null` before
 * that, and on the server). A change of `projectKey`, `apiBase` or the kind of `pageUrl` (none, or
 * a function) remounts it; `theme`, `locale`, `metadata`, `fields`, `identity` and
 * `launcherVisible` are applied to the live widget (no remount, so a report being typed is kept).
 * The other options (`accentColor`, `launcher`, `prefill`, ...) are read at mount.
 */
export function usePulsarix(options: PulsarixOptions): WidgetHandle | null {
  const [handle, setHandle] = useState<WidgetHandle | null>(null);
  const latest = useRef(options);
  latest.current = options;
  const applied = useRef<Applied | null>(null);
  const { projectKey, apiBase } = options;
  // A change between "default", "none" and "a function" remounts; a new function does not.
  const addressMode = typeof options.pageUrl;

  // biome-ignore lint/correctness/useExhaustiveDependencies: only the project, the API origin and the kind of pageUrl remount
  useEffect(() => {
    let cancelled = false;
    let live: WidgetHandle | undefined;
    import("./index")
      .then(({ mount }) => {
        if (cancelled) return;
        const { launcherVisible, ...rest } = latest.current;
        // A function given inline changes at each render: the widget calls the latest one.
        if (typeof rest.pageUrl === "function")
          rest.pageUrl = (url) => {
            const now = latest.current.pageUrl;
            return typeof now === "function" ? now(url) : undefined;
          };
        live = mount({ ...rest, identity: rest.identity ?? undefined });
        applied.current = snapshot(latest.current);
        if (launcherVisible === false) live.setLauncherVisible(false);
        setHandle(live);
      })
      .catch((error: unknown) => {
        if (cancelled) return;
        console.error("[pulsarix] the widget could not be loaded or mounted");
        latest.current.onError?.(error);
      });
    return () => {
      cancelled = true;
      live?.destroy();
      setHandle(null);
    };
  }, [projectKey, apiBase, addressMode]);

  const { theme, locale, identity, launcherVisible } = options;
  const metadata = JSON.stringify(options.metadata ?? null);
  const fields = JSON.stringify(options.fields ?? null);
  // biome-ignore lint/correctness/useExhaustiveDependencies: the listed values are what triggers the sync
  useEffect(() => {
    const last = applied.current;
    if (!handle || !last) return;
    const next = snapshot(latest.current);
    if (next.theme !== last.theme && next.theme) handle.setTheme(next.theme);
    if (next.locale !== last.locale && next.locale)
      handle.setLocale(next.locale);
    if (next.metadata !== last.metadata)
      handle.setMetadata(latest.current.metadata ?? null);
    if (next.fields !== last.fields)
      handle.setFields(latest.current.fields ?? null);
    if (next.identity !== last.identity) handle.identify(next.identity);
    if (next.launcherVisible !== last.launcherVisible)
      handle.setLauncherVisible(next.launcherVisible);
    applied.current = next;
  }, [handle, theme, locale, metadata, fields, identity, launcherVisible]);

  return handle;
}

export interface PulsarixWidgetProps extends PulsarixOptions {
  /** Called with the handle once the widget is mounted (and again after a remount). */
  onReady?: (handle: WidgetHandle) => void;
}

/** Mounts the widget; renders nothing in the React tree (the widget lives in its own element). */
export function PulsarixWidget({ onReady, ...options }: PulsarixWidgetProps) {
  const handle = usePulsarix(options);
  const ready = useRef(onReady);
  ready.current = onReady;
  useEffect(() => {
    if (handle) ready.current?.(handle);
  }, [handle]);
  return null;
}
