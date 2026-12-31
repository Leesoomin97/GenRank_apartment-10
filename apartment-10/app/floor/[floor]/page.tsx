import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { connection } from "next/server";
import { RoomPrototype } from "@/components/room/RoomPrototype";
import { getRoomConfig } from "@/data/rooms";
import { getRoomRecommendationsForScreen } from "@/lib/server/genrankRoom06";
import styles from "./floor.module.css";

type FloorPageProps = { params: Promise<{ floor: string }> };

export async function generateMetadata({ params }: FloorPageProps): Promise<Metadata> {
  const { floor } = await params;
  return floor === "6"
    ? { title: "6층 이선의 작업실 | Apartment 10", description: "이선의 작업실에서 GenRank 데이터 기반 추천을 탐색합니다." }
    : { title: `${floor}층 | Apartment 10`, description: `${floor}층 이웃의 방은 준비 중입니다.` };
}

async function FloorContent({ floor }: { floor: string }) {
  await connection();
  if (!/^(?:[1-9]|10)$/.test(floor)) notFound();
  const room = getRoomConfig(Number(floor));
  if (room) return <RoomPrototype room={room} recommendations={await getRoomRecommendationsForScreen(room)} cumulativeVotesEnabled={process.env.APARTMENT_CUMULATIVE_VOTES === "true"} />;
  return (
    <main className={styles.page}>
      <section className={styles.panel}>
        <p>APARTMENT 10 · {floor}F</p>
        <h1>{floor}층은 준비 중입니다.</h1>
        <span>이웃의 방을 준비하고 있어요. 먼저 아파트로 돌아가 주세요.</span>
        <Link href="/">← 아파트로 돌아가기</Link>
      </section>
    </main>
  );
}

export default async function FloorPage({ params }: FloorPageProps) {
  const { floor } = await params;
  return <Suspense fallback={<main className={styles.loading} role="status" aria-live="polite"><div className={styles.loadingHud}><span className={styles.loadingNameplate}>APARTMENT 10</span><p>{floor}층으로 이동 중...</p></div></main>}><FloorContent floor={floor} /></Suspense>;
}
