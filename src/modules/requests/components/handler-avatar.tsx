import type { Handler } from "../api";
import { useAvatar } from "../hooks/use-avatar";
import { initialsOf } from "../model/timeline";
import type { ThumbnailSource } from "./thread-files";

/**
 * A handler's avatar: their picture (fetched as a blob behind the identity header) or, with no
 * picture, a failed fetch or the organisation, their initials.
 */
export function HandlerAvatar({
  handler,
  source,
  className = "size-6 text-[10px]",
}: {
  handler: Handler;
  source: ThumbnailSource;
  className?: string;
}) {
  const src = useAvatar(source, handler.avatarUrl);
  // Temporary, until @softistx/material exports Avatar from its embed entry: the
  // `components` barrel adds about 460 KB to the lazy chunk.
  return (
    <span
      className={`relative inline-flex shrink-0 items-center justify-center overflow-hidden rounded-full bg-secondary font-medium text-secondary-foreground ${className}`}
    >
      {src ? (
        // The name beside it already says who it is.
        <img src={src} alt="" className="size-full object-cover" />
      ) : (
        <span aria-hidden="true">{initialsOf(handler.name)}</span>
      )}
    </span>
  );
}
