import { isZodiac } from "../../shared/share-contract";
import legacyQuestions from "../data/questions-v2.json";
import previousQuestions from "../data/questions-v3.json";
import {
  VERSIONS,
  questions,
  validAnswer,
  complete,
  domainCandidates,
  modeCandidates,
  enterConfirmation,
  selectedDomain,
  selectedMode,
  types,
  levelFor,
  type Draft,
  type SavedState,
  emptyState,
} from "./model";
import { validPublic } from "./sharing";
export type LoadReport = {
  state: SavedState;
  draftIncompatible: boolean;
  resultIncompatible: boolean;
};
function versions(v: unknown) {
  return (
    !!v &&
    typeof v === "object" &&
    Object.entries(VERSIONS).every(([k, x]) =>
      k === "scoring"
        ? [2, 3].includes((v as Record<string, unknown>)[k] as number)
        : (v as Record<string, unknown>)[k] === x,
    )
  );
}
function compatibleResultVersions(value: unknown) {
  if (!value || typeof value !== "object") return false;
  const v = value as Record<string, unknown>;
  return (
    v.schema === 1 &&
    [2, 3, 4].includes(v.questionnaire as number) &&
    (v.scoring === 2 || (v.questionnaire === 4 && v.scoring === 3)) &&
    v.content === "2.0"
  );
}
export function decodeSaved(raw: string | null): LoadReport {
  const report: LoadReport = {
    state: emptyState(),
    draftIncompatible: false,
    resultIncompatible: false,
  };
  if (!raw) return report;
  const s = JSON.parse(raw) as Partial<SavedState>;
  if (!s || typeof s !== "object" || s.schema !== 1)
    return { ...report, draftIncompatible: true, resultIncompatible: true };
  if (s.result) {
    const r = s.result;
    if (r.zodiac !== undefined && !isZodiac(r.zodiac)) delete r.zodiac;
    const type = types.find((t) => t.id === r.typeId);
    const evidenceOK =
      type &&
      Array.isArray(r.evidence) &&
      r.evidence.length === r.modeCount &&
      r.evidence.every((e) => {
        const source =
          r.versions?.questionnaire === 2
            ? legacyQuestions
            : r.versions?.questionnaire === 3
              ? previousQuestions
              : questions;
        const q = source.find((q) => q.id === e.questionId);
        return (
          q?.domain === type.domain &&
          q.choices.some(
            (text, i) => text === e.text && q.keys[i] === type.mode,
          )
        );
      }) &&
      new Set(r.evidence.map((e) => e.questionId)).size === r.evidence.length;
    if (
      validPublic(r) &&
      compatibleResultVersions(r.versions) &&
      [2, 3, 4, 5].includes(r.valueCount) &&
      [1, 2, 3].includes(r.modeCount) &&
      r.level === levelFor(r.valueCount, r.modeCount) &&
      evidenceOK &&
      typeof r.completedAt === "string"
    )
      report.state.result = r;
    else report.resultIncompatible = true;
  }
  if (s.draft) {
    const d = s.draft;
    if (d.zodiac !== undefined && !isZodiac(d.zodiac)) delete d.zodiac;
    const savedStage = (d as { stage: string }).stage;
    if (
      !versions(d.versions) ||
      !d.answers ||
      typeof d.answers !== "object" ||
      Array.isArray(d.answers) ||
      !Number.isInteger(d.index) ||
      d.index < 0 ||
      d.index > 23 ||
      !["question", "domain", "mode", "tags", "ready"].includes(savedStage) ||
      Object.entries(d.answers).some(
        ([id, a]) =>
          !questions.some((q) => String(q.id) === id && validAnswer(q, a)),
      )
    )
      report.draftIncompatible = true;
    else {
      const sanitized: Draft = {
        ...d,
        versions: VERSIONS,
        stage: savedStage === "tags" ? "ready" : d.stage,
        tagIds: undefined,
      };
      // Restore confirmations only if their candidates still follow from the saved basic answers.
      sanitized.domain = selectedDomain(d);
      sanitized.mode = selectedMode({ ...d, domain: sanitized.domain });
      if (d.stage === "question") {
        const missing = questions.findIndex(
          (q) =>
            q.id < questions[d.index].id && !validAnswer(q, d.answers[q.id]),
        );
        report.state.draft = {
          ...sanitized,
          index: missing >= 0 ? missing : d.index,
        };
      } else if (!complete(d.answers)) {
        report.state.draft = {
          ...sanitized,
          stage: "question",
          index: questions.findIndex((q) => !validAnswer(q, d.answers[q.id])),
        };
      } else {
        const repaired = enterConfirmation(sanitized);
        if (d.stage === "domain" && domainCandidates(d.answers).length > 1)
          repaired.stage = "domain";
        else if (
          d.stage === "mode" &&
          selectedDomain(sanitized) &&
          modeCandidates(d.answers, selectedDomain(sanitized)!).length > 1
        )
          repaired.stage = "mode";
        report.state.draft = repaired;
      }
    }
  }
  return report;
}
export type StoreIO = {
  get: () => Promise<string | null>;
  /** Settles when the actual write finishes, even if the caller has stopped waiting. */
  set: (value: string) => Promise<void>;
};
export class Repository {
  private queue: Promise<void> = Promise.resolve();
  private retainedResult: unknown;
  private io: StoreIO;
  constructor(io: StoreIO) {
    this.io = io;
  }
  async load() {
    const raw = await this.io.get();
    if (raw) {
      const parsed = JSON.parse(raw);
      this.retainedResult = parsed?.result;
    }
    return decodeSaved(raw);
  }
  save(state: SavedState): Promise<void> {
    // A single envelope write atomically replaces draft + latest result; failures leave the old envelope intact.
    const value = JSON.stringify({
      ...state,
      result: state.result ?? this.retainedResult,
    });
    const job = this.queue.catch(() => {}).then(() => this.io.set(value));
    // Keep the raw write in the queue: the native bridge cannot cancel an old write.
    // Releasing this queue on timeout would let that write overwrite a newer retry.
    this.queue = job;
    // Bound each caller's total wait, including time spent behind a pending write.
    // An unanswered bridge call must not trap the UI on the result-loading screen.
    return new Promise<void>((resolve, reject) => {
      const timer = setTimeout(
        () =>
          reject(
            new Error("기록을 저장하는 시간이 길어졌어요. 다시 시도해주세요."),
          ),
        8000,
      );
      job.then(
        () => {
          clearTimeout(timer);
          resolve();
        },
        (error) => {
          clearTimeout(timer);
          reject(error);
        },
      );
    });
  }
}
