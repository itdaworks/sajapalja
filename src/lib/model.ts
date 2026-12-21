import type { Zodiac } from "../../shared/share-contract";
import content from "../data/content.json";
export type Domain = "관계" | "경험" | "성취";
export type Mode = 0 | 1 | 2 | 3;
export type Level = 1 | 2 | 3;
export type Question = {
  id: number;
  title: string;
  kind: string;
  domain?: Domain;
  stem: string;
  choices: string[];
  keys: (number | Domain)[];
};
export const questions = content.questions as Question[];
export const types = content.types;
export const tags = content.tags;
export const domains: Domain[] = ["관계", "경험", "성취"];
export const modes = [
  "여러 접점을 직접 만들기",
  "여러 흐름을 살펴보기",
  "한 대상에 직접 다가가기",
  "한 대상을 차근히 알아가기",
];
export const VERSIONS = {
  schema: 1,
  questionnaire: 4,
  scoring: 3,
  content: "2.0",
} as const;
export type Answers = Record<number, number[]>;
export type Stage = "question" | "domain" | "mode" | "ready";
export type Draft = {
  zodiac?: Zodiac;
  versions: typeof VERSIONS;
  answers: Answers;
  index: number;
  stage: Stage;
  domain?: Domain;
  mode?: Mode;
  /** Legacy manual selection, ignored when computing new results. */
  tagIds?: string[];
  updatedAt: string;
};
export type PublicResult = {
  zodiac?: Zodiac;
  typeId: string;
  level: Level;
  tags: string[];
  contentVersion: string;
};
export type Result = PublicResult & {
  versions: {
    schema: 1;
    questionnaire: 2 | 3 | 4;
    scoring: 2 | 3;
    content: "2.0";
  };
  completedAt: string;

  valueCount: number;
  modeCount: number;
  evidence: { questionId: number; text: string }[];
};
export type SavedState = { schema: 1; draft?: Draft; result?: Result };
export const emptyState = (): SavedState => ({ schema: 1 });
export function newDraft(): Draft {
  return {
    versions: VERSIONS,
    answers: {},
    index: 0,
    stage: "question",
    updatedAt: new Date().toISOString(),
  };
}
export function validAnswer(q: Question, value: unknown): value is number[] {
  if (
    !Array.isArray(value) ||
    !value.length ||
    new Set(value).size !== value.length
  )
    return false;
  if (
    !value.every(
      (x) =>
        Number.isInteger(x) &&
        x >= 0 &&
        x < (q.kind === "태그" ? 5 : q.choices.length),
    )
  )
    return false;
  return q.kind === "태그"
    ? !(value.includes(4) && value.length > 1)
    : value.length === 1;
}
export function complete(a: Answers) {
  return questions.every((q) => validAnswer(q, a[q.id]));
}
export function toggleAnswer(
  q: Question,
  current: number[],
  choice: number,
): number[] {
  if (q.kind !== "태그" || choice === 4) return [choice];
  return current.includes(choice)
    ? current.filter((x) => x !== choice)
    : [...current.filter((x) => x !== 4), choice].sort();
}
export function updateAnswer(
  draft: Draft,
  question: Question,
  selected: number[],
): Draft {
  if (JSON.stringify(draft.answers[question.id]) === JSON.stringify(selected))
    return draft;
  const answers = { ...draft.answers };
  if (selected.length) answers[question.id] = selected;
  else delete answers[question.id];
  return {
    ...draft,
    answers,
    domain: undefined,
    mode: undefined,
    tagIds: undefined,
    updatedAt: new Date().toISOString(),
  };
}
export function valueCounts(a: Answers) {
  const count = Object.fromEntries(domains.map((d) => [d, 0])) as Record<
    Domain,
    number
  >;
  questions
    .filter((q) => q.kind === "가치")
    .forEach((q) => {
      const key = q.keys[a[q.id]?.[0]] as Domain;
      if (key in count) count[key]++;
    });
  return count;
}
export function domainCandidates(a: Answers): Domain[] {
  const count = valueCounts(a);
  const top = Math.max(...Object.values(count));
  return domains.filter((d) => count[d] === top);
}
export function selectedDomain(d: Draft): Domain | undefined {
  const options = domainCandidates(d.answers);
  return options.length === 1
    ? options[0]
    : options.includes(d.domain!)
      ? d.domain
      : undefined;
}
export function modeCounts(a: Answers, domain: Domain) {
  const count = [0, 0, 0, 0];
  questions
    .filter((q) => q.kind === "분야" && q.domain === domain)
    .forEach((q) => {
      const mode = q.keys[a[q.id]?.[0]];
      if (typeof mode === "number") count[mode]++;
    });
  return count;
}
export function modeCandidates(a: Answers, domain: Domain): Mode[] {
  const count = modeCounts(a, domain);
  const top = Math.max(...count);
  return ([0, 1, 2, 3] as Mode[]).filter((m) => count[m] === top);
}
export function selectedMode(d: Draft): Mode | undefined {
  const domain = selectedDomain(d);
  if (!domain) return undefined;
  const options = modeCandidates(d.answers, domain);
  return options.length === 1
    ? options[0]
    : options.includes(d.mode!)
      ? d.mode
      : undefined;
}
export function tagCounts(a: Answers): Record<string, number> {
  const count = Object.fromEntries(tags.map((t) => [t.id, 0]));
  questions
    .filter((q) => q.kind === "태그")
    .forEach((q) =>
      (a[q.id] ?? [])
        .filter((i) => i !== 4)
        .forEach((i) => {
          const key = "T" + q.keys[i];
          if (key in count) count[key]++;
        }),
    );
  return count;
}
export function tagCandidates(a: Answers) {
  const counts = tagCounts(a);
  return tags
    .filter((t) => counts[t.id] > 0)
    .map((t) => ({ ...t, count: counts[t.id] }))
    .sort(
      (a, b) =>
        b.count - a.count || Number(a.id.slice(1)) - Number(b.id.slice(1)),
    );
}
export function suggestedTags(a: Answers): string[] {
  // Each tag appears in four distinct scenes. Require repetition; never fill empty slots.
  // tagCandidates uses a stable tag ID order to resolve equal counts without randomness.
  return tagCandidates(a)
    .filter((t) => t.count >= 2)
    .slice(0, 2)
    .map((t) => t.id);
}
export function enterConfirmation(d: Draft): Draft {
  if (!complete(d.answers)) return d;
  const domain = selectedDomain(d);
  if (!domain) return { ...d, stage: "domain" };
  const mode = selectedMode(d);
  if (mode === undefined) return { ...d, stage: "mode" };
  return { ...d, stage: "ready", tagIds: undefined };
}
export function levelFor(v: number, m: number): Level {
  return v === 2 || m === 1 ? 1 : v >= 4 && m === 3 ? 3 : 2;
}
export function makeResult(d: Draft): Result {
  if (!complete(d.answers)) throw new Error("답변이 아직 남아 있어요.");
  const domain = selectedDomain(d),
    mode = selectedMode(d);
  if (!domain || mode === undefined || d.stage !== "ready")
    throw new Error("유형 확인을 마쳐주세요.");
  const type = types.find((t) => t.domain === domain && t.mode === mode)!;
  const valueCount = valueCounts(d.answers)[domain],
    modeCount = modeCounts(d.answers, domain)[mode];
  return {
    typeId: type.id,
    ...(d.zodiac ? { zodiac: d.zodiac } : {}),
    level: levelFor(valueCount, modeCount),
    tags: suggestedTags(d.answers),
    contentVersion: "2.0",
    versions: VERSIONS,
    completedAt: new Date().toISOString(),
    valueCount,
    modeCount,
    evidence: questions
      .filter((q) => q.domain === domain && q.keys[d.answers[q.id][0]] === mode)
      .map((q) => ({ questionId: q.id, text: q.choices[d.answers[q.id][0]] })),
  };
}
export function confirmationBack(d: Draft): Draft {
  d = { ...d, tagIds: undefined };
  if (d.stage === "ready") {
    const domain = selectedDomain(d)!;
    if (modeCandidates(d.answers, domain).length > 1)
      return { ...d, stage: "mode" };
    if (domainCandidates(d.answers).length > 1)
      return { ...d, stage: "domain" };
  } else if (d.stage === "mode" && domainCandidates(d.answers).length > 1)
    return { ...d, stage: "domain" };
  return { ...d, stage: "question", index: 23 };
}

