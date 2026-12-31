// Run only against a disposable localhost PostgreSQL database named apartment10_test.
// TEST_DATABASE_URL is supplied outside the repository. Never use an operating DB.
import { test } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { createRequire } from "node:module";
import { createHmac, randomBytes, randomUUID } from "node:crypto";
import { fileURLToPath } from "node:url";
import pg from "pg";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const adminUrl = process.env.TEST_DATABASE_URL;
if (!adminUrl) throw new Error("TEST_DATABASE_URL is required");
const parsedUrl = new URL(adminUrl);
if (!new Set(["127.0.0.1", "localhost"]).has(parsedUrl.hostname) ||
    parsedUrl.pathname !== "/apartment10_test") {
  throw new Error("Refusing non-local or non-disposable PostgreSQL database");
}

const NativeClient = pg.Client;
class LocalTestClient extends NativeClient {
  constructor(options) { super({ ...options, ssl: false }); }
}
const admin = new NativeClient({ connectionString: adminUrl, ssl: false });
const nodeRequire = createRequire(import.meta.url);
const week1 = "2026-12-20";
const week2 = "2026-12-27";
const week3 = "2027-01-03";
const week4 = "2027-01-10";
const user1 = randomUUID();
const user2 = randomUUID();
const cookieSecret = randomBytes(32).toString("hex");

function roleUrl(role) {
  const url = new URL(adminUrl);
  url.username = `${role}.localtest`;
  return url.toString();
}

function signedCookie(id, issuedAt = Math.floor(Date.now() / 1000)) {
  const payload = `v1.${id}.${issuedAt}`;
  return `apartment_vote_id=${payload}.${createHmac("sha256", cookieSecret).update(payload).digest("base64url")}`;
}

function display(name) {
  return { name, kind: "test", note: "test", aiServices: [], citations: [], relatedLink: {
    url: "https://search.naver.com/search.naver?query=test", title: "test", type: "naver_search",
    matchLevel: "fallback", reason: "test", sourceWeekStart: null, isFallback: true,
  } };
}

function meta() {
  return { sourceLabel: "test", weeklyRecommendations: [], aiServiceResults: [], citations: [], aggregationNote: "test" };
}

async function migration(name) {
  await admin.query(fs.readFileSync(path.join(root, "supabase/migrations", name), "utf8"));
}

function makeResult(slug, week, dropout = false) {
  const first = dropout && slug === "test-question-01" ? "brand-d" : "brand-a";
  const entities = ["brand-b", first, "brand-c"].map((id) => ({ id, name: id }));
  const from = new Date(`${week}T00:00:00Z`);
  from.setUTCDate(from.getUTCDate() - 21);
  return {
    question: { id: `api-${slug}`, slug, text: slug, status: "active", replaced_by: null, region_id: null },
    week_start: week, methodology_version: "test", models: [{ model_id: "model-1", name: "Model 1" }],
    responses: [{ model_id: "model-1", week_start: week, status: "ok", entities: entities.map((entity, index) => ({ ...entity, rank: index + 1 })), citations: [] }],
    entities,
    cells_4w: { from_week: from.toISOString().slice(0, 10), to_week: week,
      cells: entities.map((entity, index) => ({ entity_id: entity.id, model_id: "model-1", mentions: 3 - index })) },
  };
}

function fakeApi(week, { dropout = false, missing = false } = {}) {
  let requests = 0;
  const fetchImpl = async (url) => {
    requests++;
    const pathName = new URL(url).pathname;
    const data = pathName.endsWith("/runs")
      ? { runs: [{ week_start: week, scope: "national", language: "ko", status: "completed" }] }
      : (() => {
          const slugs = new URL(url).searchParams.get("slugs").split(",");
          const absent = missing && slugs.includes("test-question-01") ? "test-question-01" : null;
          return { results: slugs.filter((slug) => slug !== absent).map((slug) => makeResult(slug, week, dropout)),
            missing: absent ? [absent] : [], unchanged: [] };
        })();
    return new Response(JSON.stringify(data), { status: 200, headers: {
      "x-ratelimit-remaining": "8", "x-quota-remaining": "80", "x-quota-month-remaining": "800",
    } });
  };
  return { fetchImpl, count: () => requests };
}

async function createBaseline(items) {
  const runs = [];
  for (const week of [week1, week2]) {
    const run = await admin.query(`insert into apartment_data.sync_runs
      (source,language,region,week_start,status,expected_item_count,completed_item_count,finished_at,published_at)
      values ('local_backfill','ko','national',$1,'published',60,60,now(),now()) returning id`, [week]);
    runs.push(run.rows[0].id);
  }
  const recommendations = new Map();
  let index = 0;
  for (const { floor, item } of items) {
    index++;
    const slug = `test-question-${String(index).padStart(2, "0")}`;
    const question = await admin.query(`insert into apartment_data.questions
      (slug,original_text,language,region,original_url) values ($1,$1,'ko','national',$2) returning id`,
    [slug, `https://www.genrank.com/ko-kr/q/${slug}`]);
    const mapping = await admin.query(`insert into apartment_data.item_question_mappings
      (floor,slot,item_id,question_id) values ($1,$2,$3,$4) returning id`,
    [floor, ((index - 1) % 6) + 1, item.id, question.rows[0].id]);
    for (const [runIndex, week] of [week1, week2].entries()) {
      const from = new Date(`${week}T00:00:00Z`);
      from.setUTCDate(from.getUTCDate() - 21);
      const measurement = await admin.query(`insert into apartment_data.question_measurements
        (sync_run_id,question_id,week_start,period_start,period_end,valid_response_count,
         ai_responses,models,entities,cells_4w,display_meta)
        values ($1,$2,$3,$4,$3,1,'[]','[]','[]',$5::jsonb,$6::jsonb) returning id`,
      [runs[runIndex], question.rows[0].id, week, from.toISOString().slice(0, 10),
        JSON.stringify({ from_week: from.toISOString().slice(0, 10), to_week: week, cells: [] }), JSON.stringify(meta())]);
      for (const [rank, entityId] of ["brand-a", "brand-b", "brand-c"].entries()) {
        const recommendation = await admin.query(`insert into apartment_data.item_recommendations
          (mapping_id,measurement_id,question_id,rank,entity_id,mentions_4w,mentions_this_week,aggregation_version,display)
          values ($1,$2,$3,$4,$5,3,1,'four_week_mentions_v1',$6::jsonb) returning id`,
        [mapping.rows[0].id, measurement.rows[0].id, question.rows[0].id, rank + 1, entityId, JSON.stringify(display(entityId))]);
        recommendations.set(`${index}:${week}:${entityId}`, {
          id: recommendation.rows[0].id, measurementId: measurement.rows[0].id, questionId: question.rows[0].id,
        });
      }
    }
  }
  return recommendations;
}

async function legacyVote(recommendation, week, anonymousId, voteType, updatedAt) {
  await admin.query(`insert into apartment_data.item_votes
    (recommendation_id,measurement_id,question_id,week_start,anonymous_id,vote_type,created_at,updated_at)
    values ($1,$2,$3,$4,$5,$6,$7,$7)`,
  [recommendation.id, recommendation.measurementId, recommendation.questionId, week, anonymousId, voteType, updatedAt]);
}

test("disposable PostgreSQL migration, real vote handlers and mocked weekly publication", async () => {
  await admin.connect();
  try {
    const existing = await admin.query("select to_regclass('apartment_data.questions') as name");
    assert.equal(existing.rows[0].name, null, "test database must be fresh");
    await admin.query("create role anon; create role authenticated; create role service_role");
    await migration("20261227_room_data.sql");
    await migration("20261228_room_votes.sql");
    await migration("20261228_vote_permissions.sql");
    await migration("20261228_vote_reference_integrity.sql");

    // Imports are isolated from .env.local. Override TLS only for this disposable local DB.
    process.env.GITHUB_ACTIONS = "true";
    pg.Client = LocalTestClient;
    const { main } = await import("../scripts/run-genrank-sync.mjs");
    const { getRoomConfig } = nodeRequire(path.join(root, "data/rooms.ts"));
    const items = Array.from({ length: 10 }, (_, index) => index + 1)
      .flatMap((floor) => getRoomConfig(floor).items.map((item) => ({ floor, item })));
    assert.equal(items.length, 60);
    const recs = await createBaseline(items);
    await legacyVote(recs.get(`1:${week1}:brand-a`), week1, user1, "up", "2026-12-21T00:00:00Z");
    await legacyVote(recs.get(`1:${week2}:brand-a`), week2, user1, "down", "2026-12-28T00:00:00Z");
    await legacyVote(recs.get(`1:${week1}:brand-b`), week1, user1, "up", "2026-12-21T00:00:00Z");
    await legacyVote(recs.get(`1:${week2}:brand-a`), week2, user2, "up", "2026-12-28T00:00:00Z");
    await legacyVote(recs.get(`7:${week2}:brand-a`), week2, user1, "up", "2026-12-28T00:00:00Z");

    await migration("20261231_cumulative_votes_and_sync.sql");
    const counts = await admin.query(`select
      (select count(*)::int from apartment_data.item_votes) as historical,
      (select count(*)::int from apartment_data.item_entity_votes) as cumulative`);
    assert.deepEqual(counts.rows[0], { historical: 5, cumulative: 4 });
    const latest = await admin.query(`select vote_type,first_vote_week::text,last_vote_week::text
      from apartment_data.item_entity_votes where anonymous_id=$1 and floor=1 and item_id=$2 and entity_id='brand-a'`,
    [user1, items[0].item.id]);
    assert.deepEqual(latest.rows[0], { vote_type: "down", first_vote_week: week1, last_vote_week: week2 });
    const schema = await admin.query(`select
      (select count(*)::int from pg_constraint where conname in
        ('item_votes_recommendation_measurement_question_fk','item_votes_measurement_question_week_fk') and convalidated) as valid_fks,
      (select relrowsecurity and relforcerowsecurity from pg_class where oid='apartment_data.item_entity_votes'::regclass) as forced_rls,
      has_table_privilege('apartment_vote_writer','apartment_data.item_entity_votes','INSERT') as vote_write,
      has_table_privilege('apartment_reader','apartment_data.item_entity_votes','SELECT') as read_new_votes,
      pg_has_role('apartment_sync_login','apartment_writer','member') as sync_member`);
    assert.deepEqual(schema.rows[0], { valid_fks: 2, forced_rls: true, vote_write: true,
      read_new_votes: false, sync_member: true });
    assert.equal((await admin.query(`select has_table_privilege('apartment_vote_writer',
      'apartment_data.sync_runs','UPDATE') as allowed`)).rows[0].allowed, false);
    await assert.rejects(admin.query(`insert into apartment_data.item_entity_votes
      (floor,item_id,entity_id,anonymous_id,vote_type,first_vote_week,last_vote_week)
      values (1,$1,'brand-a',$2,'up',$3,$3)`, [items[0].item.id, user1, week2]), { code: "23505" });
    await assert.rejects(admin.query(fs.readFileSync(path.join(root, "supabase/migrations/20261231_cumulative_votes_and_sync.sql"), "utf8")));
    await admin.query("rollback");
    assert.equal((await admin.query("select count(*)::int as n from apartment_data.item_entity_votes")).rows[0].n, 4);

    for (const role of ["apartment_vote_login", "apartment_reader_login", "apartment_sync_login"]) {
      await admin.query(`create role "${role}.localtest" login noinherit password '${parsedUrl.password}'`);
      await admin.query(`grant ${role === "apartment_vote_login" ? "apartment_vote_writer" : role === "apartment_reader_login" ? "apartment_reader" : "apartment_writer"} to "${role}.localtest"`);
    }
    process.env.DATABASE_VOTE_URL = roleUrl("apartment_vote_login");
    process.env.DATABASE_READ_URL = roleUrl("apartment_reader_login");
    process.env.DATABASE_SYNC_URL = roleUrl("apartment_sync_login");
    process.env.GENRANK_API_KEY = "local-mock-only";
    process.env.APARTMENT_COOKIE_SECRET = cookieSecret;
    process.env.APARTMENT_CUMULATIVE_VOTES = "true";
    process.env.NODE_ENV = "development";
    const { GET, POST } = nodeRequire(path.join(root, "app/api/votes/route.ts"));
    const { getRoomRecommendationsFromDatabase } = nodeRequire(path.join(root, "lib/server/room06Database.ts"));
    const first = items[0];
    const second = items[6];
    const slug = "test-question-01";
    const get = (item, questionSlug, week, entities, cookie) => GET(new Request(
      `http://localhost:3000/api/votes?floor=${item.floor}&itemId=${item.item.id}&questionSlug=${questionSlug}&weekStart=${week}&entityIds=${entities.join(",")}`,
      { headers: cookie ? { Cookie: cookie } : {} }));
    const post = (item, questionSlug, week, entity, voteType, cookie) => POST(new Request(
      "http://localhost:3000/api/votes", { method: "POST", headers: {
        Origin: "http://localhost:3000", "Content-Type": "application/json", Cookie: cookie,
      }, body: JSON.stringify({ floor: item.floor, itemId: item.item.id, questionSlug,
        weekStart: week, entityId: entity, voteType }) }));
    let response = await get(first, slug, week2, ["brand-a", "brand-b"], signedCookie(user1));
    assert.equal(response.status, 200);
    let body = await response.json();
    assert.deepEqual([body.summaries["brand-a"].up, body.summaries["brand-a"].down,
      body.summaries["brand-a"].viewerVote], [1, 1, "down"]);
    assert.equal(body.summaries["brand-b"].viewerVote, "up");
    const otherViewer = await (await get(first, slug, week2, ["brand-a"], signedCookie(user2))).json();
    assert.equal(otherViewer.summaries["brand-a"].viewerVote, "up");
    response = await get(first, slug, week2, ["brand-a"], signedCookie(user1, Math.floor(Date.now() / 1000) - 31 * 86400));
    assert.equal(response.status, 200);
    const renewal = response.headers.get("set-cookie");
    assert.ok(renewal?.includes(user1));
    assert.match(renewal, /Max-Age=31536000/i);
    const expired = await get(first, slug, week2, ["brand-a"], signedCookie(user1, Math.floor(Date.now() / 1000) - 366 * 86400));
    assert.equal(expired.status, 200);
    assert.ok(expired.headers.get("set-cookie") && !expired.headers.get("set-cookie").includes(user1));
    await post(first, slug, week2, "brand-a", null, signedCookie(user1));
    response = await get(first, slug, week2, ["brand-a"], signedCookie(user1));
    body = await response.json();
    assert.deepEqual([body.summaries["brand-a"].up, body.summaries["brand-a"].down,
      body.summaries["brand-a"].viewerVote], [1, 0, null]);
    await post(first, slug, week2, "brand-a", "up", signedCookie(user1));
    await post(first, slug, week2, "brand-a", "down", signedCookie(user1));
    await post(first, slug, week2, "brand-a", "down", signedCookie(user1));
    const sameKey = await admin.query(`select count(*)::int as n from apartment_data.item_entity_votes
      where anonymous_id=$1 and floor=1 and item_id=$2 and entity_id='brand-a'`, [user1, first.item.id]);
    assert.equal(sameKey.rows[0].n, 1);
    const concurrent = await Promise.all([
      post(first, slug, week2, "brand-a", "up", signedCookie(user1)),
      post(first, slug, week2, "brand-a", "down", signedCookie(user1)),
    ]);
    assert.deepEqual(concurrent.map((value) => value.status), [200, 200]);
    assert.equal((await admin.query(`select count(*)::int as n from apartment_data.item_entity_votes
      where anonymous_id=$1 and floor=1 and item_id=$2 and entity_id='brand-a'`, [user1, first.item.id])).rows[0].n, 1);
    assert.equal((await get(second, "test-question-07", week2, ["brand-a"], signedCookie(user1))).status, 200);

    const failed = fakeApi(week3, { dropout: true, missing: true });
    await assert.rejects(main({ fetchImpl: failed.fetchImpl, wait: async () => {} }), { code: "INCOMPLETE_QUESTIONS" });
    assert.equal((await admin.query("select max(week_start)::text as week from apartment_data.sync_runs where status='published'")).rows[0].week, week2);
    assert.equal((await get(first, slug, week2, ["brand-a"], signedCookie(user1))).status, 200);
    await admin.query(`create function apartment_data.test_reject_publication() returns trigger language plpgsql as $$
      begin if new.mapping_id = 60 then raise exception 'isolated publication failure'; end if;
      return new; end $$`);
    await admin.query(`create trigger test_reject_publication before insert on apartment_data.item_recommendations
      for each row execute function apartment_data.test_reject_publication()`);
    await assert.rejects(main({ fetchImpl: fakeApi(week3).fetchImpl, wait: async () => {} }));
    assert.equal((await admin.query("select max(week_start)::text as week from apartment_data.sync_runs where status='published'")).rows[0].week, week2);
    assert.equal((await admin.query(`select count(*)::int as n from apartment_data.question_measurements
      where week_start=$1`, [week3])).rows[0].n, 0);
    await admin.query("drop trigger test_reject_publication on apartment_data.item_recommendations");
    await admin.query("drop function apartment_data.test_reject_publication()");
    const success = fakeApi(week3, { dropout: true });
    await main({ fetchImpl: success.fetchImpl, wait: async () => {} });
    assert.equal(success.count(), 7);
    assert.equal((await admin.query("select max(week_start)::text as week from apartment_data.sync_runs where status='published'")).rows[0].week, week3);
    const roomFixtures = await getRoomRecommendationsFromDatabase(getRoomConfig(1));
    assert.equal(roomFixtures.length, 6);
    assert.ok(roomFixtures.every((fixture) => fixture.measuredAt === week3 && fixture.periodEnd === week3));
    assert.equal((await get(first, slug, week3, ["brand-d"], signedCookie(user1))).status, 200);
    assert.equal((await (await get(first, slug, week3, ["brand-d"], signedCookie(user1))).json()).summaries["brand-d"].up, 0);
    assert.equal((await get(first, slug, week3, ["brand-a"], signedCookie(user1))).status, 400);
    assert.equal((await post(first, slug, week2, "brand-a", "up", signedCookie(user1))).status, 409);
    await main({ fetchImpl: success.fetchImpl, wait: async () => {} });
    assert.equal((await admin.query("select count(*)::int as n from apartment_data.sync_runs where status='published' and week_start=$1", [week3])).rows[0].n, 1);
    const reentry = fakeApi(week4);
    await main({ fetchImpl: reentry.fetchImpl, wait: async () => {} });
    const refreshedRoom = await getRoomRecommendationsFromDatabase(getRoomConfig(1));
    assert.ok(refreshedRoom.every((fixture) => fixture.measuredAt === week4 && fixture.periodEnd === week4));
    assert.equal(refreshedRoom.find((fixture) => fixture.itemId === first.item.id).recommendations.find((rec) => rec.id.endsWith(":brand-a")).rank, 2);
    response = await get(first, slug, week4, ["brand-a"], signedCookie(user1));
    body = await response.json();
    assert.equal(response.status, 200);
    assert.equal(body.summaries["brand-a"].viewerVote !== null, true);
    assert.equal((await get(first, slug, week4, ["brand-a"], signedCookie(user2))).status, 200);
    assert.equal((await get(second, "test-question-07", week4, ["brand-a"], signedCookie(user1))).status, 200);
    const ownOtherItem = await (await get(second, "test-question-07", week4, ["brand-a"], signedCookie(user1))).json();
    assert.equal(ownOtherItem.summaries["brand-a"].viewerVote, "up");
    const afterReentry = await get(first, slug, week4, ["brand-a"], signedCookie(user1));
    assert.equal(afterReentry.status, 200);
    const currentQuestion = await admin.query("select id from apartment_data.questions where slug=$1", [slug]);
    const publication = new NativeClient({ connectionString: adminUrl, ssl: false });
    await publication.connect();
    try {
      await publication.query("begin");
      await publication.query("select pg_advisory_xact_lock(hashtext($1),hashtext($2))", ["apartment10-publication", "ko:national"]);
      const pending = post(first, slug, week4, "brand-a", "up", signedCookie(user1));
      const early = await Promise.race([pending.then(() => "finished"), new Promise((resolve) => setTimeout(() => resolve("waiting"), 150))]);
      assert.equal(early, "waiting");
      const nextRun = await publication.query(`insert into apartment_data.sync_runs
        (source,language,region,week_start,status,expected_item_count,completed_item_count,published_at)
        values ('genrank_api','ko','national','2027-01-17','published',60,60,now()) returning id`);
      await publication.query(`insert into apartment_data.question_measurements
        (sync_run_id,question_id,week_start,period_start,period_end,valid_response_count,
         ai_responses,models,entities,cells_4w,display_meta)
        values ($1,$2,'2027-01-17','2026-12-27','2027-01-17',1,'[]','[]','[]',$3::jsonb,$4::jsonb)`,
      [nextRun.rows[0].id, currentQuestion.rows[0].id,
        JSON.stringify({ from_week: "2026-12-27", to_week: "2027-01-17", cells: [] }), JSON.stringify(meta())]);
      await publication.query("commit");
      assert.equal((await pending).status, 409);
    } finally { await publication.query("rollback").catch(() => {}); await publication.end(); }
    assert.equal((await admin.query("select count(*)::int as n from apartment_data.item_votes")).rows[0].n, 5);
  } finally {
    pg.Client = NativeClient;
    await admin.end();
  }
});
