"use client";

import Image from "next/image";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useEffect, useLayoutEffect, useState, type CSSProperties } from "react";
import { GiftQuiz } from "./GiftQuiz";
import styles from "./BuildingHome.module.css";

type FloorWindow = {
  floor: number;
  left: number;
  top: number;
  width: number;
  height: number;
  tone: string;
};

const floorWindows: FloorWindow[] = [
  { floor: 10, left: 35.5, top: 15.4, width: 29.5, height: 5.8, tone: "#50556f" },
  { floor: 9, left: 35.5, top: 22.4, width: 29.5, height: 5.8, tone: "#243c83" },
  { floor: 8, left: 35.5, top: 29.3, width: 29.5, height: 5.8, tone: "#7a8a66" },
  { floor: 7, left: 35.5, top: 36.2, width: 29.5, height: 5.8, tone: "#8d1d43" },
  { floor: 6, left: 35.5, top: 43.2, width: 29.5, height: 5.8, tone: "#8793b3" },
  { floor: 5, left: 35.5, top: 50.1, width: 29.5, height: 5.8, tone: "#d7bd85" },
  { floor: 4, left: 35.5, top: 57.1, width: 29.5, height: 5.8, tone: "#db8ca5" },
  { floor: 3, left: 35.5, top: 64.0, width: 29.5, height: 5.8, tone: "#2d8195" },
  { floor: 2, left: 35.5, top: 71.0, width: 29.5, height: 5.8, tone: "#c86f15" },
  { floor: 1, left: 35.5, top: 77.9, width: 29.5, height: 5.8, tone: "#315050" },
];

function rememberScroll() {
  if (typeof window !== "undefined") sessionStorage.setItem("apartment-10:return-scroll", String(window.scrollY));
}

function FloorHotspot({ windowData }: { windowData: FloorWindow }) {
  const [loading, setLoading] = useState(false);
  const isActive = true;

  return (
    <>
      <Link
        className={`${styles.floorHotspot} ${isActive ? styles.activeFloor : styles.preparingFloor}`}
        href={`/floor/${windowData.floor}`}
        onClick={rememberScroll}
        onPointerDown={() => setLoading(false)}
        onNavigate={() => setLoading(false)}
        style={{
          left: `${windowData.left}%`,
          top: `${windowData.top}%`,
          width: `${windowData.width}%`,
          height: `${windowData.height}%`,
          "--window-tone": windowData.tone,
        } as CSSProperties}
        aria-label={`${windowData.floor}층 ${isActive ? "이웃 만나기" : "준비 중"}`}
      >
        <span className={styles.floorNumber}>{windowData.floor}F</span>
        <span className={styles.floorHint}>{isActive ? `${windowData.floor}층 · 이웃 만나기 →` : `${windowData.floor}층 · 준비 중`}</span>
      </Link>
      {loading && <span className={styles.inlineLoading} aria-live="polite">{windowData.floor}층으로 이동 중...</span>}
    </>
  );
}

export function BuildingHome() {
  const searchParams = useSearchParams();
  const returnToken = searchParams.get("return");

  useLayoutEffect(() => {
    window.history.scrollRestoration = "manual";
    const savedScroll = returnToken === "room" ? Number(sessionStorage.getItem("apartment-10:return-scroll") ?? "0") : 0;
    if (returnToken !== "room" || !Number.isFinite(savedScroll) || savedScroll <= 0) window.scrollTo({ top: 0, behavior: "auto" });
  }, [returnToken]);

  useEffect(() => {
    if (returnToken !== "room") return;
    const savedScroll = Number(sessionStorage.getItem("apartment-10:return-scroll") ?? "0");
    if (!Number.isFinite(savedScroll) || savedScroll <= 0) return;
    sessionStorage.removeItem("apartment-10:return-scroll");
    const restore = () => window.requestAnimationFrame(() => window.requestAnimationFrame(() => window.scrollTo({ top: savedScroll, behavior: "auto" })));
    const image = document.querySelector<HTMLImageElement>("[data-building-image]");
    if (image?.complete) restore();
    else image?.addEventListener("load", restore, { once: true });
    return () => image?.removeEventListener("load", restore);
  }, [returnToken]);

  const moveOneFloor = (direction: -1 | 1) => {
    const image = document.querySelector<HTMLImageElement>("[data-building-image]");
    const floorHeight = image ? image.getBoundingClientRect().height / 10 : window.innerHeight;
    window.scrollBy({ top: direction * floorHeight, behavior: "smooth" });
  };

  return (
    <main className={styles.page}>
      <GiftQuiz />
      <div className={styles.semanticIntro}>
        APARTMENT 10 · 과연 모두가 AI의 추천에 만족할까요? 열 명의 이웃과 함께 제품과 서비스를 탐색하며 AI 추천 결과를 확인해 보세요. 추천·비추천 투표로 브루클린 이웃들과 다른 유저들의 선택을 도와주세요. 불이 켜진 창문을 눌러 이웃을 만나보세요.
      </div>
      <section className={styles.buildingSection} aria-label="Apartment 10 층 선택">
        <div className={styles.buildingFrame}>
          <Image data-building-image className={styles.buildingImage} src="/assets/building/apartment-exterior.png" alt="저녁의 브루클린 10층 아파트 외관" width={887} height={1774} priority unoptimized sizes="100vw" />
          <header className={styles.introOverlay}>
              <h1>APARTMENT 10</h1>
              <p className={styles.subtitle}>과연 모두가 AI의 추천에 만족할까요?</p>
              <div className={styles.copy}>
                <p>열 명의 이웃과 함께 제품과 서비스를 탐색하며 AI 추천 결과를 확인해 보세요.</p>
                <p>추천·비추천 투표로 브루클린 이웃들과 다른 유저들의 선택을 도와주세요.</p>
              </div>
              <p className={styles.guide}>불이 켜진 창문을 눌러 이웃을 만나보세요.</p>
          </header>
          <div className={styles.hotspots}>
            {floorWindows.map((floorWindow) => <FloorHotspot key={floorWindow.floor} windowData={floorWindow} />)}
          </div>
        </div>
        <p className={styles.streetNote}>Apartment 10 · Brooklyn, NY</p>
      </section>
      <nav className={styles.floorNavigation} aria-label="층 이동">
        <button type="button" aria-label="한 층 위로 이동" onClick={() => moveOneFloor(-1)}>
          <Image src="/assets/building/elevator-up.png" alt="" width={1254} height={1254} unoptimized />
        </button>
        <button type="button" aria-label="한 층 아래로 이동" onClick={() => moveOneFloor(1)}>
          <Image src="/assets/building/elevator-down.png" alt="" width={1254} height={1254} unoptimized />
        </button>
      </nav>
    </main>
  );
}
