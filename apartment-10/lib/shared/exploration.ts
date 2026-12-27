export const EXPLORATION_STORAGE_KEY = "apartment10.exploration.v1";

export type FloorExploration = {
  discoveredIds: string[];
  completed: boolean;
};

function isRecord(value: unknown): value is Record<string, unknown> {
  return value !== null && typeof value === "object" && !Array.isArray(value);
}

export function readFloorExploration(floor: number, itemIds: readonly string[]): FloorExploration {
  const empty = { discoveredIds: [], completed: false };
  try {
    const raw = window.localStorage.getItem(EXPLORATION_STORAGE_KEY);
    if (!raw) return empty;
    const parsed: unknown = JSON.parse(raw);
    if (!isRecord(parsed) || !isRecord(parsed.floors)) return empty;
    const entry = parsed.floors[String(floor)];
    if (!isRecord(entry) || !Array.isArray(entry.discoveredIds)) return empty;
    const allowed = new Set(itemIds);
    const discoveredIds = [...new Set(entry.discoveredIds.filter((id): id is string => typeof id === "string" && allowed.has(id)))];
    return { discoveredIds, completed: entry.completed === true && discoveredIds.length === allowed.size };
  } catch {
    return empty;
  }
}

export function writeFloorExploration(floor: number, progress: FloorExploration): boolean {
  try {
    const raw = window.localStorage.getItem(EXPLORATION_STORAGE_KEY);
    const parsed: unknown = raw ? JSON.parse(raw) : null;
    const floors = isRecord(parsed) && isRecord(parsed.floors) ? parsed.floors : {};
    window.localStorage.setItem(
      EXPLORATION_STORAGE_KEY,
      JSON.stringify({ floors: { ...floors, [floor]: progress } }),
    );
    return true;
  } catch {
    return false;
  }
}
