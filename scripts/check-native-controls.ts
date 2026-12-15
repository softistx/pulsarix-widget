// Fails on a native form control (owner rule "No native form control"). Run by `verify`.
// A raw <input>/<select>/<textarea> (type="hidden" aside), or an Input/TextField of type
// date, time, datetime-local, month, week or number, is flagged. The opening tag is read across
// its lines, skipping braces and strings. A `// native-control-ok: <reason>` comment on the tag's
// line or the line above exempts it.
import { Glob } from "bun";

const TYPES = /type=\{?["'](date|time|datetime-local|month|week|number)["']/;
const START = /<(Input|TextField|input|select|textarea)(?![A-Za-z0-9_])/g;

/** The opening tag from `from` to its closing `>`, ignoring `>` inside braces and strings. */
function openingTag(text: string, from: number): string {
  let depth = 0;
  let quote = "";
  for (let i = from; i < text.length; i++) {
    const c = text[i];
    if (quote) {
      if (c === "\\" && depth) i++;
      else if (c === quote) quote = "";
    } else if (c === '"' || c === "'" || (c === "`" && depth)) quote = c;
    else if (c === "{") depth++;
    else if (c === "}") depth--;
    else if (c === ">" && !depth) return text.slice(from, i + 1);
  }
  return text.slice(from);
}

let bad = 0;
for (const file of new Glob("src/**/*.tsx").scanSync(".")) {
  if (/\.(test|stories)\.tsx$/.test(file)) continue;
  const text = await Bun.file(file).text();
  const lines = text.split("\n");
  for (const m of text.matchAll(START)) {
    const name = m[1];
    const tag = openingTag(text, m.index);
    const raw = name === name.toLowerCase();
    if (raw ? /type=\{?["']hidden["']/.test(tag) : !TYPES.test(tag)) continue;
    const line = text.slice(0, m.index).split("\n").length;
    if ((lines[line - 2] ?? "").includes("native-control-ok:")) continue;
    if ((lines[line - 1] ?? "").includes("native-control-ok:")) continue;
    console.log(`${file}:${line}: native control <${name}>`);
    bad++;
  }
}
process.exit(bad ? 1 : 0);
