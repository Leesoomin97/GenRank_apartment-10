"use client";

import type { RefObject } from "react";
import type { RecommendationFixture, RoomItem } from "@/lib/shared/types";
import type { SavedRecommendation } from "@/lib/shared/collection";
import styles from "./RoomPrototype.module.css";

type RecommendationHudProps = {
  item: RoomItem;
  fixture: RecommendationFixture;
  saved: SavedRecommendation[];
  closeButtonRef: RefObject<HTMLButtonElement | null>;
  onClose: () => void;
  onToggleSave: (recommendation: RecommendationFixture["recommendations"][number]) => void;
};

export function RecommendationHud({
  item,
  fixture,
  saved,
  closeButtonRef,
  onClose,
  onToggleSave,
}: RecommendationHudProps) {
  return (
    <div className={styles.hudBackdrop} role="presentation" onMouseDown={(event) => event.target === event.currentTarget && onClose()}>
      <section className={styles.hud} role="dialog" aria-modal="true" aria-labelledby="recommendation-title">
        <div className={styles.hudCharacter} aria-hidden="true">
          <span className={styles.hudPortrait}>E</span>
          <span className={styles.hudName}>이선</span>
        </div>
        <div className={styles.hudBody}>
          <div className={styles.hudTopline}>
            <span className={styles.hudKicker}>ROOM 06 · ITEM LOG</span>
            <button ref={closeButtonRef} className={styles.closeButton} type="button" onClick={onClose} aria-label="추천창 닫기">
              닫기 ×
            </button>
          </div>
          <p className={styles.dialogue}>
            {item.dialogue} <span className={styles.dialogueCursor}>▮</span>
          </p>
          <div className={styles.recommendationHeader}>
            <div>
              <p className={styles.eyebrow}>이 아이템의 탐색 노트</p>
              <h2 id="recommendation-title">{item.label}</h2>
            </div>
            <span className={styles.fixtureBadge}>가상 데이터</span>
          </div>
          <div className={styles.metaGrid}>
            <span>질문: {fixture.question}</span>
            <span>{fixture.region} · 측정 주차 {fixture.measuredAt}</span>
          </div>
          <div className={styles.rankings}>
            {fixture.recommendations.map((recommendation) => {
              const isSaved = saved.some((savedItem) => savedItem.id === recommendation.id);
              return (
                <article className={`${styles.rankCard} ${isSaved ? styles.rankSaved : ""}`} key={recommendation.id}>
                  <span className={styles.rankNumber}>{recommendation.rank}</span>
                  <div className={styles.rankInfo}>
                    <strong>{recommendation.name}</strong>
                    <span>{recommendation.kind} · {recommendation.note}</span>
                  </div>
                  <button className={styles.saveButton} type="button" onClick={() => onToggleSave(recommendation)} aria-pressed={isSaved}>
                    {isSaved ? "저장됨" : "저장"}
                  </button>
                </article>
              );
            })}
          </div>
          <div className={styles.hudFooter}>
            <span>{fixture.sourceLabel}</span>
            <a href={fixture.detailUrl}>상세 근거는 추후 연결</a>
          </div>
        </div>
      </section>
    </div>
  );
}
