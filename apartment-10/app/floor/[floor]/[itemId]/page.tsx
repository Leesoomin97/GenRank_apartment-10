import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { getRoomConfig } from "@/data/rooms";
import { itemRoute } from "@/lib/shared/itemRoute";
import { FloorContent } from "../FloorContent";
import { getFloorRecommendations } from "../roomData";
import styles from "../floor.module.css";

type ItemPageProps = { params: Promise<{ floor: string; itemId: string }> };

function getValidItem(floor: string, itemId: string) {
  if (!/^(?:[1-9]|10)$/.test(floor)) notFound();
  const room = getRoomConfig(Number(floor));
  const item = room?.items.find((candidate) => candidate.id === itemId);
  if (!room || !item) notFound();
  return { room, item };
}

export async function generateMetadata({ params }: ItemPageProps): Promise<Metadata> {
  const { floor, itemId } = await params;
  const { room, item } = getValidItem(floor, itemId);
  const recommendations = await getFloorRecommendations(room.floor);
  const fixture = recommendations?.find((entry) => entry.itemId === item.id);
  const top = fixture?.recommendations.map((entry) => entry.name).join(", ");
  const title = `${item.label} 추천 | ${room.floor}층 ${room.residentName} | APARTMENT-10`;
  const description = fixture
    ? `${fixture.question} ${room.residentName}의 방에서 최근 4주 AI 언급 TOP 3${top ? `: ${top}` : ""}를 확인하세요. 측정 기간 ${fixture.periodStart} ~ ${fixture.periodEnd}.`
    : `${room.floor}층 ${room.residentName}의 방에서 ${item.label} 추천을 확인하세요.`;
  return {
    title,
    description,
    alternates: { canonical: itemRoute(room.floor, item.id) },
    openGraph: { type: "website", locale: "ko_KR", title, description, url: itemRoute(room.floor, item.id), siteName: "APARTMENT 10" },
    twitter: { card: "summary", title, description },
  };
}

export default async function ItemPage({ params }: ItemPageProps) {
  const { floor, itemId } = await params;
  getValidItem(floor, itemId);
  return <Suspense fallback={<main className={styles.loading} role="status" aria-live="polite"><div className={styles.loadingHud}><span className={styles.loadingNameplate}>APARTMENT 10</span><p>{floor}층으로 이동 중...</p></div></main>}><FloorContent floor={floor} itemId={itemId} /></Suspense>;
}
