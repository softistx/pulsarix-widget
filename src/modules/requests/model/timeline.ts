import type {
  Handler,
  RequestDetail,
  TimelineEvent,
  TimelineItem,
} from "../api";
import type { RequestsMessages } from "./messages";

/** The first letters of a name, for the avatar's fallback (at most two). */
export function initialsOf(name: string): string {
  const words = name.trim().split(/\s+/).filter(Boolean);
  if (words.length === 0) return "?";
  const letters =
    words.length === 1
      ? Array.from(words[0] as string).slice(0, 2)
      : [words[0], words[words.length - 1]].map(
          (word) => Array.from(word as string)[0] ?? "",
        );
  return letters.join("").toLocaleUpperCase();
}

/**
 * The thread's items, oldest first: the API's `timeline` (messages and system events), or, for
 * an older API that sends none, the messages alone.
 */
export function timelineOf(
  detail: Pick<RequestDetail, "thread"> & { timeline?: TimelineItem[] },
): TimelineItem[] {
  if (detail.timeline) return detail.timeline.filter(tellable);
  return detail.thread.map((message) => ({
    ...message,
    __typename: "RequestMessage" as const,
  }));
}

const STATES = ["IN_PROGRESS", "RESOLVED", "DECLINED", "CLOSED", "REOPENED"];

/** An item with nothing to say (an unknown state, a handler with no name) is not shown. */
function tellable(item: TimelineItem): boolean {
  if (item.__typename !== "RequestEvent") return true;
  if (item.kind === "HANDLED")
    return item.handler !== null && item.handler !== undefined;
  return (
    item.state !== null &&
    item.state !== undefined &&
    STATES.includes(item.state)
  );
}

/** An event is told once: a live frame and the next read both carry it. */
export function appendEvents(
  items: TimelineItem[],
  events: TimelineEvent[],
): TimelineItem[] {
  const known = new Set(items.map((item) => item.id));
  const fresh = events.filter(
    (event) => !known.has(event.id) && tellable(event),
  );
  if (fresh.length === 0) return items;
  return [...items, ...fresh].sort(
    (a, b) => Date.parse(a.at) - Date.parse(b.at),
  );
}

/** The wire shape of a live event, narrowed to the thread's; anything else is dropped. */
export function liveEvents(raw: unknown): TimelineEvent[] {
  if (!Array.isArray(raw)) return [];
  return raw.flatMap((item): TimelineEvent[] => {
    if (!item || typeof item !== "object") return [];
    const event = item as Record<string, unknown>;
    if (
      typeof event.id !== "string" ||
      typeof event.at !== "string" ||
      (event.kind !== "HANDLED" && event.kind !== "STATE")
    )
      return [];
    return [
      {
        __typename: "RequestEvent",
        id: event.id,
        kind: event.kind,
        at: event.at,
        state: (event.state as TimelineEvent["state"]) ?? null,
        reason: typeof event.reason === "string" ? event.reason : null,
        handler: handlerOf(event.handler),
      },
    ];
  });
}

/** A handler as the wire sends it; null when it is not one. */
export function handlerOf(raw: unknown): Handler | null {
  if (!raw || typeof raw !== "object") return null;
  const handler = raw as Record<string, unknown>;
  if (typeof handler.name !== "string") return null;
  return {
    name: handler.name,
    avatarUrl: typeof handler.avatarUrl === "string" ? handler.avatarUrl : null,
    isOrganisation: handler.isOrganisation === true,
  };
}

/** The words of a system line: who handles the request, or how its state moved. */
export function eventText(
  text: RequestsMessages["events"],
  event: TimelineEvent,
): string {
  if (event.kind === "HANDLED")
    return event.handler?.isOrganisation
      ? text.handledByTeam(event.handler.name)
      : text.handledBy(event.handler?.name ?? "");
  switch (event.state) {
    case "IN_PROGRESS":
      return text.inProgress;
    case "RESOLVED":
      return text.resolved;
    case "DECLINED":
      return event.reason ? text.declinedWhy(event.reason) : text.declined;
    case "CLOSED":
      return text.closed;
    case "REOPENED":
      return text.reopened;
    default:
      return "";
  }
}
