/** The translators' source, messages/en.json, against the typed English the bundle ships. */

import { describe, expect, test } from "bun:test";
import source from "../messages/en.json";
import { MESSAGES } from "./core/messages";
import { MESSAGE_PARAMS } from "./core/messages/catalogue";
import { overlay } from "./core/messages/overlay";
import {
  REQUESTS_MESSAGES,
  REQUESTS_PARAMS,
} from "./modules/requests/model/messages";

const typed = { ...MESSAGES.en, requests: REQUESTS_MESSAGES.en };
const params = { ...MESSAGE_PARAMS, ...REQUESTS_PARAMS };

function flat(value: object, prefix = ""): Array<[string, unknown]> {
  return Object.entries(value).flatMap(([name, held]) =>
    typeof held === "object" && held !== null
      ? flat(held, `${prefix}${name}.`)
      : [[prefix + name, held] as [string, unknown]],
  );
}

const samples = [0, 1, 2, 5];

describe("messages/en.json", () => {
  test("has exactly the keys of the typed messages", () => {
    expect(Object.keys(source).sort()).toEqual(
      flat(typed)
        .map(([key]) => key)
        .sort(),
    );
  });

  test("every function has its arguments named", () => {
    const functions = flat(typed).filter(([, v]) => typeof v === "function");
    expect(Object.keys(params).sort()).toEqual(
      functions.map(([key]) => key).sort(),
    );
    for (const [key, value] of functions)
      expect(params[key as keyof typeof params]).toHaveLength(
        (value as (...args: unknown[]) => string).length,
      );
  });

  test("formats to the same English", () => {
    // Laid over a marked copy, so a key that fell back would show.
    const marked = (value: object): object =>
      Object.fromEntries(
        Object.entries(value).map(([name, held]) => [
          name,
          typeof held === "object" && held !== null
            ? marked(held)
            : typeof held === "function"
              ? () => "fell back"
              : "fell back",
        ]),
      );
    const laid = new Map(flat(overlay(marked(typed), source, params, "en")));
    for (const [key, value] of flat(typed)) {
      const got = laid.get(key);
      if (typeof value !== "function") {
        expect([key, got]).toEqual([key, value]);
        continue;
      }
      for (const n of samples) {
        for (const total of value.length > 1 ? samples : [n]) {
          const args = [n, total].slice(0, value.length);
          expect([key, (got as typeof value)(...args)]).toEqual([
            key,
            value(...args),
          ]);
        }
      }
    }
  });
});
