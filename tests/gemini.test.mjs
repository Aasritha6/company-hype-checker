import assert from "node:assert/strict";
import test from "node:test";
import { calculateWeightedDelta, calculateVerdict } from "../lib/discrepancy";
import { buildGeminiFacts, synthesizeNarrative } from "../lib/gemini";

test("the explanation asks a Gemini model that still exists", async () => {
  let url = "";
  const realFetch = globalThis.fetch;
  process.env.GEMINI_API_KEY = "not-a-real-key";
  globalThis.fetch = async (address) => {
    url = String(address);
    return new Response("{}", { status: 500 });
  };
  const delta = calculateWeightedDelta([]);
  const verdict = calculateVerdict([]);
  const out = await synthesizeNarrative(buildGeminiFacts("Example", [], verdict, delta), [], verdict, delta);
  globalThis.fetch = realFetch;
  // Google shut gemini-2.0-flash down, so every explanation silently fell back to the rules.
  assert.match(url, /gemini-3\.5-flash-lite/);
  assert.equal(out.mode, "rule-based");
});
