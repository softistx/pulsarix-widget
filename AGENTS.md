# pulsarix-widget

The owner's rules for every repository are in `~/.claude/CLAUDE.md`. The conventions follow
the house UI conventions (the reference UI repository's `AGENTS.md`). This file states only the widget's
invariants and where it departs from the UI conventions.

- The loader stays at 5 KB gzipped or less (`scripts/check-size.ts`).
- Exactly one global, `PulsarixWidget` (the leak test, `bun run test:browser`).
- No `rem` lengths in the built CSS (`tests/build.test.ts`).
- No document-level styles: everything stays inside the shadow root.
- Requests use `credentials: "omit"`.
- The page URL is sent without its query or fragment (`location.origin + location.pathname`), and the
  host can narrow or withhold it with `pageUrl` (`pageOf` is the one place that reads the address; the
  widget's requests carry `referrerPolicy: "origin"`). A hosted side that does not know `pageUrl` is
  never used when it is set.
- **The npm entry is a thin shell** (`src/index.ts` and `src/shell.ts`, built to `dist/index.js`, held to a gzipped
  budget by `scripts/check-size.ts`): it imports no widget code, only types. Hosted mode (the default) injects
  `<apiBase>/widget/v1/loader.js` with the nonce, waits 10 s for the element, checks `CONTRACT_VERSION`
  (`src/contract.ts`, carried by the loader's global and the element's static `contract`) and drives the loader's
  API; bundled mode (`mode: "bundled"`, and the fallback when the hosted bundle is older) dynamically imports the
  full widget (`src/full.ts`, built to `dist/bundled.js` and `dist/chunks/`). Nothing it does throws into the host:
  one `console.warn`, no launcher. Bump `CONTRACT_VERSION` only for a change an older shell cannot drive.
- The package is self-contained: everything `dist/` inlines (React, `@softistx/material`, ...)
  is a `devDependency`, so `dependencies` stays empty and the package itself has no
  runtime dependencies. The npm entry has `.d.ts` files (`tsconfig.build.json`, run by the build).
- The shipped declarations are only those reachable from `dist/types/index.d.ts` (`index`,
  `config`, `contract`, `shell`, `element`, `mount`), listed in `files`; they must import nothing but each other (no `react`,
  no `react-hook-form`, no generated CSS). If `index.d.ts` starts to reach another file, add it to
  `files` and keep the throwaway-tsconfig check (`skipLibCheck: false`, no react installed) clean.
- `@softistx/pulsarix-widget/server` (`src/server.ts`, built to `dist/server.js` and `dist/types/server.d.ts`, both in
  `files`) is the one server-only entry: it imports only `node:crypto` and nothing imports it, so the
  browser bundle and the loader stay unchanged (`tests/build.test.ts` checks it).
- `@softistx/pulsarix-widget/react` (`src/react.tsx`, built to `dist/react.js` and `dist/types/react.d.ts`, both in
  `files`) is the optional React binding (`react` is an optional peer). `react` stays external, and the build rewrites its
  `./mount` import to the sibling `./index.js` (a dynamic import in an effect, so importing the entry is SSR-safe and the
  widget is never bundled twice). Only `projectKey` and `apiBase` remount; the other props go through the handle's setters.
  `tests/build.test.ts` checks it. The main bundle and the loader do not import it.
- Release (npmjs, public, CI only; no local publish): from an up-to-date `develop` worktree, bump
  `version` in `package.json`, merge that PR, then tag it: `git tag v<version> && git push origin v<version>`.
  `.github/workflows/publish.yml` (tags `v*` and `**@*`, a published release, or `workflow_dispatch`; concurrency
  group = commit sha; only a commit on `develop`) runs `bun run verify`, then `bun run release`
  (`scripts/publish.ts`, secret `NPM_TOKEN`), which skips a version already on npmjs. Check it
  afterwards: `npm view @softistx/pulsarix-widget version`. `publishConfig` is npmjs with public
  access (MIT). npmjs only, through `publish.yml`. The `@softistx/*` devDependencies that are
  still restricted (material) install from registry.npmjs.org with the read-only token
  `NPM_SOFTISTX_READ_TOKEN` named by the `bunfig.toml` scope (CI passes `secrets.NPM_TOKEN`).
- `mount()` is a singleton while its element is attached.

## Conventions

An embeddable widget is not a BFF: it keeps the invariants above and takes the UI conventions
(the reference UI repository's `AGENTS.md`) wherever they cost no bytes. Where the code does not
follow yet, the rule is the target and names its slice (tracking issue #134).

- **UX (owner, 2026-11-22, #172)**: the launcher is an edge tab (owner, 2026-11-23, #179), a 44 px high icon button (44 x 44 px above 600 px; 24 x 44 px up to 600 px with no peek, owner 2026-11-30)
  docked flush to the viewport edge with a tooltip label, `launcher: { side, offset }` set by the host and
  movable by the reporter (drag, Alt+ArrowUp/Down, saved per host origin in `localStorage`; a drag never
  opens the dialog; breaking in 0.7: `position`, `offset` and `--pulsarix-launcher-*` are gone, see the README
  migration). The `launcher` values `auto|pill|icon` are still parsed and give the tab; an identified reporter's tab opens a
  menu ("New request" / "Nouvelle demande" with a plus icon, My requests with its unread badge), each item one view, never tabs; the report is one
  compact two-column form (no tabs, no steps, no section headings); the attachments are a full-row labelled group
  "Attachments" / "Pièces jointes" (owner rule, #205, kept as a field-style label): one "Attach" button that opens a menu of "Capture this page" and "Upload a file" (without capture the button picks a file), the capture's mask option as a checkable row of that menu, and one list
  of captures and files together (the section also takes dropped files). The launcher hides while the host page shows a modal
  (`aria-modal="true"`, a modal `<dialog>` (`dialog:modal`) or a shown `role="dialog"`/`"alertdialog"`, #210, #228), and a menu item carries no icon (so no empty slot) when
  the icon sheet has no base to load from (#212); the type and impact chips draw inline Font Awesome Free glyphs, so they never depend on the sheet (#242): a type glyph carries its symbolic colour (error, info, success) on a neutral chip, and only the impact chips are toned (blocking error, annoying warning). A capture and an uploaded image both open
  straight in the editor (Cancel keeps the raw file), every image has an "Edit" button, and each capture
  stores the page it was taken on (`pageUrl`, shown as "Captured on ...", sent as the report's `pageUrl`
  for the first and as `capture-N-page` metadata for each). The editor is wrapped by
  `modules/screenshot/components/editor-host.tsx`: it is the seam where material's `ImageEditor` (and
  `ChatThread` / `ChatComposer` for the thread, material#5563) replace the in-house wiring. Test helper: `src/test-host.tsx` (a root file, so it may import `App`; tests only).
- **Layout** (alignment W5, #134): the entry files `index.ts`, `loader.ts`, `element.tsx` and
  `config.ts` stay at the root of `src/` (they are the shipped `.d.ts`), with `app.tsx` and
  `app-props.ts`, the composition root that mounts the modules. The rest is
  `src/core/{api,messages,shell,theme}` and `src/modules/<m>/{components,hooks,model}` (modules
  `report`, `requests`, `files`, `screenshot`), each module with an `api.ts` when it has operations of
  its own (`core/api/api.ts` holds `publicCall` and `IntakeError`). Imports go one way, enforced by
  `bun run check:deps` (`scripts/check-deps.ts`, part of `verify`): `core` imports only `core` and `config.ts`; a module
  imports itself, `core` and `config.ts`; the two features `report` and `requests` never import each
  other, and may use the leaf modules `files` (and, for `report`, `screenshot`), which import no module.
  Unit tests sit beside their source (`*.test.ts[x]`; `tests/` keeps only `setup.ts`, the build test
  and the loader's stub); browser tests stay in `scripts/`. Tailwind scans only `src/` (no tests, no
  generated files).
- **GraphQL** (alignment W3/W4, #134): every call is a persisted operation sent by id on
  `/public/graphql`, the ids typed as the `PersistedId` union. Types come from type-only codegen
  (`typescript` and `typescript-operations`, no client preset) against the public schema the API
  prints: it adds no byte to the bundle. `schema/` holds the committed copies of the API's
  `schema.public.graphql` and `operations/public/*.graphql` (the latter flat in `schema/operations/`): `bun run schema:sync` refreshes them
  by reading `PULSARIX_API_REF` (default `origin/develop`) in the API checkout `PULSARIX_API` (default `../pulsarix-api` beside the
  main checkout), whatever branch that checkout is on. `schema:check` fails when they differ and
  skips with a message when the checkout is absent. `bun run generate` (`scripts/generate.ts`)
  writes `src/core/api/public.ts` (committed, never edited): the operations' variable and result
  types, the inputs and enums they use (`typescript-operations` alone, since v7 emits them) and
  the `PersistedId` union of the operation ids and the `PersistedOperations` map (variables and result by
  id) that types `publicCall`; each operation's root field must be named after its id (the one exception, `widgetForms` reading `widgetForm`, is listed in `scripts/generate.ts`). `generate:check` fails when it is stale. `verify`
  runs both checks.
- **i18n**: recorded departure from the UI's catalogue and `check:i18n`. English and French are typed
  TS catalogues (`Messages`, and `RequestsMessages` in the lazy chunk): no ICU runtime to ship, and the
  compiler enforces parity between them. `locale` is any BCP 47 tag; another language comes as ICU
  messages from the API (`widgetTexts`), laid over English (`src/core/messages`: `icu.ts` is the small
  formatter, `overlay.ts` falls back to English key by key). `messages/en.json` is the translators'
  source: `src/catalogue.test.ts` fails when its keys or its English drift from the typed ones. A new
  function message also needs its argument names (`MESSAGE_PARAMS`, `REQUESTS_PARAMS`).
- **Errors** (alignment W1, #134): the API's catalogue words `intake.errors.*`, and the widget shows
  the API's message. Waits come from `extensions.minutes`; nothing is parsed from a message. Local words
  exist only for `network`, `config` (a non-API refusal included), unreachable, a lapsed live-stream
  session (made client-side) and `unknown`.
- **Theme**: `lavande` by default. The host accent is the documented exception: an embed matches its
  host page: it inherits the host's `@softistx/material` theme (tokens read from `<html>`, validated,
  set inline on the widget's root, followed live; `inheritTheme: false` opts out; `src/core/theme/inherit.ts`,
  docs/integration.md), with `lavande` as the fallback for every token the host lacks, and the host's explicit
  accent still wins over the inherited `--primary`.
- **Checks** (alignment W2/W3/W5, #134): `verify` grows `check:deps` (the layout's import direction),
  `generate:check` and `schema:check` (generated types and the schema copy in sync), and a gzipped
  budget for the main bundle beside the loader cap in `scripts/check-size.ts`.

## Develop

```sh
bun run verify        # lint, schema and type checks, build, typecheck, unit tests, import direction, bundle sizes (loader at most 5 KB gzipped, main widget bundle at most 360 KB gzipped, npm entry at most 360 KB gzipped, dist/chunks at most 8.4 MiB with no chunk over 1.65 MiB)
bun run test:browser  # the host-fixture leak test in Chromium (local only, not in CI)
bun run capture <dir> # 360 and 1440 px, light and dark, widget open
bun run capture:form-list <dir> # the list of a key with several forms, a chosen form and back
```

- The npm tarball ships `dist/index.js`, its lazy chunks `dist/chunks/*.js` (the npm entry is built with splitting: the editor, the requests view and the markdown renderer load on first use; budget in `scripts/check-size.ts`, #211) and `dist/types` only (`files`). `loader.js`, the hashed
  bundle and `manifest.json` are the hosted artifacts the UI serves, not part of the npm package.
- `sideEffects: true`: importing the entry registers `<pulsarix-widget>`.
- **The icon sheets** (`dist/icons/duotone.svg` and `dist/icons/solid.svg`) are cut at build time from licensed Font Awesome Pro
  files (`duotone.svg`, `solid.svg`) read from `ICON_SPRITES_DIR`. It is never committed and never in the npm package; it ships only
  as a hosted artifact beside the loader (the deploy builds with `REQUIRE_ICONS=1`, which makes a
  missing source an error instead of a warning). The widget reads them from `<apiBase>/widget/v1/icons/`
  (`InlineIconSprites` fetches each sheet a drawn icon needs, so `solid.svg` loads with no code of ours).
  `duotone.svg` holds only `ICON_NAMES` (`src/core/icons.ts`); `solid.svg` holds only `SOLID_ICON_NAMES`
  (the status marks of material's status components, drawn solid since material 3.356: here the Alert tones
  `circle-info`, `circle-check`, `triangle-exclamation`, `circle-exclamation`, plus the thread's `arrows-rotate`; without the sheet they are blank); `scripts/icon-guard.test.ts` scans the installed
  material's image-editor and embed chunks and fails on an icon they draw that is not listed (and on a status mark they draw that is not in `SOLID_ICON_NAMES`), so a material
  bump cannot blank an icon silently. It catches literal icon names in those chunks only; the `<use>` check in
  `scripts/screenshot-test.ts` (what the open editor and a refusal alert really draw, against both sheets) is the safety net for the rest. Add the name
  to the group of the component that draws it.
