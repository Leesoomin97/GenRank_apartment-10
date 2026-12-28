import { isAllowedExternalUrl } from "@/lib/shared/safeUrl";
import type { Recommendation, RecommendationAiService, RecommendationCitation, RelatedInfoLink } from "@/lib/shared/types";

export const COLLECTION_STORAGE_KEY = "apartment10.collection.v1";
const MAX_COLLECTION_JSON_LENGTH = 1_000_000;

export type SavedRecommendation = Recommendation & {
  itemId: string;
  itemLabel: string;
  floor: number;
  savedAt: string;
};

function isText(value: unknown, maxLength: number): value is string {
  return typeof value === "string" && value.length > 0 && value.length <= maxLength;
}

function isNullableDate(value: unknown): value is string | null {
  return value === null || (typeof value === "string" && value.length <= 40 && !Number.isNaN(Date.parse(value)));
}

function isRelatedInfoLink(value: unknown): value is RelatedInfoLink {
  if (!value || typeof value !== "object") return false;
  const link = value as Partial<RelatedInfoLink>;
  return isAllowedExternalUrl(link.url, link.type === "naver_search" ? "naverSearch" : "external") &&
    isText(link.title, 500) &&
    ["official_service", "shopping", "application", "media", "comparison", "video", "press_release", "naver_search"].includes(link.type ?? "") &&
    ["strong", "medium", "fallback"].includes(link.matchLevel ?? "") &&
    isText(link.reason, 2000) && isNullableDate(link.sourceWeekStart) && typeof link.isFallback === "boolean";
}

function isCitation(value: unknown): value is RecommendationCitation {
  if (!value || typeof value !== "object") return false;
  const citation = value as Partial<RecommendationCitation>;
  return isText(citation.title, 500) && isAllowedExternalUrl(citation.url) && isText(citation.modelName, 200);
}

function isAiService(value: unknown): value is RecommendationAiService {
  if (!value || typeof value !== "object") return false;
  const service = value as Partial<RecommendationAiService>;
  return isText(service.modelId, 200) && isText(service.name, 200) &&
    (service.rank === null || (typeof service.rank === "number" && Number.isInteger(service.rank) && service.rank >= 1 && service.rank <= 100)) &&
    typeof service.mentioned === "boolean";
}

function isSavedRecommendation(value: unknown): value is SavedRecommendation {
  if (!value || typeof value !== "object") return false;
  const candidate = value as Partial<SavedRecommendation>;
  return isText(candidate.id, 200) && (candidate.rank === 1 || candidate.rank === 2 || candidate.rank === 3) &&
    isText(candidate.name, 500) && isText(candidate.kind, 200) && isText(candidate.note, 2000) &&
    typeof candidate.mentionCount === "number" && Number.isInteger(candidate.mentionCount) && candidate.mentionCount >= 0 &&
    typeof candidate.validResponseCount === "number" && Number.isInteger(candidate.validResponseCount) && candidate.validResponseCount >= 0 &&
    typeof candidate.fourWeekMentionCount === "number" && Number.isInteger(candidate.fourWeekMentionCount) && candidate.fourWeekMentionCount >= 0 &&
    Array.isArray(candidate.aiServices) && candidate.aiServices.length <= 50 && candidate.aiServices.every(isAiService) &&
    Array.isArray(candidate.citations) && candidate.citations.length <= 100 && candidate.citations.every(isCitation) &&
    isRelatedInfoLink(candidate.relatedLink) && isText(candidate.itemId, 100) &&
    /^[\p{L}\p{N}][\p{L}\p{N}._-]{0,99}$/u.test(candidate.itemId) && isText(candidate.itemLabel, 200) &&
    typeof candidate.floor === "number" && Number.isInteger(candidate.floor) && candidate.floor >= 1 && candidate.floor <= 10 &&
    typeof candidate.savedAt === "string" && candidate.savedAt.length <= 40 && !Number.isNaN(Date.parse(candidate.savedAt));
}

function normalizeSavedFloor(item: SavedRecommendation): SavedRecommendation {
  const match = /^floor-(\d+)-/.exec(item.itemId);
  if (!match) return item;
  const floor = Number(match[1]);
  return Number.isInteger(floor) && floor >= 1 && floor <= 10 && item.floor !== floor
    ? { ...item, floor }
    : item;
}

export function readSavedRecommendations(): SavedRecommendation[] {
  try {
    const raw = window.localStorage.getItem(COLLECTION_STORAGE_KEY);
    if (!raw || raw.length > MAX_COLLECTION_JSON_LENGTH) return [];
    const parsed: unknown = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed.filter(isSavedRecommendation).map(normalizeSavedFloor) : [];
  } catch {
    return [];
  }
}

export function writeSavedRecommendations(items: SavedRecommendation[]) {
  try {
    window.localStorage.setItem(COLLECTION_STORAGE_KEY, JSON.stringify(items.filter(isSavedRecommendation)));
    return true;
  } catch {
    return false;
  }
}

export function toggleSavedRecommendation(
  current: SavedRecommendation[],
  recommendation: Recommendation,
  itemId: string,
  itemLabel: string,
  floor: number,
) {
  const exists = current.some((item) => item.id === recommendation.id);
  if (exists) return current.filter((item) => item.id !== recommendation.id);

  return [
    ...current,
    {
      ...recommendation,
      itemId,
      itemLabel,
      floor,
      savedAt: new Date().toISOString(),
    },
  ];
}
