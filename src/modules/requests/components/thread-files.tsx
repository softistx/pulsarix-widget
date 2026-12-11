import type { ChatMessageAttachment } from "@softistx/material/embed";
import { fetchThumbnail } from "../../../core/api/api";
import type { RequestDetail } from "../api";

export interface ThumbnailSource {
  apiBase: string;
  projectKey: string;
  identity: string;
  locale: string;
  /** Test seam. */
  fetch?: typeof fetch;
}

/**
 * ChatMessage's `resolvePreview`: an image attachment's thumbnail sits behind the identity header,
 * so it is fetched as a blob and handed over as an object URL (material revokes it on unmount).
 * A file with no thumbnail never reaches it; a failure keeps the name chip.
 */
export function thumbnailPreview(
  source: ThumbnailSource,
  detail: Pick<RequestDetail, "files" | "thread">,
) {
  const urls = new Map<string, string>();
  for (const file of [
    ...detail.files,
    ...detail.thread.flatMap((m) => m.files),
  ])
    if (file.thumbnailUrl) urls.set(file.id, file.thumbnailUrl);
  return async (attachment: ChatMessageAttachment): Promise<string> => {
    const thumbnailUrl = attachment.id ? urls.get(attachment.id) : undefined;
    if (!thumbnailUrl) throw new Error("no-thumbnail");
    return URL.createObjectURL(
      await fetchThumbnail({ ...source, thumbnailUrl }),
    );
  };
}
