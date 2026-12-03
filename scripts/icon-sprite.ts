/**
 * Cuts the widget's icon sheets: dist/icons/duotone.svg and dist/icons/solid.svg (the status marks of material's status components, 3.356), each holding only the <symbol> elements named in
 * src/core/icons.ts (ICON_NAMES, SOLID_ICON_NAMES), with the full sheet's ids (what InlineIconSprites looks up). The full sheet is a
 * licensed Font Awesome Pro file read from ICON_SPRITES_DIR (default: pulsarix-ui's
 * public/assets/icons/sprites); it is never committed and dist/icons is not in the npm package.
 * A missing source is a warning (CI and publish stay green, icons stay blank) unless REQUIRE_ICONS=1,
 * which makes it an error (the deploy build); a listed name absent from the source fails the build.
 */
import { mkdir, writeFile } from "node:fs/promises";
import { join } from "node:path";
import { ICON_NAMES, SOLID_ICON_NAMES } from "../src/core/icons";

export const DEFAULT_SPRITES_DIR = join(
  process.env.HOME ?? "",
  "workspace/dev/pulsarix/pulsarix-ui/public/assets/icons/sprites",
);

/** The reduced sheet, or the names missing from the source. */
export function cutSprite(
  source: string,
  names: readonly string[],
): { svg: string } | { missing: string[] } {
  const symbols = new Map<string, string>();
  for (const match of source.matchAll(/<symbol\b[^>]*>[\s\S]*?<\/symbol>/g)) {
    const id = /\bid="([^"]+)"/.exec(match[0])?.[1];
    if (id) symbols.set(id, match[0]);
  }
  const missing = names.filter((name) => !symbols.has(name));
  if (missing.length > 0) return { missing };
  const body = names.map((name) => symbols.get(name) ?? "").join("\n");
  return {
    svg: `<svg xmlns="http://www.w3.org/2000/svg" style="display: none;">\n${body}\n</svg>\n`,
  };
}

/** The hosted sheets: the file each is cut from (and written to) and the names it keeps. */
export const SHEETS = [
  { file: "duotone.svg", names: ICON_NAMES },
  { file: "solid.svg", names: SOLID_ICON_NAMES },
] as const;

/**
 * Writes dist/icons/duotone.svg and dist/icons/solid.svg; returns false when a source sheet is
 * absent (and writes nothing for it).
 */
export async function buildIconSprite(dist: string): Promise<boolean> {
  const dir = process.env.ICON_SPRITES_DIR ?? DEFAULT_SPRITES_DIR;
  let built = true;
  for (const { file: name, names } of SHEETS) {
    const file = Bun.file(join(dir, name));
    if (!(await file.exists())) {
      if (process.env.REQUIRE_ICONS === "1") {
        throw new Error(
          `icon sprite: ${join(dir, name)} not found and REQUIRE_ICONS=1`,
        );
      }
      console.warn(
        `icon sprite skipped: ${join(dir, name)} not found (set ICON_SPRITES_DIR); the widget's icons stay blank`,
      );
      built = false;
      continue;
    }
    const cut = cutSprite(await file.text(), names);
    if ("missing" in cut) {
      throw new Error(
        `icon sprite: ${cut.missing.join(", ")} not in ${join(dir, name)}`,
      );
    }
    await mkdir(join(dist, "icons"), { recursive: true });
    await writeFile(join(dist, "icons", name), cut.svg);
    console.log(`built dist/icons/${name} (${names.length} icons)`);
  }
  return built;
}
