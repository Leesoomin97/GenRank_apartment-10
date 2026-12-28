import { createRequire } from "node:module";
import { randomUUID } from "node:crypto";
import { readFileSync } from "node:fs";
import { NextResponse } from "next/server";
import type pg from "pg";
import type { VoteSummary, VoteType } from "@/lib/shared/types";

const nodeRequire = createRequire(`${process.cwd()}/package.json`);
const { Client } = nodeRequire("p" + "g") as { Client: typeof pg.Client };
type VoteClient = { query: <Row = Record<string, unknown>>(text: string, values?: unknown[]) => Promise<{ rows: Row[] }> };
const COOKIE_NAME = "apartment_vote_id";
const MAX_ENTITY_IDS = 3;
const requestTimes = new Map<string, number[]>();

type RecommendationRow = {
  id: number;
  entity_id: string;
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
    ssl: { rejectUnauthorized: boolean; ca?: string };
  } = {
    connectionString: url.toString(),
    connectionTimeoutMillis: 10000,
    query_timeout: 15000,
    ssl: { rejectUnauthorized: true },
  };
  if (process.env.SUPABASE_CA_CERT_PATH) options.ssl.ca = readFileSync(process.env.SUPABASE_CA_CERT_PATH, "utf8");
  return options;
}

function response(body: unknown, status = 200, anonymousId?: string, newlyIssued = false) {
  const result = NextResponse.json(body, { status, headers: { "Cache-Control": "no-store" } });
  if (newlyIssued && anonymousId) {
    result.cookies.set(COOKIE_NAME, anonymousId, {
      httpOnly: true,
      sameSite: "lax",
      secure: process.env.NODE_ENV === "production",
      maxAge: 60 * 60 * 24 * 365,
      path: "/",
    });
  }
  return result;
}

function getAnonymousId(request: Request) {
  const cookieHeader = request.headers.get("cookie") ?? "";
  const match = cookieHeader.split(";").map((part) => part.trim()).find((part) => part.startsWith(`${COOKIE_NAME}=`));
  const existing = match?.slice(COOKIE_NAME.length + 1);
  if (existing && /^[0-9a-f-]{36}$/i.test(existing)) return { id: existing, newlyIssued: false };
  return { id: randomUUID(), newlyIssued: true };
}

function allowRequest(anonymousId: string) {
  const now = Date.now();
  const recent = (requestTimes.get(anonymousId) ?? []).filter((time) => now - time < 60_000);
  if (recent.length >= 30) return false;
  recent.push(now);
  requestTimes.set(anonymousId, recent);
  return true;
}

function parseInput(url: URL) {
  const floor = Number(url.searchParams.get("floor"));
  const itemId = url.searchParams.get("itemId")?.trim() ?? "";
  const questionSlug = url.searchParams.get("questionSlug")?.trim() ?? "";
  const entityIds = [...new Set((url.searchParams.get("entityIds") ?? "").split(",").map((value) => value.trim()).filter(Boolean))];
  if (!Number.isInteger(floor) || floor < 1 || floor > 10 || !itemId || !questionSlug || entityIds.length === 0 || entityIds.length > MAX_ENTITY_IDS || entityIds.some((id) => id.length > 200)) return null;
  return { floor, itemId, questionSlug, entityIds };
}

async function findRecommendations(client: VoteClient, floor: number, itemId: string, questionSlug: string, entityIds: string[]) {
  const result = await client.query<RecommendationRow>(`
    select recommendation.id, recommendation.entity_id, recommendation.measurement_id,
           recommendation.question_id, measurement.week_start::text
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
      and recommendation.entity_id = any($4::text[])
  `, [floor, itemId, questionSlug, entityIds]);
  if (result.rows.length !== entityIds.length) throw new Error("검증된 추천 대상만 투표할 수 있습니다.");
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
  const identity = getAnonymousId(request);
  if (!allowRequest(identity.id)) return response({ error: "요청이 너무 많습니다. 잠시 후 다시 시도해 주세요." }, 429, identity.id, identity.newlyIssued);
  const input = parseInput(new URL(request.url));
  if (!input) return response({ error: "투표 조회 정보가 올바르지 않습니다." }, 400, identity.id, identity.newlyIssued);
  try {
    const result = await withVoteClient(async (client) => {
      const rows = await findRecommendations(client, input.floor, input.itemId, input.questionSlug, input.entityIds);
      return summaries(client, rows, identity.id);
    });
    return response({ summaries: result }, 200, identity.id, identity.newlyIssued);
  } catch (error) {
    return response({ error: error instanceof Error ? error.message : "투표 정보를 불러오지 못했습니다." }, 503, identity.id, identity.newlyIssued);
  }
}

export async function POST(request: Request) {
  const identity = getAnonymousId(request);
  if (!allowRequest(identity.id)) return response({ error: "요청이 너무 많습니다. 잠시 후 다시 시도해 주세요." }, 429, identity.id, identity.newlyIssued);
  let body: { floor?: number; itemId?: string; questionSlug?: string; entityId?: string; voteType?: VoteType };
  try { body = await request.json(); } catch { return response({ error: "요청 형식이 올바르지 않습니다." }, 400, identity.id, identity.newlyIssued); }
  if (!Number.isInteger(body.floor) || body.floor! < 1 || body.floor! > 10 || !body.itemId || !body.questionSlug || !body.entityId || !["up", "down"].includes(body.voteType ?? "")) return response({ error: "투표 정보가 올바르지 않습니다." }, 400, identity.id, identity.newlyIssued);
  try {
    const result = await withVoteClient(async (client) => {
      const rows = await findRecommendations(client, body.floor!, body.itemId!, body.questionSlug!, [body.entityId!]);
      const recommendation = rows[0];
      const current = await client.query<{ vote_type: VoteType }>("select vote_type from apartment_data.item_votes where recommendation_id = $1 and anonymous_id = $2::uuid and week_start = $3::date", [recommendation.id, identity.id, recommendation.week_start]);
      if (current.rows[0]?.vote_type === body.voteType) {
        await client.query("delete from apartment_data.item_votes where recommendation_id = $1 and anonymous_id = $2::uuid and week_start = $3::date", [recommendation.id, identity.id, recommendation.week_start]);
      } else {
        await client.query(`
          insert into apartment_data.item_votes (recommendation_id, measurement_id, question_id, week_start, anonymous_id, vote_type)
          values ($1, $2, $3, $4::date, $5::uuid, $6)
          on conflict (anonymous_id, recommendation_id, week_start)
          do update set vote_type = excluded.vote_type, updated_at = now()
        `, [recommendation.id, recommendation.measurement_id, recommendation.question_id, recommendation.week_start, identity.id, body.voteType]);
      }
      const all = await findRecommendations(client, body.floor!, body.itemId!, body.questionSlug!, [body.entityId!]);
      const summary = await summaries(client, all, identity.id);
      return summary[body.entityId!];
    });
    return response({ summary: result }, 200, identity.id, identity.newlyIssued);
  } catch (error) {
    return response({ error: error instanceof Error ? error.message : "투표를 저장하지 못했습니다." }, 503, identity.id, identity.newlyIssued);
  }
}
