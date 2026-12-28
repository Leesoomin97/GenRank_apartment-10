"use client";

import type { FormEvent, RefObject } from "react";
import { DialoguePortrait } from "./DialoguePortrait";
import styles from "./RoomPrototype.module.css";

type Props = {
  portraitPath: string;
  residentName: string;
  input: string;
  closeButtonRef: RefObject<HTMLButtonElement | null>;
  onInput: (value: string) => void;
  onClose: () => void;
  onSearch: () => void;
};

export function AdditionalQuestionHud({ portraitPath, residentName, input, closeButtonRef, onInput, onClose, onSearch }: Props) {
  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    onSearch();
  }

  return (
    <div className={styles.hudBackdrop} role="presentation">
      <section className={`${styles.hud} ${styles.questionHud}`} role="dialog" aria-modal="true" aria-labelledby="question-title">
        <div className={styles.hudBody}>
          <div className={styles.hudTopline}>
            <span className={styles.nameplate}>{residentName}</span>
            <button ref={closeButtonRef} className={styles.closeButton} type="button" onClick={onClose} aria-label="추가 질문창 닫기">닫기 ×</button>
          </div>
          <p className={styles.dialogue} id="question-title">어떤 게 궁금해? 같이 찾아보자.</p>
          <form className={styles.questionForm} onSubmit={submit}>
            <label className={styles.srOnly} htmlFor="genrank-question">궁금한 제품이나 서비스</label>
            <input id="genrank-question" value={input} onChange={(event) => onInput(event.target.value)} placeholder="예: 키보드, 선크림, 운동화" autoComplete="off" />
            <button type="submit">찾아보기 ↗</button>
          </form>
          <p className={styles.questionHint}>GenRank.com의 검색 결과가 새 탭에서 열려요.</p>
        </div>
        <DialoguePortrait src={portraitPath} />
      </section>
    </div>
  );
}
