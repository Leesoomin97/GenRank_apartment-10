import type { RecommendationFixture } from "@/lib/shared/types";

/**
 * Local-only placeholder data. These are not GenRank results and must be
 * replaced only after the official question mapping and API data are verified.
 */
export const room06RecommendationFixtures: RecommendationFixture[] = [
  {
    itemId: "keyboard",
    question: "개발자에게 잘 맞는 기계식 키보드는 무엇일까?",
    sourceLabel: "로컬 fixture · 실제 GenRank 데이터 아님",
    measuredAt: "미정",
    region: "ko / national (예시)",
    detailUrl: "#fixture-data",
    recommendations: [
      { id: "keyboard-1", rank: 1, name: "Keyforge TKL", kind: "키보드", note: "가상 추천 1위" },
      { id: "keyboard-2", rank: 2, name: "Northstar 75", kind: "키보드", note: "가상 추천 2위" },
      { id: "keyboard-3", rank: 3, name: "Deskbyte Pro", kind: "키보드", note: "가상 추천 3위" },
    ],
  },
  {
    itemId: "check-shirt",
    question: "편하게 입기 좋은 캐주얼 셔츠는 무엇일까?",
    sourceLabel: "로컬 fixture · 실제 GenRank 데이터 아님",
    measuredAt: "미정",
    region: "ko / national (예시)",
    detailUrl: "#fixture-data",
    recommendations: [
      { id: "shirt-1", rank: 1, name: "Harbor Check", kind: "캐주얼 의류", note: "가상 추천 1위" },
      { id: "shirt-2", rank: 2, name: "Field Note Shirt", kind: "캐주얼 의류", note: "가상 추천 2위" },
      { id: "shirt-3", rank: 3, name: "Common Thread", kind: "캐주얼 의류", note: "가상 추천 3위" },
    ],
  },
  {
    itemId: "hair-wax",
    question: "자연스러운 헤어 스타일링 제품은 무엇일까?",
    sourceLabel: "로컬 fixture · 실제 GenRank 데이터 아님",
    measuredAt: "미정",
    region: "ko / national (예시)",
    detailUrl: "#fixture-data",
    recommendations: [
      { id: "wax-1", rank: 1, name: "Orbit Matte", kind: "헤어 스타일링", note: "가상 추천 1위" },
      { id: "wax-2", rank: 2, name: "Signal Clay", kind: "헤어 스타일링", note: "가상 추천 2위" },
      { id: "wax-3", rank: 3, name: "Soft Hold Lab", kind: "헤어 스타일링", note: "가상 추천 3위" },
    ],
  },
  {
    itemId: "coding-book",
    question: "AI·코딩 공부를 시작할 때 참고할 만한 것은?",
    sourceLabel: "로컬 fixture · 실제 GenRank 데이터 아님",
    measuredAt: "미정",
    region: "ko / national (예시)",
    detailUrl: "#fixture-data",
    recommendations: [
      { id: "coding-1", rank: 1, name: "Code Camp Atlas", kind: "코딩 학습", note: "가상 추천 1위" },
      { id: "coding-2", rank: 2, name: "Practical AI Lab", kind: "코딩 학습", note: "가상 추천 2위" },
      { id: "coding-3", rank: 3, name: "Stack Steps", kind: "코딩 학습", note: "가상 추천 3위" },
    ],
  },
  {
    itemId: "coffee-beans",
    question: "집에서 즐기기 좋은 커피 원두는 무엇일까?",
    sourceLabel: "로컬 fixture · 실제 GenRank 데이터 아님",
    measuredAt: "미정",
    region: "ko / national (예시)",
    detailUrl: "#fixture-data",
    recommendations: [
      { id: "coffee-1", rank: 1, name: "Blue Hour Beans", kind: "커피 원두", note: "가상 추천 1위" },
      { id: "coffee-2", rank: 2, name: "Brook Roast", kind: "커피 원두", note: "가상 추천 2위" },
      { id: "coffee-3", rank: 3, name: "Night Shift Blend", kind: "커피 원두", note: "가상 추천 3위" },
    ],
  },
  {
    itemId: "coworking-card",
    question: "집중해서 일하기 좋은 코워킹 스페이스는?",
    sourceLabel: "로컬 fixture · 실제 GenRank 데이터 아님",
    measuredAt: "미정",
    region: "ko / national (예시)",
    detailUrl: "#fixture-data",
    recommendations: [
      { id: "space-1", rank: 1, name: "Signal Commons", kind: "코워킹 스페이스", note: "가상 추천 1위" },
      { id: "space-2", rank: 2, name: "Loft Desk Club", kind: "코워킹 스페이스", note: "가상 추천 2위" },
      { id: "space-3", rank: 3, name: "Open Block Studio", kind: "코워킹 스페이스", note: "가상 추천 3위" },
    ],
  },
];

export function getRecommendationFixture(itemId: string) {
  return room06RecommendationFixtures.find((fixture) => fixture.itemId === itemId);
}
