import { Badge } from "@softistx/material/embed";
import { useEffect, useState } from "react";
import { fetchThumbnail } from "../../../core/api/api";

export interface ThumbnailSource {
  apiBase: string;
  projectKey: string;
  identity: string;
  locale: string;
  /** Test seam. */
  fetch?: typeof fetch;
}

// One download per file id for the page's life; each mounted tile makes (and revokes) its own object URL.
const blobs = new Map<string, Promise<Blob>>();

/** Forgets the cached blobs (tests). */
export function clearThumbnails() {
  blobs.clear();
}

function loadBlob(id: string, thumbnailUrl: string, source: ThumbnailSource) {
  let blob = blobs.get(id);
  if (!blob) {
    blob = fetchThumbnail({ ...source, thumbnailUrl });
    blobs.set(id, blob);
    // A failure is not cached: the next mount tries again.
    blob.catch(() => blobs.delete(id));
  }
  return blob;
}

/** An attached file: a thumbnail tile for an image, the name badge otherwise or when it fails. */
export function FileChip({
  file,
  source,
}: {
  file: { id: string; name: string; thumbnailUrl: string | null };
  source: ThumbnailSource;
}) {
  const [src, setSrc] = useState<string | null>(null);
  const { id, thumbnailUrl } = file;
  // biome-ignore lint/correctness/useExhaustiveDependencies: the source's fields are stable for a thread.
  useEffect(() => {
    if (!thumbnailUrl) return;
    let url: string | null = null;
    let live = true;
    loadBlob(id, thumbnailUrl, source).then(
      (blob) => {
        if (!live) return;
        url = URL.createObjectURL(blob);
        setSrc(url);
      },
      () => {},
    );
    return () => {
      live = false;
      if (url) URL.revokeObjectURL(url);
      setSrc(null);
    };
  }, [id, thumbnailUrl]);
  if (!src) return <Badge variant="soft">{file.name}</Badge>;
  return (
    <img
      src={src}
      alt={file.name}
      loading="lazy"
      className="block h-auto max-h-[120px] w-auto max-w-[160px] rounded-[var(--nxgt-file-tile-radius,var(--nxgt-item-radius))] border border-border bg-card object-contain"
      data-testid="thumbnail"
    />
  );
}
