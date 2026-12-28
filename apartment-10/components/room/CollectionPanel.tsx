"use client";

import type { SavedRecommendation } from "@/lib/shared/collection";
import styles from "./RoomPrototype.module.css";

type CollectionPanelProps = {
  items: SavedRecommendation[];
  onClose: () => void;
  onReview: (item: SavedRecommendation) => void;
  onDelete: (recommendationId: string) => void;
};

export function CollectionPanel({ items, onClose, onReview, onDelete }: CollectionPanelProps) {
  return (
    <div className={`${styles.hudBackdrop} ${styles.collectionBackdrop}`} role="presentation" onMouseDown={(event) => event.target === event.currentTarget && onClose()}>
      <section className={`${styles.hud} ${styles.collectionHud}`} role="dialog" aria-modal="true" aria-labelledby="collection-title">
        <div className={styles.collectionSide} aria-hidden="true">
          <span className={styles.collectionIcon}>★</span>
          <span>MY LOG</span>
        </div>
        <div className={styles.hudBody}>
          <div className={styles.hudTopline}>
            <div>
              <p className={styles.eyebrow}>LOCAL STORAGE / PERSONAL LOG</p>
              <h2 id="collection-title">내 취향 보관함</h2>
            </div>
            <button className={styles.closeButton} type="button" onClick={onClose} aria-label="닫기">×</button>
          </div>
          <p className={styles.collectionIntro}>저장한 추천은 이 브라우저에만 보관됩니다. 주간 순위가 바뀌어도 저장 당시 항목을 유지합니다.</p>
          {items.length === 0 ? (
            <div className={styles.emptyCollection}>
              <strong>아직 저장한 추천이 없어.</strong>
              <span>방 안의 소품을 클릭하고 마음에 드는 항목을 저장해 봐.</span>
            </div>
          ) : (
            <div className={styles.collectionList}>
              {items.map((item, index) => (
                <article className={styles.collectionItem} key={item.id}>
                  <span className={styles.rankNumber}>{index + 1}</span>
                  <div className={styles.collectionInfo}>
                    <strong>{item.name}</strong>
                    <span>{item.itemLabel} · {item.kind}</span>
                    <small>{item.floor}층 · 저장 당시 AI {item.rank}위 · {new Date(item.savedAt).toLocaleDateString("ko-KR")}</small>
                  </div>
                  <div className={styles.collectionActions}>
                    <button className={styles.saveButton} type="button" onClick={() => onReview(item)}>다시 보기</button>
                    <button className={styles.deleteButton} type="button" onClick={() => onDelete(item.id)}>삭제</button>
                  </div>
                </article>
              ))}
            </div>
          )}
        </div>
      </section>
    </div>
  );
}
