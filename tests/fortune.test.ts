import { test, expect } from "vitest";
import { chart, hasLeapMonth, months, type Birth } from "../src/lib/pillars";
import { interpret } from "../src/lib/reading";
import { types } from "../src/lib/model";
const base: Birth = {
  year: 2024,
  month: 2,
  day: 10,
  time: "10:00",
  calendar: "solar",
};
test("음력 윤달은 해당 연도와 월이 모두 일치할 때만 선택", () => {
  for (const [year, leap] of [
    [1995, 8],
    [2020, 4],
    [2023, 2],
    [2024, 0],
    [2025, 6],
  ]) {
    for (let month = 1; month <= 12; month++)
      expect(hasLeapMonth(year, month)).toBe(month === leap);
  }
  for (const [year, month] of [
    [0, 4],
    [202, 4],
    [2020, 0],
    [2020, 13],
    [2020, 4.5],
    [2100, 4],
  ])
    expect(hasLeapMonth(year, month)).toBe(false);
});
test("평달과 윤달의 양력 환산 및 서로 다른 말일", () => {
  const date = { ...base, year: 2020, month: 4, day: 1 };
  expect(chart({ ...date, calendar: "lunar" }).solar).toEqual({
    year: 2020,
    month: 4,
    day: 23,
  });
  expect(chart({ ...date, calendar: "leap" }).solar).toEqual({
    year: 2020,
    month: 5,
    day: 23,
  });
  expect(chart({ ...date, calendar: "lunar", day: 30 }).solar).toEqual({
    year: 2020,
    month: 5,
    day: 22,
  });
  expect(() => chart({ ...date, calendar: "leap", day: 30 })).toThrow(
    "평달·윤달",
  );
  expect(() =>
    chart({ ...date, calendar: "lunar", month: 5, day: 31 }),
  ).toThrow("월과 일을 확인");
});
test("양력, 음력, 윤달과 날짜 검증", () => {
  expect(chart(base).columns).toEqual(["갑진", "병인", "갑진", "기사"]);
  expect(
    chart({ ...base, calendar: "lunar", month: 1, day: 1 }).columns,
  ).toEqual(chart(base).columns);
  expect(
    chart({ ...base, calendar: "leap", year: 2020, month: 4, day: 1 }).solar,
  ).toEqual({ year: 2020, month: 5, day: 23 });
  for (const x of [
    { day: 30 },
    { calendar: "leap" as const },
    { time: "24:15" },
    { time: "05:60" },
    { day: 0 },
    { year: 2100 },
    { year: 1900 },
  ])
    expect(() => chart({ ...base, ...x })).toThrow();
});
test("입춘 경계와 모르는 시각", () => {
  const c = { ...base, day: 4 };
  expect(chart({ ...c, time: "17:25" }).columns[0]).toBe("계묘");
  expect(chart({ ...c, time: "17:29" }).columns[0]).toBe("갑진");
  const u = chart({ ...c, time: "unknown" });
  expect(u.columns).toEqual([undefined, undefined, u.columns[2], undefined]);
  expect(chart({ ...base, time: "해" }).columns).toEqual(
    chart({ ...base, time: "21:33" }).columns,
  );
  expect(chart({ ...base, time: "자" }).columns).toEqual(
    chart({ ...base, time: "23:15" }).columns,
  );
});
test("분 생략 시 자정과 23시를 포함해 한 시간 전체가 같으면 그대로 해석", () => {
  for (let h = 0; h < 24; h++) {
    const hour = String(h).padStart(2, "0");
    const result = chart({ ...base, time: hour });
    expect(result).toEqual(chart({ ...base, time: hour + ":00" }));
    expect(result).toEqual(chart({ ...base, time: hour + ":59" }));
    expect(result.columns).not.toContain(undefined);
  }
  for (const time of ["24", "10:", "", "23:60"]) {
    expect(() => chart({ ...base, time })).toThrow();
  }
});
test("입춘 시각에만 연주와 월주가 보류되고 00분을 직접 입력하면 확정", () => {
  const at = (time: string) => chart({ ...base, day: 4, time }).columns;
  expect(at("17")).toEqual([undefined, undefined, "무술", "신유"]);
  expect(at("16")).toEqual(at("16:59"));
  expect(at("18")).toEqual(at("18:00"));
  expect(at("17:00")).toEqual(at("17:26"));
  expect(at("17:26")).not.toEqual(at("17:27"));
  expect(at("17:27")).toEqual(at("17:59"));
});
test("월주만 달라지는 절입, 정각 절입, 음력 환산", () => {
  const march = chart({ ...base, month: 3, day: 5, time: "11" });
  expect(march.columns).toEqual(["갑진", undefined, "무진", "무오"]);
  expect(
    chart({ ...base, month: 10, day: 8, time: "04" }).columns,
  ).not.toContain(undefined);
  expect(
    chart({ ...base, calendar: "lunar", month: 1, day: 1, time: "10" }),
  ).toEqual(chart(base));
});
test("성격 검사 없이 사주와 열두 달 운세를 읽고 나중에 성격을 더할 수 있음", () => {
  const c = chart(base);
  const only = interpret(c, undefined, 1, 2);
  const combined = interpret(
    c,
    { typeId: types[0].id, level: 2, tags: [], contentVersion: "2.0" },
    1,
    2,
  );
  expect(only.mode).toBeUndefined();
  expect(only.note).toBeUndefined();
  expect(only.tag).toBeUndefined();
  expect(only.scene).toBe("");
  expect(only.year).toBe(combined.year);
  expect(only.tip).toBeTruthy();
  expect(only.calendar).toHaveLength(12);
  for (const [i, month] of only.calendar.entries()) {
    expect(month.habit).toBe("");
    expect(combined.calendar[i].habit).toBeTruthy();
    expect(month).toEqual({ ...combined.calendar[i], habit: "" });
  }
});
test("월별 간지와 결과 조합", () => {
  const c = chart(base);
  expect(months(c.day, c.branch).map((m) => m.pillar)).toEqual(
    "신축 임인 계묘 갑진 을사 병오 정미 무신 기유 경술 신해 임자".split(" "),
  );
  const modes = new Set();
  for (let day = 1; day <= 10; day++)
    for (const type of types)
      for (const level of [1, 2, 3] as const) {
        const r = interpret(
          chart({ ...base, day }),
          { typeId: type.id, level, tags: [], contentVersion: "2.0" },
          day % 3,
          day % 3,
        );
        modes.add(r.mode);
        expect(new Set(r.calendar.map((m) => m.title)).size).toBe(12);
        expect(
          r.calendar.every(
            (m) => m.love && m.work && m.money && m.warn && m.habit && m.action,
          ),
        ).toBe(true);
      }
  expect(modes.size).toEqual(4);
});
