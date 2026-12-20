import { Badge, Icon } from "@softistx/material/embed";
import type { ReactNode } from "react";
import type { Locale } from "../../../config";
import { inlineGlyph } from "../../../core/glyphs";
import type { Messages } from "../../../core/messages";
import type { RequestSummary } from "../api";
import { REQUESTS_MESSAGES } from "../model/messages";
import { STATE_TONE } from "../model/state-tone";
import { HandlerAvatar } from "./handler-avatar";
import type { ThumbnailSource } from "./thread-files";

export interface RequestListProps {
  messages: Messages;
  locale: Locale;
  label: string;
  nodes: RequestSummary[];
  /** Where the handlers' pictures come from; none, no avatar. */
  source?: ThumbnailSource;
  onOpen: (request: RequestSummary) => void;
}

/** The glyph of each request type, drawn inline (no dependency on the icon sheet). */
const TYPE_GLYPHS: Record<string, ReactNode> = {
  bug: inlineGlyph("bug", "size-5"),
  question: inlineGlyph("circle-question", "size-5"),
  suggestion: inlineGlyph("lightbulb", "size-5"),
};

const UNITS: [Intl.RelativeTimeFormatUnit, number][] = [
  ["year", 365 * 86_400_000],
  ["month", 30 * 86_400_000],
  ["week", 7 * 86_400_000],
  ["day", 86_400_000],
  ["hour", 3_600_000],
  ["minute", 60_000],
];

/** « il y a 2 j »: the largest whole unit between the date and now. */
function relativeDate(
  formatter: Intl.RelativeTimeFormat,
  from: Date,
  now = Date.now(),
): string {
  const diff = from.getTime() - now;
  for (const [unit, ms] of UNITS) {
    if (Math.abs(diff) >= ms)
      return formatter.format(Math.trunc(diff / ms), unit);
  }
  return formatter.format(0, "minute");
}

/**
 * The reporter's requests, one card each: an opaque tonal surface with state layers (the whole
 * card is the button, so no chevron). Leading, the handler's avatar or a tile with the type's
 * glyph; then the type as an eyebrow above the title, and below it one wrapping row (status chip,
 * impact, new replies, date at the end) so a chip never squeezes the title on a phone.
 */
export function RequestList({
  messages,
  locale,
  label,
  nodes,
  source,
  onOpen,
}: RequestListProps) {
  const text = REQUESTS_MESSAGES[locale];
  const full = new Intl.DateTimeFormat(locale, {
    dateStyle: "long",
    timeStyle: "short",
  });
  const relative = new Intl.RelativeTimeFormat(locale, { numeric: "auto" });
  return (
    <ul
      aria-label={label}
      className="m-0 grid list-none grid-cols-[minmax(0,1fr)] gap-3 p-0"
    >
      {nodes.map((request) => {
        const created = new Date(request.createdAt);
        const typeLabel = request.type
          ? messages.choices.type[
              request.type as keyof typeof messages.choices.type
            ]
          : null;
        const impact = request.impact
          ? messages.choices.impact[
              request.impact as keyof typeof messages.choices.impact
            ]
          : null;
        const unread = request.unread > 0;
        return (
          <li key={request.id} className="min-w-0">
            <button
              type="button"
              aria-label={[
                text.open(request.title),
                text.states[request.publicState],
                unread ? text.newReplies(request.unread) : null,
              ]
                .filter(Boolean)
                .join(", ")}
              onClick={() => onOpen(request)}
              className="relative flex w-full min-w-0 cursor-pointer items-start gap-3 overflow-hidden rounded-2xl bg-card p-4 text-start no-underline outline-none transition-colors before:pointer-events-none before:absolute before:inset-0 before:bg-foreground before:opacity-0 before:transition-opacity hover:before:opacity-[0.06] active:before:opacity-10 focus-visible:ring-2 focus-visible:ring-ring"
            >
              <span className="relative inline-flex shrink-0">
                {source && request.handler ? (
                  <HandlerAvatar
                    handler={request.handler}
                    source={source}
                    className="size-10 shrink-0 text-sm"
                  />
                ) : (
                  <span
                    aria-hidden="true"
                    className="inline-flex size-10 shrink-0 items-center justify-center rounded-xl bg-muted text-muted-foreground"
                  >
                    {(request.type && TYPE_GLYPHS[request.type]) || (
                      <Icon
                        name="inbox"
                        className="size-5"
                        aria-hidden="true"
                      />
                    )}
                  </span>
                )}
                {unread ? (
                  <span
                    aria-hidden="true"
                    className="absolute -end-0.5 -top-0.5 size-3 rounded-full bg-primary ring-2 ring-card"
                  />
                ) : null}
              </span>
              <span className="flex min-w-0 flex-1 flex-col gap-1">
                {typeLabel ? (
                  <span className="text-xs font-medium uppercase tracking-wider text-muted-foreground">
                    {typeLabel}
                  </span>
                ) : null}
                <span
                  className={`line-clamp-2 break-words text-base leading-snug text-foreground ${unread ? "font-semibold" : "font-medium"}`}
                >
                  {request.title}
                </span>
                {request.excerpt ? (
                  <span className="line-clamp-1 break-words text-sm text-muted-foreground">
                    {request.excerpt}
                  </span>
                ) : null}
                <span className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-1.5">
                  <Badge variant="soft" tone={STATE_TONE[request.publicState]}>
                    {text.states[request.publicState]}
                  </Badge>
                  {impact ? (
                    <span className="text-xs text-muted-foreground">
                      {impact}
                    </span>
                  ) : null}
                  {unread ? (
                    <Badge variant="soft" tone="info">
                      {text.newReplies(request.unread)}
                    </Badge>
                  ) : null}
                  <time
                    dateTime={request.createdAt}
                    title={full.format(created)}
                    className="ms-auto text-xs text-muted-foreground"
                  >
                    {relativeDate(relative, created)}
                  </time>
                </span>
              </span>
            </button>
          </li>
        );
      })}
    </ul>
  );
}
