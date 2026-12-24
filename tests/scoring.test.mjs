import { test } from "node:test";
import assert from "node:assert/strict";
import { guessTicker, WIRE_SOURCES } from "../lib/config/sources";
import { buildFallbackEvidenceUrl } from "../lib/evidence";
import { extractNewsMetrics } from "../lib/extractors";
import { calculateVerdict } from "../lib/discrepancy";
import { FEATURED_QUERIES, getDemoPayload } from "../lib/demo-data";

function source(sourceId, category, signal, sentiment, volume) {
  return { sourceId, category, signal, sentiment, volume, metrics: [], summary: "", isLive: true };
}

// Four narrative sources followed by a weak reality side.
function withWeakReality(narrative) {
  return [
    ...narrative,
    source("finance", "REALITY", "BEARISH", -0.9, 1),
    source("amazon", "REALITY", "BEARISH", -0.6, 20),
  ];
}

test("private companies have no ticker", () => {
  for (const name of ["Humane AI Pin", "OpenAI", "WeWork", "Cursor", "Byju's", "Figma"]) {
    assert.equal(guessTicker(name), null, name);
  }
});

test("known companies and typed symbols still have a ticker", () => {
  assert.equal(guessTicker("Tesla FSD"), "TSLA");
  assert.equal(guessTicker("nvidia"), "NVDA");
  assert.equal(guessTicker("IBM"), "IBM");
});

test("the finance source says so when there is no ticker", () => {
  const finance = WIRE_SOURCES.find((s) => s.id === "finance");
  assert.throws(() => finance.buildParams("Humane AI Pin"), /No stock ticker/);
  assert.deepEqual(finance.buildParams("Tesla"), { ticker: "TSLA" });
});

test("the finance link never points at an unrelated stock", () => {
  assert.equal(buildFallbackEvidenceUrl("finance", "Humane AI Pin").includes("HUMA"), false);
  assert.equal(buildFallbackEvidenceUrl("finance", "Tesla"), "https://finance.yahoo.com/quote/TSLA");
});

test("bad news scores negative", () => {
  const news = extractNewsMetrics({
    articles: [
      { title: "Byju's faces insolvency after lawsuit from lenders" },
      { title: "Mass layoffs and fraud allegations at Byju's" },
    ],
  });
  assert.ok(news.sentiment < 0);
  assert.equal(news.signal, "BEARISH");
});

test("hype still scores positive and ordinary news stays neutral", () => {
  assert.equal(
    extractNewsMetrics({ articles: [{ title: "A revolutionary, game-changer device" }] }).signal,
    "BULLISH"
  );
  assert.equal(
    extractNewsMetrics({ articles: [{ title: "Dropbox sets a deadline for its new release" }] }).signal,
    "NEUTRAL"
  );
});

test("many neutral articles are not hype", () => {
  const results = withWeakReality([
    source("news", "NARRATIVE", "NEUTRAL", 0, 80),
    source("social", "NARRATIVE", "NEUTRAL", 0, 60),
  ]);
  assert.notEqual(calculateVerdict(results).verdictLabel, "HYPE DOMINATES REALITY");
});

test("many negative articles are not hype", () => {
  const results = withWeakReality([
    source("news", "NARRATIVE", "BEARISH", -0.5, 80),
    source("social", "NARRATIVE", "BEARISH", -0.4, 60),
  ]);
  assert.notEqual(calculateVerdict(results).verdictLabel, "HYPE DOMINATES REALITY");
});

test("positive coverage with a weak reality is still hype", () => {
  const results = withWeakReality([
    source("news", "NARRATIVE", "BULLISH", 0.8, 80),
    source("social", "NARRATIVE", "BULLISH", 0.7, 60),
  ]);
  assert.equal(calculateVerdict(results).verdictLabel, "HYPE DOMINATES REALITY");
});

test("demos have no confidence, live scans do", () => {
  for (const { id } of FEATURED_QUERIES) {
    const { verdict } = getDemoPayload(id);
    assert.equal(verdict.confidence, null, id);
  }
  const live = calculateVerdict(withWeakReality([source("news", "NARRATIVE", "NEUTRAL", 0, 5)]));
  assert.ok(live.confidence > 0);
  assert.match(live.explanation, /confidence \d+%/);
});

test("demo verdicts", () => {
  const labels = FEATURED_QUERIES.map(({ id }) => getDemoPayload(id).verdict.verdictLabel);
  assert.deepEqual(labels, [
    "REALITY EXCEEDS HYPE",
    "HYPE DOMINATES REALITY",
    "HYPE DOMINATES REALITY",
    "CONSENSUS ALIGNED",
    "HYPE DOMINATES REALITY",
  ]);
});
