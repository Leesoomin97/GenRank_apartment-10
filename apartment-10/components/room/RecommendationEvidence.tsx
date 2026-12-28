"use client";

import { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import type { RefObject } from "react";
import type { RecommendationFixture } from "@/lib/shared/types";
import styles from "./RoomPrototype.module.css";
import { isAllowedExternalUrl } from "@/lib/shared/safeUrl";

type RecommendationEvidenceProps = {
  fixture: RecommendationFixture;
  closeButtonRef: RefObject<HTMLButtonElement | null>;
  onClose: () => void;
};

export function RecommendationEvidence({ fixture, closeButtonRef, onClose }: RecommendationEvidenceProps) {
  const [portalReady, setPortalReady] = useState(false);
  const regionLabel = fixture.region === "ko / national" ? "한국어 지수 · 전국 단위" : fixture.region;

  useEffect(() => {
    const timer = window.setTimeout(() => setPortalReady(true), 0);
    return () => window.clearTimeout(timer);
  }, []);

  useEffect(() => {
    if (!portalReady) return;
    const timer = window.setTimeout(() => closeButtonRef.current?.focus(), 0);
    return () => window.clearTimeout(timer);
  }, [portalReady, closeButtonRef]);

  if (!portalReady) return null;

  return createPortal(
    <div className={`${styles.hudBackdrop} ${styles.evidenceBackdrop}`} role="presentation" onMouseDown={(event) => event.target === event.currentTarget && onClose()}>
      <section className={`${styles.hud} ${styles.evidenceHud}`} role="dialog" aria-modal="true" aria-labelledby="evidence-title">
        <div className={styles.hudBody}>
          <div className={`${styles.hudTopline} ${styles.evidenceTopline}`}>
            <h2 className={`${styles.nameplate} ${styles.evidenceHeading}`} id="evidence-title">GENRANK INSIGHT</h2>
            <button ref={closeButtonRef} className={styles.closeButton} type="button" onClick={onClose} aria-label="닫기">×</button>
          </div>
          <div className={styles.evidenceScroll}>
            <div className={styles.evidenceFacts}>
              <p><strong>GenRank에 등록된 질문</strong><span>{fixture.question}</span></p>
              <p><strong>최근 4주 측정 기간</strong><span>{fixture.periodStart} ~ {fixture.periodEnd} (주 시작일 기준)</span></p>
              <p><strong>최신 측정 주차</strong><span>{fixture.measuredAt}</span></p>
              <p><strong>측정 지역</strong><span>{regionLabel}</span></p>
              <p><strong>이번 주 정상 AI 답변</strong><span>{fixture.validResponseCount}개</span></p>
            </div>
            <section className={styles.evidenceSection} aria-label="최근 4주 집계 방식">
              <h3>최근 4주 집계 방식</h3>
              <p>최근 4주 동안 AI가 브랜드를 언급한 횟수를 브랜드별로 합산했습니다. 언급이 없는 브랜드는 제외하고, 횟수가 같으면 브랜드 이름의 가나다순, 이름도 같으면 고유번호순으로 정렬했습니다. 이번 주 결과는 정상적으로 받은 AI 답변에서 같은 브랜드가 여러 번 나와도 답변당 한 번만 셌습니다. 이 순위는 자체 집계이며 GenRank의 공식 종합 순위가 아닙니다.</p>
            </section>
            <section className={styles.evidenceSection} aria-label="이번 주 AI 언급 상위 브랜드">
              <h3>이번 주 AI 언급 상위 브랜드</h3>
              <div className={styles.serviceResults}>
                {fixture.weeklyRecommendations.length > 0 ? fixture.weeklyRecommendations.map((recommendation, index) => (
                  <div className={styles.serviceResult} key={recommendation.id}>
                    <strong>{index + 1}. {recommendation.name}</strong>
                    <span>{recommendation.mentionCount}/{fixture.validResponseCount}개 유효 답변에서 언급</span>
                  </div>
                )) : <div className={styles.serviceResult}>이번 주 답변에서 집계 가능한 브랜드가 확인되지 않았어요.</div>}
              </div>
            </section>
            <section className={styles.evidenceSection} aria-label="AI 서비스별 추천 결과">
              <h3>이번 주 AI 서비스별 추천 결과</h3>
              <div className={styles.serviceResults}>
                {fixture.aiServiceResults.map((service) => (
                  <div className={styles.serviceResult} key={service.modelId}>
                    <strong>{service.name}</strong>
                    <span>{service.status === "ok" ? service.recommendations.map((recommendation) => `${recommendation.rank}. ${recommendation.name}`).join(" · ") || "이 답변에서 집계 가능한 브랜드가 확인되지 않았어요." : service.status === "empty" ? "답변 내용이 비어 있어요." : "답변을 받지 못했어요."}</span>
                  </div>
                ))}
              </div>
            </section>
            <section className={styles.evidenceSection} aria-label="AI 답변 인용 출처">
              <h3>이번 주 AI 답변의 인용 출처 ({fixture.citations.length})</h3>
              {fixture.citations.length > 0 ? (
                <ul className={styles.citationList}>
                  {fixture.citations.map((citation) => (
                    <li key={citation.url}>
                      {isAllowedExternalUrl(citation.url) ? <a href={citation.url} target="_blank" rel="noopener noreferrer">{citation.title}</a> : <span>{citation.title}</span>}
                      <small>{citation.url}</small>
                    </li>
                  ))}
                </ul>
              ) : <p>이 답변에 기록된 인용 출처가 없습니다.</p>}
            </section>
            <p className={styles.evidenceSource}>
              {isAllowedExternalUrl(fixture.detailUrl, "genrank") && <a href={fixture.detailUrl} target="_blank" rel="noopener noreferrer">GenRank 원본 질문 페이지 ↗</a>}
            </p>
          </div>
        </div>
      </section>
    </div>,
    document.body,
  );
}
