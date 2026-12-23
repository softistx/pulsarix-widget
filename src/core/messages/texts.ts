/**
 * The interface texts of a language the bundle does not carry, read from the API once per
 * language and key and kept in memory. A failure keeps English, silently.
 */

import { createContext, useEffect, useState } from "react";
import { bundledLanguage, type Locale } from "../../config";
import { publicCall } from "../api/api";
import type { TextEntries } from "./overlay";

/** The entries of the current language, for the parts that word themselves; null for none. */
export const TextsContext = createContext<TextEntries | null>(null);

const cache = new Map<string, Promise<TextEntries | null>>();

function loadTexts(
  apiBase: string,
  publicKey: string,
  language: Locale,
): Promise<TextEntries | null> {
  const key = JSON.stringify([apiBase, publicKey, language]);
  let texts = cache.get(key);
  if (!texts) {
    texts = publicCall({
      apiBase,
      id: "widgetTexts",
      variables: { publicKey, language },
      locale: language,
    }).then(
      (catalogue) => catalogue.entries ?? null,
      () => {
        // The next mount or change of language asks again.
        cache.delete(key);
        return null;
      },
    );
    cache.set(key, texts);
  }
  return texts;
}

export function useTexts(
  locale: Locale,
  apiBase: string | null,
  publicKey: string | null,
): TextEntries | null {
  const [held, setHeld] = useState<{
    locale: Locale;
    entries: TextEntries;
  } | null>(null);
  useEffect(() => {
    if (!apiBase || !publicKey || bundledLanguage(locale)) return;
    let current = true;
    void loadTexts(apiBase, publicKey, locale).then((entries) => {
      if (current && entries) setHeld({ locale, entries });
    });
    return () => {
      current = false;
    };
  }, [locale, apiBase, publicKey]);
  return held?.locale === locale ? held.entries : null;
}
