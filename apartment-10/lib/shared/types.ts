export type RoomItemCategory =
  | "fashion"
  | "grooming"
  | "signature"
  | "learning"
  | "food"
  | "space";

export type RecommendationTargetType =
  | "specific_product"
  | "brand"
  | "education_provider"
  | "coffee_origin"
  | "space_service";

export type RoomItem = {
  id: string;
  label: string;
  category: RoomItemCategory;
  recommendationTargetType: RecommendationTargetType;
  assetPath: string;
  x: number;
  y: number;
  width: number;
  height: number;
  accent: string;
  questionLabel: string;
  dialogue: string;
};

export type Recommendation = {
  id: string;
  rank: 1 | 2 | 3;
  name: string;
  kind: string;
  note: string;
  mentionCount: number;
  validResponseCount: number;
  fourWeekMentionCount: number;
  aiServices: RecommendationAiService[];
  citations: RecommendationCitation[];
  relatedLink: RelatedInfoLink;
};

export type RelatedInfoLink = {
  url: string;
  title: string;
  type: "official_service" | "shopping" | "application" | "media" | "comparison" | "video" | "press_release" | "naver_search";
  matchLevel: "strong" | "medium" | "fallback";
  reason: string;
  sourceWeekStart: string | null;
  isFallback: boolean;
};

export type RecommendationAiService = {
  modelId: string;
  name: string;
  rank: number | null;
  mentioned: boolean;
};

export type RecommendationCitation = {
  title: string;
  url: string;
  modelName: string;
};

export type RecommendationFixture = {
  itemId: string;
  question: string;
  questionSlug: string;
  sourceLabel: string;
  measuredAt: string;
  periodStart: string;
  periodEnd: string;
  region: string;
  detailUrl: string;
  validResponseCount: number;
  weeklyRecommendations: { id: string; name: string; mentionCount: number }[];
  aiServiceResults: {
    modelId: string;
    name: string;
    status: "ok" | "empty" | "failed";
    recommendations: { name: string; rank: number }[];
  }[];
  citations: RecommendationCitation[];
  aggregationNote: string;
  recommendations: Recommendation[];
};

export type VoteType = "up" | "down";

export type VoteSummary = {
  up: number;
  down: number;
  viewerVote: VoteType | null;
};

export type RoomConfig = {
  floor: number;
  resident: string;
  residentName: string;
  residentCode: string;
  residentRole: string;
  backgroundPath: string;
  characterPath: string;
  characterPlacement: CharacterPlacement;
  portraitPath: string;
  welcomeDialogue: string;
  items: RoomItem[];
};

export type NormalizedPosition = { x: number; y: number };

export type CharacterPlacement = {
  width: number;
  height: number;
  footOffset: number;
  initial: NormalizedPosition;
  floorBounds: { minX: number; maxX: number; minY: number; maxY: number };
};
