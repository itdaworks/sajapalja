import {
  zodiacIds,
  zodiacForYear,
  portrait,
  currentYear,
} from "../src/lib/zodiac";
import previousQuestions from "../src/data/questions-v3.json";
import legacyQuestions from "../src/data/questions-v2.json";
import { describe, expect, it } from "vitest";
import {
  complete,
  confirmationBack,
  domainCandidates,
  enterConfirmation,
  levelFor,
  makeResult,
  modeCandidates,
  newDraft,
  questions,
  selectedDomain,
  suggestedTags,
  tags,
  toggleAnswer,
  types,
  updateAnswer,
  valueCounts,
  type Domain,
  type Mode,
} from "../src/lib/model";
import { readShared, shareMessage, shareQuery } from "../src/lib/sharing";
import { decodeSaved, Repository } from "../src/lib/persistence";

function answered(domain: Domain = "관계", mode: Mode = 0, v = 5, m = 3) {
  const d = newDraft();
  questions.forEach((q) => {
    d.answers[q.id] = q.kind === "태그" ? [4] : [0];
  });
  const vals = questions.filter((q) => q.kind === "가치"),
    ds = ["관계", "경험", "성취"] as Domain[];
  const others = ds.filter((x) => x !== domain);
  vals.forEach((q, i) => {
    const value = i < v ? domain : v === 2 && i === 4 ? others[1] : others[0];
    d.answers[q.id] = [q.keys.indexOf(value)];
  });
  questions
    .filter((q) => q.domain === domain)
    .forEach((q, i) => {
      const pattern = i < m ? mode : (mode + 1) % 4;
      d.answers[q.id] = [q.keys.indexOf(pattern)];
    });
  d.domain = domain;
  d.mode = mode;
  return d;
}
describe("zodiac characters", () => {
  it("uses a 12 year cycle and accepts only plausible years", () => {
    expect(zodiacIds).toHaveLength(12);
    for (const [i, id] of zodiacIds.entries()) {
      expect(zodiacForYear(String(1996 + i))).toBe(id);
      expect(zodiacForYear(String(2008 + i))).toBe(id);
    }
    expect(zodiacForYear("1900")).toBe("01");
    expect(zodiacForYear("1999")).toBe("04");
    expect(zodiacForYear("2024")).toBe("05");
    for (const bad of ["", "199", "200a", "1899", String(currentYear() + 1)])
      expect(zodiacForYear(bad)).toBeUndefined();
  });
  it("gives every combination its own image without affecting scoring", () => {
    const urls = new Set<string>();
    for (const t of types) {
      const d = enterConfirmation(answered(t.domain as Domain, t.mode as Mode));
      const base = makeResult(d);
      for (const zodiac of zodiacIds) {
        const result = makeResult({ ...d, zodiac });
        expect(result).toEqual({
          ...base,
          completedAt: result.completedAt,
          zodiac,
        });
        const url = portrait(zodiac, result.typeId);
        expect(url).toContain(zodiac + "-" + t.id + ".png");
        urls.add(url);
      }
    }
    expect(urls.size).toBe(144);
  });
});
describe("v2.0 content and scoring", () => {
  it("keeps 24 distinct scenes, four scenes per tag, 12 types and 10 four-character names", () => {
    expect(questions).toHaveLength(24);
    expect(types).toHaveLength(12);
    expect(tags).toHaveLength(10);
    expect(new Set(questions.map((q) => q.id)).size).toBe(24);
    for (const t of [...types, ...tags]) expect([...t.name]).toHaveLength(4);
    for (let id = 1; id <= 10; id++)
      expect(
        questions.filter((q) => q.kind === "태그" && q.keys.includes(id)),
      ).toHaveLength(4);
  });
  it.each(types.flatMap((t) => [1, 2, 3].map((l) => ({ t, l }))))(
    "$t.name Level $l is reachable",
    ({ t, l }) => {
      let d = answered(
        t.domain as Domain,
        t.mode as Mode,
        l === 1 ? 2 : l === 2 ? 3 : 4,
        l === 2 ? 2 : 3,
      );
      d = enterConfirmation(d);
      const r = makeResult(d);
      expect(r.typeId).toBe(t.id);
      expect(r.level).toBe(l);
      expect(r.tags).toEqual([]);
      expect(r.evidence).toHaveLength(l === 2 ? 2 : 3);
    },
  );
  it("uses every V/M combination exactly once with no confirmation points", () => {
    for (let v = 2; v <= 5; v++)
      for (let m = 1; m <= 3; m++)
        expect(levelFor(v, m)).toBe(
          v === 2 || m === 1 ? 1 : v >= 4 && m === 3 ? 3 : 2,
        );
    const d = enterConfirmation(answered("관계", 0, 2, 3));
    const r = makeResult(d);
    expect(r.valueCount).toBe(2);
    expect(r.level).toBe(1);
  });
  it("offers only the tied domains and the three selected complete patterns", () => {
    let d = answered("관계", 0, 2, 3);
    d.domain = undefined;
    expect(domainCandidates(d.answers)).toEqual(["관계", "경험"]);
    expect(enterConfirmation(d).stage).toBe("domain");
    d.domain = "관계";
    const qs = questions.filter((q) => q.domain === "관계");
    qs.forEach((q, i) => {
      d.answers[q.id] = [q.keys.indexOf(i)];
    });
    expect(modeCandidates(d.answers, "관계")).toEqual([0, 1, 2]);
    d.mode = undefined;
    expect(enterConfirmation(d).stage).toBe("mode");
    d.mode = 2;
    d = enterConfirmation(d);
    expect(makeResult(d).modeCount).toBe(1);
    expect(makeResult(d).level).toBe(1);
    expect(makeResult(d).evidence).toEqual([
      {
        questionId: 17,
        text: questions[16].choices[questions[16].keys.indexOf(2)],
      },
    ]);
  });
  it("never recombines separate axes or uses another domain to override the mode", () => {
    const d = answered("경험", 3, 5, 2);
    const r = makeResult(enterConfirmation(d));
    expect(r.typeId).toBe("08");
    expect(r.modeCount).toBe(2);
    expect(selectedDomain(d)).toBe("경험");
  });
  it("supports multiple actions and makes none exclusive; deselecting clears the answer", () => {
    const q = questions[2];
    expect(toggleAnswer(q, [4], 0)).toEqual([0]);
    expect(toggleAnswer(q, [0, 1], 4)).toEqual([4]);
    expect(toggleAnswer(q, [0, 1], 0)).toEqual([1]);
    let d = newDraft();
    d = updateAnswer(d, q, [0]);
    d = updateAnswer(d, q, []);
    expect(d.answers[3]).toBeUndefined();
    expect(
      decodeSaved(JSON.stringify({ schema: 1, draft: d })).draftIncompatible,
    ).toBe(false);
  });
  it("invalidates confirmations only when an answer changes", () => {
    let d = enterConfirmation(answered());
    d.tagIds = [];
    expect(updateAnswer(d, questions[0], d.answers[1])).toBe(d);
    const changed = updateAnswer(d, questions[0], [1]);
    expect(changed.domain).toBeUndefined();
    expect(changed.mode).toBeUndefined();
    expect(changed.tagIds).toBeUndefined();
    expect(confirmationBack(d).stage).toBe("question");
    expect(confirmationBack(d).tagIds).toBeUndefined();
  });
  it("selects only repeated tags, allows one tag, and uses stable ties without trusting manual choices", () => {
    const d = answered();
    expect(suggestedTags(d.answers)).toEqual([]);
    const scenes = questions.filter((q) => q.kind === "태그");
    const add = (tag: number, times: number) => {
      for (const q of scenes
        .filter((q) => q.keys.includes(tag))
        .slice(0, times)) {
        const selected = (d.answers[q.id] ?? []).filter((i) => i !== 4);
        d.answers[q.id] = [...new Set([...selected, q.keys.indexOf(tag)])];
      }
    };
    add(1, 1);
    expect(suggestedTags(d.answers)).toEqual([]);
    add(1, 2);
    expect(suggestedTags(d.answers)).toEqual(["T1"]);
    add(2, 3);
    add(3, 2);
    expect(suggestedTags(d.answers)).toEqual(["T2", "T1"]);
    const result = makeResult({ ...enterConfirmation(d), tagIds: ["T10"] });
    expect(result.tags).toEqual(["T2", "T1"]);
    expect(result.versions.scoring).toBe(3);
    const tied = answered();
    for (const q of scenes) tied.answers[q.id] = [0, 1, 2, 3];
    expect(suggestedTags(tied.answers)).toEqual(["T1", "T2"]);
    expect(suggestedTags(tied.answers)).toEqual(
      suggestedTags(structuredClone(tied.answers)),
    );
    expect(
      makeResult({ ...enterConfirmation(answered()), tagIds: ["T1"] }).tags,
    ).toEqual([]);
  });
  it("tag choices cannot change type or level", () => {
    const d = answered("성취", 1, 4, 3),
      before = makeResult(enterConfirmation(d));
    questions
      .filter((q) => q.kind === "태그")
      .forEach((q) => {
        d.answers[q.id] = [0, 1, 2, 3];
      });
    const after = makeResult({ ...enterConfirmation(d), tagIds: ["T1", "T2"] });
    expect([
      after.typeId,
      after.level,
      after.valueCount,
      after.modeCount,
    ]).toEqual([
      before.typeId,
      before.level,
      before.valueCount,
      before.modeCount,
    ]);
    expect(complete(d.answers)).toBe(true);
    expect(valueCounts(d.answers)["성취"]).toBe(4);
  });
});
describe("links and local records", () => {
  it.each(["/", "/index.html", "/quiz", "/my-result", "/daily"])(
    "does not interpret unrelated query fields as shared data at %s",
    (path) => {
      for (const search of [
        "?unrecognizedLaunchField=1",
        "?referrer=test&launchContext=%7B%22source%22%3A%22test%22%7D",
        "?s=launch-source&unrecognizedLaunchField=1",
        "?s=" + "a".repeat(32) + "&unrecognizedLaunchField=1",
      ])
        expect(readShared(search, path)).toBeUndefined();
    },
  );
  it("uses only the opaque code on the dedicated shared-result path", () => {
    const code = "a".repeat(32);
    for (const path of ["/result", "/result/"]) {
      expect(
        readShared("?s=" + code + "&unrecognizedLaunchField=1", path),
      ).toEqual({ code });
      expect(readShared("?unrecognizedLaunchField=1", path)).toBe("invalid");
      expect(readShared("?s=short&unrecognizedLaunchField=1", path)).toBe(
        "invalid",
      );
      expect(
        readShared(
          "?s=" + code + "&s=" + code + "&unrecognizedLaunchField=1",
          path,
        ),
      ).toBe("invalid");
    }
  });

  it.each([
    "?referrer=test",
    "?referrer=search",
    "?_deploymentId=candidate&host=appsInTossHost",
    "?referrer=miniapphome&_deploymentId=candidate&host=appsInTossHost",
  ])("does not treat Toss launch metadata as a shared result: %s", (query) => {
    expect(readShared(query, "/")).toBeUndefined();
    for (const path of ["/quiz", "/my-result", "/daily"])
      expect(readShared(query, path)).toBeUndefined();
    expect(readShared(query, "/result")).toBe("invalid");
  });
  it("validates the share code independently of Toss launch metadata", () => {
    const metadata =
      "&referrer=external_share&_deploymentId=candidate&host=appsInTossHost";
    expect(readShared("?s=" + "a".repeat(32) + metadata, "/result")).toEqual({
      code: "a".repeat(32),
    });
    for (const query of [
      "?s=short",
      "?s=" + "a".repeat(32) + "&s=" + "b".repeat(32),
      "?typeId=01&level=3",
      "?s=" + "a".repeat(32) + "&typeId=02",
    ])
      expect(readShared(query + metadata, "/result")).toBe("invalid");
  });

  it("shares only public fields and round-trips without answers or identifiers", () => {
    const r = makeResult(enterConfirmation(answered()));
    r.tags = ["T1", "T2"];
    const query = shareQuery("a".repeat(32));
    expect(readShared("?" + query, "/result")).toEqual({
      code: "a".repeat(32),
    });
    expect(query).not.toMatch(
      /tags|answers|evidence|hash|valueCount|modeCount/,
    );
    expect(shareMessage(r, "https://example.com")).toBe(
      "내 사자성격 : 웃음택배\n어색한 틈마다 먼저 웃음의 물꼬를 트는 사람\n자세히 보기 : https://example.com",
    );
    expect(shareMessage({ ...r, tags: [] }, "https://example.com")).toBe(
      shareMessage(r, "https://example.com"),
    );
  });
  it("uses the requested three-line sharing example without level or tags", () => {
    const r = {
      typeId: "06",
      level: 1 as const,
      tags: ["T1", "T5"],
      contentVersion: "2.0",
    };
    expect(shareMessage(r, "https://example.com/result")).toBe(
      "내 사자성격 : 취향부자\n‘이런 것도 있어!’ 하고 즐길 거리를 꺼내는 사람\n자세히 보기 : https://example.com/result",
    );
    expect(new URLSearchParams(shareQuery("b".repeat(32))).has("tags")).toBe(
      false,
    );
  });
  it.each([
    "typeId=01&level=1&contentVersion=2.0",
    "s=" + "a".repeat(32) + "&typeId=02",
    "s=" + "a".repeat(32) + "&s=" + "b".repeat(32),
    "s=short",
    "s=" + "a".repeat(31) + "%2F",
    "typeId=99&level=1&contentVersion=2.0",
    "typeId=01&level=4&contentVersion=2.0",
    "typeId=01&level=1&contentVersion=1.0",
    "typeId=01&level=1&contentVersion=2.0&tags=T1,T1",
    "typeId=01&level=1&contentVersion=2.0&tags=T1,T2,T3",
    "typeId=01&level=1&contentVersion=2.0&tags=T99",
    "typeId=01&level=1&contentVersion=2.0&hash=secret",
    "typeId=01&typeId=02&level=1&contentVersion=2.0",
    "typeId=01&level=01&contentVersion=2.0",
    "typeId=01&level=1&contentVersion=2.0&tags=",
  ])("rejects malformed payload: %s", (query) => {
    expect(readShared("?" + query, "/result")).toBe("invalid");
  });
  it("keeps result evidence after draft is cleared and rejects incompatible versions independently", () => {
    const r = makeResult(enterConfirmation(answered("관계", 3, 4, 3)));
    const loaded = decodeSaved(JSON.stringify({ schema: 1, result: r }));
    expect(loaded.state.result).toEqual(r);
    expect(loaded.state.draft).toBeUndefined();
    const old = {
      ...newDraft(),
      versions: { schema: 1, questionnaire: 1, scoring: 1, content: "1.0" },
    };
    const report = decodeSaved(
      JSON.stringify({ schema: 1, draft: old, result: r }),
    );
    expect(report.draftIncompatible).toBe(true);
    expect(report.state.result).toEqual(r);
    expect(
      decodeSaved(
        JSON.stringify({ schema: 1, result: { ...r, contentVersion: "0.1" } }),
      ).resultIncompatible,
    ).toBe(true);
    expect(
      decodeSaved(
        JSON.stringify({
          schema: 1,
          result: {
            ...r,
            evidence: [{ questionId: 2, text: "선택하지 않은 행동" }],
          },
        }),
      ).resultIncompatible,
    ).toBe(true);
  });
  it("repairs stale confirmations and recomputes tags from answers on reload", () => {
    const d = enterConfirmation(answered());
    d.tagIds = [];
    expect(
      decodeSaved(JSON.stringify({ schema: 1, draft: d })).state.draft?.tagIds,
    ).toBeUndefined();
    delete d.answers[5];
    const loaded = decodeSaved(JSON.stringify({ schema: 1, draft: d })).state
      .draft;
    expect(loaded?.stage).toBe("question");
    expect(loaded?.index).toBe(4);
  });
  it("serializes saves, preserves prior results during retakes and survives write failures", async () => {
    let stored: string | null = null,
      fail = false;
    const repo = new Repository({
      get: async () => stored,
      set: async (v) => {
        if (fail) throw new Error("full");
        stored = v;
      },
    });
    const result = makeResult(enterConfirmation(answered()));
    await repo.save({ schema: 1, result });
    const baseline = stored;
    fail = true;
    await expect(
      repo.save({ schema: 1, result: { ...result, tags: ["T1"] } }),
    ).rejects.toThrow();
    expect(stored).toBe(baseline);
    fail = false;
    await Promise.all([
      repo.save({ schema: 1, result, draft: newDraft() }),
      repo.save({ schema: 1, result, draft: answered() }),
    ]);
    const loaded = await repo.load();
    expect(loaded.state.result).toEqual(result);
    expect(Object.keys(loaded.state.draft!.answers)).toHaveLength(24);
  });
});

it("retains completed v2 results while rejecting only their unfinished old questionnaire", () => {
  const result = makeResult(enterConfirmation(answered("관계", 3, 4, 3)));
  result.versions = { ...result.versions, questionnaire: 2, scoring: 2 };
  result.evidence = result.evidence.map((e) => {
    const q = legacyQuestions.find((q) => q.id === e.questionId)!;
    return { ...e, text: q.choices[q.keys.indexOf(3)] };
  });
  const draft = { ...newDraft(), versions: result.versions };
  const report = decodeSaved(JSON.stringify({ schema: 1, result, draft }));
  expect(report.state.result).toEqual(result);
  expect(report.resultIncompatible).toBe(false);
  expect(report.draftIncompatible).toBe(true);
});

it.each(types)(
  "retains completed v3 $name results while rejecting their outdated draft",
  (type) => {
    const result = makeResult(
      enterConfirmation(
        answered(type.domain as Domain, type.mode as Mode, 4, 3),
      ),
    );
    result.versions = { ...result.versions, questionnaire: 3, scoring: 2 };
    result.evidence = result.evidence.map((e) => {
      const q = previousQuestions.find((q) => q.id === e.questionId)!;
      return { ...e, text: q.choices[q.keys.indexOf(type.mode)] };
    });
    const draft = { ...newDraft(), versions: result.versions };
    const report = decodeSaved(JSON.stringify({ schema: 1, result, draft }));
    expect(report.state.result).toEqual(result);
    expect(report.resultIncompatible).toBe(false);
    expect(report.draftIncompatible).toBe(true);
  },
);

it("migrates old manual-tag drafts without losing answers and retains old completed results", () => {
  const d = enterConfirmation(answered());
  const result = makeResult(d);
  result.versions = { ...result.versions, scoring: 2 };
  const legacy = {
    ...d,
    versions: { ...d.versions, scoring: 2 },
    stage: "tags",
    tagIds: ["T10"],
  };
  const report = decodeSaved(
    JSON.stringify({ schema: 1, result, draft: legacy }),
  );
  expect(report.state.result).toEqual(result);
  expect(report.state.draft?.answers).toEqual(d.answers);
  expect(report.state.draft?.stage).toBe("ready");
  expect(report.state.draft?.versions.scoring).toBe(3);
  expect(report.state.draft?.tagIds).toBeUndefined();
  expect(makeResult(report.state.draft!).tags).toEqual([]);
  expect(report.draftIncompatible).toBe(false);
});

it.each(tags)(
  "only assigns $name after support in two different scenes",
  (tag) => {
    const d = answered();
    const scenes = questions.filter(
      (q) => q.kind === "태그" && q.keys.includes(Number(tag.id.slice(1))),
    );
    const select = (index: number) => {
      const q = scenes[index];
      d.answers[q.id] = [q.keys.indexOf(Number(tag.id.slice(1)))];
    };
    select(0);
    expect(makeResult(enterConfirmation(d)).tags).toEqual([]);
    select(1);
    expect(makeResult(enterConfirmation(d)).tags).toEqual([tag.id]);
  },
);
