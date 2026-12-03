import { describe, expect, test } from "bun:test";
import { existsSync, readdirSync, readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { ICON_NAMES, SOLID_ICON_NAMES } from "../src/core/icons";
import { DEFAULT_SPRITES_DIR } from "./icon-sprite";

/**
 * The guard behind the icon sheet. material draws its icons by name from the hosted sheet, so an
 * icon a component draws that is not in ICON_NAMES renders blank (the image editor lost its whole
 * tool rail that way). This reads the installed material's dist chunks of the components the widget
 * renders and fails on a name the sheet does not hold, so a material bump cannot regress it
 * silently. Add the name to ICON_NAMES, in the group of the component that draws it.
 *
 * It catches literal icon names in the listed chunks only (props, ternaries, helper calls); an icon
 * named any other way is not seen. The `<use>` check in scripts/screenshot-test.ts, which looks at
 * what the open editor really draws, is the safety net for the rest.
 */
const DIST = join(
  dirname(Bun.resolveSync("@softistx/material/package.json", import.meta.dir)),
  "dist",
);

/** The chunks of what the widget renders: dist file prefixes (hashes change on every release). */
const CHUNKS: Record<string, readonly string[]> = {
  "image editor": ["image-editor", "image-markup-editor"],
  "thread, attachments, menus, dialogs, alerts": [
    "embed.js",
    "embed-chunks/copy-button-",
  ],
};

const KEY =
  /\b(?:icon|name|trailingIcon|leadingIcon|iconName|startIcon|endIcon)\s*[:=]\s*\{?"([a-z][a-z0-9]*(?:-[a-z0-9]+)*)"/g;
/** `name: open ? "check" : "ellipsis-vertical"`. */
const TERNARY =
  /\b(?:icon|name)\s*:\s*[\w$.]+\s*\?\s*"([a-z][a-z0-9-]*)"\s*:\s*"([a-z][a-z0-9-]*)"/g;
/** A helper call with a hyphenated name, as in `success: Z("circle-check")`. */
const CALL = /\b[A-Za-z_$][\w$]?\("([a-z][a-z0-9]*(?:-[a-z0-9]+)+)"\)/g;

function iconNamesIn(source: string): Set<string> {
  const names = new Set<string>();
  for (const match of source.matchAll(KEY)) names.add(match[1] as string);
  for (const match of source.matchAll(TERNARY)) {
    names.add(match[1] as string);
    names.add(match[2] as string);
  }
  for (const match of source.matchAll(CALL)) names.add(match[1] as string);
  return names;
}

function chunkFiles(prefix: string): string[] {
  const found = [DIST, join(DIST, "embed-chunks")].flatMap((dir) =>
    existsSync(dir)
      ? readdirSync(dir)
          .map((file) => join(dir, file))
          .filter(
            (path) =>
              path.endsWith(".js") &&
              path.slice(DIST.length + 1).startsWith(prefix),
          )
      : [],
  );
  return found;
}

const SHEET = join(
  process.env.ICON_SPRITES_DIR ?? DEFAULT_SPRITES_DIR,
  "duotone.svg",
);
const SOLID_SHEET = join(
  process.env.ICON_SPRITES_DIR ?? DEFAULT_SPRITES_DIR,
  "solid.svg",
);
function idsOf(path: string): Set<string> | null {
  return existsSync(path)
    ? new Set(
        [
          ...readFileSync(path, "utf8").matchAll(
            /<symbol\b[^>]*?\bid="([^"]+)"/g,
          ),
        ].map((match) => match[1] as string),
      )
    : null;
}
const sheetIds = idsOf(SHEET);
const solidIds = idsOf(SOLID_SHEET);

/**
 * The status marks material draws solid (3.356.0): the set its status components test an icon name
 * against, read from the installed dist (a chunk holding `"circle-half-stroke"` in a list).
 */
function solidMarks(): Set<string> {
  const files = [DIST, join(DIST, "embed-chunks")].flatMap((dir) =>
    existsSync(dir)
      ? readdirSync(dir)
          .filter((file) => file.endsWith(".js"))
          .map((file) => join(dir, file))
      : [],
  );
  for (const file of files) {
    const source = readFileSync(file, "utf8");
    const list =
      /new Set\(\[\s*("circle-check"(?:\s*,\s*"[a-z-]+")*)\s*\]\)/.exec(source);
    if (list?.[1] && source.includes('? "solid"')) {
      return new Set(
        [...list[1].matchAll(/"([a-z-]+)"/g)].map((m) => m[1] as string),
      );
    }
  }
  return new Set();
}

describe("iconNamesIn", () => {
  test("reads props, ternaries and helper calls", () => {
    const code = `a({ icon: "eraser" }); b({ name: o ? "check" : "ellipsis-vertical" }); ({ ok: Z("circle-check") }); c({ name: "type" })`;
    expect([...iconNamesIn(code)].sort()).toEqual([
      "check",
      "circle-check",
      "ellipsis-vertical",
      "eraser",
      "type",
    ]);
  });
});

describe("the icon sheet covers what material draws", () => {
  for (const [component, prefixes] of Object.entries(CHUNKS)) {
    test(component, () => {
      const files = prefixes.flatMap(chunkFiles);
      // A renamed chunk must fail loudly, not turn the guard into a no-op.
      for (const prefix of prefixes) {
        expect(
          chunkFiles(prefix).length,
          `no dist chunk for ${prefix}`,
        ).toBeGreaterThan(0);
      }
      const drawn = new Set<string>();
      for (const file of files) {
        for (const name of iconNamesIn(readFileSync(file, "utf8"))) {
          // A name that is no sheet id is a prop that is not an icon (a DOM attribute...).
          if (sheetIds === null || sheetIds.has(name)) drawn.add(name);
        }
      }
      const missing = [...drawn]
        .filter((name) => !(ICON_NAMES as readonly string[]).includes(name))
        .sort();
      expect(
        missing,
        `add to ICON_NAMES: ${missing.join(", ")} (without the source sheet, a non-icon \`name:\` prop can be flagged: check it before adding it)`,
      ).toEqual([]);
    });
  }

  test("every listed name is in the source sheet when it is present", () => {
    if (sheetIds === null) return;
    expect(ICON_NAMES.filter((name) => !sheetIds.has(name))).toEqual([]);
  });

  test("every solid status mark is in the solid source sheet when it is present", () => {
    if (solidIds === null) return;
    expect(SOLID_ICON_NAMES.filter((name) => !solidIds.has(name))).toEqual([]);
  });
});

describe("the solid sheet covers the status marks material draws", () => {
  test("material still lists status marks (the guard is not a no-op)", () => {
    expect(solidMarks().size).toBeGreaterThan(0);
  });

  for (const [component, prefixes] of Object.entries(CHUNKS)) {
    test(component, () => {
      const marks = solidMarks();
      const drawn = new Set<string>();
      for (const file of prefixes.flatMap(chunkFiles)) {
        for (const name of iconNamesIn(readFileSync(file, "utf8"))) {
          if (marks.has(name)) drawn.add(name);
        }
      }
      const missing = [...drawn]
        .filter(
          (name) => !(SOLID_ICON_NAMES as readonly string[]).includes(name),
        )
        .sort();
      expect(missing, `add to SOLID_ICON_NAMES: ${missing.join(", ")}`).toEqual(
        [],
      );
    });
  }
});
