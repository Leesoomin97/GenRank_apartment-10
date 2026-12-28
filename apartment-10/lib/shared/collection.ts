import type { Recommendation } from "@/lib/shared/types";

export const COLLECTION_STORAGE_KEY = "apartment10.collection.v1";

export type SavedRecommendation = Recommendation & {
  itemId: string;
  itemLabel: string;
  floor: number;
  savedAt: string;
};

function isSavedRecommendation(value: unknown): value is SavedRecommendation {
  if (!value || typeof value !== "object") return false;
  const candidate = value as Partial<SavedRecommendation>;
  return (
    typeof candidate.id === "string" &&
    (candidate.rank === 1 || candidate.rank === 2 || candidate.rank === 3) &&
    typeof candidate.name === "string" &&
    typeof candidate.kind === "string" &&
    typeof candidate.note === "string" &&
    typeof candidate.itemId === "string" &&
    typeof candidate.itemLabel === "string" &&
    typeof candidate.floor === "number" &&
    typeof candidate.savedAt === "string"
  );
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
    if (!raw) return [];
    const parsed: unknown = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed.filter(isSavedRecommendation).map(normalizeSavedFloor) : [];
  } catch {
    return [];
  }
}

export function writeSavedRecommendations(items: SavedRecommendation[]) {
  try {
    window.localStorage.setItem(COLLECTION_STORAGE_KEY, JSON.stringify(items));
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
