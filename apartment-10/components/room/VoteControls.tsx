"use client";

import type { VoteSummary, VoteType } from "@/lib/shared/types";
import styles from "./RoomPrototype.module.css";

type Props = { summary: VoteSummary; disabled?: boolean; onVote: (voteType: VoteType | null) => void };

export function VoteControls({ summary, disabled = false, onVote }: Props) {
  return (
    <div className={styles.voteControls} aria-label="이용자 투표">
      <button className={`${styles.voteButton} ${summary.viewerVote === "up" ? styles.voteUpActive : ""}`} type="button" disabled={disabled} aria-pressed={summary.viewerVote === "up"} onClick={() => onVote(summary.viewerVote === "up" ? null : "up")}>
        <span aria-hidden="true">▲</span> 추천 <strong>{summary.up}</strong>
      </button>
      <button className={`${styles.voteButton} ${summary.viewerVote === "down" ? styles.voteDownActive : ""}`} type="button" disabled={disabled} aria-pressed={summary.viewerVote === "down"} onClick={() => onVote(summary.viewerVote === "down" ? null : "down")}>
        <span aria-hidden="true">▼</span> 비추천 <strong>{summary.down}</strong>
      </button>
    </div>
  );
}
