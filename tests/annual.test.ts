import { expect, test } from "vitest";
import { chart } from "../src/lib/pillars";
import { interpret } from "../src/lib/reading";
import { publicFortune, fortuneFilename } from "../src/lib/fortune-card";

const sample = chart({
  year: 2000,
  month: 1,
  day: 1,
  time: "12:30",
  calendar: "solar",
});
test("한 바퀴의 일주에 대해 2027년 전체운과 연결할 두 달이 모두 존재", () => {
  const titles = new Set();
  for (let n = 0; n < 60; n++) {
    const date = new Date(Date.UTC(2000, 0, 1 + n));
    const c = chart({
      year: 2000,
      month: date.getUTCMonth() + 1,
      day: date.getUTCDate(),
      calendar: "solar",
      time: "unknown",
    });
    const r = interpret(c, undefined, 0, 0);
    const { connect, adjust, first, second, caution, love, work, money } =
      r.overview;
    expect(r.calendar[connect - 1].relation).toBe("join");
    expect(r.calendar[adjust - 1].relation).toBe("move");
    expect([first, second, caution, love, work, money].every(Boolean)).toBe(
      true,
    );
    expect(first).not.toBe(second);
    titles.add(r.annualTitle);
  }
  expect(titles.size).toBe(10);
});
test("관계와 일 선택은 전체운에 반영하고 공유 카드에는 포함하지 않음", () => {
  const r1 = interpret(sample, undefined, 0, 0);
  const r2 = interpret(
    sample,
    {
      typeId: "04",
      level: 2,
      zodiac: "05",
      tags: ["T1"],
      contentVersion: "2.0",
    },
    1,
    2,
  );
  expect(r1.overview.love).not.toBe(r2.overview.love);
  expect(r1.overview.work).not.toBe(r2.overview.work);
  expect(r1.overview.money).toEqual(r2.overview.money);
  for (const i of [undefined, ...Array.from({ length: 12 }, (_, i) => i)]) {
    const safe = publicFortune(r1, i);
    expect(publicFortune(r2, i)).toEqual(safe);
    expect(Object.keys(safe).sort()).toEqual([
      "advice",
      "label",
      "period",
      "summary",
      "title",
    ]);
    expect(JSON.stringify(safe)).not.toMatch(
      /2000|12:30|용띠|평냉좋아|생년|태어난|일주|시주|undefined/,
    );
    expect(safe.period).toBe(
      i === undefined ? "2027년 나의 운세" : "2027년 " + (i + 1) + "월 운세",
    );
  }
  expect(fortuneFilename).toBe("사자팔자-2027-운세.png");
});
