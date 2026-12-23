/**
 * The part of ICU MessageFormat the catalogues use: `{name}`, `{n, plural, =1 {..} one {..}
 * other {..}}` with `#`, `{v, select, a {..} other {..}}` and apostrophe quoting. Anything else
 * throws, so the caller keeps its English. The result is plain text, never markup.
 */

export type Part =
  | string
  | { kind: "argument"; name: string }
  | { kind: "number" }
  | { kind: "plural" | "select"; name: string; options: Map<string, Part[]> };

export function parseIcu(message: string): Part[] {
  let at = 0;

  const fail = (): never => {
    throw new Error(`not an ICU message at ${at}`);
  };
  const space = () => {
    while (/\s/.test(message.charAt(at))) at++;
  };
  const word = (): string => {
    space();
    const found = /^[^\s{},#']+/.exec(message.slice(at))?.[0] ?? fail();
    at += found.length;
    space();
    return found;
  };
  const expect = (char: string) => {
    if (message[at] !== char) fail();
    at++;
  };

  /** What follows a `'`: a quoted run when it precedes a special character, else itself. */
  const quoted = (inPlural: boolean): string => {
    at++;
    const next = message.charAt(at);
    if (next === "'") {
      at++;
      return "'";
    }
    if (next !== "{" && next !== "}" && !(inPlural && next === "#")) return "'";
    let text = "";
    while (at < message.length) {
      if (message[at] === "'") {
        at++;
        if (message[at] !== "'") return text;
      }
      text += message.charAt(at);
      at++;
    }
    return text;
  };

  const argument = (inPlural: boolean): Part => {
    expect("{");
    const name = word();
    if (message[at] === "}") {
      at++;
      return { kind: "argument", name };
    }
    expect(",");
    const kind = word();
    if (kind !== "plural" && kind !== "select") return fail();
    expect(",");
    const options = new Map<string, Part[]>();
    space();
    while (message[at] !== "}") {
      const selector = word();
      expect("{");
      options.set(selector, parts(inPlural || kind === "plural", true));
      expect("}");
      space();
    }
    at++;
    if (!options.has("other")) return fail();
    return { kind, name, options };
  };

  const parts = (inPlural: boolean, nested: boolean): Part[] => {
    const read: Part[] = [];
    let text = "";
    const push = (part: Part) => {
      if (text) read.push(text);
      text = "";
      read.push(part);
    };
    while (at < message.length) {
      const char = message.charAt(at);
      if (char === "}") {
        if (!nested) fail();
        break;
      }
      if (char === "{") push(argument(inPlural));
      else if (char === "#" && inPlural) {
        push({ kind: "number" });
        at++;
      } else if (char === "'") text += quoted(inPlural);
      else {
        text += char;
        at++;
      }
    }
    if (text) read.push(text);
    return read;
  };

  return parts(false, false);
}

/** The names of the arguments a message reads. */
export function argumentsOf(parts: Part[]): string[] {
  return parts.flatMap((part) => {
    if (typeof part === "string" || part.kind === "number") return [];
    if (part.kind === "argument") return [part.name];
    return [part.name, ...[...part.options.values()].flatMap(argumentsOf)];
  });
}

/** The message with its values. Throws when a plural's value is not a number. */
export function formatIcu(
  parts: Part[],
  values: ReadonlyMap<string, unknown>,
  locale: string,
  count?: number,
): string {
  return parts
    .map((part) => {
      if (typeof part === "string") return part;
      if (part.kind === "number")
        return new Intl.NumberFormat(locale).format(count ?? 0);
      const value = values.get(part.name);
      if (part.kind === "argument") return String(value ?? "");
      let selector = String(value);
      let number = count;
      if (part.kind === "plural") {
        if (typeof value !== "number")
          throw new Error(`${part.name} is not a number`);
        number = value;
        selector = part.options.has(`=${value}`)
          ? `=${value}`
          : new Intl.PluralRules(locale).select(value);
      }
      const chosen =
        part.options.get(selector) ?? part.options.get("other") ?? [];
      return formatIcu(chosen, values, locale, number);
    })
    .join("");
}
