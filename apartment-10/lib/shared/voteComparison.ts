import type { Recommendation, VoteSummary } from "./types";

export type VoteComparisonLoadState = "idle" | "loading" | "success" | "error";

type VoteComparisonInput = {
  recommendations: Recommendation[];
  votes: Record<string, VoteSummary>;
  loadState: VoteComparisonLoadState;
};

export type VoteComparison = {
  message: string;
  totalVotes: number | null;
  scores: { recommendation: Recommendation; score: number; up: number; down: number }[];
};

export function buildVoteComparison({ recommendations, votes, loadState }: VoteComparisonInput): VoteComparison {
  const scores = recommendations.map((recommendation) => {
    const summary = votes[recommendation.id];
    const up = summary?.up ?? 0;
    const down = summary?.down ?? 0;
    return { recommendation, score: up - down, up, down };
  });

  if (loadState === "loading" || loadState === "idle") {
    return { message: "이웃들의 선택을 불러오는 중이에요.", totalVotes: null, scores };
  }
  if (loadState === "error") {
    return { message: "이웃들의 선택을 불러오지 못했어요.", totalVotes: null, scores };
  }

  const totalVotes = scores.reduce((total, item) => total + item.up + item.down, 0);
  if (totalVotes === 0) {
    return { message: "아직 이웃들의 선택이 없어요. 첫 번째 의견을 남겨보세요!", totalVotes, scores };
  }
  const positiveScores = scores.filter((item) => item.score > 0);
  const highestScore = Math.max(...scores.map((item) => item.score));
  if (highestScore <= 0 || positiveScores.length === 0) {
    return { message: "아직 이웃들의 뚜렷한 선호가 나타나지 않았어요.", totalVotes, scores };
  }

  const leaders = scores.filter((item) => item.score === highestScore);
  if (leaders.length > 1) {
    return {
      message: `이웃들의 선택은 ${leaders.map((item) => item.recommendation.name).join("과 ")}으로 나뉘었어요.`,
      totalVotes,
      scores,
    };
  }

  const aiLeader = recommendations.find((recommendation) => recommendation.rank === 1);
  const neighborLeader = leaders[0].recommendation;
  if (aiLeader?.id === neighborLeader.id) {
    return { message: `AI와 이웃들 모두 ${neighborLeader.name}을(를) 선택했어요!`, totalVotes, scores };
  }
  return {
    message: `AI는 ${aiLeader?.name ?? "추천 1위 제품"}을(를) 가장 많이 언급했지만 이웃들은 ${neighborLeader.name}을(를) 더 선호해요.`,
    totalVotes,
    scores,
  };
}
