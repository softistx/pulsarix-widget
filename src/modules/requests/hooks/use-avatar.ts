import { useEffect, useState } from "react";
import { fetchThumbnail } from "../../../core/api/api";
import type { ThumbnailSource } from "../components/thread-files";

/** One blob fetch per picture, shared by every row, line, header and typing indicator. */
const cache = new Map<string, Promise<string | null>>();

/** Revokes every shared object URL: called when the widget unmounts. */
export function releaseAvatars(): void {
  for (const pending of cache.values()) {
    void pending.then((url) => url && URL.revokeObjectURL(url));
  }
  cache.clear();
}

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
    let live = true;
    const key = `${apiBase}|${projectKey}|${identity}|${avatarUrl}`;
    let shared = cache.get(key);
    if (!shared) {
      shared = fetchThumbnail({
        apiBase,
        projectKey,
        identity,
        locale,
        fetch: doFetch,
        thumbnailUrl: avatarUrl,
      })
        .then((blob) => URL.createObjectURL(blob))
        // A 404 (no picture) or a failure is cached as null: every row, line and header showing
        // this handler reuses it, so the route is not asked again on each render.
        .catch(() => null);
      cache.set(key, shared);
    }
    void shared.then((made) => {
      if (live) setUrl(made);
    });
    return () => {
      live = false;
    };
  }, [apiBase, projectKey, identity, locale, doFetch, avatarUrl]);
  return url;
}
