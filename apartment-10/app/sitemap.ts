import type { MetadataRoute } from "next";
import { connection } from "next/server";
import { roomsByFloor } from "@/data/rooms";
import { itemRoute } from "@/lib/shared/itemRoute";
import { siteUrl } from "@/lib/shared/siteUrl";

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  await connection();
  const floors = Object.values(roomsByFloor).sort((a, b) => a.floor - b.floor);
  return [
    { url: siteUrl("/") },
    ...floors.map((room) => ({ url: siteUrl(`/floor/${room.floor}`) })),
    ...floors.flatMap((room) => room.items.map((item) => ({ url: siteUrl(itemRoute(room.floor, item.id)) }))),
  ];
}
