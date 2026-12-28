import type { RoomConfig } from "@/lib/shared/types";

export const room06: RoomConfig = {
  floor: 6,
  resident: "Ethan / 이선",
  residentName: "이선",
  residentCode: "ETHAN",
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
    { id: "check-shirt", label: "남성 캐주얼 의류 브랜드", category: "fashion", recommendationTargetType: "brand", assetPath: "/assets/rooms/06/items/check-shirt.png", x: 74, y: 12.8, width: 6.6, height: 20, accent: "#f6b54e", questionLabel: "캐주얼 의류", dialogue: "평소에 입을 옷을 좀 사려고 하는데, 어느 브랜드가 좋을까?" },
    { id: "hair-wax", label: "헤어 왁스", category: "grooming", recommendationTargetType: "specific_product", assetPath: "/assets/rooms/06/items/hair-wax.png", x: 10.7, y: 13.9, width: 5.5, height: 9, accent: "#f6b54e", questionLabel: "헤어 스타일링", dialogue: "헤어 왁스를 바꿔 보려고 해. 어떤 게 괜찮을까?" },
    { id: "keyboard", label: "입문용 기계식 키보드", category: "signature", recommendationTargetType: "specific_product", assetPath: "/assets/rooms/06/items/keyboard.png", x: 47, y: 37.3, width: 8.8, height: 5.5, accent: "#f6b54e", questionLabel: "키보드", dialogue: "키보드를 새로 사려고 하는데, 어떤 제품이 좋을지 네 의견도 들려줘." },
    { id: "coding-book", label: "데이터 분석·AI 부트캠프", category: "learning", recommendationTargetType: "education_provider", assetPath: "/assets/rooms/06/items/coding-book.png", x: 17, y: 11.4, width: 6.6, height: 10.5, accent: "#f6b54e", questionLabel: "AI·코딩 학습", dialogue: "AI랑 데이터 분석을 더 공부하고 싶어. 어느 부트캠프가 좋을까?" },
    { id: "coffee-beans", label: "고소한 커피 원두", category: "food", recommendationTargetType: "coffee_origin", assetPath: "/assets/rooms/06/items/coffee-beans.png", x: 13.6, y: 32.4, width: 5.7, height: 10, accent: "#f6b54e", questionLabel: "커피 원두", dialogue: "산미가 적고 고소한 원두를 찾고 있어. 어떤 원두가 좋을까?" },
    { id: "coworking-card", label: "공유오피스", category: "space", recommendationTargetType: "space_service", assetPath: "/assets/rooms/06/items/coworking-card.png", x: 79.9, y: 34.2, width: 6.3, height: 10, accent: "#f6b54e", questionLabel: "코워킹 스페이스", dialogue: "가끔 집 말고 다른 곳에서 일하고 싶어. 어떤 공유오피스가 괜찮을까?" },
  ],
};

export const room07: RoomConfig = {
  floor: 7,
  resident: "Raven / 레이븐",
  residentName: "레이븐",
  residentCode: "RAVEN",
  residentRole: "북커버 디자이너 · 햇빛 알레르기 고딕걸",
  backgroundPath: "/assets/rooms/07/room-background.png",
  characterPath: "/assets/rooms/07/character-sprite.png",
  characterPlacement: {
    width: 0.17,
    height: 0.46,
    footOffset: 0.865,
    initial: { x: 0.52, y: 0.17 + 0.46 * 0.865 },
    floorBounds: { minX: 0, maxX: 1, minY: 0.56, maxY: 0.92 },
  },
  portraitPath: "/assets/rooms/07/character-portrait.png",
  welcomeDialogue: "어서 와. 이 방에서 마음에 드는 물건을 천천히 골라 봐.",
  items: [
    { id: "floor-07-lace-blouse", label: "여성 데일리룩 브랜드", category: "fashion", recommendationTargetType: "brand", assetPath: "/assets/rooms/07/items/floor-07-lace-blouse.png", x: 9, y: 12, width: 12, height: 18, accent: "#d85b75", questionLabel: "여성 의류", dialogue: "이런 분위기의 옷을 하나 더 골라 보고 싶어. 어느 브랜드가 좋을까?" },
    { id: "floor-07-sunscreen", label: "선크림", category: "grooming", recommendationTargetType: "specific_product", assetPath: "/assets/rooms/07/items/floor-07-sunscreen.png", x: 70, y: 18, width: 6, height: 12, accent: "#d85b75", questionLabel: "자외선 차단", dialogue: "햇빛은 여전히 부담스럽지만, 외출할 때 쓸 선크림은 필요하겠지?" },
    { id: "floor-07-silver-ring", label: "데일리 주얼리 브랜드", category: "signature", recommendationTargetType: "brand", assetPath: "/assets/rooms/07/items/floor-07-silver-ring.png", x: 70, y: 39, width: 10, height: 8, accent: "#d85b75", questionLabel: "주얼리", dialogue: "매일 착용해도 질리지 않을 반지를 찾고 있어. 어떤 브랜드가 좋을까?" },
    { id: "floor-07-dark-chocolate", label: "고카카오 다크 초콜릿", category: "food", recommendationTargetType: "specific_product", assetPath: "/assets/rooms/07/items/floor-07-dark-chocolate.png", x: 29, y: 53, width: 10, height: 8, accent: "#d85b75", questionLabel: "다크 초콜릿", dialogue: "작업하다가 잠깐 쉬면서 먹을 다크 초콜릿을 골라 볼까?" },
    { id: "floor-07-mystery-novel", label: "미스터리 소설", category: "learning", recommendationTargetType: "specific_product", assetPath: "/assets/rooms/07/items/floor-07-mystery-novel.png", x: 58, y: 29, width: 10, height: 13, accent: "#d85b75", questionLabel: "추리 도서", dialogue: "오늘 밤에는 단서가 많은 미스터리 소설이 읽고 싶어. 뭐가 좋을까?" },
    { id: "floor-07-classical-ticket", label: "내한 공연", category: "space", recommendationTargetType: "space_service", assetPath: "/assets/rooms/07/items/floor-07-classical-ticket.png", x: 82, y: 27, width: 12, height: 9, accent: "#d85b75", questionLabel: "공연", dialogue: "오랜만에 공연을 보러 가고 싶어. 어떤 공연이 좋을까?" },
  ],
};

export const roomsByFloor: Record<number, RoomConfig> = { 6: room06, 7: room07 };

export function getRoomConfig(floor: number) {
  return roomsByFloor[floor];
}
