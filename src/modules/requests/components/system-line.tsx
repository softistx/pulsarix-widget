import type { ReactNode } from "react";

/**
 * A system line of the thread: centred, quiet and small, with its time. It is not a message, so
 * it has no bubble and no author.
 */
export function SystemLine({
  avatar,
  text,
  time,
}: {
  avatar?: ReactNode;
  text: string;
  time: string;
}) {
  return (
    <div
      data-slot="system-line"
      className="flex min-w-0 flex-wrap items-center justify-center gap-x-2 gap-y-1 px-4 py-2 text-center text-muted-foreground text-xs"
    >
      {avatar}
      <span className="min-w-0 break-words">{text}</span>
      <span className="shrink-0 opacity-80">{time}</span>
    </div>
  );
}
