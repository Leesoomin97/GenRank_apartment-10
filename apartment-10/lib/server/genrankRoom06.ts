import { readFileSync } from "node:fs";
import path from "node:path";
import { room06 } from "@/data/rooms";
import type { RoomConfig } from "@/lib/shared/types";
import type {
  Recommendation,
  RecommendationCitation,
  RecommendationFixture,
  RecommendationAiService,
  RecommendationTargetType,
} from "@/lib/shared/types";
import { selectRelatedInfoLink } from "./relatedInfoLink";
import { getRoom06RecommendationsFromDatabase, getRoomRecommendationsFromDatabase } from "./room06Database";

type ApiEntity = {
  id: string;
  slug: string;
  name: string;
  rank: number;
};

type ApiCitation = {
  title: string;
  url: string;
  type?: string;
};

type ApiResponse = {
  model_id: string;
  status: "ok" | "empty" | "failed";
  week_start?: string;
  response_text?: string;
  entities: ApiEntity[];
  citations: ApiCitation[];
};

type ApiResult = {
  question: {
    slug: string;
    text: string;
    region_id: string | null;
  };
  week_start: string;
  responses: ApiResponse[];
  models: { model_id: string; name: string }[];
  cells_4w: {
    from_week: string;
    to_week: string;
    cells: { entity_id: string; model_id: string; mentions: number }[];
  };
  entities: { id: string; name: string }[];
};

type ApiPayload = { results: ApiResult[] };

const responseFile = path.join(process.cwd(), "data", "api-responses", "questions-results-6f-ko.json");
const publicSnapshotFile = path.join(process.cwd(), "data", "room-06-public-snapshot.json");

const itemMappings = [
  { itemId: "check-shirt", slug: "fashion-casual-best-general", kind: "캐주얼 의류" },
  { itemId: "hair-wax", slug: "beauty-haircare-best-hair-styling", kind: "헤어 스타일링" },
  { itemId: "keyboard", slug: "electronics-peripherals-best-general-2", kind: "키보드" },
  { itemId: "coding-book", slug: "education-coding-best-data-ai", kind: "AI·코딩 학습" },
  { itemId: "coffee-beans", slug: "food-coffee-best-bean-coffee", kind: "커피 원두" },
  { itemId: "coworking-card", slug: "workspaces-best-general", kind: "코워킹 스페이스" },
] as const;

const sourceLabel = "GenRank API 원본 응답 · 6층 자체 집계 (공식 종합 순위 아님)";
const aggregationNote =
  "기본 TOP 3은 GenRank의 최근 4주 cells_4w.cells를 entity_id별로 합산하고 0회는 제외했습니다. 동률은 브랜드명 가나다순, 그다음 entity_id 오름차순입니다. 이번 주 결과는 status=ok인 답변의 브랜드를 답변당 한 번만 세어 별도로 표시합니다. GenRank 공식 종합 순위가 아닙니다.";

function getRecommendationCitations(responses: ApiResponse[]): RecommendationCitation[] {
  const unique = new Map<string, RecommendationCitation>();
  for (const response of responses) {
    for (const citation of response.citations ?? []) {
      if (citation.url && !unique.has(citation.url)) {
        unique.set(citation.url, {
          title: citation.title || citation.url,
          url: citation.url,
          modelName: response.model_id,
        });
      }
    }
  }
  return [...unique.values()];
}

function buildFixture(result: ApiResult, itemId: string, kind: string, targetType: RecommendationTargetType): RecommendationFixture {
  const validResponses = result.responses.filter((response) => response.status === "ok");
  const modelNames = new Map(result.models.map((model) => [model.model_id, model.name]));
  const entityNames = new Map(result.entities.map((entity) => [entity.id, entity.name]));
  const fourWeekMentions = new Map<string, number>();
  for (const cell of result.cells_4w.cells ?? []) {
    fourWeekMentions.set(cell.entity_id, (fourWeekMentions.get(cell.entity_id) ?? 0) + cell.mentions);
  }

  const candidates = new Map<
    string,
    {
      id: string;
      name: string;
      mentionCount: number;
      firstSeen: number;
      serviceRanks: Map<string, number>;
      citations: Map<string, RecommendationCitation>;
    }
  >();
  let firstSeen = 0;

  for (const response of validResponses) {
    const seenInAnswer = new Set<string>();
    for (const entity of response.entities ?? []) {
      const key = entity.id || entity.slug;
      if (seenInAnswer.has(key)) continue;
      seenInAnswer.add(key);
      const candidate = candidates.get(key) ?? {
        id: key,
        name: entity.name,
        mentionCount: 0,
        firstSeen: firstSeen++,
        serviceRanks: new Map<string, number>(),
        citations: new Map<string, RecommendationCitation>(),
      };
      candidate.mentionCount += 1;
      candidate.serviceRanks.set(response.model_id, entity.rank);
      for (const citation of response.citations ?? []) {
        if (citation.url && !candidate.citations.has(citation.url)) {
          candidate.citations.set(citation.url, {
            title: citation.title || citation.url,
            url: citation.url,
            modelName: modelNames.get(response.model_id) ?? response.model_id,
          });
        }
      }
      candidates.set(key, candidate);
    }
  }

  const weeklyCandidates = [...candidates.values()]
    .sort((a, b) => b.mentionCount - a.mentionCount || a.firstSeen - b.firstSeen || a.name.localeCompare(b.name, "ko"))
    .slice(0, 3);

  const fourWeekCandidates = [...fourWeekMentions]
    .filter(([id, mentions]) => mentions > 0 && entityNames.has(id))
    .map(([id, mentions]) => ({ id, name: entityNames.get(id)!, mentions }))
    .sort((a, b) => b.mentions - a.mentions || a.name.localeCompare(b.name, "ko") || a.id.localeCompare(b.id))
    .slice(0, 3);

  const recommendations: Recommendation[] = fourWeekCandidates.map((candidate, index) => {
    const rank = (index + 1) as 1 | 2 | 3;
    const thisWeek = candidates.get(candidate.id);
    const mentionCount = thisWeek?.mentionCount ?? 0;
    const aiServices: RecommendationAiService[] = result.models.map((model) => ({
      modelId: model.model_id,
      name: model.name,
      rank: thisWeek?.serviceRanks.get(model.model_id) ?? null,
      mentioned: thisWeek?.serviceRanks.has(model.model_id) ?? false,
    }));
    return {
      id: `genrank:${result.question.slug}:${candidate.id}`,
      rank,
      name: candidate.name,
      kind,
      note: `최근 4주 ${candidate.mentions}회 언급 · 이번 주 ${mentionCount}/${validResponses.length}개 유효 답변 언급`,
      mentionCount,
      validResponseCount: validResponses.length,
      fourWeekMentionCount: candidate.mentions,
      aiServices,
      citations: [...(thisWeek?.citations.values() ?? [])],
      relatedLink: selectRelatedInfoLink({
        name: candidate.name,
        targetType,
        weekStart: result.week_start,
        responses: result.responses,
      }),
    };
  });

  return {
    itemId,
    question: result.question.text,
    questionSlug: result.question.slug,
    sourceLabel,
    measuredAt: result.week_start,
    periodStart: result.cells_4w.from_week,
    periodEnd: result.cells_4w.to_week,
    region: result.question.region_id ? `ko / ${result.question.region_id}` : "ko / national",
    detailUrl: `https://www.genrank.com/ko-kr/q/${result.question.slug}`,
    validResponseCount: validResponses.length,
    weeklyRecommendations: weeklyCandidates.map((candidate) => ({ id: candidate.id, name: candidate.name, mentionCount: candidate.mentionCount })),
    aiServiceResults: result.responses.map((response) => ({
      modelId: response.model_id,
      name: modelNames.get(response.model_id) ?? response.model_id,
      status: response.status,
      recommendations: (response.entities ?? []).slice(0, 5).map((entity) => ({ name: entity.name, rank: entity.rank })),
    })),
    citations: getRecommendationCitations(validResponses),
    aggregationNote,
    recommendations,
  };
}

export function buildRoom06SnapshotFromLocalResponse(): RecommendationFixture[] {
  const payload = JSON.parse(readFileSync(responseFile, "utf8")) as ApiPayload;
  return itemMappings.flatMap((mapping) => {
    const result = payload.results.find((candidate) => candidate.question.slug === mapping.slug);
    const item = room06.items.find((candidate) => candidate.id === mapping.itemId);
    return result && item ? [buildFixture(result, item.id, mapping.kind, item.recommendationTargetType)] : [];
  });
}

export function getRoom06Recommendations(): RecommendationFixture[] {
  return JSON.parse(readFileSync(publicSnapshotFile, "utf8")) as RecommendationFixture[];
}

export async function getRoom06RecommendationsForScreen(): Promise<RecommendationFixture[]> {
  if (process.env.DATABASE_READ_URL || process.env.DATABASE_URL) {
    return getRoom06RecommendationsFromDatabase();
  }
  return getRoom06Recommendations();
}

export async function getRoomRecommendationsForScreen(room: RoomConfig): Promise<RecommendationFixture[]> {
  if (process.env.DATABASE_READ_URL || process.env.DATABASE_URL) {
    return getRoomRecommendationsFromDatabase(room);
  }
  if (room.floor === 6) return getRoom06Recommendations();
  throw new Error(`No public fallback snapshot is configured for floor ${room.floor}`);
}

export function getRoom06Recommendation(itemId: string) {
  return getRoom06Recommendations().find((fixture) => fixture.itemId === itemId);
}
