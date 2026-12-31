// Server-only scheduled worker. Never invoked from a user request.
import fs from "node:fs";
import path from "node:path";
import { createRequire } from "node:module";
import { fileURLToPath } from "node:url";
import pg from "pg";
import { isWeek, makeFixture, newestCompletedRun, readGenrankJson, sanitizedResponses,
  SyncError, validateBulk } from "./lib/genrank-sync-core.mjs";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
if (fs.existsSync(path.join(root, ".env.local")) && !process.env.GITHUB_ACTIONS) {
  process.loadEnvFile(path.join(root, ".env.local"));
}
const nodeRequire = createRequire(`${root}/package.json`);
const ts = nodeRequire("typescript");
const Module = nodeRequire("node:module");
const originalResolve = Module._resolveFilename;
Module._resolveFilename = function (request, parent, ...rest) {
  return originalResolve.call(this, request.startsWith("@/") ? path.join(root, request.slice(2)) : request, parent, ...rest);
};
nodeRequire.extensions[".ts"] = (module, filename) => {
  const compiled = ts.transpileModule(fs.readFileSync(filename, "utf8"), {
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022, esModuleInterop: true },
    fileName: filename,
  });
  module._compile(compiled.outputText, filename);
};
const { getRoomConfig } = nodeRequire(path.join(root, "data/rooms.ts"));
const { selectRelatedInfoLink } = nodeRequire(path.join(root, "lib/server/relatedInfoLink.ts"));

const API_BASE = "https://www.genrank.com/api/v2";
const SCOPE = { language: "ko", region: "national" };
const EXPECTED_ITEMS = 60;
const CHUNK_SIZE = 10;
const PUBLICATION_LOCK = ["apartment10-publication", "ko:national"];
const pause = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

function dbOptions(connectionString) {
  const url = new URL(connectionString);
  if (url.searchParams.get("sslmode") === "no-verify") throw new SyncError("TLS_VERIFICATION_REQUIRED");
  for (const key of ["sslmode", "sslrootcert", "uselibpqcompat"]) url.searchParams.delete(key);
  const options = {
    connectionString: url.toString(), connectionTimeoutMillis: 10000,
    query_timeout: 15000, statement_timeout: 15000, lock_timeout: 5000,
    ssl: { rejectUnauthorized: true },
  };
  if (process.env.SUPABASE_CA_CERT_B64) {
    options.ssl.ca = Buffer.from(process.env.SUPABASE_CA_CERT_B64, "base64").toString("utf8");
  } else if (process.env.SUPABASE_CA_CERT_PATH) {
    options.ssl.ca = fs.readFileSync(process.env.SUPABASE_CA_CERT_PATH, "utf8");
  }
  return options;
}

async function begin(client) {
  await client.query("begin");
  await client.query("set local role apartment_writer");
}

async function recordFailure(client, runId, error) {
  try {
    await begin(client);
    await client.query(`update apartment_data.sync_runs set status='failed', finished_at=now(),
      error_summary=$2 where id=$1 and status='staging'`, [runId, error instanceof SyncError ? error.code : "SYNC_FAILED"]);
    await client.query("commit");
  } catch {
    await client.query("rollback").catch(() => {});
  }
}

export async function main({ fetchImpl = fetch, wait = pause } = {}) {
  if (!process.env.GENRANK_API_KEY || !process.env.DATABASE_SYNC_URL) throw new SyncError("MISSING_SYNC_CONFIGURATION");
  const username = decodeURIComponent(new URL(process.env.DATABASE_SYNC_URL).username);
  if (!/^apartment_sync_login\.[a-z0-9]+$/i.test(username)) throw new SyncError("SYNC_ROLE_REQUIRED");
  const client = new pg.Client(dbOptions(process.env.DATABASE_SYNC_URL));
  let runId = null;
  try {
    await client.connect();
    const lock = await client.query("select pg_try_advisory_lock(hashtext($1), hashtext($2)) as acquired", ["apartment10-sync", "ko:national"]);
    if (!lock.rows[0]?.acquired) { console.log("sync_skipped: another worker is active"); return; }
    await begin(client);
    await client.query(`update apartment_data.sync_runs set status='failed', finished_at=now(),
      error_summary='INTERRUPTED' where source='genrank_api' and status='staging'
      and language='ko' and region='national' and started_at < now() - interval '1 hour'`);
    const published = await client.query(`select week_start::text from apartment_data.sync_runs
      where status='published' and language='ko' and region='national'
      order by week_start desc, published_at desc, id desc limit 1`);
    const currentWeek = published.rows[0]?.week_start;
    if (!isWeek(currentWeek)) throw new SyncError("NO_VALID_PUBLISHED_WEEK");
    const mappings = await client.query(`select m.id as mapping_id, m.floor, m.item_id, q.id as question_id,
      q.slug, q.genrank_question_id, prior.display->>'kind' as kind
      from apartment_data.item_question_mappings m
      join apartment_data.questions q on q.id=m.question_id
      left join lateral (
        select r.display from apartment_data.item_recommendations r
        join apartment_data.question_measurements qm on qm.id=r.measurement_id
        join apartment_data.sync_runs sr on sr.id=qm.sync_run_id
        where r.mapping_id=m.id and sr.status='published'
        order by sr.week_start desc, r.rank limit 1
      ) prior on true where m.active order by m.floor, m.slot`);
    await client.query("commit");
    if (mappings.rows.length !== EXPECTED_ITEMS || new Set(mappings.rows.map((row) => row.slug)).size !== EXPECTED_ITEMS) {
      throw new SyncError("ACTIVE_MAPPING_COUNT_CHANGED");
    }
    const key = process.env.GENRANK_API_KEY;
    const runResponse = await readGenrankJson(`${API_BASE}/runs?language=ko&scope=national&weeks=4`, key, fetchImpl, wait);
    let lastQuota = runResponse.quota;
    const targetWeek = newestCompletedRun(runResponse.data, currentWeek);
    if (!targetWeek) { console.log("sync_skipped: no new completed week"); return; }
    await begin(client);
    const staged = await client.query(`insert into apartment_data.sync_runs
      (source,language,region,week_start,status,expected_item_count)
      values ('genrank_api','ko','national',$1::date,'staging',$2) returning id`, [targetWeek, EXPECTED_ITEMS]);
    runId = staged.rows[0].id;
    await client.query("commit");

    const results = new Map();
    const slugs = mappings.rows.map((row) => row.slug);
    for (let offset = 0; offset < slugs.length; offset += CHUNK_SIZE) {
      // The free-tier minute limit counts HTTP requests, not returned questions.
      await wait(lastQuota.minute === 0 ? 60000 : 6500);
      const chunk = slugs.slice(offset, offset + CHUNK_SIZE);
      const remaining = slugs.length - offset;
      if ((lastQuota.day !== null && lastQuota.day < remaining) ||
          (lastQuota.month !== null && lastQuota.month < remaining)) throw new SyncError("INSUFFICIENT_QUOTA");
      const query = new URLSearchParams({ slugs: chunk.join(","), language: SCOPE.language });
      const batch = await readGenrankJson(`${API_BASE}/questions/results?${query}`, key, fetchImpl, wait);
      lastQuota = batch.quota;
      for (const result of validateBulk(batch.data, chunk, targetWeek)) results.set(result.question.slug, result);
    }
    if (results.size !== EXPECTED_ITEMS) throw new SyncError("INCOMPLETE_QUESTIONS");
    const prepared = mappings.rows.map((mapping) => {
      const result = results.get(mapping.slug);
      if (!result || (mapping.genrank_question_id && mapping.genrank_question_id !== result.question.id)) {
        throw new SyncError("QUESTION_ID_CHANGED");
      }
      const item = getRoomConfig(mapping.floor)?.items.find((candidate) => candidate.id === mapping.item_id);
      if (!item) throw new SyncError("ROOM_MAPPING_CHANGED");
      return { mapping, result, fixture: makeFixture(result, {
        itemId: mapping.item_id, kind: mapping.kind || item.questionLabel,
        targetType: item.recommendationTargetType,
      }, selectRelatedInfoLink) };
    });
    const periods = new Set(prepared.map(({ fixture }) => `${fixture.periodStart}:${fixture.periodEnd}`));
    if (periods.size !== 1) throw new SyncError("INCONSISTENT_MEASUREMENT_PERIOD");

    await begin(client);
    await client.query("select pg_advisory_xact_lock(hashtext($1),hashtext($2))", PUBLICATION_LOCK);
    const check = await client.query(`select max(week_start)::text as week_start from apartment_data.sync_runs
      where status='published' and language='ko' and region='national'`);
    if (check.rows[0]?.week_start !== currentWeek) throw new SyncError("PUBLISHED_WEEK_CHANGED");
    for (const { mapping, result, fixture } of prepared) {
      const question = await client.query(`update apartment_data.questions set genrank_question_id=coalesce(genrank_question_id,$2),
        original_text=$3, original_url=$4 where id=$1 and (genrank_question_id is null or genrank_question_id=$2) returning id`,
      [mapping.question_id, result.question.id, fixture.question, fixture.detailUrl]);
      if (question.rowCount !== 1) throw new SyncError("QUESTION_ID_CHANGED");
      const measurement = await client.query(`insert into apartment_data.question_measurements
        (sync_run_id,question_id,week_start,period_start,period_end,methodology_version,
         valid_response_count,ai_responses,models,entities,cells_4w,display_meta)
        values ($1,$2,$3::date,$4::date,$5::date,$6,$7,$8::jsonb,$9::jsonb,$10::jsonb,$11::jsonb,$12::jsonb)
        returning id`, [runId, mapping.question_id, targetWeek, fixture.periodStart, fixture.periodEnd,
        result.methodology_version ?? null, fixture.validResponseCount,
        JSON.stringify(sanitizedResponses(result)), JSON.stringify(result.models), JSON.stringify(result.entities),
        JSON.stringify(result.cells_4w), JSON.stringify({
          sourceLabel: fixture.sourceLabel, weeklyRecommendations: fixture.weeklyRecommendations,
          aiServiceResults: fixture.aiServiceResults, citations: fixture.citations,
          aggregationNote: fixture.aggregationNote,
        })]);
      for (const recommendation of fixture.recommendations) {
        const entityId = recommendation.id.slice(`genrank:${mapping.slug}:`.length);
        await client.query(`insert into apartment_data.item_recommendations
          (mapping_id,measurement_id,question_id,rank,entity_id,mentions_4w,mentions_this_week,aggregation_version,display)
          values ($1,$2,$3,$4,$5,$6,$7,'four_week_mentions_v1',$8::jsonb)`,
        [mapping.mapping_id, measurement.rows[0].id, mapping.question_id,
          recommendation.rank, entityId, recommendation.fourWeekMentionCount,
          recommendation.mentionCount, JSON.stringify({ name: recommendation.name, kind: recommendation.kind,
            note: recommendation.note, aiServices: recommendation.aiServices,
            citations: recommendation.citations, relatedLink: recommendation.relatedLink })]);
      }
    }
    await client.query(`update apartment_data.sync_runs set status='published',completed_item_count=$2,
      finished_at=now(),published_at=now(),quota_remaining=$3 where id=$1 and status='staging'`,
    [runId, EXPECTED_ITEMS, lastQuota.day]);
    await client.query("commit");
    runId = null;
    console.log(`sync_published: ${targetWeek}; items=${EXPECTED_ITEMS}; questions=${results.size}`);
  } catch (error) {
    await client.query("rollback").catch(() => {});
    if (runId) await recordFailure(client, runId, error);
    throw error;
  } finally {
    await client.end();
  }
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  try { await main(); } catch (error) {
    console.error(`genrank_sync_failed:${error instanceof SyncError ? error.code : "UNKNOWN"}`);
    process.exitCode = 1;
  }
}
