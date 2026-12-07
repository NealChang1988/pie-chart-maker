import test from "node:test";
import assert from "node:assert/strict";
import { parseNumber } from "../src/core/parse-numbers.js";
import { encodeHash, decodeHash } from "../src/core/hash.js";
import { applySnapshot, canonicalSnapshot, evaluate, exampleState, interpretPaste } from "../src/ui/tools.js";

test("share links keep German decimals on DE, EN, and JA", async () => {
  const state = exampleState("pie", "de");
  Object.assign(state, interpretPaste("pie", "Miete 1.200,50\nEssen 3,5", "de", state));
  const snap = canonicalSnapshot("pie", state, "de");
  assert.equal(snap.rows[0][1], "1200.5");
  assert.equal(snap.rows[1][1], "3.5");
  const payload = encodeHash(snap);
  const decoded = await decodeHash(payload);
  const cases = [
    ["de", "de", /1\.200/, /3,5/],
    ["en", "en", /1,200\.5/, /3\.5/],
    ["en", "ja", /1,200\.5/, /3\.5/],
  ];
  for (const [locale, lang, total, small] of cases) {
    const next = applySnapshot("pie", decoded, locale);
    assert.equal(parseNumber(next.rows[0][1], locale).value, 1200.5, locale);
    assert.equal(parseNumber(next.rows[1][1], locale).value, 3.5, locale);
    const view = evaluate("pie", next, locale, lang);
    assert.deepEqual(view.errors, [], `${lang} ${view.errors.join(" | ")}`);
    const shown = view.table.rows.map((row) => row.join(" ")).join("\n");
    assert.match(shown, total, lang);
    assert.match(shown, small, lang);
    assert.equal(/keine Zahl|not a number/.test(view.errors.join(" ")), false);
  }
});
