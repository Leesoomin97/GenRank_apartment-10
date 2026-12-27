import type { CharacterPlacement, NormalizedPosition } from "./types";

export const CHARACTER_POSITION_STORAGE_KEY = "apartment10.characterPositions.v1";

function isRecord(value: unknown): value is Record<string, unknown> {
  return value !== null && typeof value === "object" && !Array.isArray(value);
}

export function clampCharacterPosition(position: NormalizedPosition, placement: CharacterPlacement): NormalizedPosition {
  const { width, height, footOffset, floorBounds } = placement;
  const minX = Math.max(width / 2, floorBounds.minX);
  const maxX = Math.min(1 - width / 2, floorBounds.maxX);
  const minY = Math.max(height * footOffset, floorBounds.minY);
  const maxY = Math.min(1 - height * (1 - footOffset), floorBounds.maxY);
  return {
    x: Math.min(maxX, Math.max(minX, position.x)),
    y: Math.min(maxY, Math.max(minY, position.y)),
  };
}

export function readCharacterPosition(floor: number, placement: CharacterPlacement): NormalizedPosition {
  try {
    const raw = window.localStorage.getItem(CHARACTER_POSITION_STORAGE_KEY);
    if (!raw) return placement.initial;
    const parsed: unknown = JSON.parse(raw);
    if (!isRecord(parsed) || !isRecord(parsed.floors)) return placement.initial;
    const entry = parsed.floors[String(floor)];
    if (!isRecord(entry) || typeof entry.x !== "number" || typeof entry.y !== "number" || !Number.isFinite(entry.x) || !Number.isFinite(entry.y)) {
      return placement.initial;
    }
    return clampCharacterPosition({ x: entry.x, y: entry.y }, placement);
  } catch {
    return placement.initial;
  }
}

export function writeCharacterPosition(floor: number, position: NormalizedPosition): boolean {
  try {
    const raw = window.localStorage.getItem(CHARACTER_POSITION_STORAGE_KEY);
    const parsed: unknown = raw ? JSON.parse(raw) : null;
    const floors = isRecord(parsed) && isRecord(parsed.floors) ? parsed.floors : {};
    window.localStorage.setItem(CHARACTER_POSITION_STORAGE_KEY, JSON.stringify({ floors: { ...floors, [floor]: position } }));
    return true;
  } catch {
    return false;
  }
}
