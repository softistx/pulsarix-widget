import { describe, expect, test } from "bun:test";
import { messagesWith } from "./catalogue";
import { EN } from "./en";

describe("a catalogue over English", () => {
  test("replaces the keys it holds, nested and functions included", () => {
    const messages = messagesWith(
      EN,
      {
        submit: "Senden",
        "fields.description.bug.hint": "Was ist passiert?",
        launcherUnread: "{count, plural, one {# neue} other {# neue}}",
      },
      "de",
    );
    expect(messages.submit).toBe("Senden");
    expect(messages.fields.description.bug.hint).toBe("Was ist passiert?");
    expect(messages.launcherUnread(2)).toBe("2 neue");
    expect(messages.close).toBe(EN.close);
    expect(messages.done.partial(1, 2)).toBe(EN.done.partial(1, 2));
  });

  test.each([
    ["not a string", 3],
    ["an object", { a: "b" }],
    ["empty", ""],
    ["unreadable", "{broken"],
    ["an argument nobody gives", "{total} Dateien"],
  ])("keeps English for an entry that is %s", (_, entry) => {
    const messages = messagesWith(
      EN,
      { launcherUnread: entry, submit: entry },
      "de",
    );
    expect(messages.launcherUnread(2)).toBe(EN.launcherUnread(2));
    expect(messages.submit).toBe(EN.submit);
  });

  test("keeps English when a plural reads something else than a number", () => {
    const messages = messagesWith(
      EN,
      { introFor: "{project, plural, other {#}}" },
      "de",
    );
    expect(messages.introFor("Acme")).toBe(EN.introFor("Acme"));
  });

  test("ignores unknown and prototype keys", () => {
    const entries = JSON.parse(
      '{"__proto__":"x","constructor":"x","nope":"x","screenshot.__proto__":"x","screenshot":"x"}',
    );
    const messages = messagesWith(EN, entries, "de");
    expect(Object.keys(messages)).toEqual(Object.keys(EN));
    expect(Object.getPrototypeOf(messages)).toBe(Object.prototype);
    expect(messages.screenshot.add).toBe(EN.screenshot.add);
  });
});
