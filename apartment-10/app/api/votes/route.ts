import { createRequire } from "node:module";
import { createHmac, randomUUID, timingSafeEqual } from "node:crypto";
import { readFileSync } from "node:fs";
import { NextResponse } from "next/server";
import type pg from "pg";
import { getRoomConfig } from "@/data/rooms";
import type { VoteSummary, VoteType } from "@/lib/shared/types";

const nodeRequire = createRequire(`${process.cwd()}/package.json`);
const { Client } = nodeRequire("p" + "g") as { Client: typeof pg.Client };
type VoteClient = { query: <Row = Record<string, unknown>>(text: string, values?: unknown[]) => Promise<{ rows: Row[] }> };
const COOKIE_NAME = "apartment_vote_id";
const MAX_ENTITY_IDS = 3;
const MAX_REQUEST_BODY_BYTES = 4096;
const MAX_ITEM_ID_LENGTH = 100;
const MAX_QUESTION_SLUG_LENGTH = 100;
const MAX_ENTITY_ID_LENGTH = 200;
const ITEM_ID_PATTERN = /^[\p{L}\p{N}][\p{L}\p{N}._-]{0,99}$/u;
const QUESTION_SLUG_PATTERN = /^[\p{L}\p{N}][\p{L}\p{N}._-]{0,99}$/u;
const ENTITY_ID_PATTERN = /^[\p{L}\p{N}][\p{L}\p{N}._:/-]{0,199}$/u;
const VOTE_BODY_KEYS = new Set(["floor", "itemId", "questionSlug", "entityId", "weekStart", "voteType"]);
const LOCAL_ORIGINS = new Set(["http://localhost:3000", "http://127.0.0.1:3000", "http://[::1]:3000"]);
const WEEK_START_PATTERN = /^\d{4}-\d{2}-\d{2}$/;
const ANONYMOUS_TOKEN_VERSION = "v1";
const ANONYMOUS_TOKEN_MAX_AGE_SECONDS = 60 * 60 * 24 * 365;
const ANONYMOUS_TOKEN_RENEW_AFTER_SECONDS = 60 * 60 * 24 * 30;
const ANONYMOUS_TOKEN_CLOCK_SKEW_SECONDS = 60;
const RATE_LIMIT_WINDOW_MS = 60_000;
const RATE_LIMIT_MAX_REQUESTS = 30;
const RATE_LIMIT_MAX_KEYS = 10_000;
const RATE_LIMIT_CLEANUP_INTERVAL_MS = 5_000;
const requestTimes = new Map<string, number[]>();
let lastRateLimitCleanup = 0;

class RequestValidationError extends Error {}

class RequestBodyTooLargeError extends Error {}

class ServerConfigurationError extends Error {}

class MeasurementConflictError extends Error {}

function isValidWeekStart(value: string) {
  if (!WEEK_START_PATTERN.test(value)) return false;
  const date = new Date(`${value}T00:00:00.000Z`);
  return !Number.isNaN(date.getTime()) && date.toISOString().slice(0, 10) === value;
}

function publicError(message: string, status: number, identity?: AnonymousIdentity, extraHeaders?: Record<string, string>) {
  return response({ error: message }, status, identity, extraHeaders);
}

type RecommendationRow = {
  id: number;
  entity_id: string;
  floor: number;
  item_id: string;
  measurement_id: number;
  question_id: number;
  week_start: string;
};

function dbOptions(connectionString: string) {
  const url = new URL(connectionString);
  if (url.searchParams.get("sslmode") === "no-verify") throw new Error("TLS certificate verification bypass is not allowed");
  url.searchParams.delete("sslmode");
  url.searchParams.delete("sslrootcert");
  url.searchParams.delete("uselibpqcompat");
  const options: {
    connectionString: string;
    connectionTimeoutMillis: number;
    query_timeout: number;
    statement_timeout: number;
    lock_timeout: number;
    ssl: { rejectUnauthorized: boolean; ca?: string };
  } = {
    connectionString: url.toString(),
    connectionTimeoutMillis: 10000,
    query_timeout: 15000,
    statement_timeout: 15000,
    lock_timeout: 5000,
    ssl: { rejectUnauthorized: true },
  };
  if (process.env.SUPABASE_CA_CERT_PATH) options.ssl.ca = readFileSync(process.env.SUPABASE_CA_CERT_PATH, "utf8");
  return options;
}

function response(body: unknown, status = 200, identity?: AnonymousIdentity, extraHeaders?: Record<string, string>) {
  const result = NextResponse.json(body, { status, headers: { "Cache-Control": "no-store", ...extraHeaders } });
  if (identity?.newlyIssued) {
    result.cookies.set(COOKIE_NAME, identity.token, {
      httpOnly: true,
      sameSite: "lax",
      secure: process.env.NODE_ENV === "production",
      maxAge: 60 * 60 * 24 * 365,
      path: "/",
    });
  }
  return result;
}

function rateLimitedResponse(identity?: AnonymousIdentity) {
  return response(
    { error: "요청이 너무 많습니다. 잠시 후 다시 시도해 주세요." },
    429,
    identity,
    { "Retry-After": String(Math.ceil(RATE_LIMIT_WINDOW_MS / 1000)) },
  );
}

function getCookieSecret() {
  const secret = process.env.APARTMENT_COOKIE_SECRET;
  if (!secret || Buffer.byteLength(secret, "utf8") < 32) {
    throw new ServerConfigurationError("APARTMENT_COOKIE_SECRET is not configured safely");
  }
  return secret;
}

function signAnonymousToken(payload: string, secret: string) {
  return createHmac("sha256", secret).update(payload).digest("base64url");
}

function verifyAnonymousToken(token: string, secret: string, nowSeconds = Math.floor(Date.now() / 1000)) {
  const [version, id, issuedAtValue, signature] = token.split(".");
  if (
    version !== ANONYMOUS_TOKEN_VERSION ||
    !/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(id ?? "") ||
    !/^\d{10,}$/.test(issuedAtValue ?? "") ||
    !signature
  ) return null;

  const issuedAt = Number(issuedAtValue);
  const age = nowSeconds - issuedAt;
  if (!Number.isSafeInteger(issuedAt) || age < -ANONYMOUS_TOKEN_CLOCK_SKEW_SECONDS || age > ANONYMOUS_TOKEN_MAX_AGE_SECONDS) return null;

  const payload = `${version}.${id}.${issuedAtValue}`;
  const expected = Buffer.from(signAnonymousToken(payload, secret), "utf8");
  const received = Buffer.from(signature, "utf8");
  if (expected.length !== received.length || !timingSafeEqual(expected, received)) return null;
  return id;
}

function issueAnonymousToken(id: string, secret: string, nowSeconds = Math.floor(Date.now() / 1000)) {
  const payload = `${ANONYMOUS_TOKEN_VERSION}.${id}.${nowSeconds}`;
  return `${payload}.${signAnonymousToken(payload, secret)}`;
}

type AnonymousIdentity = { id: string; token: string; newlyIssued: boolean; rateLimitKey: string };

function getAnonymousId(request: Request): AnonymousIdentity {
  const secret = getCookieSecret();
  const cookieHeader = request.headers.get("cookie") ?? "";
  const match = cookieHeader.split(";").map((part) => part.trim()).find((part) => part.startsWith(`${COOKIE_NAME}=`));
  const existingToken = match?.slice(COOKIE_NAME.length + 1);
  const existingId = existingToken ? verifyAnonymousToken(existingToken, secret) : null;
  if (existingId && existingToken) {
    const issuedAt = Number(existingToken.split(".")[2]);
    const renew = Math.floor(Date.now() / 1000) - issuedAt >= ANONYMOUS_TOKEN_RENEW_AFTER_SECONDS;
    return { id: existingId, token: renew ? issueAnonymousToken(existingId, secret) : existingToken,
      newlyIssued: renew, rateLimitKey: existingId };
  }

  const id = randomUUID();
  return { id, token: issueAnonymousToken(id, secret), newlyIssued: true, rateLimitKey: "unverified" };
}

function normalizeConfiguredOrigin(value: string) {
  try {
    const origin = new URL(value.trim());
    if (origin.protocol !== "http:" && origin.protocol !== "https:") return null;
    return origin.origin;
  } catch {
    return null;
  }
}

function trustedOrigins() {
  const configured = (process.env.APARTMENT_ALLOWED_ORIGINS ?? "")
    .split(",")
    .map((value) => normalizeConfiguredOrigin(value))
    .filter((value): value is string => Boolean(value));
  if (configured.length > 0) return new Set(configured);
  return process.env.NODE_ENV === "production" ? new Set<string>() : LOCAL_ORIGINS;
}

function isTrustedWriteOrigin(request: Request) {
  const allowed = trustedOrigins();
  const originHeader = request.headers.get("origin");
  if (originHeader) {
    const origin = normalizeConfiguredOrigin(originHeader);
    return Boolean(origin && allowed.has(origin));
  }

  const referer = request.headers.get("referer");
  if (!referer) return false;
  try {
    return allowed.has(new URL(referer).origin);
  } catch {
    return false;
  }
}

function cleanupRateLimitEntries(now: number) {
  if (now - lastRateLimitCleanup < RATE_LIMIT_CLEANUP_INTERVAL_MS) return;
  lastRateLimitCleanup = now;
  for (const [key, times] of requestTimes) {
    const recent = times.filter((time) => now - time < RATE_LIMIT_WINDOW_MS);
    if (recent.length === 0) requestTimes.delete(key);
    else requestTimes.set(key, recent);
  }
}

function allowRequest(rateLimitKey: string) {
  const now = Date.now();
  cleanupRateLimitEntries(now);
  const existing = requestTimes.get(rateLimitKey);
  if (!existing && requestTimes.size >= RATE_LIMIT_MAX_KEYS) return false;
  const recent = (existing ?? []).filter((time) => now - time < RATE_LIMIT_WINDOW_MS);
  if (recent.length >= RATE_LIMIT_MAX_REQUESTS) return false;
  recent.push(now);
  requestTimes.set(rateLimitKey, recent);
  return true;
}

function parseInput(url: URL) {
  const allowedKeys = new Set(["floor", "itemId", "questionSlug", "weekStart", "entityIds"]);
  for (const key of url.searchParams.keys()) {
    if (!allowedKeys.has(key) || url.searchParams.getAll(key).length !== 1) return null;
  }
  const floorValue = url.searchParams.get("floor") ?? "";
  const floor = Number(floorValue);
  const itemId = url.searchParams.get("itemId")?.trim() ?? "";
  const questionSlug = url.searchParams.get("questionSlug")?.trim() ?? "";
  const weekStart = url.searchParams.get("weekStart")?.trim() ?? "";
  const entityIds = [...new Set((url.searchParams.get("entityIds") ?? "").split(",").map((value) => value.trim()).filter(Boolean))];
  if (
    !/^(?:[1-9]|10)$/.test(floorValue) ||
    !getRoomConfig(floor) ||
    !ITEM_ID_PATTERN.test(itemId) ||
    itemId.length > MAX_ITEM_ID_LENGTH ||
    !QUESTION_SLUG_PATTERN.test(questionSlug) ||
    questionSlug.length > MAX_QUESTION_SLUG_LENGTH ||
    !isValidWeekStart(weekStart) ||
    entityIds.length === 0 ||
    entityIds.length > MAX_ENTITY_IDS ||
    entityIds.some((id) => id.length > MAX_ENTITY_ID_LENGTH || !ENTITY_ID_PATTERN.test(id))
  ) return null;
  return { floor, itemId, questionSlug, weekStart, entityIds };
}

async function readJsonBody(request: Request): Promise<unknown> {
  const contentType = request.headers.get("content-type")?.split(";", 1)[0].trim().toLowerCase();
  if (contentType !== "application/json") throw new RequestValidationError("JSON 요청만 허용됩니다.");

  const contentLength = request.headers.get("content-length");
  if (contentLength && (!/^\d+$/.test(contentLength) || Number(contentLength) > MAX_REQUEST_BODY_BYTES)) {
    throw new RequestBodyTooLargeError("요청 본문이 너무 큽니다.");
  }

  if (!request.body) throw new RequestValidationError("요청 본문이 없습니다.");
  const reader = request.body.getReader();
  const chunks: Uint8Array[] = [];
  let totalBytes = 0;
  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      totalBytes += value.byteLength;
      if (totalBytes > MAX_REQUEST_BODY_BYTES) throw new RequestBodyTooLargeError("요청 본문이 너무 큽니다.");
      chunks.push(value);
    }
  } finally {
    reader.releaseLock();
  }

  try {
    const bytes = new Uint8Array(totalBytes);
    let offset = 0;
    for (const chunk of chunks) {
      bytes.set(chunk, offset);
      offset += chunk.byteLength;
    }
    return JSON.parse(new TextDecoder("utf-8", { fatal: true }).decode(bytes)) as unknown;
  } catch {
    throw new RequestValidationError("요청 형식이 올바르지 않습니다.");
  }
}

function parseVoteBody(value: unknown) {
  if (!value || typeof value !== "object" || Array.isArray(value)) throw new RequestValidationError("요청 형식이 올바르지 않습니다.");
  const body = value as Record<string, unknown>;
  if (Object.keys(body).some((key) => !VOTE_BODY_KEYS.has(key))) throw new RequestValidationError("허용되지 않은 요청 필드입니다.");
  const floor = body.floor;
  const itemId = body.itemId;
  const questionSlug = body.questionSlug;
  const entityId = body.entityId;
  const weekStart = body.weekStart;
  const voteType = body.voteType;
  if (
    typeof floor !== "number" ||
    !Number.isInteger(floor) ||
    !getRoomConfig(floor) ||
    typeof itemId !== "string" ||
    itemId.length === 0 ||
    itemId.length > MAX_ITEM_ID_LENGTH ||
    !ITEM_ID_PATTERN.test(itemId) ||
    typeof questionSlug !== "string" ||
    questionSlug.length === 0 ||
    questionSlug.length > MAX_QUESTION_SLUG_LENGTH ||
    !QUESTION_SLUG_PATTERN.test(questionSlug) ||
    typeof weekStart !== "string" ||
    !isValidWeekStart(weekStart) ||
    typeof entityId !== "string" ||
    entityId.length === 0 ||
    entityId.length > MAX_ENTITY_ID_LENGTH ||
    !ENTITY_ID_PATTERN.test(entityId) ||
    (voteType !== "up" && voteType !== "down" && voteType !== null)
  ) throw new RequestValidationError("투표 정보가 올바르지 않습니다.");
  return { floor, itemId, questionSlug, entityId, weekStart, voteType } as const;
}

async function assertCurrentPublishedWeek(client: VoteClient, questionSlug: string, requestedWeekStart: string) {
  const result = await client.query<{ week_start: string | null }>(`
    select max(measurement.week_start)::text as week_start
    from apartment_data.question_measurements measurement
    join apartment_data.questions question on question.id = measurement.question_id
    join apartment_data.sync_runs run on run.id = measurement.sync_run_id and run.status = 'published'
    where question.slug = $1
  `, [questionSlug]);
  if (result.rows[0]?.week_start !== requestedWeekStart) {
    throw new MeasurementConflictError("The displayed recommendation measurement is no longer current");
  }
}

async function findRecommendations(client: VoteClient, floor: number, itemId: string, questionSlug: string, weekStart: string, entityIds: string[]) {
  const result = await client.query<RecommendationRow>(`
    select recommendation.id, recommendation.entity_id, recommendation.measurement_id,
           recommendation.question_id, measurement.week_start::text,
           mapping.floor, mapping.item_id
    from apartment_data.item_recommendations recommendation
    join apartment_data.item_question_mappings mapping on mapping.id = recommendation.mapping_id
    join apartment_data.questions question on question.id = recommendation.question_id
    join apartment_data.question_measurements measurement
      on measurement.id = recommendation.measurement_id and measurement.question_id = recommendation.question_id
    join apartment_data.sync_runs run on run.id = measurement.sync_run_id
    where mapping.floor = $1 and mapping.item_id = $2 and mapping.active
      and question.slug = $3 and run.status = 'published'
      and measurement.week_start = (
        select max(current_measurement.week_start)
        from apartment_data.question_measurements current_measurement
        join apartment_data.sync_runs current_run on current_run.id = current_measurement.sync_run_id
        where current_measurement.question_id = recommendation.question_id
          and current_run.status = 'published'
      )
      and measurement.id = (
        select max(current_measurement.id)
        from apartment_data.question_measurements current_measurement
        join apartment_data.sync_runs current_run on current_run.id = current_measurement.sync_run_id
        where current_measurement.question_id = recommendation.question_id
          and current_measurement.week_start = measurement.week_start
          and current_run.status = 'published'
      )
      and measurement.week_start = $5::date
      and recommendation.entity_id = any($4::text[])
  `, [floor, itemId, questionSlug, entityIds, weekStart]);
  if (result.rows.length !== entityIds.length) throw new RequestValidationError("검증된 추천 대상만 투표할 수 있습니다.");
  return result.rows;
}

async function withVoteClient<T>(callback: (client: VoteClient) => Promise<T>) {
  const connectionString = process.env.DATABASE_VOTE_URL;
  if (!connectionString) throw new Error("DATABASE_VOTE_URL is required for voting");
  const username = decodeURIComponent(new URL(connectionString).username);
  if (!/^apartment_vote_login\.[a-z0-9]+$/i.test(username)) throw new Error("DATABASE_VOTE_URL must use apartment_vote_login.<project-id>");
  const client = new Client(dbOptions(connectionString));
  await client.connect();
  try {
    await client.query("begin");
    await client.query("set local role apartment_vote_writer");
    await client.query("select pg_advisory_xact_lock_shared(hashtext($1),hashtext($2))", ["apartment10-publication", "ko:national"]);
    const result = await callback(client);
    await client.query("commit");
    return result;
  } catch (error) {
    await client.query("rollback").catch(() => {});
    throw error;
  } finally {
    await client.end();
  }
}

async function summaries(client: VoteClient, rows: RecommendationRow[], anonymousId: string) {
  if (process.env.APARTMENT_CUMULATIVE_VOTES === "true") {
    const keys = rows.map((row) => row.entity_id);
    const first = rows[0];
    const totals = await client.query<{ entity_id: string; vote_type: VoteType; count: number }>(`
      select entity_id, vote_type, count(*)::int as count
      from apartment_data.item_entity_votes
      where floor=$1 and item_id=$2 and entity_id=any($3::text[])
      group by entity_id, vote_type
    `, [first.floor, first.item_id, keys]);
    const viewer = await client.query<{ entity_id: string; vote_type: VoteType }>(`
      select entity_id, vote_type from apartment_data.item_entity_votes
      where floor=$1 and item_id=$2 and entity_id=any($3::text[]) and anonymous_id=$4::uuid
    `, [first.floor, first.item_id, keys, anonymousId]);
    const output: Record<string, VoteSummary> = {};
    for (const entityId of keys) output[entityId] = { up: 0, down: 0, viewerVote: null };
    for (const row of totals.rows) {
      if (row.vote_type === "up") output[row.entity_id].up = row.count;
      else output[row.entity_id].down = row.count;
    }
    for (const row of viewer.rows) output[row.entity_id].viewerVote = row.vote_type;
    return output;
  }
  const result = await client.query<{ recommendation_id: number; vote_type: VoteType; count: number }>(`
    select recommendation_id, vote_type, count(*)::int as count
    from apartment_data.item_votes
    where recommendation_id = any($1::bigint[])
    group by recommendation_id, vote_type
  `, [rows.map((row) => row.id)]);
  const viewer = await client.query<{ recommendation_id: number; vote_type: VoteType }>(`
    select recommendation_id, vote_type from apartment_data.item_votes
    where recommendation_id = any($1::bigint[]) and anonymous_id = $2::uuid
  `, [rows.map((row) => row.id), anonymousId]);
  const output: Record<string, VoteSummary> = {};
  for (const row of rows) output[row.entity_id] = { up: 0, down: 0, viewerVote: null };
  for (const row of result.rows) {
    const entityId = rows.find((item) => item.id === row.recommendation_id)?.entity_id;
    if (entityId) {
      if (row.vote_type === "up") output[entityId].up = row.count;
      else output[entityId].down = row.count;
    }
  }
  for (const row of viewer.rows) {
    const entityId = rows.find((item) => item.id === row.recommendation_id)?.entity_id;
    if (entityId) output[entityId].viewerVote = row.vote_type;
  }
  return output;
}

export async function GET(request: Request) {
  const input = parseInput(new URL(request.url));
  if (!input) return publicError("투표 조회 정보가 올바르지 않습니다.", 400);
  let identity: AnonymousIdentity;
  try {
    identity = getAnonymousId(request);
  } catch (error) {
    if (error instanceof ServerConfigurationError) return publicError("투표 기능을 사용할 수 없습니다.", 503);
    return publicError("투표 정보를 불러오지 못했습니다.", 503);
  }
  if (!allowRequest(identity.rateLimitKey)) return rateLimitedResponse(identity);
  try {
    const result = await withVoteClient(async (client) => {
      await assertCurrentPublishedWeek(client, input.questionSlug, input.weekStart);
      const rows = await findRecommendations(client, input.floor, input.itemId, input.questionSlug, input.weekStart, input.entityIds);
      return summaries(client, rows, identity.id);
    });
    return response({ summaries: result }, 200, identity);
  } catch (error) {
    if (error instanceof MeasurementConflictError) return publicError("추천 데이터가 변경되었습니다. 다시 열어 주세요.", 409, identity);
    if (error instanceof RequestValidationError) return publicError(error.message, 400, identity);
    return publicError("투표 정보를 불러오지 못했습니다.", 503, identity);
  }
}

export async function POST(request: Request) {
  if (!isTrustedWriteOrigin(request)) return publicError("허용되지 않은 출처의 요청입니다.", 403);
  let body: ReturnType<typeof parseVoteBody>;
  try {
    body = parseVoteBody(await readJsonBody(request));
  } catch (error) {
    if (error instanceof RequestBodyTooLargeError) return publicError("요청 본문이 너무 큽니다.", 413);
    if (error instanceof RequestValidationError) {
      const status = error.message === "JSON 요청만 허용됩니다." ? 415 : 400;
      return publicError(error.message, status);
    }
    return publicError("요청 형식이 올바르지 않습니다.", 400);
  }
  let identity: AnonymousIdentity;
  try {
    identity = getAnonymousId(request);
  } catch (error) {
    if (error instanceof ServerConfigurationError) return publicError("투표 기능을 사용할 수 없습니다.", 503);
    return publicError("투표를 저장하지 못했습니다.", 503);
  }
  if (!allowRequest(identity.rateLimitKey)) return rateLimitedResponse(identity);
  try {
    const result = await withVoteClient(async (client) => {
      await assertCurrentPublishedWeek(client, body.questionSlug, body.weekStart);
      const rows = await findRecommendations(client, body.floor, body.itemId, body.questionSlug, body.weekStart, [body.entityId]);
      const recommendation = rows[0];
      if (process.env.APARTMENT_CUMULATIVE_VOTES === "true") {
        await client.query("select pg_advisory_xact_lock(hashtext($1),hashtext($2))", [identity.id, `${recommendation.floor}:${recommendation.item_id}:${body.entityId}`]);
        if (body.voteType === null) {
          await client.query(`delete from apartment_data.item_entity_votes
            where floor=$1 and item_id=$2 and entity_id=$3 and anonymous_id=$4::uuid`,
          [recommendation.floor, recommendation.item_id, body.entityId, identity.id]);
        } else {
          await client.query(`insert into apartment_data.item_entity_votes
            (floor,item_id,entity_id,anonymous_id,vote_type,first_vote_week,last_vote_week)
            values ($1,$2,$3,$4::uuid,$5,$6::date,$6::date)
            on conflict (anonymous_id,floor,item_id,entity_id)
            do update set vote_type=excluded.vote_type,last_vote_week=excluded.last_vote_week,updated_at=now()`,
          [recommendation.floor, recommendation.item_id, body.entityId, identity.id, body.voteType, recommendation.week_start]);
        }
      } else if (body.voteType === null) {
        await client.query("delete from apartment_data.item_votes where recommendation_id = $1 and anonymous_id = $2::uuid and week_start = $3::date", [recommendation.id, identity.id, recommendation.week_start]);
      } else {
        await client.query(`
          insert into apartment_data.item_votes (recommendation_id, measurement_id, question_id, week_start, anonymous_id, vote_type)
          values ($1, $2, $3, $4::date, $5::uuid, $6)
          on conflict (anonymous_id, recommendation_id, week_start)
          do update set vote_type = excluded.vote_type, updated_at = now()
        `, [recommendation.id, recommendation.measurement_id, recommendation.question_id, recommendation.week_start, identity.id, body.voteType]);
      }
      const all = await findRecommendations(client, body.floor, body.itemId, body.questionSlug, body.weekStart, [body.entityId]);
      const summary = await summaries(client, all, identity.id);
      return summary[body.entityId];
    });
    return response({ summary: result }, 200, identity);
  } catch (error) {
    if (error instanceof MeasurementConflictError) return publicError("추천 데이터가 변경되었습니다. 다시 열어 주세요.", 409, identity);
    if (error instanceof RequestValidationError) return publicError(error.message, 400, identity);
    return publicError("투표를 저장하지 못했습니다.", 503, identity);
  }
}
