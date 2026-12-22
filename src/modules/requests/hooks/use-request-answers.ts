import { useEffect, useState } from "react";
import type { Locale } from "../../../config";
import { fetchRequestAnswers, type RequestAnswer } from "../api";

/**
 * Reads what the reporter sent through the project's form. A failure is quiet: the thread is
 * what matters, and it reports its own errors.
 */
export function useRequestAnswers({
  locale,
  apiBase,
  projectKey,
  identity,
  requestId,
}: {
  locale: Locale;
  apiBase: string;
  projectKey: string;
  identity: string;
  requestId: string;
}): RequestAnswer[] {
  const [answers, setAnswers] = useState<RequestAnswer[]>([]);
  useEffect(() => {
    const controller = new AbortController();
    setAnswers([]);
    fetchRequestAnswers({
      apiBase,
      publicKey: projectKey,
      identity,
      locale,
      id: requestId,
      signal: controller.signal,
    }).then(
      (read) => {
        if (!controller.signal.aborted && Array.isArray(read)) setAnswers(read);
      },
      () => {},
    );
    return () => controller.abort();
  }, [apiBase, projectKey, identity, locale, requestId]);
  return answers;
}
