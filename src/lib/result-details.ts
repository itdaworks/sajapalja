import content from "../data/type-details.json";
export interface TypeDetails {
  sections: { title: string; paragraphs: string[] }[];
  levelDescriptions: string[];
  sharedLevelDescriptions: string[];
  levelNote: string;
  tagIntro: string;
  noTags: string;
  tagDescriptions: Record<string, string>;
  tipTitle: string;
}
export const typeDetails: Partial<Record<string, TypeDetails>> = content;
