import { createRequire } from "node:module";
import { readFileSync } from "node:fs";
import type pg from "pg";
import { room06 } from "@/data/rooms";
import type { RecommendationFixture, RoomConfig } from "@/lib/shared/types";

const nodeRequire = createRequire(`${process.cwd()}/package.json`);
const { Client } = nodeRequire("p" + "g") as { Client: typeof pg.Client };

function createClientOptions(connectionString: string) {
  const url = new URL(connectionString);
  if (url.searchParams.get("sslmode") === "no-verify") {
    throw new Error("TLS certificate verification bypass is not allowed");
  }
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
  if (process.env.SUPABASE_CA_CERT_PATH) {
    options.ssl.ca = readFileSync(process.env.SUPABASE_CA_CERT_PATH, "utf8");
  }
  return options;
}

type DatabaseRecommendation = {
  rank: number;
  entityId: string;
  mentions4w: number;
  mentionsThisWeek: number;
  display: RecommendationFixture["recommendations"][number];
};

type DatabaseRow = {
  item_id: string;
  question: string;
  question_slug: string;
  source_label: string;
  measured_at: string;
  period_start: string;
  period_end: string;
  region: string;
  detail_url: string;
  valid_response_count: number;
  weekly_recommendations: RecommendationFixture["weeklyRecommendations"];
  ai_service_results: RecommendationFixture["aiServiceResults"];
  citations: RecommendationFixture["citations"];
  aggregation_note: string;
  stored_recommendations: DatabaseRecommendation[];
};

const connectionString = process.env.DATABASE_READ_URL;

function toFixture(row: DatabaseRow): RecommendationFixture {
  return {
    itemId: row.item_id,
    question: row.question,
    questionSlug: row.question_slug,
    sourceLabel: row.source_label,
    measuredAt: row.measured_at,
    periodStart: row.period_start,
    periodEnd: row.period_end,
    region: row.region,
    detailUrl: row.detail_url,
    validResponseCount: row.valid_response_count,
    weeklyRecommendations: row.weekly_recommendations,
    aiServiceResults: row.ai_service_results,
    citations: row.citations,
    aggregationNote: row.aggregation_note,
    recommendations: row.stored_recommendations.map((recommendation) => ({
      ...recommendation.display,
      id: `genrank:${row.question_slug}:${recommendation.entityId}`,
      rank: recommendation.rank as 1 | 2 | 3,
      mentionCount: recommendation.mentionsThisWeek,
      validResponseCount: row.valid_response_count,
      fourWeekMentionCount: recommendation.mentions4w,
    })),
  };
}

export async function getRoomRecommendationsFromDatabase(room: RoomConfig): Promise<RecommendationFixture[]> {
  if (!connectionString) {
    throw new Error("DATABASE_READ_URL is required; administrator DATABASE_URL fallback is disabled");
  }
  const readUsername = decodeURIComponent(new URL(connectionString).username);
  if (!/^apartment_reader_login\.[a-z0-9]+$/.test(readUsername)) {
    throw new Error("DATABASE_READ_URL must use apartment_reader_login.<project-id> for the Shared Session Pooler");
  }

  const client = new Client(createClientOptions(connectionString));
  await client.connect();
  try {
    await client.query("begin read only");
    await client.query("set local role apartment_reader");
    const result = await client.query<DatabaseRow>(`
      select
        mapping.item_id,
        question.original_text as question,
        question.slug as question_slug,
        measurement.display_meta->>'sourceLabel' as source_label,
        measurement.week_start::text as measured_at,
        measurement.period_start::text as period_start,
        measurement.period_end::text as period_end,
        question.language || ' / ' || question.region as region,
        question.original_url as detail_url,
        measurement.valid_response_count,
        measurement.display_meta->'weeklyRecommendations' as weekly_recommendations,
        measurement.display_meta->'aiServiceResults' as ai_service_results,
        measurement.display_meta->'citations' as citations,
        measurement.display_meta->>'aggregationNote' as aggregation_note,
        coalesce((
          select jsonb_agg(jsonb_build_object(
            'rank', recommendation.rank,
            'entityId', recommendation.entity_id,
            'mentions4w', recommendation.mentions_4w,
            'mentionsThisWeek', recommendation.mentions_this_week,
            'display', recommendation.display
          ) order by recommendation.rank)
          from apartment_data.item_recommendations recommendation
          where recommendation.mapping_id = mapping.id
            and recommendation.measurement_id = measurement.id
        ), '[]'::jsonb) as stored_recommendations
      from apartment_data.sync_runs run
      join apartment_data.question_measurements measurement on measurement.sync_run_id = run.id
      join apartment_data.questions question on question.id = measurement.question_id
      join apartment_data.item_question_mappings mapping
        on mapping.question_id = question.id and mapping.active
      where run.status = 'published'
        and run.language = 'ko'
        and run.region = 'national'
        and run.id = (
          select latest.id from apartment_data.sync_runs latest
          where latest.status = 'published' and latest.language = 'ko' and latest.region = 'national'
          order by latest.week_start desc, latest.published_at desc, latest.id desc
          limit 1
        )
        and mapping.floor = $1
      order by mapping.item_id
    `, [room.floor]);
    await client.query("commit");
    if (result.rows.length !== room.items.length) throw new Error(`Expected ${room.items.length} published room items for floor ${room.floor}, received ${result.rows.length}`);
    return result.rows.map(toFixture);
  } catch (error) {
    await client.query("rollback").catch(() => {});
    throw error;
  } finally {
    await client.end();
  }
}

export async function getRoom06RecommendationsFromDatabase(): Promise<RecommendationFixture[]> {
  return getRoomRecommendationsFromDatabase(room06);
}
