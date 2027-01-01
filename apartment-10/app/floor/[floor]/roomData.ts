import { cache } from "react";
import { getRoomConfig } from "@/data/rooms";
import { getRoomRecommendationsForScreen } from "@/lib/server/genrankRoom06";

export const getFloorRecommendations = cache(async (floor: number) => {
  const room = getRoomConfig(floor);
  if (!room) return null;
  return getRoomRecommendationsForScreen(room);
});
