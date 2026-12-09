import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { THEME_SCRIPT, THEME_STORAGE_KEY } from "./theme.ts";

/** Run the inline script against a fake document and storage. */
function run(stored: string | null, opts: { throws?: boolean } = {}): string {
  const document = { documentElement: { dataset: { theme: "light" } } };
  const localStorage = {
    getItem(key: string) {
      if (opts.throws) throw new Error("blocked");
      assert.equal(key, THEME_STORAGE_KEY);
      return stored;
    },
  };
  new Function("document", "localStorage", THEME_SCRIPT)(document, localStorage);
  return document.documentElement.dataset.theme;
}

describe("THEME_SCRIPT", () => {
  it("reads the real storage key, not an unresolved reference", () => {
    assert.ok(THEME_SCRIPT.includes(`getItem("${THEME_STORAGE_KEY}")`));
    assert.ok(!THEME_SCRIPT.includes("undefined"));
  });
  it("applies a stored dark choice", () => assert.equal(run("dark"), "dark"));
  it("applies a stored light choice", () => assert.equal(run("light"), "light"));
  it("keeps the default when nothing is stored", () => assert.equal(run(null), "light"));
  it("ignores a value it does not know", () => assert.equal(run("sepia"), "light"));
  it("keeps the default when storage is blocked", () => assert.equal(run("dark", { throws: true }), "light"));
});
