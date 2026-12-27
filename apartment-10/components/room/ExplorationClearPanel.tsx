"use client";

import type { RefObject } from "react";
import styles from "./RoomPrototype.module.css";

type ExplorationClearPanelProps = {
  floor: number;
  residentName: string;
  itemCount: number;
  closeButtonRef: RefObject<HTMLButtonElement | null>;
  onClose: () => void;
};

export function ExplorationClearPanel({ floor, residentName, itemCount, closeButtonRef, onClose }: ExplorationClearPanelProps) {
  return (
    <div className={`${styles.hudBackdrop} ${styles.clearBackdrop}`} role="presentation" onMouseDown={(event) => event.target === event.currentTarget && onClose()}>
      <section className={styles.clearPanel} role="dialog" aria-modal="true" aria-labelledby="clear-title">
        <button ref={closeButtonRef} className={styles.clearClose} type="button" onClick={onClose} aria-label="탐방 완료 팝업 닫기">×</button>
        <p className={styles.clearTitle}>{floor}F CLEAR!</p>
        <h2 id="clear-title">{residentName}의 취향 탐방 완료!</h2>
        <p>방 안의 소품 {itemCount}개를 모두 발견했어. 언제든 다시 둘러볼 수 있어.</p>
        <button className={styles.clearAction} type="button" onClick={onClose}>계속 둘러보기</button>
      </section>
    </div>
  );
}
