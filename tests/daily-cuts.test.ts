import { describe, expect, it } from "vitest";
import raw from "../src/data/daily-materials.json";
import {
  buildDailyCatalog,
  dailyCatalog,
  type DailyMaterials,
} from "../src/lib/daily-catalog";
import {
  assignmentId,
  generateDailyCut,
  seoulDate,
  untilSeoulMidnight,
  type DailyExposure,
} from "../src/lib/daily-cuts";
import { DailyRepository, decodeDaily } from "../src/lib/daily-persistence";
import { actionNudges, sceneEntries } from "../src/lib/daily-voice";

function memory() {
  const s = {
    raw: null as string | null,
    writes: 0,
    failRead: false,
    failWrite: false,
  };
  return {
    s,
    io: {
      get: async () => {
        if (s.failRead) throw Error("read");
        return s.raw;
      },
      set: async (value: string) => {
        if (s.failWrite) throw Error("write");
        s.writes++;
        s.raw = value;
      },
    },
  };
}
const now = new Date("2026-10-19T03:00:00Z");
describe("runtime daily composition", () => {
  it("ships ingredients, not dates or annual cards, and preserves the audited pool", () => {
    expect(raw).not.toHaveProperty("cards");
    expect(raw).not.toHaveProperty("sequence");
    expect(raw).not.toHaveProperty("assignments");
    const catalog = dailyCatalog();
    expect(catalog.candidates).toHaveLength(421);
    for (const type of raw.types) {
      expect(
        catalog.candidates.filter((c) => !c.donorTypeIds.includes(type.typeId))
          .length,
      ).toBeGreaterThanOrEqual(365);
      for (const action of type.actions)
        expect(actionNudges[action.id]).toBeTruthy();
    }
    for (const scene of raw.scenes) expect(sceneEntries[scene.id]).toBeTruthy();
    expect(catalog.aliases["B03-02@C01"]).toBe(catalog.aliases["B02-03@C04"]);
    expect(catalog.aliases["B07-06@C15"]).toBe(catalog.aliases["B09-02@C15"]);
  });
  it("accepts a new action and a compatible new scene without a Cartesian product", () => {
    const material = structuredClone(raw) as DailyMaterials;
    material.scenes.push({
      id: "NEW",
      name: "추가 장면",
      definition: "구체적인 추가 일상 장면",
    });
    expect(buildDailyCatalog(material).candidates).toHaveLength(421);
    material.types[0].actions.push({
      id: "EXTRA",
      name: "새 동작",
      behaviorFamily: "새 행동",
      variants: [
        {
          sceneId: "NEW",
          instruction: "새로운 상황에서만 가능한 별도 동작을 하기",
          status: "draft",
        },
      ],
    });
    expect(buildDailyCatalog(material).candidates).toHaveLength(422);
    material.types[1].actions.push({
      id: "ALIAS",
      name: "다른 이름",
      behaviorFamily: "이름만 바꿈",
      aliasOf: "EXTRA",
      variants: [
        {
          sceneId: "NEW",
          instruction: "말투만 다른 동일 동작",
          status: "draft",
        },
      ],
    });
    expect(buildDailyCatalog(material).candidates).toHaveLength(422);
  });
  it("uses Korean midnight including year and leap-day boundaries", () => {
    expect(seoulDate(new Date("2026-12-31T14:59:59Z"))).toBe("2026-12-31");
    expect(seoulDate(new Date("2026-12-31T15:00:00Z"))).toBe("2027-01-01");
    expect(seoulDate(new Date("2028-02-28T15:00:00Z"))).toBe("2028-02-29");
    expect(untilSeoulMidnight(new Date("2026-12-31T14:59:59Z"))).toBe(1050);
  });
  it.each(raw.types.map((t) => [t.typeId, t.typeName]))(
    "generates 366 unique actual daily cuts for %s %s",
    (typeId) => {
      const history: DailyExposure[] = [],
        seen = new Set<string>(),
        catalog = dailyCatalog();
      const candidates = new Map(catalog.candidates.map((c) => [c.key, c]));
      for (let day = 0; day < 366; day++) {
        const cut = generateDailyCut(
          typeId,
          new Date(now.getTime() + day * 86400000),
          "annual-user",
          history,
        );
        expect(seen.has(cut.key)).toBe(false);
        seen.add(cut.key);
        const source = candidates.get(cut.key)!;
        expect(source.donorTypeIds).not.toContain(typeId);
        expect(cut.borrowedTypeId).toBe(source.variant.donorTypeId);
        expect(cut.mission).toBe(source.variant.instruction);
        expect(cut.gentleNudge).toBe(actionNudges[source.variant.actionId]);
        expect(cut.isReview).toBe(false);
        history.push({
          assignmentId: assignmentId(cut),
          key: cut.key,
          actionIds: cut.actionIds,
          sceneIds: cut.sceneIds,
          behaviorFamilies: cut.behaviorFamilies,
          borrowedTypeId: cut.borrowedTypeId,
          viewedAt: cut.generatedAt,
        });
      }
    },
    30000,
  );
  it("cannot disguise exhausted suggestions as new", () => {
    const catalog = dailyCatalog(),
      small = {
        ...catalog,
        candidates: catalog.candidates
          .filter((c) => !c.donorTypeIds.includes("01"))
          .slice(0, 1),
      };
    const cut = generateDailyCut("01", now, "test", [], [], small);
    const history: DailyExposure[] = [
      {
        assignmentId: assignmentId(cut),
        key: cut.key,
        actionIds: cut.actionIds,
        sceneIds: cut.sceneIds,
        behaviorFamilies: cut.behaviorFamilies,
        borrowedTypeId: cut.borrowedTypeId,
        viewedAt: cut.generatedAt,
      },
    ];
    expect(
      generateDailyCut(
        "01",
        new Date(now.getTime() + 86400000),
        "test",
        history,
        [],
        small,
      ).isReview,
    ).toBe(true);
  });
});
describe("daily persistence", () => {
  it("creates only today's cut and records an exposure only when actually shown", async () => {
    const { s, io } = memory(),
      r = new DailyRepository(io, "owner");
    const cut = await r.getOrCreate("04", now);
    expect(decodeDaily(s.raw).assignments).toHaveLength(1);
    expect(decodeDaily(s.raw).history).toHaveLength(0);
    await r.markViewed(cut, now);
    await r.markViewed(cut, now);
    expect(decodeDaily(s.raw).history).toHaveLength(1);
    expect(decodeDaily(s.raw).assignments[0].viewedAt).toBe(now.toISOString());
  });
  it("preserves today's exact text on reload even if the recipe seed changes", async () => {
    const { io } = memory(),
      r = new DailyRepository(io, "owner");
    const cut = await r.getOrCreate("04", now);
    const later = await new DailyRepository(
      io,
      "different-owner-ordering",
    ).getOrCreate("04", new Date(now.getTime() + 3600000));
    expect(later).toEqual(cut);
  });
  it("keeps today's cut per type and shares viewed history across retakes", async () => {
    const { s, io } = memory(),
      r = new DailyRepository(io, "owner");
    const first = await r.getOrCreate("04", now);
    await r.markViewed(first, now);
    const other = await r.getOrCreate("10", now);
    expect(other.key).not.toBe(first.key);
    await r.markViewed(other, now);
    expect((await r.getOrCreate("04", now)).key).toBe(first.key);
    expect(decodeDaily(s.raw).history).toHaveLength(2);
    expect(decodeDaily(s.raw).assignments).toHaveLength(2);
  });
  it("does not reset viewed history when a new year begins", async () => {
    const { s, io } = memory(),
      r = new DailyRepository(io, "owner");
    const cut = await r.getOrCreate("10", new Date("2026-12-31T14:59:59Z"));
    await r.markViewed(cut);
    const next = await r.getOrCreate("10", new Date("2026-12-31T15:00:00Z"));
    expect(next.date).toBe("2027-01-01");
    expect(next.key).not.toBe(cut.key);
    expect(decodeDaily(s.raw).history[0].key).toBe(cut.key);
  });
  it("serializes repeated requests and never overwrites malformed or unreadable history", async () => {
    const { s, io } = memory(),
      r = new DailyRepository(io, "owner");
    const [a, b] = await Promise.all([
      r.getOrCreate("01", now),
      r.getOrCreate("01", now),
    ]);
    expect(a).toEqual(b);
    expect(s.writes).toBe(1);
    s.raw = "{bad";
    const before = s.raw;
    await expect(r.getOrCreate("01", now)).rejects.toThrow();
    expect(s.raw).toBe(before);
    expect(s.writes).toBe(1);
    s.failRead = true;
    await expect(r.getOrCreate("01", now)).rejects.toThrow();
    expect(s.raw).toBe(before);
  });
  it("a failed save does not erase history or poison later retries", async () => {
    const { s, io } = memory(),
      r = new DailyRepository(io, "owner");
    const first = await r.getOrCreate("01", now);
    await r.markViewed(first, now);
    const before = s.raw;
    s.failWrite = true;
    const tomorrow = new Date(now.getTime() + 86400000);
    await expect(r.getOrCreate("01", tomorrow)).rejects.toThrow();
    expect(s.raw).toBe(before);
    s.failWrite = false;
    const next = await r.getOrCreate("01", tomorrow);
    expect(next.key).not.toBe(first.key);
    expect(decodeDaily(s.raw).history).toHaveLength(1);
  });
  it("rejects a stored card claiming to borrow its own type", async () => {
    const { s, io } = memory();
    const cut = await new DailyRepository(io, "owner").getOrCreate("04", now);
    s.raw = JSON.stringify({
      schema: 1,
      assignments: [{ ...cut, borrowedTypeId: "04" }],
      history: [],
    });
    expect(() => decodeDaily(s.raw)).toThrow();
  });
});
