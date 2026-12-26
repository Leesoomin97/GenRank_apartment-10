import type { RoomConfig } from "@/lib/shared/types";

export const room06: RoomConfig = {
  floor: 6,
  resident: "Ethan / 이선",
  residentRole: "AI 개발자 · 실리콘밸리 너드남",
  backgroundPath: "/assets/rooms/06/background.svg",
  characterPath: "/assets/rooms/06/character.svg",
  welcomeDialogue: "어서 와. 내 작업실에서 눈에 띄는 물건을 골라 봐. 지금은 기능 확인을 위한 임시 방이야.",
  items: [
    { id: "check-shirt", label: "체크 셔츠", category: "fashion", assetPath: "/assets/rooms/06/items/check-shirt.svg", x: 12, y: 65, width: 12, height: 19, accent: "#6fa5a1", questionLabel: "캐주얼 의류", dialogue: "편하게 입을 수 있는 셔츠 쪽을 찾아보고 있었어." },
    { id: "hair-wax", label: "헤어 왁스", category: "grooming", assetPath: "/assets/rooms/06/items/hair-wax.svg", x: 72, y: 67, width: 8, height: 13, accent: "#d9a85c", questionLabel: "헤어 스타일링", dialogue: "화상 회의 전에는 머리도 조금 정돈해야 하니까." },
    { id: "keyboard", label: "기계식 키보드", category: "signature", assetPath: "/assets/rooms/06/items/keyboard.svg", x: 44, y: 62, width: 22, height: 13, accent: "#8b83c5", questionLabel: "키보드", dialogue: "이건 손에 익은 키보드야. 타건감 취향이 꽤 갈리더라." },
    { id: "coding-book", label: "코딩 교재", category: "learning", assetPath: "/assets/rooms/06/items/coding-book.svg", x: 25, y: 42, width: 11, height: 14, accent: "#df866b", questionLabel: "AI·코딩 학습", dialogue: "새로운 개념을 배울 때는 작은 예제부터 따라가 보는 편이 좋아." },
    { id: "coffee-beans", label: "커피 원두", category: "food", assetPath: "/assets/rooms/06/items/coffee-beans.svg", x: 75, y: 40, width: 9, height: 14, accent: "#b8774e", questionLabel: "커피 원두", dialogue: "긴 디버깅에는 커피가 필요하지. 물론 너무 늦게 마시면 안 돼." },
    { id: "coworking-card", label: "공유 오피스 카드", category: "space", assetPath: "/assets/rooms/06/items/coworking-card.svg", x: 58, y: 42, width: 12, height: 9, accent: "#65a3d5", questionLabel: "코워킹 스페이스", dialogue: "가끔은 장소를 바꾸는 것만으로도 집중력이 달라져." },
  ],
};
