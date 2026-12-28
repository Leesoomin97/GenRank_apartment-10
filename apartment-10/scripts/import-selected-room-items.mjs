// Import only already-downloaded question results. This script never calls GenRank.
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import pg from "pg";
import { createRequire } from "node:module";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
process.loadEnvFile(path.join(root, ".env.local"));

const nodeRequire = createRequire(`${root}/package.json`);
const ts = nodeRequire("typescript");
const Module = nodeRequire("node:module");
const resolveFilename = Module._resolveFilename;
Module._resolveFilename = function (request, parent, ...rest) {
  const resolved = request.startsWith("@/") ? path.join(root, request.slice(2)) : request;
  return resolveFilename.call(this, resolved, parent, ...rest);
};
nodeRequire.extensions[".ts"] = (module, filename) => {
  const source = fs.readFileSync(filename, "utf8");
  const compiled = ts.transpileModule(source, {
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022, esModuleInterop: true },
    fileName: filename,
  });
  module._compile(compiled.outputText, filename);
};

const { selectRelatedInfoLink } = nodeRequire(path.join(root, "lib/server/relatedInfoLink.ts"));

const scope = { language: "ko", region: "national" };
const mappings = [
  { floor: 1, itemId: "floor-01-dress", slot: 1, kind: "여성 원피스", targetType: "brand", slug: "everyday-casual-dresses", sourceCategory: "products-fashion-dresses", reason: "캐주얼 원피스 이미지와 데일리 원피스 브랜드 질문이 직접 일치합니다." },
  { floor: 1, itemId: "floor-01-plant", slot: 4, kind: "실내 식물", targetType: "brand", slug: "plants-indoor-air-quality-ko", sourceCategory: "animals-plants", reason: "화분 이미지와 실내 식물 추천 질문이 직접 일치합니다." },
  { floor: 2, itemId: "floor-02-hand-cream", slot: 2, kind: "핸드크림", targetType: "specific_product", slug: "hand-creams-dry-cracked-hands-ko", sourceCategory: "products-beauty-body-lotion", reason: "핸드크림 이미지와 손 보습 핸드크림 질문이 직접 일치합니다." },
  { floor: 3, itemId: "floor-03-swimwear", slot: 1, kind: "수영복·서핑웨어", targetType: "brand", slug: "fashion-activewear-best-general", sourceCategory: "products-fashion-activewear", reason: "보드숏 이미지와 실내 수영장 수영복 브랜드 질문이 직접 일치합니다." },
  { floor: 3, itemId: "floor-03-sunscreen", slot: 2, kind: "남성 선크림", targetType: "specific_product", slug: "beauty-mens-best-general-4", sourceCategory: "products-beauty-mens", reason: "최종 매핑 문서의 남성 선크림 질문으로 교체합니다." },
  { floor: 3, itemId: "floor-03-beach-towel", slot: 6, kind: "스포츠용품 브랜드", targetType: "brand", slug: "sports-best-general-10", sourceCategory: "products-sports", reason: "최종 매핑 문서의 스포츠용품 브랜드 질문으로 교체합니다." },
  { floor: 4, itemId: "floor-04-activewear", slot: 1, kind: "여성 운동복", targetType: "brand", slug: "fashion-activewear-best-daily-athleisure", sourceCategory: "products-fashion-activewear", reason: "운동복 이미지와 애슬레저 브랜드 질문이 직접 일치합니다." },
  { floor: 4, itemId: "floor-04-pilates-membership", slot: 6, kind: "필라테스 스튜디오", targetType: "space_service", slug: "fitness-yoga-best-rehab-posture", sourceCategory: "services-fitness-yoga", reason: "필라테스 회원권 이미지와 필라테스 센터 질문이 직접 일치합니다." },
  { floor: 5, itemId: "floor-05-knit-vest", slot: 1, kind: "남성 니트", targetType: "brand", slug: "knit-vests-over-shirts", sourceCategory: "products-fashion-knitwear", reason: "니트 조끼 이미지와 셔츠 위 니트 조끼 브랜드 질문이 직접 일치합니다." },
  { floor: 5, itemId: "floor-05-lip-balm", slot: 2, kind: "립밤", targetType: "specific_product", slug: "beauty-lip-best-general-3", sourceCategory: "products-beauty-lip", reason: "립밤 이미지와 촉촉한 립밤 질문이 직접 일치합니다." },
  { floor: 5, itemId: "floor-05-fountain-pen", slot: 3, kind: "만년필", targetType: "specific_product", slug: "office-pens-best-general-2", sourceCategory: "products-office-pens", reason: "만년필 이미지와 입문용 만년필 질문이 직접 일치합니다." },
  { floor: 5, itemId: "floor-05-teacup", slot: 5, kind: "차·티", targetType: "brand", slug: "food-tea-best-general", sourceCategory: "products-food-tea", reason: "찻잔 이미지와 차 브랜드 질문이 직접 일치합니다." },
  { floor: 5, itemId: "floor-05-lp", slot: 6, kind: "LP 음반", targetType: "specific_product", slug: "books-best-general-5", sourceCategory: "products-books", reason: "LP 이미지와 LP로 소장할 앨범 질문이 직접 일치합니다." },
  { floor: 2, itemId: "floor-02-butter", slot: 5, kind: "버터", targetType: "specific_product", slug: "food-dairy-best-cheese-butter", sourceCategory: "products-food-dairy", reason: "버터 이미지와 천연 버터 브랜드 질문이 직접 일치합니다." },
  { floor: 2, itemId: "floor-02-bakery-box", slot: 6, kind: "베이커리", targetType: "brand", slug: "mail-order-bakery-bread", sourceCategory: "products-food-bread", reason: "빵 상자 이미지와 빵집 추천 질문이 직접 일치합니다." },
  { floor: 4, itemId: "floor-04-lipstick", slot: 2, kind: "매트 립스틱", targetType: "brand", slug: "beauty-lip-best-general-2", sourceCategory: "products-beauty-lip", reason: "최종 매핑 문서의 매트 립스틱 브랜드 질문으로 교체합니다." },
  { floor: 4, itemId: "floor-04-yoga-mat", slot: 4, kind: "요가 매트", targetType: "specific_product", slug: "sports-fitness-best-general-4", sourceCategory: "products-sports-fitness", reason: "최종 매핑 문서의 미끄럼 방지 요가매트 질문으로 교체합니다." },
  { floor: 7, itemId: "floor-07-silver-ring", slot: 3, kind: "실버 주얼리", targetType: "brand", slug: "fashion-jewelry-best-daily-jewelry", sourceCategory: "products-fashion-jewelry", reason: "은반지 이미지와 데일리 주얼리 브랜드 질문이 직접 일치합니다." },
  { floor: 7, itemId: "floor-07-dark-chocolate", slot: 4, kind: "다크 초콜릿", targetType: "specific_product", slug: "food-chocolate-best-dark-chocolate", sourceCategory: "products-food-chocolate", reason: "다크초콜릿 이미지와 고카카오 다크초콜릿 질문이 직접 일치합니다." },
  { floor: 7, itemId: "floor-07-mystery-novel", slot: 5, kind: "추리소설", targetType: "specific_product", slug: "mystery-novels-ever-written-ko", sourceCategory: "content-books", reason: "추리소설 이미지와 미스터리 소설 질문이 직접 일치합니다." },
  { floor: 8, itemId: "floor-08-perfume", slot: 2, kind: "입문용 향수", targetType: "specific_product", slug: "perfumes-someone-buying-first-fragrance-ko", sourceCategory: "products-beauty-fragrance", reason: "최종 매핑 문서의 향수 입문자 질문으로 교체합니다." },
  { floor: 8, itemId: "floor-08-speaker", slot: 4, kind: "블루투스 스피커", targetType: "specific_product", slug: "electronics-speakers-best-general", sourceCategory: "products-electronics-speakers", reason: "휴대용 스피커 이미지와 블루투스 스피커 질문이 직접 일치합니다." },
  { floor: 8, itemId: "floor-08-travel-card", slot: 6, kind: "여행 상품 예약", targetType: "space_service", slug: "travel-booking-best-general-2", sourceCategory: "services-travel-booking", reason: "여행 카드 이미지와 투어·액티비티 예약 플랫폼 질문이 가장 가까운 후보입니다." },
  { floor: 9, itemId: "floor-09-jacket", slot: 1, kind: "여성 출근 정장", targetType: "brand", slug: "fashion-suits-best-general-4", sourceCategory: "products-fashion-suits", reason: "최종 매핑 문서의 여성 출근용 정장 세트 질문으로 교체합니다." },
  { floor: 9, itemId: "floor-09-serum", slot: 2, kind: "세럼·앰플", targetType: "specific_product", slug: "beauty-serum-best-general", sourceCategory: "products-beauty-serum", reason: "세럼 이미지와 비타민C 세럼 질문이 직접 일치합니다." },
  { floor: 9, itemId: "floor-09-handbag", slot: 3, kind: "여성 가방", targetType: "brand", slug: "fashion-bags-best-work-bags", sourceCategory: "products-fashion-bags", reason: "핸드백 이미지와 여성 직장인 출근 가방 질문이 직접 일치합니다." },
  { floor: 9, itemId: "floor-09-english-book", slot: 4, kind: "영어 학습 서비스", targetType: "space_service", slug: "education-english-best-business", sourceCategory: "services-education-english", reason: "영어 교재 이미지와 직장인 비즈니스 영어 학원 질문이 가장 가까운 후보입니다." },
  { floor: 9, itemId: "floor-09-hotel-key", slot: 6, kind: "비즈니스 호텔", targetType: "space_service", slug: "accommodations-best-general", sourceCategory: "places-accommodations", reason: "호텔 카드 이미지와 비즈니스호텔 질문이 직접 일치합니다." },
  { floor: 10, itemId: "floor-10-shirt", slot: 1, kind: "남성 셔츠", targetType: "brand", slug: "fashion-suits-best-general-3", sourceCategory: "products-fashion-suits", reason: "셔츠 이미지와 와이셔츠 브랜드 질문이 직접 일치합니다." },
  { floor: 10, itemId: "floor-10-shaver", slot: 2, kind: "전기면도기", targetType: "specific_product", slug: "beauty-grooming-best-electric-shaver", sourceCategory: "products-beauty-grooming", reason: "전기면도기 이미지와 전기면도기 질문이 직접 일치합니다." },
  { floor: 10, itemId: "floor-10-watch", slot: 3, kind: "손목시계", targetType: "brand", slug: "watches-everyday-wear-ko", sourceCategory: "products-fashion-watches", reason: "손목시계 이미지와 일상용 시계 질문이 직접 일치합니다." },
  { floor: 10, itemId: "floor-10-notebook", slot: 4, kind: "다이어리·플래너", targetType: "specific_product", slug: "notebooks-planners-ko", sourceCategory: "products-office-notebooks", reason: "노트 이미지와 다이어리·플래너 질문이 직접 일치합니다." },
  { floor: 10, itemId: "floor-10-water", slot: 5, kind: "생수", targetType: "brand", slug: "food-water-best-general", sourceCategory: "products-food-water", reason: "생수병 이미지와 생수 브랜드 질문이 직접 일치합니다." },
  { floor: 10, itemId: "floor-10-gym", slot: 6, kind: "헬스장", targetType: "space_service", slug: "gym-chains-overall-ko", sourceCategory: "services-fitness-gyms", reason: "회원권 이미지와 헬스장 체인 질문이 직접 일치합니다." },
  { floor: 3, itemId: "floor-03-sports-drink", slot: 5, kind: "스포츠 음료", targetType: "specific_product", slug: "sports-drinks-hydration-during-workouts-ko", sourceCategory: "products-food-energy-drinks", reason: "스포츠음료 이미지와 운동 중 수분 보충용 스포츠 음료 질문이 직접 일치합니다." },
  { floor: 4, itemId: "floor-04-tumbler", slot: 3, kind: "텀블러", targetType: "specific_product", slug: "home-tableware-best-tumbler", sourceCategory: "products-home-tableware", reason: "텀블러 이미지와 보온 텀블러 브랜드 질문이 직접 일치합니다." },
  { floor: 9, itemId: "floor-09-lunchbox", slot: 5, kind: "도시락 서비스", targetType: "space_service", slug: "food-best-general-3", sourceCategory: "services-food", reason: "도시락 이미지와 도시락 정기배송 서비스 질문이 직접 일치합니다." },
  { floor: 7, itemId: "floor-07-sunscreen", slot: 2, kind: "선크림", targetType: "specific_product", slug: "sunscreens-ko", sourceCategory: "products-beauty-suncare", reason: "기존 3층 선크림과 동일한 등록 질문을 재사용합니다." },
  { floor: 8, itemId: "floor-08-instant-camera", slot: 3, kind: "카메라 앱", targetType: "specific_product", slug: "creative-photo-best-general-2", sourceCategory: "products-electronics-cameras", reason: "최종 매핑 문서의 필터 카메라 앱 질문으로 교체합니다." },
  { floor: 1, itemId: "floor-01-travel-postcard", slot: 6, kind: "국내 섬 여행지", targetType: "space_service", slug: "travel-islands-best-general", sourceCategory: "places-travel-islands", reason: "최종 매핑 문서의 국내 섬 여행지 질문으로 교체합니다." },
  { floor: 8, itemId: "floor-08-party-dress", slot: 1, kind: "여성 원피스 브랜드", targetType: "brand", slug: "womens-dress-brands-ko", sourceCategory: "products-fashion-dresses", reason: "최종 매핑 문서의 여성복 원피스 브랜드 질문으로 교체합니다." },
  { floor: 1, itemId: "floor-01-solid-soap", slot: 2, kind: "바디클렌저", targetType: "specific_product", slug: "beauty-bath-best-body-wash", sourceCategory: "products-beauty-bath", reason: "고형 비누 질문은 없고, 1차 재검색 후보인 바디클렌저와 가장 가까운 바디워시 질문을 검토 대상으로 사용합니다." },
  { floor: 1, itemId: "floor-01-rattan-basket", slot: 3, kind: "수납용품", targetType: "brand", slug: "home-storage-best-living-box", sourceCategory: "products-home-storage", reason: "라탄 바구니 질문은 없고, 1차 후보인 수납용품 중 리빙박스 브랜드 질문을 검토 대상으로 사용합니다." },
  { floor: 2, itemId: "floor-02-stand-mixer", slot: 3, kind: "주방 소형가전", targetType: "specific_product", slug: "home-appliances-small-best-general", sourceCategory: "products-home-appliances-small", reason: "스탠드 믹서 질문은 없고, 주방 소형가전 브랜드 질문을 검토 대상으로 사용합니다." },
  { floor: 2, itemId: "floor-02-cookbook", slot: 4, kind: "초보용 요리책", targetType: "specific_product", slug: "recipes-best-general-2", sourceCategory: "content-recipes", reason: "최종 매핑 문서의 요리 초보용 요리책 질문으로 교체합니다." },
  { floor: 3, itemId: "floor-03-action-camera", slot: 3, kind: "취미용 미러리스 카메라", targetType: "specific_product", slug: "electronics-cameras-best-general", sourceCategory: "products-electronics-cameras", reason: "최종 매핑 문서의 취미용 미러리스 카메라 질문으로 교체합니다." },
  { floor: 4, itemId: "floor-04-strawberry-smoothie", slot: 5, kind: "카페 브랜드", targetType: "space_service", slug: "cafes-best-general", sourceCategory: "places-cafes", reason: "스무디 전문 질문은 없고, 카페 프랜차이즈 순위 질문을 검토 대상으로 사용합니다." },
  { floor: 7, itemId: "floor-07-lace-blouse", slot: 1, kind: "여성 셔츠·블라우스", targetType: "brand", slug: "fashion-casual-best-general-3", sourceCategory: "products-fashion-casual", reason: "레이스 블라우스 질문은 없고, 30대 여성 데일리룩 의류 브랜드 질문을 검토 대상으로 사용합니다." },
  { floor: 7, itemId: "floor-07-classical-ticket", slot: 6, kind: "내한 공연", targetType: "space_service", slug: "entertainment-best-general-8", sourceCategory: "events-entertainment", reason: "최종 매핑 문서의 올해 내한 공연 질문으로 교체합니다." },
  { floor: 8, itemId: "floor-08-cocktail", slot: 5, kind: "바·라운지", targetType: "space_service", slug: "dining-best-date-dining", sourceCategory: "places-dining", reason: "칵테일 바·라운지 질문은 없고, 분위기 좋은 데이트 레스토랑 질문을 검토 대상으로 사용합니다." },
  { floor: 3, itemId: "floor-03-surfboard", slot: 4, kind: "국내 해변 여행지", targetType: "place", slug: "travel-beaches-best-general", sourceCategory: "places-travel-beaches", reason: "서핑 강습·해양스포츠 질문은 없고, 1순위 후보인 국내 해변 여행지 질문을 유사 매칭으로 사용합니다." },
  { floor: 1, itemId: "floor-01-honey", slot: 5, kind: "식품 브랜드", targetType: "brand", slug: "sauce-condiment-brands-ko", sourceCategory: "products-food-condiments", reason: "꿀·잼 전용 질문은 없고, 확정된 식품 브랜드 후보 질문을 사용합니다." },
  { floor: 2, itemId: "floor-02-apron", slot: 1, kind: "요리 콘텐츠", targetType: "space_service", slug: "creators-best-general-3", sourceCategory: "content-creators", reason: "앞치마·홈베이킹 용품 질문은 없고, 확정된 따라 하기 쉬운 요리 유튜버 질문을 사용합니다." },
  { floor: 5, itemId: "floor-05-literature-book", slot: 4, kind: "문학 콘텐츠", targetType: "specific_product", slug: "romance-novels-all-time-ko", sourceCategory: "content-books", reason: "고풍스러운 책의 장르가 확정되지 않아 확정된 로맨스 소설 질문을 사용합니다." },
];

const finalOnly = process.argv.includes("--final-only");
const finalUpdateIds = new Set([
  "floor-01-travel-postcard",
  "floor-02-cookbook",
  "floor-03-sunscreen",
  "floor-03-action-camera",
  "floor-03-beach-towel",
  "floor-04-lipstick",
  "floor-04-yoga-mat",
  "floor-07-classical-ticket",
  "floor-08-party-dress",
  "floor-08-perfume",
  "floor-08-instant-camera",
  "floor-09-jacket",
]);

function clientOptions(connectionString) {
  const url = new URL(connectionString);
  url.searchParams.delete("sslmode");
  url.searchParams.delete("sslrootcert");
  url.searchParams.delete("uselibpqcompat");
  const options = {
    connectionString: url.toString(),
    connectionTimeoutMillis: 10000,
    query_timeout: 15000,
    ssl: { rejectUnauthorized: true },
  };
  if (process.env.SUPABASE_CA_CERT_PATH) options.ssl.ca = fs.readFileSync(process.env.SUPABASE_CA_CERT_PATH, "utf8");
  return options;
}

function readResult(slug) {
  const file = path.join(root, "data/api-responses", `questions-results-ko-${slug}.json`);
  assert(fs.existsSync(file), `Missing local response: ${slug}`);
  const result = JSON.parse(fs.readFileSync(file, "utf8").replace(/^\uFEFF/, ""));
  assert.equal(result.question.slug, slug);
  assert.equal(result.question.region_id ?? "national", scope.region);
  assert(/^[0-9]{4}-[0-9]{2}-[0-9]{2}$/.test(result.week_start));
  assert(result.cells_4w.from_week <= result.cells_4w.to_week);
  return result;
}

function storedResponses(result) {
  return result.responses.map((response) => ({
    model_id: response.model_id,
    status: response.status,
    measured_at: response.measured_at ?? null,
    entities: response.entities ?? [],
    citations: response.citations ?? [],
  }));
}

function buildFixture(result, mapping) {
  const validResponses = result.responses.filter((response) => response.status === "ok");
  const modelNames = new Map(result.models.map((model) => [model.model_id, model.name]));
  const entityNames = new Map(result.entities.map((entity) => [entity.id, entity.name]));
  const fourWeekMentions = new Map();
  for (const cell of result.cells_4w.cells ?? []) fourWeekMentions.set(cell.entity_id, (fourWeekMentions.get(cell.entity_id) ?? 0) + cell.mentions);
  const candidates = new Map();
  let firstSeen = 0;
  for (const response of validResponses) {
    const seen = new Set();
    for (const entity of response.entities ?? []) {
      const key = entity.id || entity.slug;
      if (seen.has(key)) continue;
      seen.add(key);
      const candidate = candidates.get(key) ?? { id: key, name: entity.name, mentionCount: 0, firstSeen: firstSeen++, serviceRanks: new Map(), citations: new Map() };
      candidate.mentionCount += 1;
      candidate.serviceRanks.set(response.model_id, entity.rank);
      for (const citation of response.citations ?? []) if (citation.url && !candidate.citations.has(citation.url)) candidate.citations.set(citation.url, { title: citation.title || citation.url, url: citation.url, modelName: modelNames.get(response.model_id) ?? response.model_id });
      candidates.set(key, candidate);
    }
  }
  const weekly = [...candidates.values()].sort((a, b) => b.mentionCount - a.mentionCount || a.firstSeen - b.firstSeen || a.name.localeCompare(b.name, "ko")).slice(0, 3);
  const fourWeek = [...fourWeekMentions].filter(([id, count]) => count > 0 && entityNames.has(id)).map(([id, count]) => ({ id, name: entityNames.get(id), count })).sort((a, b) => b.count - a.count || a.name.localeCompare(b.name, "ko") || a.id.localeCompare(b.id)).slice(0, 3);
  const recommendations = fourWeek.map((candidate, index) => {
    const weeklyCandidate = candidates.get(candidate.id);
    const mentionCount = weeklyCandidate?.mentionCount ?? 0;
    const aiServices = result.models.map((model) => ({ modelId: model.model_id, name: model.name, rank: weeklyCandidate?.serviceRanks.get(model.model_id) ?? null, mentioned: weeklyCandidate?.serviceRanks.has(model.model_id) ?? false }));
    return {
      id: `genrank:${result.question.slug}:${candidate.id}`,
      rank: index + 1,
      name: candidate.name,
      kind: mapping.kind,
      note: `최근 4주 ${candidate.count}회 언급 · 이번 주 ${mentionCount}/${validResponses.length}개 유효 답변 언급`,
      mentionCount,
      validResponseCount: validResponses.length,
      fourWeekMentionCount: candidate.count,
      aiServices,
      citations: [...(weeklyCandidate?.citations.values() ?? [])],
      relatedLink: selectRelatedInfoLink({ name: candidate.name, targetType: mapping.targetType, weekStart: result.week_start, responses: result.responses }),
    };
  });
  return {
    itemId: mapping.itemId,
    question: result.question.text,
    questionSlug: result.question.slug,
    sourceLabel: "GenRank API 원본 응답 · 신규 층 자체 집계 (공식 종합 순위 아님)",
    measuredAt: result.week_start,
    periodStart: result.cells_4w.from_week,
    periodEnd: result.cells_4w.to_week,
    region: "ko / national",
    detailUrl: `https://www.genrank.com/ko-kr/q/${result.question.slug}`,
    validResponseCount: validResponses.length,
    weeklyRecommendations: weekly.map((candidate) => ({ id: candidate.id, name: candidate.name, mentionCount: candidate.mentionCount })),
    aiServiceResults: result.responses.map((response) => ({ modelId: response.model_id, name: modelNames.get(response.model_id) ?? response.model_id, status: response.status, recommendations: (response.entities ?? []).slice(0, 5).map((entity) => ({ name: entity.name, rank: entity.rank })) })),
    citations: [...new Map(validResponses.flatMap((response) => (response.citations ?? []).filter((citation) => citation.url).map((citation) => [citation.url, { title: citation.title || citation.url, url: citation.url, modelName: modelNames.get(response.model_id) ?? response.model_id }]))).values()],
    aggregationNote: "기본 TOP 3은 최근 4주 cells_4w.cells를 entity_id별로 합산하고 0회는 제외했습니다. 동률은 브랜드명 가나다순, 그다음 entity_id 오름차순입니다. 공식 종합 순위가 아닙니다.",
    recommendations,
  };
}

async function importOne(client, mapping, runId) {
  const result = readResult(mapping.slug);
  const fixture = buildFixture(result, mapping);
  await client.query("begin");
  try {
    await client.query("set local role apartment_writer");
    await client.query("select pg_advisory_xact_lock(hashtext($1), hashtext($2))", [scope.language + ":" + scope.region, result.week_start]);
    const question = await client.query("insert into apartment_data.questions (slug, original_text, language, region, original_url) values ($1, $2, $3, $4, $5) on conflict (slug, language, region) do update set original_text = excluded.original_text, original_url = excluded.original_url returning id", [mapping.slug, fixture.question, scope.language, scope.region, fixture.detailUrl]);
    const questionId = question.rows[0].id;
    if (finalOnly) {
      await client.query("update apartment_data.item_question_mappings set active = false where floor = $1 and item_id = $2 and question_id <> $3", [mapping.floor, mapping.itemId, questionId]);
    }
    const existingMeasurement = await client.query("select id from apartment_data.question_measurements where sync_run_id = $1 and question_id = $2", [runId, questionId]);
    const mappingRow = await client.query("insert into apartment_data.item_question_mappings (floor, slot, item_id, question_id, active) values ($1, $2, $3, $4, true) on conflict (floor, item_id, question_id) do update set active = true, slot = excluded.slot returning id", [mapping.floor, mapping.slot, mapping.itemId, questionId]);
    let measurementId = existingMeasurement.rows[0]?.id;
    if (!measurementId) {
      const measurement = await client.query("insert into apartment_data.question_measurements (sync_run_id, question_id, week_start, period_start, period_end, methodology_version, valid_response_count, ai_responses, models, entities, cells_4w, display_meta) values ($1, $2, $3, $4, $5, $6, $7, $8::jsonb, $9::jsonb, $10::jsonb, $11::jsonb, $12::jsonb) returning id", [runId, questionId, fixture.measuredAt, fixture.periodStart, fixture.periodEnd, result.methodology_version ?? null, fixture.validResponseCount, JSON.stringify(storedResponses(result)), JSON.stringify(result.models), JSON.stringify(result.entities), JSON.stringify(result.cells_4w), JSON.stringify({ sourceLabel: fixture.sourceLabel, weeklyRecommendations: fixture.weeklyRecommendations, aiServiceResults: fixture.aiServiceResults, citations: fixture.citations, aggregationNote: fixture.aggregationNote })]);
      measurementId = measurement.rows[0].id;
    }
    const existingRecommendations = await client.query("select 1 from apartment_data.item_recommendations where mapping_id = $1 and measurement_id = $2 limit 1", [mappingRow.rows[0].id, measurementId]);
    if (existingRecommendations.rows[0]) {
      await client.query("commit");
      return { itemId: mapping.itemId, slug: mapping.slug, status: "already_saved", recommendations: fixture.recommendations.length };
    }
    for (const recommendation of fixture.recommendations) {
      const entityId = recommendation.id.slice((`genrank:${mapping.slug}:`).length);
      await client.query("insert into apartment_data.item_recommendations (mapping_id, measurement_id, question_id, rank, entity_id, mentions_4w, mentions_this_week, aggregation_version, display) values ($1, $2, $3, $4, $5, $6, $7, 'four_week_mentions_v1', $8::jsonb)", [mappingRow.rows[0].id, measurementId, questionId, recommendation.rank, entityId, recommendation.fourWeekMentionCount, recommendation.mentionCount, JSON.stringify({ name: recommendation.name, kind: recommendation.kind, note: recommendation.note, aiServices: recommendation.aiServices, citations: recommendation.citations, relatedLink: recommendation.relatedLink })]);
    }
    if (!finalOnly) {
      const count = await client.query("select count(*)::int as count from apartment_data.question_measurements where sync_run_id = $1", [runId]);
      await client.query("update apartment_data.sync_runs set expected_item_count = greatest(expected_item_count, $2), completed_item_count = $2 where id = $1", [runId, count.rows[0].count]);
    }
    await client.query("commit");
    return { itemId: mapping.itemId, slug: mapping.slug, status: "saved", recommendations: fixture.recommendations.length };
  } catch (error) {
    await client.query("rollback").catch(() => {});
    return { itemId: mapping.itemId, slug: mapping.slug, status: "failed", error: error instanceof Error ? error.message : String(error) };
  }
}

const adminUrl = process.env.DATABASE_ADMIN_URL || process.env.DATABASE_URL;
assert(adminUrl, "DATABASE_ADMIN_URL or DATABASE_URL is required");
const client = new pg.Client(clientOptions(adminUrl));
await client.connect();
try {
  const run = await client.query("select id from apartment_data.sync_runs where status = 'published' and language = $1 and region = $2 order by week_start desc, published_at desc, id desc limit 1", [scope.language, scope.region]);
  assert(run.rows[0], "No published run exists");
  const results = [];
  const selectedMappings = finalOnly ? mappings.filter((mapping) => finalUpdateIds.has(mapping.itemId)) : mappings;
  for (const mapping of selectedMappings) results.push(await importOne(client, mapping, run.rows[0].id));
  console.log(JSON.stringify(results));
} finally {
  await client.end();
}
