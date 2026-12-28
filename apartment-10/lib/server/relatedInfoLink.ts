import type { RecommendationTargetType, RelatedInfoLink } from "@/lib/shared/types";
import { isAllowedExternalUrl } from "@/lib/shared/safeUrl";

type SourceCitation = { title: string; url: string; type?: string };
type SourceResponse = {
  status: string;
  week_start?: string;
  response_text?: string;
  citations: SourceCitation[];
};

type SelectionInput = {
  name: string;
  targetType: RecommendationTargetType;
  weekStart: string;
  responses: SourceResponse[];
};

type MatchResult = { matchLevel: "strong" | "medium"; reason: string };
type Candidate = RelatedInfoLink & { priority: number; order: number };

function normalize(value: string): string {
  return value.normalize("NFKC").toLowerCase().replace(/[^\p{L}\p{N}]/gu, "");
}

function escapeRegExp(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

function getNameVariants(name: string, responses: SourceResponse[]): string[] {
  const variants = new Set([name]);
  const pattern = new RegExp(`${escapeRegExp(name)}\\s*\\(([A-Za-z][A-Za-z\\s-]{1,40})\\)`, "gi");
  for (const response of responses) {
    for (const match of response.response_text?.matchAll(pattern) ?? []) {
      variants.add(match[1].trim());
    }
  }
  return [...variants];
}

function matchTitle(name: string, targetType: RecommendationTargetType, title: string, variants: string[]): MatchResult | null {
  const normalizedTitle = normalize(title);
  const normalizedName = normalize(name);
  const exactName = normalizedTitle.includes(normalizedName);

  if (targetType === "specific_product") {
    if (exactName) return { matchLevel: "strong", reason: "제목에 브랜드와 세부 모델명이 일치합니다. 본문·도착지는 미확인입니다." };
    const withoutGenericDescriptor = normalizedName.replace(/헤어왁스/g, "왁스");
    if (withoutGenericDescriptor !== normalizedName && normalizedTitle.includes(withoutGenericDescriptor)) {
      return { matchLevel: "medium", reason: "일반명사 표기 차이를 제외한 브랜드·세부 모델명이 일치합니다. 본문·도착지는 미확인입니다." };
    }
    return null;
  }

  if (targetType === "brand") {
    if (!exactName || !/(브랜드|입점|기획전|컬렉션|랭킹|brand)/i.test(title)) return null;
    return { matchLevel: "medium", reason: "브랜드명이 제목에 있고 같은 질문 분야의 브랜드 안내 자료입니다. 본문은 미확인입니다." };
  }

  if (targetType === "education_provider") {
    if (!exactName || !/(AI|데이터|코딩|개발|부트캠프|교육|훈련)/i.test(title)) return null;
    return { matchLevel: "strong", reason: "기관명과 관련 교육 분야가 제목에 일치합니다. 본문은 미확인입니다." };
  }

  if (targetType === "coffee_origin") {
    if (!exactName || !/(원두|커피|coffee|bean|홀빈)/i.test(title)) return null;
    return { matchLevel: "strong", reason: "원산지명과 원두 유형이 제목에 일치합니다. 본문·도착지는 미확인입니다." };
  }

  const nameInTitle = variants.some((variant) => normalizedTitle.includes(normalize(variant)));
  if (!nameInTitle || !/(공유\s*오피스|공유\s*업무\s*공간|코워킹|coworking|office\s*space)/i.test(title)) return null;
  return { matchLevel: "strong", reason: "서비스명과 공유 업무공간 유형이 제목에 일치합니다. 본문은 미확인입니다." };
}

function classifySource(citation: SourceCitation, url: URL, targetType: RecommendationTargetType, variants: string[]): { type: RelatedInfoLink["type"]; priority: number } | null {
  const host = url.hostname.toLowerCase();
  if (host === "genrank.com" || host.endsWith(".genrank.com")) return null;
  if (citation.type === "social" || /(?:^|\.)(youtube\.com|youtu\.be|instagram\.com)$/.test(host)) return { type: "video", priority: 5 };
  if (/보도자료/.test(citation.title)) return { type: "press_release", priority: 3 };
  if (host === "product.shopping.naver.com" || /\/(?:product|goods)\//i.test(url.pathname)) return { type: "shopping", priority: 2 };
  if (targetType === "education_provider" && /(?:edu|course|class|bootcamp|track)/i.test(url.pathname)) return { type: "application", priority: 2 };

  const domainLabel = host.replace(/^www\./, "").split(".").at(-2) ?? "";
  if (targetType === "space_service" && variants.some((variant) => /^[a-z\s-]+$/i.test(variant) && normalize(variant) === normalize(domainLabel))) {
    return { type: "official_service", priority: 1 };
  }
  if (/(비교|추천|순위|맞대결|\btop\b)/i.test(citation.title)) return { type: "comparison", priority: 4 };
  if (citation.type === "media") return { type: "media", priority: 3 };
  return null;
}

export function selectRelatedInfoLink({ name, targetType, weekStart, responses }: SelectionInput): RelatedInfoLink {
  const validResponses = responses.filter((response) => response.status === "ok");
  const variants = getNameVariants(name, validResponses);
  const candidates: Candidate[] = [];

  for (const response of validResponses) {
    for (const citation of response.citations ?? []) {
      if (!citation.title || !citation.url) continue;
      let url: URL;
      try {
        url = new URL(citation.url);
      } catch {
        continue;
      }
      if (!isAllowedExternalUrl(citation.url)) continue;
      const match = matchTitle(name, targetType, citation.title, variants);
      const source = classifySource(citation, url, targetType, variants);
      if (!match || !source) continue;
      candidates.push({
        url: citation.url,
        title: citation.title,
        type: source.type,
        matchLevel: match.matchLevel,
        reason: match.reason,
        sourceWeekStart: response.week_start ?? weekStart,
        isFallback: false,
        priority: source.priority,
        order: candidates.length,
      });
    }
  }

  candidates.sort((a, b) => (a.matchLevel === "strong" ? 0 : 1) - (b.matchLevel === "strong" ? 0 : 1) || a.priority - b.priority || a.order - b.order);
  const selected = candidates[0];
  if (selected) {
    return {
      url: selected.url,
      title: selected.title,
      type: selected.type,
      matchLevel: selected.matchLevel,
      reason: selected.reason,
      sourceWeekStart: selected.sourceWeekStart,
      isFallback: false,
    };
  }

  return {
    url: `https://search.naver.com/search.naver?query=${encodeURIComponent(name)}`,
    title: `${name} | 네이버 통합검색`,
    type: "naver_search",
    matchLevel: "fallback",
    reason: "저장된 인용의 제목·URL에서 관련 링크를 찾지 못해 추천 대상 이름으로 네이버 통합검색을 제공합니다.",
    sourceWeekStart: null,
    isFallback: true,
  };
}
