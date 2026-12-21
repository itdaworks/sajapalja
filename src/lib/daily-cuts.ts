import {
  dailyCatalog,
  type DailyCandidate,
  type DailyCatalog,
} from "./daily-catalog";
import {
  actionNudges,
  fallbackNudge,
  invitations,
  recipeVersion,
  recipientLeads,
  sceneEntries,
} from "./daily-voice";

export interface DailyExposure {
  assignmentId: string;
  key: string;
  actionIds: string[];
  sceneIds: string[];
  behaviorFamilies: string[];
  borrowedTypeId: string;
  viewedAt: string;
}
export interface DailyCut {
  schema: 1;
  date: string;
  recipientTypeId: string;
  borrowedTypeId: string;
  key: string;
  actionIds: string[];
  sceneIds: string[];
  behaviorFamilies: string[];
  sceneId: string;
  materialVersion: string;
  recipeVersion: string;
  generatedAt: string;
  viewedAt?: string;
  isReview: boolean;
  title: string;
  lead: string;
  context: string;
  mission: string;
  gentleNudge: string;
}
const DAY = 86400000,
  OFFSET = 9 * 3600000;
export function seoulDate(now = new Date()): string {
  return new Date(now.getTime() + OFFSET).toISOString().slice(0, 10);
}
export function untilSeoulMidnight(now = new Date()): number {
  return DAY - ((now.getTime() + OFFSET) % DAY) + 50;
}
export const assignmentId = (cut: Pick<DailyCut, "date" | "recipientTypeId">) =>
  cut.date + ":" + cut.recipientTypeId;
// Deterministic ordering for continuity, not a security token or a random reward.
function hash(text: string): number {
  let h = 2166136261;
  for (let i = 0; i < text.length; i++) {
    h ^= text.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}
export function chooseDailyCandidate(
  typeId: string,
  date: string,
  seed: string,
  history: DailyExposure[],
  reservations: string[] = [],
  catalog: DailyCatalog = dailyCatalog(),
): { candidate: DailyCandidate; isReview: boolean } {
  if (!Object.hasOwn(catalog.typeNames, typeId))
    throw new Error("알 수 없는 내 유형");
  const recent = history.slice(-365);
  const normalize = (key: string) => catalog.aliases[key] ?? key;
  const seen = new Set([
    ...recent.map((h) => normalize(h.key)),
    ...reservations.map(normalize),
  ]);
  const eligible = catalog.candidates.filter(
    (c) => !c.donorTypeIds.includes(typeId),
  );
  if (!eligible.length) throw new Error("사용할 수 있는 행동 재료가 없어요.");
  const fresh = eligible.filter((c) => !seen.has(c.key));
  // Never present an exhausted pool as a newly invented suggestion.
  const pool = fresh.length ? fresh : eligible;
  const intersects = (
    n: number,
    field: "actionIds" | "sceneIds" | "behaviorFamilies",
    values: string[],
  ) => recent.slice(-n).some((h) => h[field].some((x) => values.includes(x)));
  const score = (c: DailyCandidate) =>
    (intersects(14, "actionIds", c.actionIds) ? 100 : 0) +
    (intersects(3, "behaviorFamilies", c.behaviorFamilies) ? 30 : 0) +
    (intersects(2, "sceneIds", c.sceneIds) ? 10 : 0) +
    (recent.slice(-2).some((h) => h.borrowedTypeId === c.variant.donorTypeId)
      ? 5
      : 0);
  const ranked = pool
    .map((c) => ({
      c,
      score: score(c),
      order: hash(seed + "|" + date + "|" + typeId + "|" + c.key),
    }))
    .sort(
      (a, b) =>
        a.score - b.score ||
        a.order - b.order ||
        a.c.key.localeCompare(b.c.key),
    );
  return { candidate: ranked[0].c, isReview: !fresh.length };
}
export function generateDailyCut(
  recipientTypeId: string,
  now: Date,
  seed: string,
  history: DailyExposure[],
  reservations: string[] = [],
  catalog: DailyCatalog = dailyCatalog(),
): DailyCut {
  const date = seoulDate(now);
  const { candidate: c, isReview } = chooseDailyCandidate(
    recipientTypeId,
    date,
    seed,
    history,
    reservations,
    catalog,
  );
  const v = c.variant,
    pick = hash(
      seed + "|" + date + "|" + recipientTypeId + "|" + c.key + "|voice",
    );
  const leads = recipientLeads[recipientTypeId] ?? [
    "오늘은 다른 유형의 매력을 가볍게 빌려봐요.",
  ];
  const entry = sceneEntries[v.sceneId] ?? "이런 일상 장면이 생긴다면";
  return {
    schema: 1,
    date,
    recipientTypeId,
    borrowedTypeId: v.donorTypeId,
    key: c.key,
    actionIds: c.actionIds,
    sceneIds: c.sceneIds,
    behaviorFamilies: c.behaviorFamilies,
    sceneId: v.sceneId,
    materialVersion: catalog.version,
    recipeVersion,
    generatedAt: now.toISOString(),
    isReview,
    title: v.actionName,
    lead: leads[pick % leads.length],
    context: entry + ", " + invitations[pick % invitations.length],
    mission: v.instruction,
    gentleNudge: actionNudges[v.actionId] ?? fallbackNudge,
  };
}
