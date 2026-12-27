"use client";

import Image from "next/image";
import { useCallback, useEffect, useRef, useState } from "react";
import { room06 } from "@/data/rooms";
import {
  readSavedRecommendations,
  toggleSavedRecommendation,
  writeSavedRecommendations,
  type SavedRecommendation,
} from "@/lib/shared/collection";
import { readFloorExploration, writeFloorExploration, type FloorExploration } from "@/lib/shared/exploration";
import type { Recommendation, RecommendationFixture, RoomItem } from "@/lib/shared/types";
import { CollectionPanel } from "./CollectionPanel";
import { DialoguePortrait } from "./DialoguePortrait";
import { DraggableCharacter } from "./DraggableCharacter";
import { ExplorationClearPanel } from "./ExplorationClearPanel";
import { Hotspot } from "./Hotspot";
import { RecommendationEvidence } from "./RecommendationEvidence";
import { RecommendationHud } from "./RecommendationHud";
import styles from "./RoomPrototype.module.css";

const WELCOME_DURATION_MS = 2800;
const ROOM_ITEM_IDS = room06.items.map((item) => item.id);

type RoomPrototypeProps = {
  recommendations: RecommendationFixture[];
};

export function RoomPrototype({ recommendations }: RoomPrototypeProps) {
  const [welcomeVisible, setWelcomeVisible] = useState(true);
  const [selectedItem, setSelectedItem] = useState<RoomItem | null>(null);
  const [discoveredIds, setDiscoveredIds] = useState<string[]>([]);
  const [savedRecommendations, setSavedRecommendations] = useState<SavedRecommendation[]>([]);
  const [collectionOpen, setCollectionOpen] = useState(false);
  const [evidenceOpen, setEvidenceOpen] = useState(false);
  const [clearOpen, setClearOpen] = useState(false);
  const [storageMessage, setStorageMessage] = useState("");
  const closeButtonRef = useRef<HTMLButtonElement>(null);
  const roomSceneRef = useRef<HTMLDivElement>(null);
  const evidenceButtonRef = useRef<HTMLButtonElement>(null);
  const evidenceCloseButtonRef = useRef<HTMLButtonElement>(null);
  const clearCloseButtonRef = useRef<HTMLButtonElement>(null);
  const lastItemTriggerRef = useRef<HTMLElement | null>(null);
  const explorationRef = useRef<FloorExploration>({ discoveredIds: [], completed: false });
  const explorationLoadedRef = useRef(false);
  const clearPendingRef = useRef(false);
  const evidenceReturnRef = useRef(false);

  const handleCloseHud = useCallback(() => {
    setSelectedItem(null);
    setEvidenceOpen(false);
    if (clearPendingRef.current) {
      clearPendingRef.current = false;
      setClearOpen(true);
    } else {
      window.setTimeout(() => lastItemTriggerRef.current?.focus(), 0);
    }
  }, []);

  const handleCloseEvidence = useCallback(() => {
    evidenceReturnRef.current = true;
    setEvidenceOpen(false);
  }, []);

  const handleCloseClear = useCallback(() => {
    setClearOpen(false);
    window.setTimeout(() => lastItemTriggerRef.current?.focus(), 0);
  }, []);

  useEffect(() => {
    const restoreTimer = window.setTimeout(() => {
      setSavedRecommendations(readSavedRecommendations());
      if (!explorationLoadedRef.current) {
        const progress = readFloorExploration(room06.floor, ROOM_ITEM_IDS);
        explorationRef.current = progress;
        explorationLoadedRef.current = true;
        setDiscoveredIds(progress.discoveredIds);
      }
    }, 0);
    const timer = window.setTimeout(() => setWelcomeVisible(false), WELCOME_DURATION_MS);
    return () => {
      window.clearTimeout(restoreTimer);
      window.clearTimeout(timer);
    };
  }, []);

  useEffect(() => {
    if (!selectedItem) return;
    const timer = window.setTimeout(() => {
      if (evidenceOpen) evidenceCloseButtonRef.current?.focus();
      else if (evidenceReturnRef.current) {
        evidenceReturnRef.current = false;
        evidenceButtonRef.current?.focus();
      } else closeButtonRef.current?.focus();
    }, 0);
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        if (evidenceOpen) handleCloseEvidence();
        else handleCloseHud();
      }
    };
    window.addEventListener("keydown", handleKeyDown);

    return () => {
      window.clearTimeout(timer);
      window.removeEventListener("keydown", handleKeyDown);
    };
  }, [selectedItem, evidenceOpen, handleCloseEvidence, handleCloseHud]);

  useEffect(() => {
    if (!collectionOpen) return;
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") setCollectionOpen(false);
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => {
      window.removeEventListener("keydown", handleKeyDown);
    };
  }, [collectionOpen]);

  useEffect(() => {
    if (!clearOpen) return;
    const timer = window.setTimeout(() => clearCloseButtonRef.current?.focus(), 0);
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") handleCloseClear();
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => {
      window.clearTimeout(timer);
      window.removeEventListener("keydown", handleKeyDown);
    };
  }, [clearOpen, handleCloseClear]);

  useEffect(() => {
    if (!selectedItem && !collectionOpen && !clearOpen) return;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => { document.body.style.overflow = previousOverflow; };
  }, [selectedItem, collectionOpen, clearOpen]);

  const handleSelectItem = (item: RoomItem) => {
    if (!explorationLoadedRef.current) {
      explorationRef.current = readFloorExploration(room06.floor, ROOM_ITEM_IDS);
      explorationLoadedRef.current = true;
    }
    const current = explorationRef.current;
    const nextIds = current.discoveredIds.includes(item.id) ? current.discoveredIds : [...current.discoveredIds, item.id];
    const firstCompletion = !current.completed && nextIds.length === ROOM_ITEM_IDS.length;
    const nextProgress = { discoveredIds: nextIds, completed: current.completed || firstCompletion };
    explorationRef.current = nextProgress;
    setDiscoveredIds(nextIds);
    if (!writeFloorExploration(room06.floor, nextProgress)) {
      setStorageMessage("브라우저 저장소를 사용할 수 없어 탐방 기록을 이 기기에서 유지하지 못해.");
    }
    if (firstCompletion) clearPendingRef.current = true;
    const activeElement = document.activeElement;
    lastItemTriggerRef.current = activeElement instanceof HTMLElement && activeElement.getAttribute("aria-label") === `${item.label} 소품 열기`
      ? activeElement
      : [...document.querySelectorAll<HTMLButtonElement>("button[aria-label]")].find((button) => button.getAttribute("aria-label") === `${item.label} 소품 열기`) ?? null;
    setWelcomeVisible(false);
    setEvidenceOpen(false);
    setSelectedItem(item);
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

  const selectedFixture = selectedItem ? recommendations.find((fixture) => fixture.itemId === selectedItem.id) : undefined;

  return (
    <main className={styles.page}>
      <header className={styles.siteHeader}>
        <div className={styles.brand}>← <span>Apartment 10</span></div>
        <h1 className={styles.floorTitle}>6F · ETHAN</h1>
        <div className={styles.headerStatus}>
          <button
            className={styles.collectionButton}
            type="button"
            onClick={() => setCollectionOpen(true)}
            aria-haspopup="dialog"
            aria-expanded={collectionOpen}
          >
            내 취향 <span className={styles.collectionCount}>{savedRecommendations.length}</span>
          </button>
        </div>
      </header>

      <section className={styles.roomShell} aria-label="6층 이선의 방">
        <div className={styles.roomStage}>
          <div className={styles.roomScene} ref={roomSceneRef}>
            <Image className={styles.roomBackground} src={room06.backgroundPath} alt="브루클린 야경이 보이는 이선의 픽셀 아트 작업실" fill priority unoptimized sizes="100vw" />
            <div className={styles.hotspotLayer} aria-label="방 안의 소품">
              {room06.items.map((item) => (
                <Hotspot key={item.id} item={item} discovered={discoveredIds.includes(item.id)} onSelect={handleSelectItem} />
              ))}
            </div>
            <DraggableCharacter
              floor={room06.floor}
              name="이선"
              src={room06.characterPath}
              placement={room06.characterPlacement}
              sceneRef={roomSceneRef}
              onStorageError={() => setStorageMessage("브라우저 저장소를 사용할 수 없어 캐릭터 위치를 유지하지 못해.")}
            />
          </div>
        </div>
        <div className={styles.mobileItems} aria-label="6층 소품 바로 선택">
          {room06.items.map((item) => (
            <button key={item.id} className={styles.mobileItemButton} type="button" onClick={() => handleSelectItem(item)} aria-label={`${item.label} 소품 열기`}>
              <Image src={item.assetPath} alt="" width={28} height={28} unoptimized />
              <span>{item.label}</span>
            </button>
          ))}
        </div>
      </section>

      <footer className={styles.pageFooter}>
        <span>빛나는 소품을 눌러 이선의 탐색 노트를 열어 보세요.</span>
        <span>GenRank 원본 응답 기반 자체 집계 · 공식 종합 순위 아님</span>
        {storageMessage && <span role="status">{storageMessage}</span>}
      </footer>

      {welcomeVisible && !selectedItem && !collectionOpen && !clearOpen && (
        <div className={styles.welcomeHud} aria-live="polite">
          <span className={styles.nameplate}>이선</span>
          <p>{room06.welcomeDialogue}</p>
          <div className={styles.portraitAnchor} aria-hidden="true">
            <DialoguePortrait src={room06.portraitPath} />
          </div>
        </div>
      )}

      {selectedItem && selectedFixture && !evidenceOpen && (
        <RecommendationHud
          item={selectedItem}
          portraitPath={room06.portraitPath}
          fixture={selectedFixture}
          saved={savedRecommendations}
          closeButtonRef={closeButtonRef}
          evidenceButtonRef={evidenceButtonRef}
          onClose={handleCloseHud}
          onShowEvidence={() => setEvidenceOpen(true)}
          onToggleSave={handleToggleSave}
        />
      )}
      {selectedItem && selectedFixture && evidenceOpen && (
        <RecommendationEvidence fixture={selectedFixture} closeButtonRef={evidenceCloseButtonRef} onClose={handleCloseEvidence} />
      )}
      {collectionOpen && (
        <CollectionPanel
          items={savedRecommendations}
          onClose={() => setCollectionOpen(false)}
          onReview={handleReviewSaved}
          onDelete={handleDeleteSaved}
        />
      )}
      {clearOpen && (
        <ExplorationClearPanel floor={room06.floor} residentName="이선" itemCount={room06.items.length} closeButtonRef={clearCloseButtonRef} onClose={handleCloseClear} />
      )}
    </main>
  );
}
