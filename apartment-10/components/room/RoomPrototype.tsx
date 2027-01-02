"use client";

import Image from "next/image";
import Link from "next/link";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import type { RoomConfig } from "@/lib/shared/types";
import {
  readSavedRecommendations,
  toggleSavedRecommendation,
  writeSavedRecommendations,
  type SavedRecommendation,
} from "@/lib/shared/collection";
import { readFloorExploration, writeFloorExploration, type FloorExploration } from "@/lib/shared/exploration";
import type { Recommendation, RecommendationFixture, RoomItem, VoteSummary, VoteType } from "@/lib/shared/types";
import type { VoteComparisonLoadState } from "@/lib/shared/voteComparison";
import { isAllowedExternalUrl } from "@/lib/shared/safeUrl";
import { itemRoute } from "@/lib/shared/itemRoute";
import { CollectionPanel } from "./CollectionPanel";
import { DialoguePortrait } from "./DialoguePortrait";
import { DraggableCharacter } from "./DraggableCharacter";
import { ExplorationClearPanel } from "./ExplorationClearPanel";
import { Hotspot } from "./Hotspot";
import { RecommendationEvidence } from "./RecommendationEvidence";
import { RecommendationHud } from "./RecommendationHud";
import { AdditionalQuestionHud } from "./AdditionalQuestionHud";
import styles from "./RoomPrototype.module.css";

type RoomPrototypeProps = {
  room: RoomConfig;
  recommendations: RecommendationFixture[];
  cumulativeVotesEnabled: boolean;
  initialItemId?: string;
};

type PendingVote = {
  recommendationId: string;
  buttonVoteType: VoteType;
};

export function RoomPrototype({ room, recommendations, cumulativeVotesEnabled, initialItemId }: RoomPrototypeProps) {
  const router = useRouter();
  const ROOM_ITEM_IDS = useMemo(() => room.items.map((item) => item.id), [room.items]);
  const [welcomeVisible, setWelcomeVisible] = useState(!initialItemId);
  const [selectedItem, setSelectedItem] = useState<RoomItem | null>(() => room.items.find((item) => item.id === initialItemId) ?? null);
  const [discoveredIds, setDiscoveredIds] = useState<string[]>([]);
  const [savedRecommendations, setSavedRecommendations] = useState<SavedRecommendation[]>([]);
  const [collectionOpen, setCollectionOpen] = useState(false);
  const [evidenceOpen, setEvidenceOpen] = useState(false);
  const [clearOpen, setClearOpen] = useState(false);
  const [questionOpen, setQuestionOpen] = useState(false);
  const [questionInput, setQuestionInput] = useState("");
  const [votes, setVotes] = useState<Record<string, VoteSummary>>({});
  const [voteLoadState, setVoteLoadState] = useState<VoteComparisonLoadState>("idle");
  const [voteRefreshKey, setVoteRefreshKey] = useState(0);
  const [voteStatus, setVoteStatus] = useState("");
  const [voteBusy, setVoteBusy] = useState(false);
  const [pendingVote, setPendingVote] = useState<PendingVote | null>(null);
  const [storageMessage, setStorageMessage] = useState("");
  const closeButtonRef = useRef<HTMLButtonElement>(null);
  const roomSceneRef = useRef<HTMLDivElement>(null);
  const evidenceButtonRef = useRef<HTMLButtonElement>(null);
  const evidenceCloseButtonRef = useRef<HTMLButtonElement>(null);
  const clearCloseButtonRef = useRef<HTMLButtonElement>(null);
  const questionCloseButtonRef = useRef<HTMLButtonElement>(null);
  const lastItemTriggerRef = useRef<HTMLElement | null>(null);
  const explorationRef = useRef<FloorExploration>({ discoveredIds: [], completed: false });
  const explorationLoadedRef = useRef(false);
  const clearPendingRef = useRef(false);
  const evidenceReturnRef = useRef(false);
  const voteRequestVersionRef = useRef(0);
  const voteMutationVersionRef = useRef(0);

  const handleCloseHud = useCallback(() => {
    voteRequestVersionRef.current += 1;
    setVoteBusy(false);
    setPendingVote(null);
    setVoteLoadState("idle");
    setSelectedItem(null);
    setEvidenceOpen(false);
    if (window.location.pathname !== `/floor/${room.floor}`) {
      window.history.pushState(null, "", `/floor/${room.floor}`);
    }
    if (clearPendingRef.current) {
      clearPendingRef.current = false;
      setClearOpen(true);
    } else {
      window.setTimeout(() => lastItemTriggerRef.current?.focus(), 0);
    }
  }, [room.floor]);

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
        const progress = readFloorExploration(room.floor, ROOM_ITEM_IDS);
        explorationRef.current = progress;
        explorationLoadedRef.current = true;
        setDiscoveredIds(progress.discoveredIds);
      }
    }, 0);
    return () => {
      window.clearTimeout(restoreTimer);
    };
  }, [ROOM_ITEM_IDS, room.floor]);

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
    if (!selectedItem && !collectionOpen && !clearOpen && !questionOpen) return;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => { document.body.style.overflow = previousOverflow; };
  }, [selectedItem, collectionOpen, clearOpen, questionOpen]);

  const handleSelectItem = useCallback((item: RoomItem, historyMode: "push" | "replace" | "none" = "push") => {
    voteRequestVersionRef.current += 1;
    setVoteBusy(false);
    setPendingVote(null);
    if (!explorationLoadedRef.current) {
      explorationRef.current = readFloorExploration(room.floor, ROOM_ITEM_IDS);
      explorationLoadedRef.current = true;
    }
    const current = explorationRef.current;
    const nextIds = current.discoveredIds.includes(item.id) ? current.discoveredIds : [...current.discoveredIds, item.id];
    const firstCompletion = !current.completed && nextIds.length === ROOM_ITEM_IDS.length;
    const nextProgress = { discoveredIds: nextIds, completed: current.completed || firstCompletion };
    explorationRef.current = nextProgress;
    setDiscoveredIds(nextIds);
    if (!writeFloorExploration(room.floor, nextProgress)) {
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
    const path = itemRoute(room.floor, item.id);
    if (historyMode !== "none" && window.location.pathname !== path) {
      if (historyMode === "replace") window.history.replaceState(null, "", path);
      else window.history.pushState(null, "", path);
    }
  }, [ROOM_ITEM_IDS, room.floor]);

  useEffect(() => {
    const syncFromHistory = () => {
      const base = `/floor/${room.floor}`;
      let itemId: string | null = null;
      if (window.location.pathname.startsWith(`${base}/`)) {
        try {
          itemId = decodeURIComponent(window.location.pathname.slice(base.length + 1));
        } catch {
          itemId = null;
        }
      }
      const item = room.items.find((candidate) => candidate.id === itemId);
      if (item) handleSelectItem(item, "none");
      else {
        voteRequestVersionRef.current += 1;
        setVoteBusy(false);
        setVoteLoadState("idle");
        setSelectedItem(null);
        setEvidenceOpen(false);
      }
    };
    window.addEventListener("popstate", syncFromHistory);
    return () => window.removeEventListener("popstate", syncFromHistory);
  }, [handleSelectItem, room.floor, room.items]);

  const handleWelcomeContinue = () => setWelcomeVisible(false);

  const handleToggleSave = (recommendation: Recommendation) => {
    if (!selectedItem) return;
    const next = toggleSavedRecommendation(
      savedRecommendations,
      recommendation,
      selectedItem.id,
      selectedItem.label,
      room.floor,
    );
    setSavedRecommendations(next);
    setStorageMessage(writeSavedRecommendations(next) ? "보관함에 반영했어." : "브라우저 저장소를 사용할 수 없어. 잠시만 기억해 줘.");
  };

  const handleDeleteSaved = (recommendationId: string) => {
    const next = savedRecommendations.filter((item) => item.id !== recommendationId);
    setSavedRecommendations(next);
    writeSavedRecommendations(next);
  };

  const handleReviewSaved = (savedItem: SavedRecommendation) => {
    if (savedItem.floor !== room.floor) {
      router.push(itemRoute(savedItem.floor, savedItem.itemId));
      return;
    }
    const item = room.items.find((roomItem) => roomItem.id === savedItem.itemId);
    if (!item) return;
    setCollectionOpen(false);
    handleSelectItem(item);
  };

  useEffect(() => {
    const itemId = new URLSearchParams(window.location.search).get("itemId");
    if (!itemId) return;
    const item = room.items.find((roomItem) => roomItem.id === itemId);
    if (!item) return;
    window.history.replaceState(null, "", itemRoute(room.floor, item.id));
    const timer = window.setTimeout(() => handleSelectItem(item, "none"), 0);
    return () => window.clearTimeout(timer);
  }, [handleSelectItem, room.floor, room.items]);

  const selectedFixture = selectedItem ? recommendations.find((fixture) => fixture.itemId === selectedItem.id) : undefined;

  const handleOpenQuestion = useCallback(() => {
    voteRequestVersionRef.current += 1;
    setVoteBusy(false);
    setWelcomeVisible(false);
    setSelectedItem(null);
    setEvidenceOpen(false);
    if (window.location.pathname !== `/floor/${room.floor}`) {
      window.history.pushState(null, "", `/floor/${room.floor}`);
    }
    setQuestionOpen(true);
  }, [room.floor]);

  const handleCloseQuestion = useCallback(() => {
    setQuestionOpen(false);
    window.setTimeout(() => roomSceneRef.current?.querySelector<HTMLButtonElement>("button[class*='characterDragHandle']")?.focus(), 0);
  }, []);

  const handleQuestionSearch = useCallback(() => {
    const query = questionInput.trim();
    const searchUrl = `https://www.genrank.com/ko-kr/search?q=${encodeURIComponent(query)}`;
    if (query && isAllowedExternalUrl(searchUrl, "genrank")) window.open(searchUrl, "_blank", "noopener,noreferrer");
  }, [questionInput]);

  useEffect(() => {
    const requestVersion = ++voteRequestVersionRef.current;
    const mutationVersion = voteMutationVersionRef.current;
    if (!selectedFixture) return;
    const controller = new AbortController();
    const loadingTimer = window.setTimeout(() => setVoteLoadState("loading"), 0);
    const entityIds = selectedFixture.recommendations.map((recommendation) => recommendation.id.split(":").slice(2).join(":"));
    const params = new URLSearchParams({ floor: String(room.floor), itemId: selectedFixture.itemId, questionSlug: selectedFixture.questionSlug, weekStart: selectedFixture.measuredAt, entityIds: entityIds.join(",") });
    fetch(`/api/votes?${params}`, { signal: controller.signal })
      .then(async (result) => {
        const body = await result.json() as { summaries?: Record<string, VoteSummary>; error?: string };
        if (!result.ok) throw new Error(body.error ?? "투표 정보를 불러오지 못했습니다.");
        const next: Record<string, VoteSummary> = {};
        for (const recommendation of selectedFixture.recommendations) {
          const entityId = recommendation.id.split(":").slice(2).join(":");
          next[recommendation.id] = body.summaries?.[entityId] ?? { up: 0, down: 0, viewerVote: null };
        }
        if (requestVersion !== voteRequestVersionRef.current || mutationVersion !== voteMutationVersionRef.current) return;
        setVotes(next);
        setVoteLoadState("success");
        setVoteStatus("");
      })
      .catch((error: unknown) => {
        if (requestVersion === voteRequestVersionRef.current && !(error instanceof DOMException && error.name === "AbortError")) {
          setVoteLoadState("error");
          setVoteStatus(error instanceof Error ? error.message : "투표 정보를 불러오지 못했습니다.");
        }
      });
    return () => {
      window.clearTimeout(loadingTimer);
      controller.abort();
      voteRequestVersionRef.current += 1;
    };
  }, [room.floor, selectedFixture, voteRefreshKey]);

  const handleVote = useCallback(async (recommendation: Recommendation, voteType: VoteType | null) => {
    if (!selectedFixture || voteBusy) return;
    const buttonVoteType = voteType ?? votes[recommendation.id]?.viewerVote;
    if (!buttonVoteType) return;
    const requestVersion = voteRequestVersionRef.current;
    const mutationVersion = ++voteMutationVersionRef.current;
    setVoteBusy(true);
    setPendingVote({ recommendationId: recommendation.id, buttonVoteType });
    try {
      const entityId = recommendation.id.split(":").slice(2).join(":");
      const result = await fetch("/api/votes", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ floor: room.floor, itemId: selectedFixture.itemId, questionSlug: selectedFixture.questionSlug, entityId, weekStart: selectedFixture.measuredAt, voteType }) });
      const body = await result.json() as { summary?: VoteSummary; error?: string };
      if (!result.ok || !body.summary) throw new Error(body.error ?? "투표를 저장하지 못했습니다.");
      if (requestVersion !== voteRequestVersionRef.current || mutationVersion !== voteMutationVersionRef.current) return;
      setVotes((current) => ({ ...current, [recommendation.id]: body.summary! }));
      if (voteLoadState !== "success") {
        setVoteLoadState("loading");
        setVoteRefreshKey((current) => current + 1);
      }
      setVoteStatus("");
    } catch (error) {
      if (requestVersion === voteRequestVersionRef.current) {
        setVoteStatus(error instanceof Error ? error.message : "투표를 저장하지 못했습니다.");
        if (voteLoadState !== "success") {
          setVoteLoadState("loading");
          setVoteRefreshKey((current) => current + 1);
        }
      }
    } finally {
      if (requestVersion === voteRequestVersionRef.current) {
        setVoteBusy(false);
        setPendingVote(null);
      }
    }
  }, [room.floor, selectedFixture, voteBusy, voteLoadState, votes]);

  useEffect(() => {
    if (!questionOpen) return;
    const timer = window.setTimeout(() => questionCloseButtonRef.current?.focus(), 0);
    const handleKeyDown = (event: KeyboardEvent) => { if (event.key === "Escape") handleCloseQuestion(); };
    window.addEventListener("keydown", handleKeyDown);
    return () => { window.clearTimeout(timer); window.removeEventListener("keydown", handleKeyDown); };
  }, [questionOpen, handleCloseQuestion]);

  return (
    <main className={styles.page}>
      <header className={styles.siteHeader}>
        <Link className={styles.brand} href="/?return=room" scroll={false} aria-label="아파트로 돌아가기">← <span>Apartment 10</span></Link>
        <h1 className={styles.floorTitle}>{room.floor}F · {room.residentCode}</h1>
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

      <section className={styles.roomShell} aria-label={`${room.floor}층 ${room.residentName}의 방`}>
        <div className={styles.roomStage} onClick={() => { if (welcomeVisible) setWelcomeVisible(false); }}>
          <div className={styles.roomScene} ref={roomSceneRef}>
            <Image className={styles.roomBackground} src={room.backgroundPath} alt={`${room.floor}층 ${room.residentName}의 픽셀 아트 방`} fill priority unoptimized sizes="100vw" />
            <div className={styles.hotspotLayer} aria-label="방 안의 소품">
              {room.items.map((item) => (
                <Hotspot key={item.id} item={item} discovered={discoveredIds.includes(item.id)} onSelect={handleSelectItem} />
              ))}
            </div>
            <DraggableCharacter
              floor={room.floor}
              name={room.residentName}
              src={room.characterPath}
              placement={room.characterPlacement}
              sceneRef={roomSceneRef}
              onStorageError={() => setStorageMessage("브라우저 저장소를 사용할 수 없어 캐릭터 위치를 유지하지 못해.")}
              showBubble={!welcomeVisible && !selectedItem && !collectionOpen && !clearOpen && !questionOpen}
              onDoubleClick={handleOpenQuestion}
            />
          </div>
        </div>
        <div className={styles.mobileItems} aria-label={`${room.floor}층 소품 바로 선택`}>
          {room.items.map((item) => (
            <button key={item.id} className={styles.mobileItemButton} type="button" onClick={() => handleSelectItem(item)} aria-label={`${item.label} 소품 열기`}>
              <Image src={item.assetPath} alt="" width={28} height={28} unoptimized />
              <span>{item.label}</span>
            </button>
          ))}
        </div>
      </section>

      <footer className={styles.pageFooter}>
          <span>빛나는 소품을 눌러 {room.residentName}의 탐색 노트를 열어 보세요.</span>
        <span>GenRank 원본 응답 기반 자체 집계 · 공식 종합 순위 아님</span>
        {storageMessage && <span role="status">{storageMessage}</span>}
      </footer>

      {welcomeVisible && !selectedItem && !collectionOpen && !clearOpen && (
        <div
          className={styles.welcomeHud}
          role="button"
          tabIndex={0}
          aria-label="이선의 인사를 닫고 방 탐색 시작"
          aria-live="polite"
          onClick={handleWelcomeContinue}
          onKeyDown={(event) => {
            if (event.key === "Enter" || event.key === " ") handleWelcomeContinue();
          }}
        >
          <span className={styles.nameplate}>{room.residentName}</span>
          <p>{room.welcomeDialogue}</p>
          <div className={styles.portraitAnchor} aria-hidden="true">
            <DialoguePortrait src={room.portraitPath} />
          </div>
        </div>
      )}

      {selectedItem && selectedFixture && !evidenceOpen && (
        <RecommendationHud
          cumulativeVotesEnabled={cumulativeVotesEnabled}
          item={selectedItem}
          residentName={room.residentName}
          portraitPath={room.portraitPath}
          fixture={selectedFixture}
          saved={savedRecommendations}
          closeButtonRef={closeButtonRef}
          evidenceButtonRef={evidenceButtonRef}
          onClose={handleCloseHud}
          onShowEvidence={() => setEvidenceOpen(true)}
          onToggleSave={handleToggleSave}
          votes={votes}
          voteLoadState={voteLoadState}
          pendingVote={pendingVote}
          onVote={handleVote}
          voteBusy={voteBusy}
          voteStatus={voteStatus}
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
        <ExplorationClearPanel floor={room.floor} residentName={room.residentName} itemCount={room.items.length} closeButtonRef={clearCloseButtonRef} onClose={handleCloseClear} />
      )}
      {questionOpen && (
        <AdditionalQuestionHud
          portraitPath={room.portraitPath}
          residentName={room.residentName}
          input={questionInput}
          closeButtonRef={questionCloseButtonRef}
          onInput={setQuestionInput}
          onClose={handleCloseQuestion}
          onSearch={handleQuestionSearch}
        />
      )}
    </main>
  );
}
