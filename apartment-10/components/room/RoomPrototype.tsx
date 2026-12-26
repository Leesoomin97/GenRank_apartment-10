"use client";

import Image from "next/image";
import { useEffect, useRef, useState } from "react";
import { getRecommendationFixture } from "@/data/room-06-recommendations";
import { room06 } from "@/data/rooms";
import {
  readSavedRecommendations,
  toggleSavedRecommendation,
  writeSavedRecommendations,
  type SavedRecommendation,
} from "@/lib/shared/collection";
import type { Recommendation, RoomItem } from "@/lib/shared/types";
import { CollectionPanel } from "./CollectionPanel";
import { Hotspot } from "./Hotspot";
import { RecommendationHud } from "./RecommendationHud";
import styles from "./RoomPrototype.module.css";

const WELCOME_DURATION_MS = 2800;

export function RoomPrototype() {
  const [characterVisible, setCharacterVisible] = useState(true);
  const [selectedItem, setSelectedItem] = useState<RoomItem | null>(null);
  const [discoveredIds, setDiscoveredIds] = useState<string[]>([]);
  const [savedRecommendations, setSavedRecommendations] = useState<SavedRecommendation[]>([]);
  const [collectionOpen, setCollectionOpen] = useState(false);
  const [storageMessage, setStorageMessage] = useState("");
  const closeButtonRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    const restoreTimer = window.setTimeout(() => setSavedRecommendations(readSavedRecommendations()), 0);
    const timer = window.setTimeout(() => setCharacterVisible(false), WELCOME_DURATION_MS);
    return () => {
      window.clearTimeout(restoreTimer);
      window.clearTimeout(timer);
    };
  }, []);

  useEffect(() => {
    if (!selectedItem) return;

    document.body.style.overflow = "hidden";
    const timer = window.setTimeout(() => closeButtonRef.current?.focus(), 0);
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") setSelectedItem(null);
    };
    window.addEventListener("keydown", handleKeyDown);

    return () => {
      window.clearTimeout(timer);
      window.removeEventListener("keydown", handleKeyDown);
      document.body.style.overflow = "";
    };
  }, [selectedItem]);

  useEffect(() => {
    if (!collectionOpen) return;
    document.body.style.overflow = "hidden";
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") setCollectionOpen(false);
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => {
      window.removeEventListener("keydown", handleKeyDown);
      document.body.style.overflow = "";
    };
  }, [collectionOpen]);

  const handleSelectItem = (item: RoomItem) => {
    setDiscoveredIds((current) => (current.includes(item.id) ? current : [...current, item.id]));
    setCharacterVisible(true);
    setSelectedItem(item);
  };

  const handleCloseHud = () => {
    setSelectedItem(null);
    setCharacterVisible(false);
  };

  const handleToggleSave = (recommendation: Recommendation) => {
    if (!selectedItem) return;
    const next = toggleSavedRecommendation(
      savedRecommendations,
      recommendation,
      selectedItem.id,
      selectedItem.label,
      room06.floor,
    );
    setSavedRecommendations(next);
    setStorageMessage(writeSavedRecommendations(next) ? "보관함에 반영했어." : "브라우저 저장소를 사용할 수 없어. 잠시만 기억해 줘.");
  };

  const handleDeleteSaved = (recommendationId: string) => {
    const next = savedRecommendations.filter((item) => item.id !== recommendationId);
    setSavedRecommendations(next);
    writeSavedRecommendations(next);
  };

  const handleReviewSaved = (itemId: string) => {
    const item = room06.items.find((roomItem) => roomItem.id === itemId);
    if (!item) return;
    setCollectionOpen(false);
    handleSelectItem(item);
  };

  const selectedFixture = selectedItem ? getRecommendationFixture(selectedItem.id) : undefined;

  return (
    <main className={styles.page}>
      <header className={styles.siteHeader}>
        <div>
          <p className={styles.brand}>APARTMENT 10</p>
          <p className={styles.subtitle}>브루클린 아파트로 당신을 초대합니다.</p>
        </div>
        <div className={styles.headerStatus} aria-live="polite">
          <span className={styles.liveDot} />
          <span>6F LOCAL PROTOTYPE</span>
          <button
            className={styles.collectionButton}
            type="button"
            onClick={() => setCollectionOpen(true)}
            aria-haspopup="dialog"
            aria-expanded={collectionOpen}
          >
            보관함 <span className={styles.collectionCount}>{savedRecommendations.length}</span>
          </button>
        </div>
      </header>

      <section className={styles.roomShell} aria-label="6층 이선의 방">
        <div className={styles.roomHeader}>
          <div>
            <p className={styles.floorLabel}>FLOOR 06 / ETHAN&apos;S ROOM</p>
            <h1>이선의 작업실</h1>
          </div>
          <p className={styles.roomHint}>빛나는 소품을 골라 추천 기록을 확인해 봐.</p>
        </div>

        <div className={styles.roomStage}>
          <Image className={styles.roomBackground} src={room06.backgroundPath} alt="이선의 작업실 임시 배경" fill priority sizes="(max-width: 700px) 100vw, 80vw" />
          <div className={styles.hotspotLayer} aria-label="방 안의 소품">
            {room06.items.map((item) => (
              <Hotspot key={item.id} item={item} discovered={discoveredIds.includes(item.id)} onSelect={handleSelectItem} />
            ))}
          </div>
          <div className={`${styles.characterLayer} ${characterVisible ? styles.characterVisible : styles.characterHidden}`} aria-hidden="true">
            <Image src={room06.characterPath} alt="" fill sizes="(max-width: 700px) 45vw, 25vw" />
          </div>
          <div className={styles.roomCaption}>
            <span className={styles.captionName}>이선</span>
            <span>AI 개발자 · 29</span>
          </div>
          {!selectedItem && (
            <div className={styles.welcomeBubble} aria-live="polite">
              <span className={styles.bubbleName}>이선</span>
              {characterVisible ? room06.welcomeDialogue : "소품을 클릭하면 내 추천 탐색 노트를 보여줄게."}
            </div>
          )}
        </div>
      </section>

      <footer className={styles.pageFooter}>
        <span>아이템을 클릭하면 캐릭터가 다시 나타납니다.</span>
        <span className={styles.fixtureFooter} id="fixture-data">추천 데이터는 검토용 가상 fixture입니다.</span>
        {storageMessage && <span role="status">{storageMessage}</span>}
      </footer>

      {selectedItem && selectedFixture && (
        <RecommendationHud
          item={selectedItem}
          fixture={selectedFixture}
          saved={savedRecommendations}
          closeButtonRef={closeButtonRef}
          onClose={handleCloseHud}
          onToggleSave={handleToggleSave}
        />
      )}
      {collectionOpen && (
        <CollectionPanel
          items={savedRecommendations}
          onClose={() => setCollectionOpen(false)}
          onReview={handleReviewSaved}
          onDelete={handleDeleteSaved}
        />
      )}
    </main>
  );
}
