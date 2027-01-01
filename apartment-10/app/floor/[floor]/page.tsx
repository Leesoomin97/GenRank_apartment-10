import type { Metadata } from "next";
import { Suspense } from "react";
import { notFound } from "next/navigation";
import { FloorContent } from "./FloorContent";
import styles from "./floor.module.css";
import { getRoomConfig } from "@/data/rooms";

type FloorPageProps = { params: Promise<{ floor: string }> };

export async function generateMetadata({ params }: FloorPageProps): Promise<Metadata> {
  const { floor } = await params;
  if (!/^(?:[1-9]|10)$/.test(floor)) notFound();
  const room = getRoomConfig(Number(floor));
  if (!room) notFound();
  const title = floor === "6" ? "6층 이선의 작업실 | APARTMENT-10" : `${floor}층 ${room.residentName}의 방 | APARTMENT-10`;
  const description = floor === "6"
    ? "이선의 작업실에서 GenRank 데이터 기반 추천을 탐색합니다."
    : `${floor}층 ${room.residentName}의 방에서 취향과 추천 아이템을 탐색해 보세요.`;
  return {
    title,
    description,
    alternates: { canonical: `/floor/${floor}` },
    openGraph: { type: "website", locale: "ko_KR", title, description, url: `/floor/${floor}`, siteName: "APARTMENT 10" },
    twitter: { card: "summary", title, description },
  };
}

export default async function FloorPage({ params }: FloorPageProps) {
  const { floor } = await params;
  return <Suspense fallback={<main className={styles.loading} role="status" aria-live="polite"><div className={styles.loadingHud}><span className={styles.loadingNameplate}>APARTMENT 10</span><p>{floor}층으로 이동 중...</p></div></main>}><FloorContent floor={floor} /></Suspense>;
}
