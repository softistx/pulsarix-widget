import { describe, expect, test } from "bun:test";
import type { TimelineEvent, TimelineItem } from "../api";
import { REQUESTS_MESSAGES } from "./messages";
import {
  appendEvents,
  eventText,
  initialsOf,
  liveEvents,
  timelineOf,
} from "./timeline";

const awa = { name: "Awa", avatarUrl: null, isOrganisation: false };
const acme = { name: "Acme", avatarUrl: null, isOrganisation: true };
const event = (over: Partial<TimelineEvent>): TimelineEvent => ({
  __typename: "RequestEvent",
  id: "e1",
  kind: "STATE",
  at: "2026-12-01T10:00:00Z",
  state: null,
  reason: null,
  handler: null,
  ...over,
});

describe("eventText", () => {
  const fr = REQUESTS_MESSAGES.fr.events;
  const en = REQUESTS_MESSAGES.en.events;

  test("HANDLED names a person, or the organisation as a team", () => {
    expect(eventText(fr, event({ kind: "HANDLED", handler: awa }))).toBe(
      "Awa traite votre demande",
    );
    expect(eventText(fr, event({ kind: "HANDLED", handler: acme }))).toBe(
      "L'équipe Acme traite votre demande",
    );
    expect(eventText(en, event({ kind: "HANDLED", handler: awa }))).toBe(
      "Awa is handling your request",
    );
    expect(eventText(en, event({ kind: "HANDLED", handler: acme }))).toBe(
      "The Acme team is handling your request",
    );
  });

  test("STATE words each state, with the reason of a refusal", () => {
    const state = (value: TimelineEvent["state"], reason?: string) =>
      eventText(fr, event({ state: value, reason: reason ?? null }));
    expect(state("IN_PROGRESS")).toBe("Demande en cours");
    expect(state("RESOLVED")).toBe("Demande résolue");
    expect(state("DECLINED")).toBe("Demande refusée");
    expect(state("DECLINED", "Hors périmètre")).toBe(
      "Demande refusée — Hors périmètre",
    );
    expect(state("CLOSED")).toBe("Demande close");
    expect(state("REOPENED")).toBe("Demande rouverte");
  });
});

describe("timeline", () => {
  const message = (id: string, at: string): TimelineItem => ({
    __typename: "RequestMessage",
    id,
    from: "team",
    body: "Hi",
    at,
    files: [],
  });

  test("falls back to the messages when the API sends no timeline", () => {
    const items = timelineOf({
      thread: [{ id: "m1", from: "team", body: "Hi", at: "x", files: [] }],
    });
    expect(items).toEqual([
      {
        __typename: "RequestMessage",
        id: "m1",
        from: "team",
        body: "Hi",
        at: "x",
        files: [],
      },
    ]);
  });

  test("a live event is appended in time order, once", () => {
    const items = [message("m1", "2026-12-01T09:00:00Z")];
    const added = appendEvents(items, [event({ id: "e1", state: "RESOLVED" })]);
    expect(added.map((i) => i.id)).toEqual(["m1", "e1"]);
    expect(appendEvents(added, [event({ id: "e1", state: "RESOLVED" })])).toBe(
      added,
    );
  });

  test("an event with nothing to say is not shown", () => {
    const blank = event({ id: "e2", state: null });
    const nameless = event({ id: "e3", kind: "HANDLED", handler: null });
    expect(appendEvents([], [blank, nameless])).toEqual([]);
    expect(timelineOf({ thread: [], timeline: [blank, nameless] })).toEqual([]);
  });

  test("liveEvents keeps well-formed events only", () => {
    expect(
      liveEvents([
        { id: "e1", kind: "STATE", at: "t", state: "RESOLVED", reason: 3 },
        { id: "e2", kind: "NOPE", at: "t" },
        null,
      ]),
    ).toEqual([event({ id: "e1", at: "t", state: "RESOLVED", reason: null })]);
    expect(liveEvents(undefined)).toEqual([]);
  });
});

describe("initialsOf", () => {
  test("takes the first letters, with a fallback", () => {
    expect(initialsOf("Awa")).toBe("AW");
    expect(initialsOf("Awa Diop")).toBe("AD");
    expect(initialsOf("  ")).toBe("?");
  });
});
