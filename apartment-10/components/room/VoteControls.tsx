"use client";

import type { VoteSummary, VoteType } from "@/lib/shared/types";
import styles from "./RoomPrototype.module.css";

type Props = {
  summary: VoteSummary;
  pendingVoteType?: VoteType | null;
  disabled?: boolean;
  onVote: (voteType: VoteType | null) => void;
};

export function VoteControls({ summary, pendingVoteType = null, disabled = false, onVote }: Props) {
  const upPending = pendingVoteType === "up";
  const downPending = pendingVoteType === "down";

  return (
    <div className={styles.voteControls} aria-label="이용자 투표">
      <button
        className={`${styles.voteButton} ${summary.viewerVote === "up" ? styles.voteUpActive : ""}`}
        type="button"
        disabled={disabled}
        aria-busy={upPending}
        aria-label={upPending ? "추천 반영 중" : `추천 ${summary.up}`}
        aria-pressed={summary.viewerVote === "up"}
        onClick={() => onVote(summary.viewerVote === "up" ? null : "up")}
      >
        <span aria-hidden="true">▲</span> {upPending ? "반영 중..." : "추천"} <strong>{summary.up}</strong>
      </button>
      <button
        className={`${styles.voteButton} ${summary.viewerVote === "down" ? styles.voteDownActive : ""}`}
        type="button"
        disabled={disabled}
        aria-busy={downPending}
        aria-label={downPending ? "비추천 반영 중" : `비추천 ${summary.down}`}
        aria-pressed={summary.viewerVote === "down"}
        onClick={() => onVote(summary.viewerVote === "down" ? null : "down")}
      >
        <span aria-hidden="true">▼</span> {downPending ? "반영 중..." : "비추천"} <strong>{summary.down}</strong>
      </button>
    </div>
  );
}
