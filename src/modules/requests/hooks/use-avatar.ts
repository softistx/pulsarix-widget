import { useEffect, useState } from "react";
import { fetchThumbnail } from "../../../core/api/api";
import type { ThumbnailSource } from "../components/thread-files";

/**
 * A handler's picture as an object URL. The route sits behind the identity header, so it is
 * fetched as a blob, never loaded with `<img src>`. Null while it loads, when there is no path,
 * and when the route answers 404 (no picture): the avatar then shows the initials.
 */
export function useAvatar(
  source: ThumbnailSource,
  avatarUrl: string | null | undefined,
): string | null {
  const [url, setUrl] = useState<string | null>(null);
  const { apiBase, projectKey, identity, locale, fetch: doFetch } = source;
  useEffect(() => {
    setUrl(null);
    if (!avatarUrl) return;
    const controller = new AbortController();
    let made: string | null = null;
    fetchThumbnail({
      apiBase,
      projectKey,
      identity,
      locale,
      fetch: doFetch,
      thumbnailUrl: avatarUrl,
      signal: controller.signal,
    })
      .then((blob) => {
        if (controller.signal.aborted) return;
        made = URL.createObjectURL(blob);
        setUrl(made);
      })
      .catch(() => {});
    return () => {
      controller.abort();
      if (made) URL.revokeObjectURL(made);
    };
  }, [apiBase, projectKey, identity, locale, doFetch, avatarUrl]);
  return url;
}
