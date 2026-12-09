/**
 * Unit tests for attempt(): the wrapper that lets a page show "could not read
 * this" for one section instead of failing whole.
 *
 * Run with `npm test` (plain `node --test` on Node's type stripping).
 */
import assert from "node:assert/strict";
import { describe, test } from "node:test";

import { attempt, firstError } from "./attempt.ts";

describe("attempt", () => {
  test("a successful read hands back its value and no error", async () => {
    const result = await attempt(async () => [1, 2, 3], []);
    assert.deepEqual(result, { value: [1, 2, 3], error: null });
  });

  test("a thrown Error becomes the fallback plus its message", async () => {
    const result = await attempt<number[]>(async () => {
      throw new Error("table not found");
    }, []);
    assert.deepEqual(result, { value: [], error: "table not found" });
  });

  test("a thrown non-Error is still reported, never swallowed", async () => {
    const result = await attempt<number | null>(() => Promise.reject("quota exceeded"), null);
    assert.deepEqual(result, { value: null, error: "quota exceeded" });
  });
});

describe("firstError", () => {
  test("null when every attempt succeeded", () => {
    assert.equal(firstError({ error: null }, { error: null }), null);
  });

  test("the first failure in argument order", () => {
    assert.equal(firstError({ error: null }, { error: "second" }, { error: "third" }), "second");
  });
});
