import { test } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { makeFixture, newestCompletedRun, quotaRemaining, readGenrankJson,
  SyncError, validateBulk } from "../scripts/lib/genrank-sync-core.mjs";

const week = "2027-01-03";
const result = () => ({
  question: { id: "question-1", slug: "question-one", text: "Sample question", status: "active", region_id: null, replaced_by: null },
  week_start: week,
  models: [{ model_id: "model-1", name: "Model 1" }],
  responses: [{ model_id: "model-1", status: "ok", week_start: week, entities: [
    { id: "entity-1", name: "First", rank: 1 },
    { id: "entity-2", name: "Second", rank: 2 },
    { id: "entity-3", name: "Third", rank: 3 },
  ], citations: [] }],
  entities: [
    { id: "entity-1", name: "First" },
    { id: "entity-2", name: "Second" },
    { id: "entity-3", name: "Third" },
  ],
  cells_4w: { from_week: "2026-12-13", to_week: week, cells: [
    { entity_id: "entity-1", model_id: "model-1", mentions: 3 },
    { entity_id: "entity-2", model_id: "model-1", mentions: 2 },
    { entity_id: "entity-3", model_id: "model-1", mentions: 1 },
  ] },
});
const bulk = (entry = result()) => ({ results: [entry], missing: [], unchanged: [] });

test("only a newer completed national Korean run is eligible", () => {
  const runs = { runs: [
    { week_start: week, status: "running", language: "ko" },
    { week_start: "2026-12-27", status: "completed", scope: "national", language: "ko" },
  ] };
  assert.equal(newestCompletedRun(runs, "2026-12-27"), null);
  runs.runs[0].status = "completed";
  assert.equal(newestCompletedRun(runs, "2026-12-27"), week);
});

test("omitted scope is accepted but an explicit non-national scope is rejected", () => {
  assert.equal(newestCompletedRun({ runs: [{ week_start: week, status: "completed", language: "ko" }] }, "2026-12-27"), week);
  assert.equal(newestCompletedRun({ runs: [{ week_start: week, status: "completed", scope: "regional", language: "ko" }] }, "2026-12-27"), null);
  assert.equal(newestCompletedRun({ runs: [{ week_start: week, status: "completed", scope: "national", language: "ko" }] }, "2026-12-27"), week);
});

test("newest completed week is selected and same or invalid weeks are skipped", () => {
  const runs = { runs: [
    { week_start: "not-a-date", status: "completed", language: "ko" },
    { week_start: "2027-01-03", status: "completed", language: "ko" },
    { week_start: "2026-12-27", status: "completed", language: "ko" },
  ] };
  assert.equal(newestCompletedRun(runs, "2026-12-20"), "2027-01-03");
  assert.equal(newestCompletedRun(runs, "2027-01-03"), null);
});

test("bulk validation rejects missing, stale, changed and malformed questions", () => {
  assert.equal(validateBulk(bulk(), ["question-one"], week).length, 1);
  for (const changed of [
    { ...bulk(), missing: ["question-one"] },
    bulk({ ...result(), week_start: "2026-12-27" }),
    bulk({ ...result(), question: { ...result().question, status: "retired" } }),
    bulk({ ...result(), cells_4w: { ...result().cells_4w, from_week: "2026-12-20" } }),
  ]) assert.throws(() => validateBulk(changed, ["question-one"], week), SyncError);
});

test("four-week aggregate retains the original rank and period logic", () => {
  const fixture = makeFixture(result(), { itemId: "item-1", kind: "category", targetType: "brand" }, () => ({ url: "https://example.com", title: "Example", type: "search", matchLevel: "exact", reason: "test", sourceWeekStart: week, isFallback: false }));
  assert.deepEqual(fixture.recommendations.map(({ id, rank, fourWeekMentionCount }) => [id, rank, fourWeekMentionCount]), [
    ["genrank:question-one:entity-1", 1, 3],
    ["genrank:question-one:entity-2", 2, 2],
    ["genrank:question-one:entity-3", 3, 1],
  ]);
  assert.deepEqual([fixture.periodStart, fixture.periodEnd], ["2026-12-13", week]);
});

test("quota headers parse without consuming actual quota", () => {
  assert.deepEqual(quotaRemaining(new Headers({ "x-ratelimit-remaining": "8", "x-quota-remaining": "39", "x-quota-month-remaining": "500" })), { minute: 8, day: 39, month: 500 });
});

test("stale responses and exhausted quota are never published", async () => {
  const stale = { ok: true, status: 200, headers: new Headers({ "x-genrank-stale": "2026-12-27T00:00:00Z" }), json: async () => ({}) };
  await assert.rejects(readGenrankJson("https://example.invalid", "test", async () => stale), { code: "STALE_API_RESPONSE" });
  const exhausted = { ok: false, status: 429, headers: new Headers({ "retry-after": "86400", "x-quota-remaining": "0" }) };
  await assert.rejects(readGenrankJson("https://example.invalid", "test", async () => exhausted), { code: "API_RATE_OR_QUOTA" });
});

test("existing local API snapshots retain the current four-week aggregation shape", (context) => {
  const directory = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../data/api-responses");
  if (!fs.existsSync(directory)) { context.skip("private local API snapshots are absent"); return; }
  const files = fs.readdirSync(directory).filter((name) => name.startsWith("questions-results-ko-") && name.endsWith(".json"));
  let valid = 0;
  for (const name of files) {
    const entry = JSON.parse(fs.readFileSync(path.join(directory, name), "utf8").replace(/^\uFEFF/, ""));
    if (entry.week_start !== "2026-12-27") continue;
    validateBulk(bulk(entry), [entry.question.slug], entry.week_start);
    const fixture = makeFixture(entry, { itemId: "snapshot-test", kind: "category", targetType: "brand" },
      () => ({ url: "https://example.com", title: "Example", type: "search", matchLevel: "exact", reason: "test", sourceWeekStart: entry.week_start, isFallback: false }));
    assert.equal(fixture.recommendations.length, 3);
    valid++;
  }
  assert.ok(valid >= 60);
});
