/** A catalogue from the API (dotted key to ICU message) laid over a typed English one. */

import { argumentsOf, formatIcu, type Part, parseIcu } from "./icu";

/** The argument names of each function message, by dotted key, in the function's order. */
export type MessageParams = Readonly<Record<string, readonly string[]>>;

/** A catalogue as the API answers it: nothing of it is trusted. */
export type TextEntries = Readonly<Record<string, unknown>>;

function read(entry: unknown, known: readonly string[]): Part[] | null {
  if (typeof entry !== "string" || !entry) return null;
  try {
    const parts = parseIcu(entry);
    return argumentsOf(parts).every((name) => known.includes(name))
      ? parts
      : null;
  } catch {
    return null;
  }
}

/**
 * `english` with every key the entries hold in a readable form; any other key stays English.
 * Only `english`'s own keys are looked up, so an unknown or prototype key in the entries does
 * nothing.
 */
export function overlay<T extends object>(
  english: T,
  entries: TextEntries,
  params: MessageParams,
  locale: string,
  prefix = "",
): T {
  const laid = Object.entries(english).map(
    ([name, value]: [string, unknown]) => {
      const key = prefix + name;
      if (typeof value === "object" && value !== null)
        return [name, overlay(value, entries, params, locale, `${key}.`)];
      const names = Object.hasOwn(params, key) ? (params[key] ?? []) : [];
      const parts = Object.hasOwn(entries, key)
        ? read(entries[key], names)
        : null;
      if (!parts) return [name, value];
      if (typeof value !== "function")
        return [name, formatIcu(parts, new Map(), locale)];
      const fallback = value as (...args: unknown[]) => string;
      const message = (...args: unknown[]) => {
        try {
          return formatIcu(
            parts,
            new Map(names.map((arg, i) => [arg, args[i]])),
            locale,
          );
        } catch {
          return fallback(...args);
        }
      };
      return [name, message];
    },
  );
  return Object.fromEntries(laid) as T;
}
