export type RoomItemCategory =
  | "fashion"
  | "grooming"
  | "signature"
  | "learning"
  | "food"
  | "space";

export type RoomItem = {
  id: string;
  label: string;
  category: RoomItemCategory;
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
};

export type RecommendationFixture = {
  itemId: string;
  question: string;
  sourceLabel: string;
  measuredAt: string;
  region: string;
  detailUrl: string;
  recommendations: Recommendation[];
};

export type RoomConfig = {
  floor: 6;
  resident: string;
  residentRole: string;
  backgroundPath: string;
  characterPath: string;
  welcomeDialogue: string;
  items: RoomItem[];
};
