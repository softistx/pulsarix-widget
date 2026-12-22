/**
 * Fails when the loader is over its budget (at most 5 KB gzipped, slice W0), or when the main
 * widget bundle or the npm entry is over its own (slice W2).
 */

import { join } from "node:path";
import { gzipSync } from "node:zlib";

const LOADER_BUDGET = 5 * 1024;
// Main bundle (dist/widget.<hash>.js) gzipped at level 9. Measured 291 649 B (about 284.8 KiB)
// on the W2 build; budget = measured + about 10 %, raised to a whole KiB.
// Raised to 324 KiB: material embed.css grows with each release (+0.8 KiB gz in 3.346.x, +0.3 KiB in 3.358.x, +2.5 KiB in 3.359-3.361.x), +0.2 KiB in 3.362-3.367 (ChatComposer remaster), +0.8 KiB in 3.376, +1.1 KiB in 3.380-3.385 (3.385.0: widget 322.4 KiB); Temporary, until material#6776 (trim).
// M3 Expressive look (material 3.393) adds ~4 KB gzipped; raised 2026-12-07
// material 3.449->3.459 adds ~6.6 KB gz (token layer, embed.css +1.3, embed.js +1.0); owner-assumed 2026-12-17
// material 4.23 puts the number, date, select and autocomplete fields' styles in embed.css (+9.7 KB gz),
// although their code loads on first use: 349.4 KB measured; Temporary, until material#6776 (trim).
const WIDGET_BUDGET = 360 * 1024;
// Bundled mode (dist/bundled.js, split: its heavy parts sit in dist/chunks/). Measured about 1.27 MB
// raw (9.2 MB before the split); budget = a bit over the measured gzip, in whole KiB.
const NPM_ENTRY_BUDGET = 360 * 1024;
/** The lazy chunks the npm package ships: the biggest one, and all of them together (raw bytes). */
const NPM_CHUNK_BUDGET = 1.65 * 1024 * 1024;
const NPM_CHUNKS_TOTAL_BUDGET = 8.4 * 1024 * 1024;
// React binding (dist/react.js): a thin wrapper. A bundled React or widget copy would blow this.
const REACT_BUDGET = 2 * 1024;
// The npm shell (dist/index.js): what a hosted-mode host downloads with its own bundle. It carries
// no widget code. Measured about 1.8 KB gzipped; the budget leaves room for a few more guards.
const SHELL_BUDGET = 3 * 1024;
const root = join(import.meta.dir, "..", "dist");

const loader = await Bun.file(join(root, "loader.js")).bytes();
const gz = gzipSync(loader, { level: 9 }).length;
const manifest = await Bun.file(join(root, "manifest.json")).json();
const widget = await Bun.file(join(root, manifest.widget)).bytes();
const widgetGz = gzipSync(widget, { level: 9 }).length;

const shellGz = gzipSync(await Bun.file(join(root, "index.js")).bytes(), {
  level: 9,
}).length;
console.log(
  `index.js (npm shell) ${shellGz} B gzipped (budget ${SHELL_BUDGET} B)`,
);
if (shellGz > SHELL_BUDGET) {
  console.error("the npm shell is over its gzipped budget");
  process.exit(1);
}
const entry = await Bun.file(join(root, "bundled.js")).bytes();
const entryGz = gzipSync(entry, { level: 9 }).length;
console.log(
  `bundled.js (npm, bundled mode) ${(entry.length / 1024).toFixed(0)} KB, ${(entryGz / 1024).toFixed(1)} KB gzipped (budget ${NPM_ENTRY_BUDGET / 1024} KB)`,
);
const npmChunks = [...new Bun.Glob("chunks/*.js").scanSync({ cwd: root })];
let chunksTotal = 0;
let biggest = { name: "", bytes: 0 };
for (const name of npmChunks) {
  const { size } = await Bun.file(join(root, name)).stat();
  chunksTotal += size;
  if (size > biggest.bytes) biggest = { name, bytes: size };
}
console.log(
  `dist/chunks: ${npmChunks.length} files, ${(chunksTotal / 1024 / 1024).toFixed(2)} MiB (budget ${(NPM_CHUNKS_TOTAL_BUDGET / 1024 / 1024).toFixed(1)} MiB), biggest ${biggest.name} ${(biggest.bytes / 1024 / 1024).toFixed(2)} MiB (budget ${(NPM_CHUNK_BUDGET / 1024 / 1024).toFixed(2)} MiB)`,
);
console.log(
  `loader.js ${loader.length} B, ${gz} B gzipped (budget ${LOADER_BUDGET} B)`,
);
console.log(
  `${manifest.widget} ${(widget.length / 1024).toFixed(0)} KB, ${(widgetGz / 1024).toFixed(1)} KB gzipped (budget ${WIDGET_BUDGET / 1024} KB)`,
);
for (const chunk of manifest.chunks ?? []) {
  const bytes = await Bun.file(join(root, chunk)).bytes();
  console.log(
    `${chunk} ${(bytes.length / 1024).toFixed(0)} KB, ${(gzipSync(bytes).length / 1024).toFixed(0)} KB gzipped (informational)`,
  );
}
const reactGz = gzipSync(await Bun.file(join(root, "react.js")).bytes(), {
  level: 9,
}).length;
console.log(`react.js ${reactGz} B gzipped (budget ${REACT_BUDGET} B)`);
if (reactGz > REACT_BUDGET) {
  console.error("the React binding is over its gzipped budget");
  process.exit(1);
}
if (gz > LOADER_BUDGET) {
  console.error("the loader is over its gzipped budget");
  process.exit(1);
}
if (entryGz > NPM_ENTRY_BUDGET) {
  console.error("the npm entry is over its gzipped budget");
  process.exit(1);
}
if (biggest.bytes > NPM_CHUNK_BUDGET || chunksTotal > NPM_CHUNKS_TOTAL_BUDGET) {
  console.error("the npm chunks are over their budget");
  process.exit(1);
}
if (widgetGz > WIDGET_BUDGET) {
  console.error("the main widget bundle is over its gzipped budget");
  process.exit(1);
}
