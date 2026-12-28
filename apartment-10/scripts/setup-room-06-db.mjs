// Local-only schema preparation, six-floor backfill, and pre-commit read-back validation.
// --dry-run performs file validation only. --schema-only prepares the schema without importing data.
// Neither mode calls the GenRank API or deletes historical data.
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import pg from "pg";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const floor = 6;
const scope = { language: "ko", region: "national" };
const tables = [
  "questions", "item_question_mappings", "sync_runs",
  "question_measurements", "item_recommendations",
];
const columns = {
  questions: "id:int8 slug:text original_text:text language:text region:text original_url:text",
  item_question_mappings: "id:int8 floor:int2 slot:int2 item_id:text question_id:int8 active:bool",
  sync_runs: "id:int8 source:text language:text region:text week_start:date status:text expected_item_count:int2 completed_item_count:int2 started_at:timestamptz finished_at:timestamptz published_at:timestamptz quota_remaining:int4 error_summary:text",
  question_measurements: "id:int8 sync_run_id:int8 question_id:int8 week_start:date period_start:date period_end:date methodology_version:text valid_response_count:int2 ai_responses:jsonb models:jsonb entities:jsonb cells_4w:jsonb display_meta:jsonb",
  item_recommendations: "id:int8 mapping_id:int8 measurement_id:int8 question_id:int8 rank:int2 entity_id:text mentions_4w:int4 mentions_this_week:int4 aggregation_version:text display:jsonb",
};
const constraints = {
  questions: "questions_pkey questions_identity_unique questions_url_https",
  item_question_mappings: "item_question_mappings_pkey mappings_floor_range mappings_slot_range mappings_question_fk mappings_floor_item_question_unique mappings_id_question_unique",
  sync_runs: "sync_runs_pkey sync_source_valid sync_status_valid sync_counts_valid sync_published_complete sync_run_id_week_unique",
  question_measurements: "question_measurements_pkey measurement_run_week_fk measurement_question_fk measurement_run_question_unique measurement_id_question_unique measurement_period_valid measurement_response_count measurement_json_required",
  item_recommendations: "item_recommendations_pkey recommendation_mapping_question_fk recommendation_measurement_question_fk recommendation_rank_range recommendation_counts_valid recommendation_display_required recommendation_mapping_measurement_rank_unique recommendation_mapping_measurement_entity_unique",
};
const indexes = [
  "one_active_question_per_item", "one_active_item_per_slot",
  "one_published_run_per_scope_week", "sync_runs_latest_published",
  "question_measurements_by_question_week", "item_recommendations_by_measurement",
];

function createClientOptions(connectionString) {
  const url = new URL(connectionString);
  assert.notEqual(url.searchParams.get("sslmode"), "no-verify", "TLS certificate verification bypass is not allowed");
  url.searchParams.delete("sslmode");
  url.searchParams.delete("sslrootcert");
  url.searchParams.delete("uselibpqcompat");
  const options = {
    connectionString: url.toString(),
    connectionTimeoutMillis: 10000,
    query_timeout: 15000,
    ssl: { rejectUnauthorized: true },
  };
  if (process.env.SUPABASE_CA_CERT_PATH) {
    options.ssl.ca = fs.readFileSync(process.env.SUPABASE_CA_CERT_PATH, "utf8");
  }
  return options;
}

function assertIsoDate(value) {
  assert(typeof value === "string" && /^\d{4}-\d{2}-\d{2}$/.test(value), "Expected an ISO calendar date");
  assert.equal(new Date(value + "T00:00:00Z").toISOString().slice(0, 10), value);
}

function storedResponses(result) {
  return result.responses.map((response) => ({
    model_id: response.model_id,
    status: response.status,
    measured_at: response.measured_at ?? null,
    entities: response.entities ?? [],
    citations: response.citations ?? [],
  }));
}

function recommendationDisplay(recommendation) {
  return {
    name: recommendation.name,
    kind: recommendation.kind,
    note: recommendation.note,
    aiServices: recommendation.aiServices,
    citations: recommendation.citations,
    relatedLink: recommendation.relatedLink,
  };
}

function displayMeta(fixture) {
  return {
    sourceLabel: fixture.sourceLabel,
    weeklyRecommendations: fixture.weeklyRecommendations,
    aiServiceResults: fixture.aiServiceResults,
    citations: fixture.citations,
    aggregationNote: fixture.aggregationNote,
  };
}

function loadAndValidateLocalData() {
  const raw = JSON.parse(fs.readFileSync(path.join(root, "data/api-responses/questions-results-6f-ko.json"), "utf8"));
  const fixtures = JSON.parse(fs.readFileSync(path.join(root, "data/room-06-public-snapshot.json"), "utf8"));
  const recalculated = JSON.parse(execFileSync(
    process.execPath,
    [path.join(root, "scripts/export-room-06-snapshot.cjs"), "--json"],
    { cwd: root, encoding: "utf8", maxBuffer: 4 * 1024 * 1024 },
  ));
  assert.deepEqual(fixtures, recalculated, "Stored snapshot differs from the current TOP 3 or related-link rules");
  assert.equal(raw.results.length, 6);
  assert.equal(fixtures.length, 6);
  assert.equal(new Set(fixtures.map((item) => item.itemId)).size, 6);
  assert.equal(new Set(fixtures.map((item) => item.questionSlug)).size, 6);
  const week = fixtures[0].measuredAt;
  assertIsoDate(week);
  for (const fixture of fixtures) {
    const result = raw.results.find((entry) => entry.question.slug === fixture.questionSlug);
    assert(result, "Every item must have a saved question result");
    assertIsoDate(result.week_start);
    assertIsoDate(result.cells_4w.from_week);
    assertIsoDate(result.cells_4w.to_week);
    assert.equal(result.week_start, week);
    assert.equal(fixture.measuredAt, week);
    assert.equal(result.question.text, fixture.question);
    assert.equal(result.question.region_id ?? "national", scope.region);
    assert.equal(fixture.region, scope.language + " / " + scope.region);
    assert.equal(result.cells_4w.from_week, fixture.periodStart);
    assert.equal(result.cells_4w.to_week, fixture.periodEnd);
    assert(result.cells_4w.from_week <= result.cells_4w.to_week);
    assert.equal(result.responses.filter((response) => response.status === "ok").length, fixture.validResponseCount);
    assert(Array.isArray(result.models) && result.models.every((model) => typeof model.model_id === "string" && typeof model.name === "string"));
    assert(Array.isArray(result.entities) && result.entities.every((entity) => typeof entity.id === "string" && typeof entity.name === "string"));
    assert(Array.isArray(result.cells_4w.cells));
    assert(result.responses.every((response) =>
      typeof response.model_id === "string" &&
      ["ok", "empty", "failed"].includes(response.status) &&
      Array.isArray(response.entities) && Array.isArray(response.citations)));
    assert(result.cells_4w.cells.every((cell) =>
      typeof cell.entity_id === "string" && typeof cell.model_id === "string" &&
      Number.isInteger(cell.mentions) && cell.mentions >= 0));
    assert(fixture.recommendations.length <= 3);
    const counts = new Map();
    for (const cell of result.cells_4w.cells) {
      counts.set(cell.entity_id, (counts.get(cell.entity_id) ?? 0) + cell.mentions);
    }
    for (const [index, recommendation] of fixture.recommendations.entries()) {
      const prefix = "genrank:" + fixture.questionSlug + ":";
      assert(recommendation.id.startsWith(prefix));
      const entityId = recommendation.id.slice(prefix.length);
      assert.equal(recommendation.rank, index + 1);
      assert.equal(recommendation.fourWeekMentionCount, counts.get(entityId));
      assert.equal(recommendation.validResponseCount, fixture.validResponseCount);
      assert.equal(recommendation.relatedLink.isFallback, recommendation.relatedLink.type === "naver_search");
      assert(["strong", "medium", "fallback"].includes(recommendation.relatedLink.matchLevel));
      const url = new URL(recommendation.relatedLink.url);
      assert(["http:", "https:"].includes(url.protocol));
    }
  }
  return { raw, fixtures, week };
}

function validateDatabaseUrl(value) {
  const url = new URL(value);
  assert(["postgres:", "postgresql:"].includes(url.protocol), "Database URL must use PostgreSQL");
  assert(url.hostname.endsWith(".supabase.co") || url.hostname.endsWith(".supabase.com"), "Database host must be Supabase");
  assert(url.username && url.password, "Database URL must include a user and password");
  return url;
}

async function verifySchema(client) {
  const tableRows = await client.query(
    "select c.relname, c.relrowsecurity, c.relforcerowsecurity from pg_class c join pg_namespace n on n.oid = c.relnamespace where n.nspname = 'apartment_data' and c.relkind = 'r'",
  );
  assert.deepEqual(tableRows.rows.map((row) => row.relname).sort(), [...tables].sort(), "Expected exactly five application tables");
  assert(tableRows.rows.every((row) => row.relrowsecurity && row.relforcerowsecurity), "RLS and FORCE RLS must be enabled on all five tables");

  const columnRows = await client.query(
    "select table_name, column_name, udt_name from information_schema.columns where table_schema = 'apartment_data'",
  );
  for (const table of tables) {
    const actual = columnRows.rows.filter((row) => row.table_name === table)
      .map((row) => row.column_name + ":" + row.udt_name).sort();
    assert.deepEqual(actual, columns[table].split(" ").sort(), "Unexpected columns or types in " + table);
  }

  const constraintRows = await client.query(
    "select c.relname as table_name, k.conname, k.contype, pg_get_constraintdef(k.oid) as definition from pg_constraint k join pg_class c on c.oid = k.conrelid join pg_namespace n on n.oid = c.relnamespace where n.nspname = 'apartment_data'",
  );
  for (const table of tables) {
    const actual = constraintRows.rows.filter((row) => row.table_name === table).map((row) => row.conname).sort();
    assert.deepEqual(actual, constraints[table].split(" ").sort(), "Unexpected constraints in " + table);
  }
  const fkDefinitions = {
    recommendation_mapping_question_fk: "FOREIGN KEY (mapping_id, question_id)",
    recommendation_measurement_question_fk: "FOREIGN KEY (measurement_id, question_id)",
    measurement_run_week_fk: "FOREIGN KEY (sync_run_id, week_start)",
  };
  for (const [name, fragment] of Object.entries(fkDefinitions)) {
    assert(constraintRows.rows.find((row) => row.conname === name)?.definition.includes(fragment), "Required composite foreign key missing: " + name);
  }

  const indexRows = await client.query(
    "select indexname, indexdef from pg_indexes where schemaname = 'apartment_data'",
  );
  for (const name of indexes) assert(indexRows.rows.some((row) => row.indexname === name), "Missing index: " + name);
  for (const name of ["one_active_question_per_item", "one_active_item_per_slot", "one_published_run_per_scope_week"]) {
    const definition = indexRows.rows.find((row) => row.indexname === name).indexdef;
    assert(definition.includes("UNIQUE INDEX") && definition.includes("WHERE"), "Missing partial unique index: " + name);
  }

  const policies = await client.query(
    "select tablename, policyname, cmd, roles from pg_policies where schemaname = 'apartment_data'",
  );
  for (const table of tables) {
    for (const suffix of ["read", "write"]) {
      const policy = policies.rows.find((row) => row.tablename === table && row.policyname === (
        table === "item_question_mappings" ? "mappings_" + suffix :
        table === "question_measurements" ? "measurements_" + suffix :
        table === "item_recommendations" ? "recommendations_" + suffix :
        table === "sync_runs" ? "runs_" + suffix : "questions_" + suffix
      ));
      assert(policy, "Missing " + suffix + " policy on " + table);
      assert(policy.roles.includes(suffix === "read" ? "apartment_reader" : "apartment_writer"));
    }
  }
  const roles = await client.query(
    "select rolname, rolcanlogin, rolbypassrls, rolsuper from pg_roles where rolname = any($1::text[])",
    [["apartment_reader", "apartment_writer", "apartment_reader_login"]],
  );
  assert.equal(roles.rows.length, 3);
  assert(roles.rows.every((role) => !role.rolbypassrls && !role.rolsuper));
  assert.equal(roles.rows.find((role) => role.rolname === "apartment_reader_login")?.rolcanlogin, true);
  for (const role of ["anon", "authenticated", "service_role"]) {
    const privileges = await client.query(
      "select has_schema_privilege($1, 'apartment_data', 'USAGE') as schema_usage, has_table_privilege($1, 'apartment_data.questions', 'SELECT') as table_read",
      [role],
    );
    assert(!privileges.rows[0].schema_usage && !privileges.rows[0].table_read, "Unexpected public role privileges: " + role);
  }
}

async function prepareSchema(admin) {
  await admin.query("begin");
  try {
    const existing = await admin.query(
      "select table_name from information_schema.tables where table_schema = 'apartment_data' and table_type = 'BASE TABLE'",
    );
    assert([0, 5].includes(existing.rows.length), "Partial schema detected; no automatic overwrite");
    if (existing.rows.length === 0) {
      await admin.query(fs.readFileSync(path.join(root, "supabase/migrations/20261227_room_data.sql"), "utf8"));
    }
    await verifySchema(admin);
    await admin.query("commit");
  } catch (error) {
    await admin.query("rollback").catch(() => {});
    throw error;
  }
}

async function verifyReaderConnection(reader, adminFallback) {
  const identity = await reader.query(
    "select current_user as role_name, session_user as session_role, rolbypassrls, rolsuper from pg_roles where rolname = current_user",
  );
  if (!adminFallback) {
    assert.equal(identity.rows[0]?.role_name, "apartment_reader_login", "Service connection must use the dedicated reader login");
    assert.equal(identity.rows[0]?.session_role, "apartment_reader_login");
    assert(!identity.rows[0].rolbypassrls && !identity.rows[0].rolsuper);
  }
  await reader.query("begin read only");
  try {
    await reader.query("set local role apartment_reader");
    const readerIdentity = await reader.query("select current_user as role_name, rolbypassrls, rolsuper from pg_roles where rolname = current_user");
    assert.equal(readerIdentity.rows[0]?.role_name, "apartment_reader", "Reader role must be active for service reads");
    assert(!readerIdentity.rows[0].rolbypassrls && !readerIdentity.rows[0].rolsuper);
    const privileges = await reader.query(
      "select has_schema_privilege(current_user, 'apartment_data', 'USAGE') as schema_usage, has_table_privilege(current_user, 'apartment_data.questions', 'SELECT') as can_select, has_table_privilege(current_user, 'apartment_data.questions', 'INSERT') as can_insert, has_table_privilege(current_user, 'apartment_data.questions', 'UPDATE') as can_update, has_table_privilege(current_user, 'apartment_data.questions', 'DELETE') as can_delete",
    );
    assert(privileges.rows[0].schema_usage && privileges.rows[0].can_select);
    assert(!privileges.rows[0].can_insert && !privileges.rows[0].can_update && !privileges.rows[0].can_delete);
    await reader.query("select count(*) from apartment_data.sync_runs");
    await reader.query("commit");
  } catch (error) {
    await reader.query("rollback").catch(() => {});
    throw error;
  }
}

async function verifyRunBeforeCommit(client, runId, inputs) {
  await client.query("set local role apartment_reader");
  const result = await client.query(
    "select mapping.item_id, mapping.question_id as mapping_question_id, question.id as question_id, question.slug, question.original_text, question.language, question.region, question.original_url, measurement.week_start::text, measurement.period_start::text, measurement.period_end::text, measurement.valid_response_count, measurement.ai_responses, measurement.models, measurement.entities, measurement.cells_4w, measurement.display_meta, coalesce((select jsonb_agg(jsonb_build_object('rank', rec.rank, 'entityId', rec.entity_id, 'mentions4w', rec.mentions_4w, 'mentionsThisWeek', rec.mentions_this_week, 'display', rec.display) order by rec.rank) from apartment_data.item_recommendations rec where rec.mapping_id = mapping.id and rec.measurement_id = measurement.id), '[]'::jsonb) as stored_recommendations from apartment_data.sync_runs run join apartment_data.question_measurements measurement on measurement.sync_run_id = run.id join apartment_data.questions question on question.id = measurement.question_id join apartment_data.item_question_mappings mapping on mapping.question_id = question.id and mapping.active where run.id = $1 and run.status = 'published' and mapping.floor = $2 order by mapping.item_id",
    [runId, floor],
  );
  assert.equal(result.rows.length, inputs.fixtures.length, "Published read must include all six mapped items");
  const seen = new Set();
  for (const row of result.rows) {
    const fixture = inputs.fixtures.find((item) => item.itemId === row.item_id);
    const rawResult = inputs.raw.results.find((item) => item.question.slug === row.slug);
    assert(fixture && rawResult);
    assert(!seen.has(row.item_id));
    seen.add(row.item_id);
    assert.equal(row.mapping_question_id, row.question_id);
    assert.equal(row.week_start, inputs.week);
    assert.deepEqual(row.ai_responses, storedResponses(rawResult));
    assert.deepEqual(row.models, rawResult.models);
    assert.deepEqual(row.entities, rawResult.entities);
    assert.deepEqual(row.cells_4w, rawResult.cells_4w);
    assert.deepEqual(row.display_meta, displayMeta(fixture));
    const recommendations = row.stored_recommendations.map((item) => ({
      id: "genrank:" + row.slug + ":" + item.entityId,
      rank: item.rank,
      name: item.display.name,
      kind: item.display.kind,
      note: item.display.note,
      mentionCount: item.mentionsThisWeek,
      validResponseCount: row.valid_response_count,
      fourWeekMentionCount: item.mentions4w,
      aiServices: item.display.aiServices,
      citations: item.display.citations,
      relatedLink: item.display.relatedLink,
    }));
    assert.deepEqual({
      itemId: row.item_id,
      question: row.original_text,
      questionSlug: row.slug,
      sourceLabel: row.display_meta.sourceLabel,
      measuredAt: row.week_start,
      periodStart: row.period_start,
      periodEnd: row.period_end,
      region: row.language + " / " + row.region,
      detailUrl: row.original_url,
      validResponseCount: row.valid_response_count,
      weeklyRecommendations: row.display_meta.weeklyRecommendations,
      aiServiceResults: row.display_meta.aiServiceResults,
      citations: row.display_meta.citations,
      aggregationNote: row.display_meta.aggregationNote,
      recommendations,
    }, fixture, "Read-back differs from the validated local fixture");
  }
}

async function importAndVerify(admin, inputs) {
  await admin.query("begin");
  try {
    await admin.query("set local role apartment_writer");
    await admin.query("select pg_advisory_xact_lock(hashtext($1), hashtext($2))", [
      scope.language + ":" + scope.region, inputs.week,
    ]);
    const latest = await admin.query(
      "select id, week_start::text, source from apartment_data.sync_runs where status = 'published' and language = $1 and region = $2 order by week_start desc, published_at desc, id desc limit 1",
      [scope.language, scope.region],
    );
    const current = latest.rows[0];
    if (current && (current.week_start > inputs.week || (current.week_start === inputs.week && current.source !== "local_backfill"))) {
      throw new Error("Existing publication must not be replaced by the local backfill");
    }
    if (current?.week_start === inputs.week) {
      await verifyRunBeforeCommit(admin, current.id, inputs);
      await admin.query("commit");
      return "Reused";
    }

    const run = await admin.query(
      "insert into apartment_data.sync_runs (source, language, region, week_start, status, expected_item_count) values ('local_backfill', $1, $2, $3, 'staging', $4) returning id",
      [scope.language, scope.region, inputs.week, inputs.fixtures.length],
    );
    const runId = run.rows[0].id;
    for (const [index, fixture] of inputs.fixtures.entries()) {
      const rawResult = inputs.raw.results.find((entry) => entry.question.slug === fixture.questionSlug);
      const question = await admin.query(
        "insert into apartment_data.questions (slug, original_text, language, region, original_url) values ($1, $2, $3, $4, $5) on conflict (slug, language, region) do update set original_text = excluded.original_text, original_url = excluded.original_url returning id",
        [fixture.questionSlug, fixture.question, scope.language, scope.region, fixture.detailUrl],
      );
      const questionId = question.rows[0].id;
      const oldMapping = await admin.query(
        "select id, question_id from apartment_data.item_question_mappings where floor = $1 and item_id = $2 and active",
        [floor, fixture.itemId],
      );
      if (oldMapping.rows[0] && oldMapping.rows[0].question_id !== questionId) {
        await admin.query("update apartment_data.item_question_mappings set active = false where id = $1", [oldMapping.rows[0].id]);
      }
      const mapping = await admin.query(
        "insert into apartment_data.item_question_mappings (floor, slot, item_id, question_id, active) values ($1, $2, $3, $4, true) on conflict (floor, item_id, question_id) do update set active = true, slot = excluded.slot returning id",
        [floor, index + 1, fixture.itemId, questionId],
      );
      const measurement = await admin.query(
        "insert into apartment_data.question_measurements (sync_run_id, question_id, week_start, period_start, period_end, methodology_version, valid_response_count, ai_responses, models, entities, cells_4w, display_meta) values ($1, $2, $3, $4, $5, $6, $7, $8::jsonb, $9::jsonb, $10::jsonb, $11::jsonb, $12::jsonb) returning id",
        [runId, questionId, inputs.week, fixture.periodStart, fixture.periodEnd,
          rawResult.methodology_version ?? null, fixture.validResponseCount,
          JSON.stringify(storedResponses(rawResult)), JSON.stringify(rawResult.models),
          JSON.stringify(rawResult.entities), JSON.stringify(rawResult.cells_4w),
          JSON.stringify(displayMeta(fixture))],
      );
      for (const recommendation of fixture.recommendations) {
        const entityId = recommendation.id.slice(("genrank:" + fixture.questionSlug + ":").length);
        await admin.query(
          "insert into apartment_data.item_recommendations (mapping_id, measurement_id, question_id, rank, entity_id, mentions_4w, mentions_this_week, aggregation_version, display) values ($1, $2, $3, $4, $5, $6, $7, 'four_week_mentions_v1', $8::jsonb)",
          [mapping.rows[0].id, measurement.rows[0].id, questionId, recommendation.rank, entityId,
            recommendation.fourWeekMentionCount, recommendation.mentionCount,
            JSON.stringify(recommendationDisplay(recommendation))],
        );
      }
    }
    await admin.query(
      "update apartment_data.sync_runs set status = 'published', completed_item_count = $2, finished_at = now(), published_at = now() where id = $1",
      [runId, inputs.fixtures.length],
    );
    await verifyRunBeforeCommit(admin, runId, inputs);
    await admin.query("commit");
    return "Imported";
  } catch (error) {
    await admin.query("rollback").catch(() => {});
    throw error;
  }
}

async function recordFailure(admin, inputs, error) {
  await admin.query("begin");
  try {
    await admin.query("set local role apartment_writer");
    const code = typeof error === "object" && error !== null && "code" in error ? String(error.code) : "VALIDATION";
    await admin.query(
      "insert into apartment_data.sync_runs (source, language, region, week_start, status, expected_item_count, finished_at, error_summary) values ('local_backfill', $1, $2, $3, 'failed', $4, now(), $5)",
      [scope.language, scope.region, inputs.week, inputs.fixtures.length, "setup_failed:" + code],
    );
    await admin.query("commit");
  } catch (failure) {
    await admin.query("rollback").catch(() => {});
    throw failure;
  }
}

function safeError(error, connectionStrings) {
  let message = error instanceof Error ? error.message : String(error);
  for (const connectionString of connectionStrings) {
    if (!connectionString) continue;
    message = message.replaceAll(connectionString, "[redacted]");
    try {
      const url = new URL(connectionString);
      for (const secret of [url.password, decodeURIComponent(url.password)]) {
        if (secret) message = message.replaceAll(secret, "[redacted]");
      }
    } catch {}
  }
  const code = typeof error === "object" && error !== null && "code" in error ? String(error.code) : "ERROR";
  return code + ": " + message.slice(0, 300);
}

async function main() {
  const dryRun = process.argv.includes("--dry-run");
  const schemaOnly = process.argv.includes("--schema-only");
  const verifyReaderOnly = process.argv.includes("--verify-reader");
  assert([dryRun, schemaOnly, verifyReaderOnly].filter(Boolean).length <= 1, "Choose one mode");
  if (dryRun) {
    const inputs = loadAndValidateLocalData();
    console.log("Local validation passed: " + inputs.fixtures.length + " items, " +
      inputs.fixtures.reduce((sum, item) => sum + item.recommendations.length, 0) +
      " recommendations, week " + inputs.week + ". No database connection or file write.");
    return;
  }

  const localEnv = path.join(root, ".env.local");
  if (fs.existsSync(localEnv)) process.loadEnvFile(localEnv);
  const adminUrl = process.env.DATABASE_ADMIN_URL || process.env.DATABASE_URL;
  const readUrl = process.env.DATABASE_READ_URL || adminUrl;
  assert(adminUrl, "DATABASE_ADMIN_URL is required for schema preparation and backfill");
  const adminParsed = validateDatabaseUrl(adminUrl);
  if (!schemaOnly) {
    const readParsed = validateDatabaseUrl(readUrl);
    assert(/^apartment_reader_login\.[a-z0-9]+$/.test(decodeURIComponent(readParsed.username)),
      "DATABASE_READ_URL must use apartment_reader_login.<project-id> for the Shared Session Pooler");
    if (process.env.DATABASE_READ_URL) {
      assert.notEqual(decodeURIComponent(adminParsed.username), decodeURIComponent(readParsed.username),
        "Admin and service connections must use different database roles");
    }
  }

  if (verifyReaderOnly) {
    assert(process.env.DATABASE_READ_URL, "DATABASE_READ_URL is required for reader verification");
    const reader = new pg.Client(createClientOptions(process.env.DATABASE_READ_URL));
    try {
      await reader.connect();
      await verifyReaderConnection(reader, false);
      console.log("Reader verification passed: TLS connected, apartment_reader_login authenticated, apartment_reader active, SELECT allowed, INSERT/UPDATE/DELETE denied.");
    } finally {
      await reader.end().catch(() => {});
    }
    return;
  }

  const admin = new pg.Client(createClientOptions(adminUrl));
  const reader = schemaOnly ? null : new pg.Client({
    ...createClientOptions(readUrl),
  });
  let schemaVerified = false;
  const inputs = schemaOnly ? null : loadAndValidateLocalData();
  try {
    await admin.connect();
    if (schemaOnly) {
      await prepareSchema(admin);
      console.log("Five-table schema and RLS verified. No data imported; configure the reader login password out of band.");
      return;
    }
    await verifySchema(admin);
    schemaVerified = true;
    await reader.connect();
    await verifyReaderConnection(reader, !process.env.DATABASE_READ_URL);
    const action = await importAndVerify(admin, inputs);
    console.log(action + " room 06: " + inputs.fixtures.length +
      " items; all data and read-back verified before publication commit. No pruning executed.");
  } catch (error) {
    if (schemaVerified && inputs) {
      try {
        await recordFailure(admin, inputs, error);
      } catch {
        console.error("Failed to persist the failure record; the local error is still reported.");
      }
    }
    throw error;
  } finally {
    if (reader) await reader.end().catch(() => {});
    await admin.end().catch(() => {});
  }
}

try {
  await main();
} catch (error) {
  const urls = [process.env.DATABASE_ADMIN_URL, process.env.DATABASE_URL, process.env.DATABASE_READ_URL];
  console.error("Room 06 setup failed (" + safeError(error, urls) + "). No failed import transaction was published.");
  process.exitCode = 1;
}
