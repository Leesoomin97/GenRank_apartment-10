import type { RoomConfig, RoomItem } from "@/lib/shared/types";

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
    // Keep the full-body sprite box identical to floor 6; the initial foot point is on the rug.
    width: 0.17,
    height: 0.46,
    footOffset: 0.865,
    initial: { x: 0.28, y: 0.9 },
    floorBounds: { minX: 0, maxX: 1, minY: 0.56, maxY: 0.92 },
  },
  portraitPath: "/assets/rooms/07/character-portrait.png",
  welcomeDialogue: "어서 와. 이 방에서 마음에 드는 물건을 천천히 골라 봐.",
  items: [
    { id: "floor-07-lace-blouse", label: "여성 데일리룩 브랜드", category: "fashion", recommendationTargetType: "brand", assetPath: "/assets/rooms/07/items/floor-07-lace-blouse.png", x: 4.7, y: 25, width: 6.6, height: 20, accent: "#d85b75", questionLabel: "여성 의류", dialogue: "이런 분위기의 옷을 하나 더 골라 보고 싶어. 어느 브랜드가 좋을까?" },
    { id: "floor-07-sunscreen", label: "선크림", category: "grooming", recommendationTargetType: "specific_product", assetPath: "/assets/rooms/07/items/floor-07-sunscreen.png", x: 88.25, y: 48, width: 5.5, height: 9, accent: "#d85b75", questionLabel: "자외선 차단", dialogue: "햇빛은 여전히 부담스럽지만, 외출할 때 쓸 선크림은 필요하겠지?" },
    { id: "floor-07-silver-ring", label: "데일리 주얼리 브랜드", category: "signature", recommendationTargetType: "brand", assetPath: "/assets/rooms/07/items/floor-07-silver-ring.png", x: 22.6, y: 50.5, width: 8.8, height: 5.5, accent: "#d85b75", questionLabel: "주얼리", dialogue: "매일 착용해도 질리지 않을 반지를 찾고 있어. 어떤 브랜드가 좋을까?" },
    { id: "floor-07-dark-chocolate", label: "고카카오 다크 초콜릿", category: "food", recommendationTargetType: "specific_product", assetPath: "/assets/rooms/07/items/floor-07-dark-chocolate.png", x: 45.15, y: 64, width: 5.7, height: 10, accent: "#d85b75", questionLabel: "다크 초콜릿", dialogue: "작업하다가 잠깐 쉬면서 먹을 다크 초콜릿을 골라 볼까?" },
    { id: "floor-07-mystery-novel", label: "미스터리 소설", category: "learning", recommendationTargetType: "specific_product", assetPath: "/assets/rooms/07/items/floor-07-mystery-novel.png", x: 13.7, y: 46.5, width: 6.6, height: 10.5, accent: "#d85b75", questionLabel: "추리 도서", dialogue: "오늘 밤에는 단서가 많은 미스터리 소설이 읽고 싶어. 뭐가 좋을까?" },
    { id: "floor-07-classical-ticket", label: "내한 공연", category: "space", recommendationTargetType: "space_service", assetPath: "/assets/rooms/07/items/floor-07-classical-ticket.png", x: 84.85, y: 26, width: 6.3, height: 10, accent: "#d85b75", questionLabel: "공연", dialogue: "오랜만에 공연을 보러 가고 싶어. 어떤 공연이 좋을까?" },
  ],
};

const standardCharacterPlacement = (x: number, y = 0.9) => ({
  width: 0.17,
  height: 0.46,
  footOffset: 0.865,
  initial: { x, y },
  floorBounds: { minX: 0, maxX: 1, minY: 0.56, maxY: 0.92 },
});

function createFloorItem(
  floor: string,
  assetName: string,
  id: string,
  label: string,
  category: RoomItem["category"],
  recommendationTargetType: RoomItem["recommendationTargetType"],
  x: number,
  y: number,
  width: number,
  height: number,
  questionLabel: string,
  dialogue: string,
): RoomItem {
  return {
    id,
    label,
    category,
    recommendationTargetType,
    assetPath: `/assets/rooms/${floor}/items/${assetName}`,
    x,
    y,
    width,
    height,
    accent: "#f6b54e",
    questionLabel,
    dialogue,
  };
}

export const room01: RoomConfig = {
  floor: 1,
  resident: "Hana / 하나",
  residentName: "하나",
  residentCode: "HANA",
  residentRole: "프리랜서 일러스트레이터 · 도시 탈출 모리걸",
  backgroundPath: "/assets/rooms/01/room-background.png",
  characterPath: "/assets/rooms/01/character-sprite.png",
  characterPlacement: standardCharacterPlacement(0.64),
  portraitPath: "/assets/rooms/01/character-portrait.png",
  welcomeDialogue: "어서 와. 여기서 마음에 드는 물건을 천천히 찾아 봐.",
  items: [
    createFloorItem("01", "floor-01-dress.png", "floor-01-dress", "데일리 원피스 브랜드", "fashion", "brand", 4, 18, 6.6, 20, "내추럴 패션", "편하게 입으면서도 분위기 있는 원피스를 찾고 있어. 어느 브랜드가 좋을까?"),
    createFloorItem("01", "floor-01-solid-soap.png", "floor-01-solid-soap", "향 좋은 바디워시", "grooming", "specific_product", 17.25, 47, 5.5, 9, "바디워시", "고형 비누 대신 향이 오래가는 바디워시로 바꿔 볼까 해. 뭐가 좋을까?"),
    createFloorItem("01", "floor-01-rattan-basket.png", "floor-01-rattan-basket", "리빙박스 브랜드", "signature", "brand", 27.6, 61, 8.8, 10, "리빙 수납", "이 바구니 대신 물건을 더 깔끔하게 정리할 리빙박스를 골라 볼까?"),
    createFloorItem("01", "floor-01-plant.png", "floor-01-plant", "실내 공기정화 식물", "learning", "specific_product", 26.6, 38, 8.8, 14, "실내 식물", "집 안 공기를 산뜻하게 해 줄 식물을 하나 들이고 싶어. 어떤 게 좋을까?"),
    createFloorItem("01", "floor-01-honey.png", "floor-01-honey", "소스·조미료 브랜드", "food", "brand", 73.15, 49, 5.7, 10, "소스·조미료", "요리에 쓸 소스와 조미료를 새로 장만하려고 해. 어떤 브랜드가 좋을까?"),
    createFloorItem("01", "floor-01-travel-postcard.png", "floor-01-travel-postcard", "국내 섬 여행지", "space", "space_service", 79.85, 22, 6.3, 10, "국내 섬 여행", "엽서를 보고 있자니 조용한 섬으로 떠나고 싶어졌어. 어디가 좋을까?"),
  ],
};

export const room02: RoomConfig = {
  floor: 2,
  resident: "Sophie / 소피",
  residentName: "소피",
  residentCode: "SOPHIE",
  residentRole: "파티시에 · 친구들 먹여 살리는 금손",
  backgroundPath: "/assets/rooms/02/room-background.png",
  characterPath: "/assets/rooms/02/character-sprite.png",
  characterPlacement: standardCharacterPlacement(0.48, 0.93),
  portraitPath: "/assets/rooms/02/character-portrait.png",
  welcomeDialogue: "어서 와. 오늘은 어떤 주방 물건이 궁금해?",
  items: [
    createFloorItem("02", "floor-02-apron.png", "floor-02-apron", "요리 유튜버", "fashion", "specific_product", 2.7, 22, 6.6, 20, "요리 콘텐츠", "앞치마를 두르고 새로운 요리를 해 보고 싶어. 따라 하기 쉬운 채널이 있을까?"),
    createFloorItem("02", "floor-02-hand-cream.png", "floor-02-hand-cream", "손 보습 핸드크림", "grooming", "specific_product", 71, 46, 5.5, 9, "핸드크림", "손을 자주 씻어서 거칠어졌어. 촉촉하게 관리할 핸드크림이 뭐가 좋을까?"),
    createFloorItem("02", "floor-02-stand-mixer.png", "floor-02-stand-mixer", "소형 주방가전 브랜드", "signature", "brand", 80.6, 48, 8.8, 10, "주방 소형가전", "스탠드 믹서 같은 소형 주방가전을 새로 장만할까 해. 어떤 브랜드가 좋을까?"),
    createFloorItem("02", "floor-02-cookbook.png", "floor-02-cookbook", "초보용 요리책", "learning", "specific_product", 18.7, 41.5, 6.6, 10.5, "요리책", "처음 따라 만들기 좋은 요리책을 한 권 사 볼까 해. 어떤 책이 좋을까?"),
    createFloorItem("02", "floor-02-butter.png", "floor-02-butter", "천연 버터 브랜드", "food", "brand", 47.15, 44, 5.7, 10, "버터", "구움과자에 쓸 맛있는 천연 버터를 찾고 있어. 어떤 브랜드가 좋을까?"),
    createFloorItem("02", "floor-02-bakery-box.png", "floor-02-bakery-box", "택배로 주문할 빵집", "space", "space_service", 27, 58, 6.3, 10, "택배 빵집", "집에서도 맛있는 빵을 받아 보고 싶어. 택배로 주문하기 좋은 빵집이 있을까?"),
  ],
};

export const room03: RoomConfig = {
  floor: 3,
  resident: "Tyler / 타일러",
  residentName: "타일러",
  residentCode: "TYLER",
  residentRole: "서핑 강사 · 캘리포니아 핫바디",
  backgroundPath: "/assets/rooms/03/room-background.png",
  characterPath: "/assets/rooms/03/character-sprite.png",
  characterPlacement: standardCharacterPlacement(0.74, 0.89),
  portraitPath: "/assets/rooms/03/character-portrait.png",
  welcomeDialogue: "어서 와. 바다 생각하면서 천천히 둘러봐.",
  items: [
    createFloorItem("03", "floor-03-swimwear.png", "floor-03-swimwear", "실내 수영복 브랜드", "fashion", "brand", 1.7, 15, 6.6, 20, "수영복", "바다 말고 실내 수영장에서도 운동하려고 해. 수영복은 어느 브랜드가 좋을까?"),
    createFloorItem("03", "floor-03-sunscreen.png", "floor-03-sunscreen", "끈적이지 않는 남성 선크림", "grooming", "specific_product", 8.25, 41, 5.5, 9, "남성 선크림", "야외 활동을 즐기다 보니 끈적이지 않는 선크림이 필요해. 어떤 게 좋을까?"),
    createFloorItem("03", "floor-03-action-camera.png", "floor-03-action-camera", "취미용 미러리스 카메라", "signature", "specific_product", 23.6, 44, 8.8, 7, "미러리스 카메라", "액션캠으로 영상을 찍다 보니 사진도 취미로 시작하고 싶어졌어. 어떤 카메라가 좋을까?"),
    createFloorItem("03", "floor-03-surfboard.png", "floor-03-surfboard", "국내 해수욕장", "learning", "space_service", 80.05, 43, 9.9, 30, "국내 해수욕장", "서핑보드를 보니 바다로 떠나고 싶네. 국내에서 가 볼 만한 곳이 어디일까?"),
    createFloorItem("03", "floor-03-sports-drink.png", "floor-03-sports-drink", "스포츠음료", "food", "specific_product", 50.15, 58, 5.7, 10, "스포츠 음료", "운동 중 수분을 보충할 스포츠 음료를 골라 볼까?"),
    createFloorItem("03", "floor-03-beach-towel.png", "floor-03-beach-towel", "가성비 좋은 스포츠용품 브랜드", "space", "brand", 91.85, 27, 6.3, 10, "스포츠용품", "운동용품을 좀 새로 장만하려고 해. 가성비 좋은 브랜드가 어디일까?"),
  ],
};

export const room04: RoomConfig = {
  floor: 4,
  resident: "Chloe / 클로이",
  residentName: "클로이",
  residentCode: "CHLOE",
  residentRole: "뷰티 콘텐츠 크리에이터 · 핑크 없이는 갓생 불가",
  backgroundPath: "/assets/rooms/04/room-background.png",
  characterPath: "/assets/rooms/04/character-sprite.png",
  characterPlacement: standardCharacterPlacement(0.54),
  portraitPath: "/assets/rooms/04/character-portrait.png",
  welcomeDialogue: "어서 와. 오늘도 예쁘고 즐겁게 골라 보자!",
  items: [
    createFloorItem("04", "floor-04-activewear.png", "floor-04-activewear", "애슬레저 브랜드", "fashion", "brand", 3.7, 23, 6.6, 20, "애슬레저", "일상복처럼 입기 좋은 애슬레저 브랜드가 궁금해. 어디가 좋을까?"),
    createFloorItem("04", "floor-04-lipstick.png", "floor-04-lipstick", "매트 립스틱 브랜드", "grooming", "brand", 17, 46, 5.5, 9, "매트 립스틱", "이번엔 매트한 립스틱을 사고 싶은데 어느 브랜드가 좋을까?"),
    createFloorItem("04", "floor-04-tumbler.png", "floor-04-tumbler", "보온 텀블러 브랜드", "signature", "brand", 35.6, 59, 8.8, 10, "텀블러", "오래 따뜻하게 마실 수 있는 텀블러 브랜드를 골라 볼까?"),
    createFloorItem("04", "floor-04-yoga-mat.png", "floor-04-yoga-mat", "미끄럽지 않은 요가매트", "learning", "specific_product", 70, 77, 6.6, 10.5, "요가매트", "요가할 때 매트가 자꾸 밀려서 새로 사려고 해. 어떤 게 좋을까?"),
    createFloorItem("04", "floor-04-strawberry-smoothie.png", "floor-04-strawberry-smoothie", "카페 프랜차이즈", "food", "brand", 52.15, 59, 5.7, 10, "카페 프랜차이즈", "오늘은 스무디를 어디 브랜드에서 시켜 먹을까?"),
    createFloorItem("04", "floor-04-pilates-membership.png", "floor-04-pilates-membership", "필라테스 센터", "space", "space_service", 19.85, 35, 6.3, 10, "필라테스 센터", "체형 교정에 도움이 되는 필라테스 센터가 어디일까?"),
  ],
};

export const room05: RoomConfig = {
  floor: 5,
  resident: "Oliver / 올리버",
  residentName: "올리버",
  residentCode: "OLIVER",
  residentRole: "문학 대학원생 · 도서관 단골 학생회장 오빠",
  backgroundPath: "/assets/rooms/05/room-background.png",
  characterPath: "/assets/rooms/05/character-sprite.png",
  characterPlacement: standardCharacterPlacement(0.48),
  portraitPath: "/assets/rooms/05/character-portrait.png",
  welcomeDialogue: "어서 와. 책장 사이에서 천천히 골라 봐.",
  items: [
    createFloorItem("05", "floor-05-knit-vest.png", "floor-05-knit-vest", "니트 조끼 브랜드", "fashion", "brand", 45.7, 47, 6.6, 20, "프레피 의류", "셔츠 위에 겹쳐 입을 니트 조끼를 하나 골라 볼까?"),
    createFloorItem("05", "floor-05-lip-balm.png", "floor-05-lip-balm", "보습 립밤", "grooming", "specific_product", 92.25, 52, 5.5, 9, "립밤", "책을 읽다 보니 입술이 건조하네. 촉촉한 립밤이 뭐가 좋을까?"),
    createFloorItem("05", "floor-05-fountain-pen.png", "floor-05-fountain-pen", "입문용 만년필", "signature", "specific_product", 85.6, 54.5, 8.8, 5.5, "만년필", "필기를 새로 시작해 보려고 해. 입문용 만년필을 추천해 줄래?"),
    createFloorItem("05", "floor-05-literature-book.png", "floor-05-literature-book", "로맨스 소설", "learning", "specific_product", 5.7, 38.5, 6.6, 10.5, "로맨스 소설", "오늘은 로맨스 소설을 읽고 싶은 기분이야. 어떤 책을 읽어 볼까?"),
    createFloorItem("05", "floor-05-teacup.png", "floor-05-teacup", "차(티) 브랜드", "food", "brand", 43.15, 62, 5.7, 10, "차 브랜드", "책을 읽으며 차 한 잔 마시고 싶어. 어떤 차 브랜드가 좋을까?"),
    createFloorItem("05", "floor-05-lp.png", "floor-05-lp", "소장용 LP 앨범", "space", "specific_product", 5.85, 28, 6.3, 10, "LP 앨범", "오래 간직할 LP 앨범을 하나 고르고 싶어. 어떤 앨범이 좋을까?"),
  ],
};

export const room08: RoomConfig = {
  floor: 8,
  resident: "Madison / 매디슨",
  residentName: "매디슨",
  residentCode: "MADISON",
  residentRole: "패션 PR 매니저 · 맨해튼 파티 퀸카",
  backgroundPath: "/assets/rooms/08/room-background.png",
  characterPath: "/assets/rooms/08/character-sprite.png",
  characterPlacement: standardCharacterPlacement(0.52),
  portraitPath: "/assets/rooms/08/character-portrait.png",
  welcomeDialogue: "어서 와. 오늘 밤 파티 준비를 같이 해 볼까?",
  items: [
    createFloorItem("08", "floor-08-party-dress.png", "floor-08-party-dress", "여성 원피스 브랜드", "fashion", "brand", 22.7, 18, 6.6, 20, "여성 원피스", "예쁜 원피스를 하나 더 사고 싶은데, 어느 여성복 브랜드가 좋을까?"),
    createFloorItem("08", "floor-08-perfume.png", "floor-08-perfume", "입문용 향수", "grooming", "specific_product", 6.25, 43, 5.5, 9, "입문용 향수", "향수를 제대로 골라 보고 싶어. 입문자에게 좋은 향수가 있을까?"),
    createFloorItem("08", "floor-08-instant-camera.png", "floor-08-instant-camera", "카메라 필터 앱", "signature", "specific_product", 13.6, 42, 8.8, 7, "카메라 앱", "즉석카메라처럼 휴대폰 사진도 예쁘게 찍고 싶어. 어떤 앱이 좋을까?"),
    createFloorItem("08", "floor-08-speaker.png", "floor-08-speaker", "휴대용 블루투스 스피커", "learning", "specific_product", 79.7, 34.5, 6.6, 10.5, "블루투스 스피커", "파티 분위기를 살려 줄 휴대용 스피커를 골라 볼까?"),
    createFloorItem("08", "floor-08-cocktail.png", "floor-08-cocktail", "데이트 레스토랑", "food", "space_service", 49.15, 56, 5.7, 10, "데이트 레스토랑", "분위기 좋은 곳에서 데이트하고 싶어. 어떤 레스토랑에 가 볼까?"),
    createFloorItem("08", "floor-08-travel-card.png", "floor-08-travel-card", "투어·액티비티 예약 플랫폼", "space", "space_service", 83.85, 23, 6.3, 10, "투어 예약", "이번 여행에서는 재미있는 투어도 예약해 보고 싶어. 어떤 플랫폼을 이용할까?"),
  ],
};

export const room09: RoomConfig = {
  floor: 9,
  resident: "Victoria / 빅토리아",
  residentName: "빅토리아",
  residentCode: "VICTORIA",
  residentRole: "투자은행 임원 · 연봉 3억 냉미녀",
  backgroundPath: "/assets/rooms/09/room-background.png",
  characterPath: "/assets/rooms/09/character-sprite.png",
  characterPlacement: standardCharacterPlacement(0.46),
  portraitPath: "/assets/rooms/09/character-portrait.png",
  welcomeDialogue: "어서 와. 효율적인 선택만 골라서 보여 줄게.",
  items: [
    createFloorItem("09", "floor-09-jacket.png", "floor-09-jacket", "여성 출근용 정장 브랜드", "fashion", "brand", 0.7, 23, 6.6, 20, "여성 정장", "출근할 때 입을 정장 세트를 새로 사고 싶어. 어느 브랜드가 좋을까?"),
    createFloorItem("09", "floor-09-serum.png", "floor-09-serum", "비타민C 세럼", "grooming", "specific_product", 77.25, 42, 5.5, 9, "비타민C 세럼", "관리 루틴에 넣을 비타민C 세럼을 고르고 있어. 어떤 게 좋을까?"),
    createFloorItem("09", "floor-09-handbag.png", "floor-09-handbag", "여성 출근 가방", "signature", "specific_product", 83, 57, 8.8, 10, "출근 가방", "서류와 노트북을 넣을 출근 가방을 새로 살까 해. 어떤 게 좋을까?"),
    createFloorItem("09", "floor-09-english-book.png", "floor-09-english-book", "비즈니스 영어 학원", "learning", "education_provider", 42.7, 46.5, 6.6, 10.5, "비즈니스 영어", "일하면서 영어를 더 잘 쓰고 싶어. 직장인 비즈니스 영어 학원은 어디가 좋을까?"),
    createFloorItem("09", "floor-09-lunchbox.png", "floor-09-lunchbox", "도시락 정기배송", "food", "space_service", 19.15, 46, 5.7, 10, "도시락 배송", "식단을 관리하면서도 바쁜 날에 챙겨 먹을 도시락을 찾아 볼까?"),
    createFloorItem("09", "floor-09-hotel-key.png", "floor-09-hotel-key", "비즈니스호텔", "space", "space_service", 88.85, 30, 6.3, 10, "비즈니스호텔", "출장 때 머물기 좋은 가성비 비즈니스호텔을 골라 볼까?"),
  ],
};

export const room10: RoomConfig = {
  floor: 10,
  resident: "Adrian / 애드리언",
  residentName: "애드리언",
  residentCode: "ADRIAN",
  residentRole: "건축가 · 자기관리 끝판왕 광공",
  backgroundPath: "/assets/rooms/10/room-background.png",
  characterPath: "/assets/rooms/10/character-sprite.png",
  characterPlacement: standardCharacterPlacement(0.5),
  portraitPath: "/assets/rooms/10/character-portrait.png",
  welcomeDialogue: "어서 와. 필요한 것만 정확하게 골라 보자.",
  items: [
    createFloorItem("10", "floor-10-shirt.png", "floor-10-shirt", "구김 적은 와이셔츠 브랜드", "fashion", "brand", 0.5, 25, 6.6, 20, "와이셔츠", "관리하기 편한 와이셔츠를 찾고 있어. 구김이 덜 가는 브랜드가 어디일까?"),
    createFloorItem("10", "floor-10-shaver.png", "floor-10-shaver", "전기면도기", "grooming", "specific_product", 15, 49, 5.5, 9, "전기면도기", "아침 루틴을 더 간결하게 만들 전기면도기를 골라 볼까?"),
    createFloorItem("10", "floor-10-watch.png", "floor-10-watch", "데일리 손목시계", "signature", "specific_product", 71.28, 52.85, 11.44, 7.15, "손목시계", "매일 차도 질리지 않을 손목시계를 찾고 있어. 어떤 게 좋을까?"),
    createFloorItem("10", "floor-10-notebook.png", "floor-10-notebook", "노트·다이어리", "learning", "specific_product", 50.7, 49.5, 6.6, 10.5, "노트·다이어리", "일정을 정리할 노트와 다이어리를 하나 골라 볼까?"),
    createFloorItem("10", "floor-10-water.png", "floor-10-water", "생수 브랜드", "food", "brand", 29, 48, 5.7, 10, "생수", "매일 마실 물인 만큼 물맛 좋은 생수 브랜드를 고르고 싶어."),
    createFloorItem("10", "floor-10-gym.png", "floor-10-gym", "헬스장 체인", "space", "space_service", 13.85, 30, 6.3, 10, "헬스장", "꾸준히 운동할 수 있는 헬스장 체인을 알아보고 있어. 어디가 좋을까?"),
  ],
};

export const roomsByFloor: Record<number, RoomConfig> = {
  1: room01,
  2: room02,
  3: room03,
  4: room04,
  5: room05,
  6: room06,
  7: room07,
  8: room08,
  9: room09,
  10: room10,
};

export function getRoomConfig(floor: number) {
  return roomsByFloor[floor];
}
