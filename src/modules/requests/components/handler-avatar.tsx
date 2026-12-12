import { Avatar } from "@softistx/material/components";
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
  return (
    <Avatar
      // The name beside it already says who it is.
      alt=""
      src={src ?? undefined}
      fallback={initialsOf(handler.name)}
      className={className}
    />
  );
}
