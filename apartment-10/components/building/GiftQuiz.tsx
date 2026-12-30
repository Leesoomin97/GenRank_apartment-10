"use client";

import Image from "next/image";
import Link from "next/link";
import { useEffect, useMemo, useState, useSyncExternalStore } from "react";
import { roomsByFloor } from "@/data/rooms";
import styles from "./GiftQuiz.module.css";

const SEEN_KEY = "apartment-10-gift-quiz-seen-v1";
const SEEN_EVENT = "apartment-10-gift-quiz-seen-changed";

type QuizMode = "hidden" | "envelope" | "letter" | "question" | "result";

type Choice = {
  label: string;
};

type Question = {
  prompt: string;
  choices: Choice[];
};

const questions: Question[] = [
  {
    prompt: "친구에게 두 개의 문이 나타났어. 어느 문을 열 것 같아?",
    choices: [
      { label: "아무도 방해하지 않는 아지트" },
      { label: "무슨 일이 생길지 모르는 새로운 세상" },
    ],
  },
  {
    prompt: "친구에게 무엇이든 담을 수 있는 마법의 상자가 생겼어. 무엇을 담을까?",
    choices: [
      { label: "내 손으로 만든 것" },
      { label: "잊고 싶지 않은 순간" },
      { label: "앞으로 이루고 싶은 일" },
    ],
  },
  {
    prompt: "친구가 두 가지 마법 중 하나를 가질 수 있다면?",
    choices: [
      { label: "아끼는 물건이 영원히 낡지 않는 마법" },
      { label: "평범한 하루를 특별하게 바꾸는 마법" },
    ],
  },
  {
    prompt: "낯선 마을을 걷던 친구의 발길을 멈추게 할 곳은?",
    choices: [
      { label: "갓 구운 빵 냄새가 나는 작은 가게" },
      { label: "오래된 이야기가 숨어 있는 공간" },
      { label: "처음 보는 것을 직접 체험할 수 있는 곳" },
    ],
  },
  {
    prompt: "하루가 끝날 무렵, 친구에게서 듣게 될 말은?",
    choices: [
      { label: "오늘도 해냈다!" },
      { label: "오늘 정말 좋은 걸 발견했어!" },
    ],
  },
];

const weights = [
  [3, 2, 0, 2, 3, 2, 3, 0, 1, 3],
  [0, 1, 3, 1, 0, 1, 0, 3, 2, 0],
  [3, 3, 0, 1, 1, 2, 1, 0, 0, 0],
  [1, 1, 3, 2, 3, 0, 3, 3, 1, 0],
  [0, 0, 1, 2, 0, 3, 0, 1, 3, 3],
  [2, 2, 3, 0, 2, 3, 1, 0, 3, 3],
  [1, 1, 0, 3, 1, 0, 2, 3, 0, 0],
  [3, 3, 0, 2, 1, 1, 1, 1, 0, 0],
  [2, 0, 1, 1, 3, 0, 3, 2, 0, 1],
  [0, 1, 3, 1, 0, 3, 0, 2, 3, 2],
  [0, 2, 3, 3, 0, 2, 0, 0, 3, 3],
  [3, 1, 0, 0, 3, 1, 3, 3, 0, 0],
] as const;

const residentTmiByFloor: Record<number, string> = {
  1: "쉬는 날엔 사람 많은 곳보다 조용한 골목길을 찾아다녀.",
  2: "맛있는 걸 만들면 혼자 먹는 것보다 나눠줄 사람부터 생각나.",
  3: "날씨 좋은 날 집에만 있으면 하루를 손해 본 기분이야.",
  4: "운동하러 가는 날에도 거울 앞에서 코디는 꼭 확인해.",
  5: "책 한 권이 마음에 들면 며칠 동안 그 세계에서 못 빠져나와.",
  6: "뭔가에 꽂히면 새벽까지 찾아보다가 전문가가 되어 버려.",
  7: "남들이 조금 기묘하다고 생각하는 것들이 난 오히려 좋아.",
  8: "평범한 하루도 특별한 날처럼 보내는 데 재능이 있어.",
  9: "내 시간을 아껴주는 것에는 돈을 쓰는 편이야.",
  10: "물건 하나를 사더라도 오래 쓸 수 있는 걸 고르는 편이야.",
};

const resultCharacterClasses: Record<number, string> = {
  1: styles.characterFloor01,
  2: styles.characterFloor02,
  3: styles.characterFloor03,
  4: styles.characterFloor04,
  5: styles.characterFloor05,
  6: styles.characterFloor06,
  7: styles.characterFloor07,
  8: styles.characterFloor08,
  9: styles.characterFloor09,
  10: styles.characterFloor10,
};

function getScores(answers: number[]) {
  const scores = Array.from({ length: 10 }, () => 0);
  let weightIndex = 0;
  questions.forEach((question, questionIndex) => {
    const answer = answers[questionIndex];
    question.choices.forEach((_, choiceIndex) => {
      const questionWeights = weights[weightIndex];
      if (answer === choiceIndex) questionWeights.forEach((weight, floorIndex) => { scores[floorIndex] += weight; });
      weightIndex += 1;
    });
  });
  return scores;
}

function getWinners(answers: number[]) {
  const scores = getScores(answers);
  const max = Math.max(...scores);
  return scores.map((score, index) => ({ floor: index + 1, score })).filter((entry) => entry.score === max);
}

function safeStorageSet(key: string, value: string) {
  try { window.localStorage.setItem(key, value); } catch { /* Storage may be unavailable. */ }
  window.dispatchEvent(new Event(SEEN_EVENT));
}

function subscribeToSeen(callback: () => void) {
  window.addEventListener(SEEN_EVENT, callback);
  return () => window.removeEventListener(SEEN_EVENT, callback);
}

function getSeenSnapshot() {
  try { return window.localStorage.getItem(SEEN_KEY) !== null; } catch { return false; }
}

export function GiftQuiz() {
  const [mode, setMode] = useState<QuizMode>("hidden");
  const [questionIndex, setQuestionIndex] = useState(0);
  const [answers, setAnswers] = useState<number[]>([]);
  const hasSeenQuiz = useSyncExternalStore(subscribeToSeen, getSeenSnapshot, () => false);

  useEffect(() => {
    if (mode === "hidden") return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        safeStorageSet(SEEN_KEY, "1");
        setMode("hidden");
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [mode]);

  const winners = useMemo(() => getWinners(answers), [answers]);
  const renderedMode = mode === "hidden" && !hasSeenQuiz ? "envelope" : mode;
  const isModalOpen = renderedMode !== "hidden";

  const startLetter = () => {
    safeStorageSet(SEEN_KEY, "1");
    setMode("letter");
  };

  const reopenEnvelope = () => {
    setAnswers([]);
    setQuestionIndex(0);
    setMode("envelope");
  };

  const startQuiz = () => {
    safeStorageSet(SEEN_KEY, "1");
    setAnswers([]);
    setQuestionIndex(0);
    setMode("question");
  };

  const chooseAnswer = (choiceIndex: number) => {
    setAnswers((previous) => {
      const next = [...previous];
      next[questionIndex] = choiceIndex;
      return next;
    });
    if (questionIndex === questions.length - 1) setMode("result");
    else setQuestionIndex((previous) => previous + 1);
  };

  const replay = () => {
    setAnswers([]);
    setQuestionIndex(0);
    setMode("question");
  };

  return (
    <>
      {!isModalOpen && (
        <button className={styles.replayButton} type="button" onClick={reopenEnvelope} aria-label="선물 찾기 테스트 다시 시작">
          <Image src="/assets/building/letter-envelope.png" alt="" width={1536} height={1024} unoptimized />
          <span>선물 찾기</span>
        </button>
      )}

      {isModalOpen && (
        <div className={styles.quizLayer} role="dialog" aria-modal="true" aria-label="선물 받을 사람 취향 테스트">
          {renderedMode === "envelope" ? (
            <div className={styles.envelopeStage}>
                  <button className={styles.envelopeButton} type="button" onClick={startLetter} aria-label="편지 열기">
                    <Image src="/assets/building/letter-envelope.png" alt="빨간 밀랍 인장이 있는 편지봉투" width={1536} height={1024} unoptimized />
                  </button>
                  <p>편지가 도착했어요!</p>
            </div>
          ) : (
            <div className={styles.quizPaper}>
              <button className={styles.closeButton} type="button" onClick={() => { safeStorageSet(SEEN_KEY, "1"); setMode("hidden"); }} aria-label="닫기">×</button>
              <div className={styles.paperContent}>

              {renderedMode === "letter" && (
                <section className={styles.letterView}>
                  <div className={styles.letterBody}>
                    <h2>To. 선물 앞에서 멈춰 선 당신에게</h2>
                    <p className={styles.letterParagraph}>오늘도 장바구니만 들락날락하고 있겠지.<br />가까운 사람일수록 더 어려운 법이니까.</p>
                    <p className={styles.letterParagraph}>이 편지를 읽었다면 지금 바로 브루클린 아파트로 와.<br />층마다 취향이 완전히 다른 친구들이 살고 있거든.<br />문을 두드리면 그 사람이 좋아할 만한 답을 하나씩 건네줄 거야.</p>
                    <p className={styles.letterParagraph}>수상하다고? 괜찮아. 문만 열면 돼.</p>
                    <p className={styles.signature}>— 브루클린 아파트에 사는 익명의 주민으로부터</p>
                  </div>
                  <div className={styles.letterActions}>
                    <button className={styles.primaryButton} type="button" onClick={startQuiz}>테스트 시작하기</button>
                  </div>
                </section>
              )}

              {renderedMode === "question" && (
                <section className={styles.questionView}>
                  <div className={styles.progressHeader}>
                    <span>{questionIndex + 1} / {questions.length}</span>
                    <span className={styles.progressDots} aria-label={`${questionIndex + 1}개 문항 진행`}>{questions.map((_, index) => <i key={index} className={index <= questionIndex ? styles.progressDone : ""} />)}</span>
                  </div>
                  <div className={styles.questionBody}>
                    <div className={styles.questionArea}>
                      <div className={`${styles.questionPrompt} ${questionIndex < 2 ? styles.hasContext : ""}`}>
                        {questionIndex === 0 && <p className={styles.questionContext}>친구에게 두 개의 문이 나타났어.</p>}
                        {questionIndex === 1 && <p className={styles.questionContext}>친구에게 무엇이든 담을 수 있는 마법의 상자가 생겼어.</p>}
                        <h2>{questionIndex === 0 ? "어느 문을 열 것 같아?" : questionIndex === 1 ? "무엇을 담을까?" : questions[questionIndex].prompt}</h2>
                      </div>
                    </div>
                    <div className={styles.answerArea}>
                      <div className={`${styles.choiceMenu} ${questions[questionIndex].choices.length === 3 ? styles.choiceMenuThree : styles.choiceMenuTwo}`}>
                        {questions[questionIndex].choices.map((choice, index) => (
                          <button className={styles.choiceRow} key={choice.label} type="button" onClick={() => chooseAnswer(index)}>
                            <span>{choice.label}</span>
                          </button>
                        ))}
                      </div>
                    </div>
                  </div>
                </section>
              )}

              {renderedMode === "result" && (
                <section className={styles.resultView}>
                  <header className={styles.resultHeader}>
                    <h2>{winners.length > 1 ? "찾았다. 이 친구들한테 물어보면 돼." : "찾았다. 이 친구한테 물어보면 돼."}</h2>
                  </header>
                  <div className={`${styles.resultGrid} ${winners.length > 1 ? styles.tieResult : ""}`}>
                    {winners.map(({ floor }) => {
                      const room = roomsByFloor[floor];
                      const [residentRole, residentIntro = ""] = room.residentRole.split(" · ");
                      return (
                        <article className={styles.resultResident} key={floor}>
                          <div className={styles.resultProfileTop}>
                            <div className={styles.resultImageFrame}>
                              <Image className={`${styles.resultCharacter} ${resultCharacterClasses[floor]}`} src={room.characterPath} alt={`${room.residentName} 전신 캐릭터`} width={400} height={700} unoptimized />
                            </div>
                            <div className={styles.resultBasicInfo}>
                              <span>{floor}층 · {room.residentCode}</span>
                              <strong>{room.residentName}</strong>
                              <p className={styles.resultRole}>{residentRole}</p>
                              <p className={styles.resultIntro}>{residentIntro}</p>
                            </div>
                          </div>
                          <div className={styles.resultBottom}>
                            <span className={styles.resultTmiLabel}>TMI</span>
                            <p className={styles.resultTmi}>{residentTmiByFloor[floor]}</p>
                            <Link className={styles.visitButton} href={`/floor/${floor}`}>▸ {floor}층 방문하기</Link>
                          </div>
                        </article>
                      );
                    })}
                  </div>
                  <div className={styles.resultActions}>
                    <button className={styles.textButton} type="button" onClick={replay}>▸ 다시 테스트하기</button>
                    <button className={styles.textButton} type="button" onClick={() => setMode("hidden")}>▸ 메인으로 이동하기</button>
                  </div>
                </section>
              )}
              </div>
            </div>
          )}
        </div>
      )}
    </>
  );
}
