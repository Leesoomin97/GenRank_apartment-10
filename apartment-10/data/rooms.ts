import type { RoomConfig } from "@/lib/shared/types";

export const room06: RoomConfig = {
  floor: 6,
  resident: "Ethan / 이선",
  residentRole: "AI 개발자 · 실리콘밸리 너드남",
  backgroundPath: "/assets/rooms/06/room-background.png",
  characterPath: "/assets/rooms/06/character-sprite.png",
  characterPlacement: {
    width: 0.17,
    height: 0.46,
    // Foot location is measured from the sprite's visible pixels, not its transparent canvas edge.
    footOffset: 0.865,
    initial: { x: 0.385, y: 0.17 + 0.46 * 0.865 },
    floorBounds: { minX: 0, maxX: 1, minY: 0.56, maxY: 0.92 },
  },
  portraitPath: "/assets/rooms/06/character-portrait.png",
  welcomeDialogue: "어서 와. 이 작업실에서 궁금한 물건을 골라 봐.",
  items: [
    { id: "check-shirt", label: "체크 셔츠", category: "fashion", recommendationTargetType: "brand", assetPath: "/assets/rooms/06/items/check-shirt.png", x: 74, y: 12, width: 6.6, height: 20, accent: "#f6b54e", questionLabel: "캐주얼 의류", dialogue: "편하게 입을 수 있는 셔츠 쪽을 찾아보고 있었어." },
    { id: "hair-wax", label: "헤어 왁스", category: "grooming", recommendationTargetType: "specific_product", assetPath: "/assets/rooms/06/items/hair-wax.png", x: 10.7, y: 11.5, width: 5.5, height: 9, accent: "#f6b54e", questionLabel: "헤어 스타일링", dialogue: "화상 회의 전에는 머리도 조금 정돈해야 하니까." },
    { id: "keyboard", label: "기계식 키보드", category: "signature", recommendationTargetType: "specific_product", assetPath: "/assets/rooms/06/items/keyboard.png", x: 47, y: 36, width: 8.8, height: 5.5, accent: "#f6b54e", questionLabel: "키보드", dialogue: "키보드는 타건감 취향이 꽤 갈리더라." },
    { id: "coding-book", label: "코딩 교재", category: "learning", recommendationTargetType: "education_provider", assetPath: "/assets/rooms/06/items/coding-book.png", x: 17, y: 8.5, width: 6.6, height: 10.5, accent: "#f6b54e", questionLabel: "AI·코딩 학습", dialogue: "새로운 개념을 배울 때는 작은 예제부터 따라가 보는 편이 좋아." },
    { id: "coffee-beans", label: "커피 원두", category: "food", recommendationTargetType: "coffee_origin", assetPath: "/assets/rooms/06/items/coffee-beans.png", x: 13.6, y: 29.5, width: 5.7, height: 10, accent: "#f6b54e", questionLabel: "커피 원두", dialogue: "긴 디버깅에는 커피가 필요하지. 물론 너무 늦게 마시면 안 돼." },
    { id: "coworking-card", label: "공유 오피스 카드", category: "space", recommendationTargetType: "space_service", assetPath: "/assets/rooms/06/items/coworking-card.png", x: 79.9, y: 31.3, width: 6.3, height: 10, accent: "#f6b54e", questionLabel: "코워킹 스페이스", dialogue: "가끔은 장소를 바꾸는 것만으로도 집중력이 달라져." },
  ],
};
