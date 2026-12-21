import {
  assignmentId,
  generateDailyCut,
  seoulDate,
  type DailyCut,
  type DailyExposure,
} from "./daily-cuts";
import type { StoreIO } from "./persistence";

export interface DailyState {
  schema: 1;
  assignments: DailyCut[];
  history: DailyExposure[];
}
export type Exclusive = <T>(job: () => Promise<T>) => Promise<T>;
const record = (x: unknown): x is Record<string, unknown> =>
  !!x && typeof x === "object" && !Array.isArray(x);
const text = (x: unknown): x is string =>
  typeof x === "string" && x.length > 0 && x.length < 4000;
const strings = (x: unknown): x is string[] =>
  Array.isArray(x) && x.length > 0 && x.length < 100 && x.every(text);
const time = (x: unknown): x is string =>
  text(x) && Number.isFinite(Date.parse(x));
const typeId = (x: unknown) =>
  typeof x === "string" && /^(0[1-9]|1[0-2])$/.test(x);
function isCut(x: unknown): x is DailyCut {
  if (!record(x) || x.schema !== 1 || typeof x.isReview !== "boolean")
    return false;
  if (
    !typeId(x.recipientTypeId) ||
    !typeId(x.borrowedTypeId) ||
    x.recipientTypeId === x.borrowedTypeId
  )
    return false;
  if (
    ![
      "date",
      "key",
      "sceneId",
      "materialVersion",
      "recipeVersion",
      "title",
      "lead",
      "context",
      "mission",
      "gentleNudge",
    ].every((k) => text(x[k]))
  )
    return false;
  if (
    !/^\d{4}-\d{2}-\d{2}$/.test(x.date as string) ||
    !time(x.date + "T00:00:00Z")
  )
    return false;
  if (new Date(x.date + "T00:00:00Z").toISOString().slice(0, 10) !== x.date)
    return false;
  return (
    time(x.generatedAt) &&
    (x.viewedAt === undefined || time(x.viewedAt)) &&
    strings(x.actionIds) &&
    strings(x.sceneIds) &&
    strings(x.behaviorFamilies)
  );
}
function isExposure(x: unknown): x is DailyExposure {
  return (
    record(x) &&
    text(x.assignmentId) &&
    text(x.key) &&
    typeId(x.borrowedTypeId) &&
    time(x.viewedAt) &&
    strings(x.actionIds) &&
    strings(x.sceneIds) &&
    strings(x.behaviorFamilies)
  );
}
export function decodeDaily(raw: string | null): DailyState {
  if (raw === null) return { schema: 1, assignments: [], history: [] };
  const x: unknown = JSON.parse(raw);
  if (
    !record(x) ||
    x.schema !== 1 ||
    !Array.isArray(x.assignments) ||
    !Array.isArray(x.history) ||
    x.assignments.length > 1000 ||
    x.history.length > 365 ||
    !x.assignments.every(isCut) ||
    !x.history.every(isExposure)
  )
    throw new Error("이 기기의 한 컷 기록을 읽지 못했어요.");
  const assignments = x.assignments as DailyCut[],
    history = x.history as DailyExposure[];
  if (
    new Set(assignments.map(assignmentId)).size !== assignments.length ||
    new Set(history.map((h) => h.assignmentId)).size !== history.length
  )
    throw new Error("겹치는 일일 기록이 있어요.");
  return { schema: 1, assignments, history };
}
export class DailyRepository {
  private queue: Promise<unknown> = Promise.resolve();
  private io: StoreIO;
  private seed: string;
  private exclusive: Exclusive;
  constructor(
    io: StoreIO,
    seed: string,
    exclusive: Exclusive = (job) => job(),
  ) {
    this.io = io;
    this.seed = seed;
    this.exclusive = exclusive;
  }
  private run<T>(job: () => Promise<T>): Promise<T> {
    const task = this.queue.catch(() => {}).then(() => this.exclusive(job));
    this.queue = task;
    return task;
  }
  getOrCreate(recipientTypeId: string, now = new Date()): Promise<DailyCut> {
    return this.run(async () => {
      const state = decodeDaily(await this.io.get()),
        date = seoulDate(now);
      const existing = state.assignments.find(
        (c) => c.date === date && c.recipientTypeId === recipientTypeId,
      );
      if (existing) return existing;
      const weekAgo = seoulDate(new Date(now.getTime() - 7 * 86400000));
      const reserved = state.assignments
        .filter((c) => !c.viewedAt && c.date >= weekAgo)
        .map((c) => c.key);
      const cut = generateDailyCut(
        recipientTypeId,
        now,
        this.seed,
        state.history,
        reserved,
      );
      // Persist the exact generated text before displaying. A failed write does not erase prior history.
      await this.io.set(
        JSON.stringify({
          ...state,
          assignments: [...state.assignments, cut].slice(-400),
        }),
      );
      return cut;
    });
  }
  markViewed(cut: DailyCut, now = new Date()): Promise<void> {
    return this.run(async () => {
      const state = decodeDaily(await this.io.get()),
        id = assignmentId(cut);
      const stored = state.assignments.find((c) => assignmentId(c) === id);
      if (!stored || stored.key !== cut.key)
        throw new Error("한 컷을 먼저 불러와주세요.");
      if (stored.viewedAt) return;
      const viewedAt = now.toISOString();
      const exposure: DailyExposure = {
        assignmentId: id,
        key: stored.key,
        actionIds: stored.actionIds,
        sceneIds: stored.sceneIds,
        behaviorFamilies: stored.behaviorFamilies,
        borrowedTypeId: stored.borrowedTypeId,
        viewedAt,
      };
      const assignments = state.assignments.map((c) =>
        assignmentId(c) === id ? { ...c, viewedAt } : c,
      );
      await this.io.set(
        JSON.stringify({
          schema: 1,
          assignments,
          history: [...state.history, exposure].slice(-365),
        }),
      );
    });
  }
}
