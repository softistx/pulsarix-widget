/**
 * What the npm shell (`src/shell.ts`) and the hosted bundle (the loader plus the custom element)
 * agree on. Both sides carry `CONTRACT_VERSION` and check it; this file imports nothing, so the
 * shell stays tiny.
 *
 * Bump it only for a change that an older shell cannot drive (a renamed or removed call, a changed
 * argument). A hosted fix or an additive call does not bump it: that is how fixes reach every host
 * without a package bump.
 */
export const CONTRACT_VERSION = 1;

/** The custom element's tag name. */
export const TAG_NAME = "pulsarix-widget";

/** Where the pulsarix host serves the loader, relative to `apiBase`. */
export const LOADER_PATH = "/widget/v1/loader.js";
