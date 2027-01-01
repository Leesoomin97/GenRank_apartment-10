import Link from "next/link";
import { notFound } from "next/navigation";
import { connection } from "next/server";
import { RoomPrototype } from "@/components/room/RoomPrototype";
import { getRoomConfig } from "@/data/rooms";
import { getFloorRecommendations } from "./roomData";
import styles from "./floor.module.css";

export async function FloorContent({ floor, itemId }: { floor: string; itemId?: string }) {
  await connection();
  if (!/^(?:[1-9]|10)$/.test(floor)) notFound();
  const room = getRoomConfig(Number(floor));
  if (itemId && !room?.items.some((item) => item.id === itemId)) notFound();
  if (room) return <RoomPrototype key={room.floor} room={room} recommendations={(await getFloorRecommendations(room.floor))!} initialItemId={itemId} cumulativeVotesEnabled={process.env.APARTMENT_CUMULATIVE_VOTES === "true"} />;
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
