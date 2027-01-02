"use client";

import type { RefObject } from "react";
import type { RecommendationFixture, RoomItem, VoteSummary, VoteType } from "@/lib/shared/types";
import type { SavedRecommendation } from "@/lib/shared/collection";
import { buildVoteComparison, type VoteComparisonLoadState } from "@/lib/shared/voteComparison";
import { DialoguePortrait } from "./DialoguePortrait";
import styles from "./RoomPrototype.module.css";
import { VoteControls } from "./VoteControls";
import { isAllowedExternalUrl } from "@/lib/shared/safeUrl";

type RecommendationHudProps = {
  cumulativeVotesEnabled: boolean;
  item: RoomItem;
  residentName: string;
  portraitPath: string;
  fixture: RecommendationFixture;
  saved: SavedRecommendation[];
  closeButtonRef: RefObject<HTMLButtonElement | null>;
  evidenceButtonRef: RefObject<HTMLButtonElement | null>;
  onClose: () => void;
  onShowEvidence: () => void;
  onToggleSave: (recommendation: RecommendationFixture["recommendations"][number]) => void;
  votes: Record<string, VoteSummary>;
  voteLoadState: VoteComparisonLoadState;
  pendingVote: { recommendationId: string; buttonVoteType: VoteType } | null;
  onVote: (recommendation: RecommendationFixture["recommendations"][number], voteType: VoteType | null) => void;
  voteBusy: boolean;
  voteStatus?: string;
};

export function RecommendationHud({
  cumulativeVotesEnabled,
  item,
  residentName,
  portraitPath,
  fixture,
  saved,
  closeButtonRef,
  evidenceButtonRef,
  onClose,
  onShowEvidence,
  onToggleSave,
  votes,
  voteLoadState,
  pendingVote,
  onVote,
  voteBusy,
  voteStatus,
}: RecommendationHudProps) {
  const comparison = buildVoteComparison({ recommendations: fixture.recommendations, votes, loadState: voteLoadState });
  return (
    <div className={styles.hudBackdrop} role="presentation" onMouseDown={(event) => event.target === event.currentTarget && onClose()}>
      <section className={`${styles.hud} ${styles.recommendationHud}`} role="dialog" aria-modal="true" aria-labelledby="recommendation-title">
        <div className={styles.hudBody}>
          <div className={styles.recommendationScroll}>
            <div className={styles.hudTopline}>
              <span className={styles.nameplate}>{residentName}</span>
              <button ref={closeButtonRef} className={styles.closeButton} type="button" onClick={onClose} aria-label="닫기">×</button>
            </div>
            <p className={styles.dialogue}>{item.dialogue}</p>
            <div className={styles.recommendationHeader}>
              <div>
                <p className={styles.eyebrow}>최근 4주 AI 언급 TOP 3 · 자체 집계</p>
                <h2 id="recommendation-title">{item.label}</h2>
                      </div>
            </div>
            {fixture.recommendations.length > 0 ? (
              <div className={styles.rankings}>
                {fixture.recommendations.map((recommendation) => {
                  const isSaved = saved.some((savedItem) => savedItem.id === recommendation.id);
                  return (
                    <article className={`${styles.rankCard} ${isSaved ? styles.rankSaved : ""}`} key={recommendation.id}>
                      {isAllowedExternalUrl(recommendation.relatedLink.url, recommendation.relatedLink.type === "naver_search" ? "naverSearch" : "external") && <a className={styles.rankCardLink} href={recommendation.relatedLink.url} target="_blank" rel="noopener noreferrer" aria-label={`${recommendation.name} 관련 정보 새 탭에서 열기${recommendation.relatedLink.isFallback ? " (네이버 통합검색)" : ""}`} title="관련 정보 보기 · 추천의 직접 인용 근거는 아닙니다" />}
                      <span className={styles.rankNumber}>{recommendation.rank}</span>
                      <div className={styles.rankInfo}>
                        <div className={styles.rankNameRow}><strong>{recommendation.name}</strong><span className={styles.externalLinkIcon} aria-hidden="true">↗</span></div>
                        <span>최근 4주 {recommendation.fourWeekMentionCount}회 언급</span>
                      </div>
                      <button className={styles.saveButton} type="button" onClick={() => onToggleSave(recommendation)} aria-pressed={isSaved} aria-label={`${recommendation.name} ${isSaved ? "저장 해제" : "저장"}`}><span aria-hidden="true">▣</span><span className={styles.saveLabel}>{isSaved ? "저장됨" : "저장"}</span></button>
                      <VoteControls summary={votes[recommendation.id] ?? { up: 0, down: 0, viewerVote: null }} pendingVoteType={pendingVote?.recommendationId === recommendation.id ? pendingVote.buttonVoteType : null} disabled={voteBusy} onVote={(voteType) => onVote(recommendation, voteType)} />
                    </article>
                  );
                })}
              </div>
            ) : <div className={styles.emptyCollection}>최근 4주 언급 데이터가 없어 표시할 자체 순위가 없어.</div>}
            <section className={styles.neighborComparison} aria-label="이웃들의 선택 비교">
              <div className={styles.neighborComparisonHeading}><strong>이웃들의 선택</strong><span>{cumulativeVotesEnabled ? "전체 누적 평가" : "이번 측정 주차"} · 추천−비추천 기준 · 전체 유효 투표 {comparison.totalVotes === null ? "확인 중" : `${comparison.totalVotes}건`}</span></div>
              <p>{comparison.message}</p>
            </section>
            {voteStatus && <p className={styles.voteStatus} role="status">{voteStatus}</p>}
          </div>
          <div className={styles.hudFooter}>
            <section className={`${styles.neighborComparison} ${styles.neighborComparisonMobile}`} aria-label="이웃들의 선택 비교">
              <div className={styles.neighborComparisonHeading}><strong>이웃들의 선택</strong><span>{cumulativeVotesEnabled ? "전체 누적 평가" : "이번 측정 주차"} · 추천−비추천 기준 · 전체 유효 투표 {comparison.totalVotes === null ? "확인 중" : `${comparison.totalVotes}건`}</span></div>
              <p>{comparison.message}</p>
            </section>
            <span className={styles.hudSource}>출처: GenRank.com · 측정 기간 {fixture.periodStart} ~ {fixture.periodEnd}</span>
            <div className={styles.hudActions}>
              {isAllowedExternalUrl(fixture.detailUrl, "genrank") && <a className={styles.originalLinkButton} href={fixture.detailUrl} target="_blank" rel="noopener noreferrer">GenRank 원본 질문</a>}
              <button ref={evidenceButtonRef} className={styles.evidenceButton} type="button" onClick={onShowEvidence}>추천 근거 보기</button>
            </div>
          </div>
        </div>
        <DialoguePortrait src={portraitPath} />
      </section>
    </div>
  );
}
