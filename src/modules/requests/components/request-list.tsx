import { Badge, Icon, ListRow } from "@softistx/material/embed";
import type { Locale } from "../../../config";
import type { Messages } from "../../../core/messages";
import type { PublicState, RequestSummary } from "../api";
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

/**
 * The reporter's requests, one row each. Each row is a container: from `@md` the status badge
 * sits at the row's end; below it the badge moves under the title (with the meta line) and both
 * lines wrap, so a narrow phone never cuts the title or the meta to an ellipsis.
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
  const date = new Intl.DateTimeFormat(locale, { dateStyle: "medium" });
  const stateBadge = (state: PublicState) => (
    <Badge variant="soft" tone={STATE_TONE[state]}>
      {text.states[state]}
    </Badge>
  );
  return (
    <ul
      aria-label={label}
      className="m-0 grid list-none grid-cols-[minmax(0,1fr)] gap-2 p-0"
    >
      {nodes.map((request) => (
        <li
          key={request.id}
          // A container, so the badge moves by the list's width, not the window's.
          className="@container min-w-0 bg-card"
        >
          <button
            type="button"
            aria-label={[
              text.open(request.title),
              text.states[request.publicState],
              request.unread > 0 ? text.newReplies(request.unread) : null,
            ]
              .filter(Boolean)
              .join(", ")}
            onClick={() => onOpen(request)}
            className="block w-full cursor-pointer text-left"
          >
            <ListRow
              unread={request.unread > 0 && !source}
              title={
                <span className="flex min-w-0 items-center gap-2">
                  {source ? (
                    <span className="relative inline-flex shrink-0">
                      {request.handler ? (
                        <HandlerAvatar
                          handler={request.handler}
                          source={source}
                          className="size-8 shrink-0 text-xs"
                        />
                      ) : (
                        // Nobody handles it yet: the same disc, tonal, with an inbox, keeps the titles aligned.
                        <span
                          aria-hidden="true"
                          className="inline-flex size-8 shrink-0 items-center justify-center rounded-full bg-muted text-muted-foreground"
                        >
                          <Icon
                            name="inbox"
                            className="size-4"
                            aria-hidden="true"
                          />
                        </span>
                      )}
                      {request.unread > 0 ? (
                        <span
                          aria-hidden="true"
                          className="absolute -end-0.5 -top-0.5 size-3 rounded-full bg-primary ring-2 ring-card"
                        />
                      ) : null}
                    </span>
                  ) : null}
                  <span className="min-w-0 whitespace-normal break-words @md:truncate @md:whitespace-nowrap">
                    {request.title}
                  </span>
                </span>
              }
              meta={
                <span className="block whitespace-normal @md:truncate @md:whitespace-nowrap">
                  <span className="mb-1 block @md:hidden">
                    {stateBadge(request.publicState)}
                  </span>
                  {[
                    date.format(new Date(request.createdAt)),
                    request.type
                      ? messages.choices.type[
                          request.type as keyof typeof messages.choices.type
                        ]
                      : null,
                    request.impact
                      ? messages.choices.impact[
                          request.impact as keyof typeof messages.choices.impact
                        ]
                      : null,
                  ]
                    .filter(Boolean)
                    .join(" · ")}
                  {request.unread > 0 ? (
                    <Badge variant="soft" tone="info" className="ms-2">
                      {text.newReplies(request.unread)}
                    </Badge>
                  ) : null}
                </span>
              }
              badge={
                <span className="inline-flex items-center gap-2">
                  <span className="hidden @md:inline-flex">
                    {stateBadge(request.publicState)}
                  </span>
                  <svg
                    aria-hidden="true"
                    viewBox="0 0 24 24"
                    width="18"
                    height="18"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="2"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    className="shrink-0 text-muted-foreground"
                  >
                    <path d="m9 6 6 6-6 6" />
                  </svg>
                </span>
              }
            />
          </button>
        </li>
      ))}
    </ul>
  );
}
