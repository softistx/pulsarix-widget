/**
 * The package entry: a thin shell. It loads the widget the pulsarix host serves (hosted mode, the
 * default) or, with `mode: "bundled"`, the full widget shipped beside it. It imports no widget
 * code at load time, so a page that only imports this file downloads a few hundred bytes.
 */
export type {
  LauncherMode,
  LauncherPlacement,
  LauncherSide,
  Locale,
  ThemeMode,
  WidgetConfig,
} from "./config";
export { TAG_NAME } from "./contract";
export type {
  MountFields,
  MountMetadata,
  PulsarixWidgetElement,
  WidgetEvent,
} from "./element";
export type { MountOptions, WidgetHandle } from "./mount";
export { defineWidget, mount } from "./shell";
