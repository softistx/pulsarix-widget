import { useContext, useMemo } from "react";
import { bundledLanguage, type Locale } from "../../../config";
import { overlay } from "../../../core/messages/overlay";
import { TextsContext } from "../../../core/messages/texts";
import {
  REQUESTS_MESSAGES,
  REQUESTS_PARAMS,
  type RequestsMessages,
} from "../model/messages";

/** The words of "My requests" in this language, the API's texts laid over English. */
export function useRequestsText(locale: Locale): RequestsMessages {
  const texts = useContext(TextsContext);
  return useMemo(() => {
    const base = REQUESTS_MESSAGES[bundledLanguage(locale) ?? "en"];
    return texts
      ? overlay(base, texts, REQUESTS_PARAMS, locale, "requests.")
      : base;
  }, [texts, locale]);
}
