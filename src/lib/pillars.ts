import {
  calculateFourPillars,
  getTenGod,
  getBranchTenGod,
  getSolarTerm,
  lunarToSolar,
  solarToLunar,
  type TenGod,
  type HeavenlyStem,
  type EarthlyBranch,
} from "manseryeok";

export type Birth = {
  year: number;
  month: number;
  day: number;
  calendar: "solar" | "lunar" | "leap";
  time: string;
};
export const branches = "자축인묘진사오미신유술해";
const seoul = new Intl.DateTimeFormat("en-GB", {
  timeZone: "Asia/Seoul",
  timeZoneName: "longOffset",
});
const pad = (n: number) => String(n).padStart(2, "0");
function clockOffsets(t: number) {
  return [510, 540, 570, 600].filter((offset) =>
    seoul
      .formatToParts(t - offset * 60000)
      .some(
        (p) =>
          p.type === "timeZoneName" &&
          p.value ===
            "GMT+" + pad(Math.floor(offset / 60)) + ":" + pad(offset % 60),
      ),
  );
}
function verifiedLunarDate(
  year: number,
  month: number,
  day: number,
  leap: boolean,
) {
  try {
    const solar = lunarToSolar(year, month, day, leap);
    const round = solarToLunar(solar.year, solar.month, solar.day);
    if (
      round.year === year &&
      round.month === month &&
      round.day === day &&
      round.isLeapMonth === leap
    )
      return solar;
  } catch {
    // The calendar rejects missing leap months and out-of-range days.
  }
  return undefined;
}

export function hasLeapMonth(year: number, month: number) {
  if (
    !Number.isInteger(year) ||
    year < 1920 ||
    year > new Date(Date.now() + 9 * 3600000).getUTCFullYear() ||
    !Number.isInteger(month) ||
    month < 1 ||
    month > 12
  )
    return false;
  // Day 30 can exist in only one of the two months. Check day 1 independently.
  return !!verifiedLunarDate(year, month, 1, true);
}

function calendarDate(input: Birth) {
  const { year, month, day, calendar } = input;
  if (
    ![year, month, day].every(Number.isInteger) ||
    year < 1920 ||
    year > new Date(Date.now() + 9 * 3600000).getUTCFullYear() ||
    month < 1 ||
    month > 12 ||
    day < 1 ||
    day > 31
  )
    throw Error("1920년부터 오늘까지, 생년월일을 숫자로 입력해 주세요.");
  if (calendar === "solar") {
    const d = new Date(Date.UTC(year, month - 1, day));
    if (d.getUTCMonth() !== month - 1)
      throw Error("양력에 없는 날짜예요. 월과 일을 확인해 주세요.");
    return { year, month, day };
  }
  const solar = verifiedLunarDate(year, month, day, calendar === "leap");
  if (solar) return solar;
  throw Error(
    hasLeapMonth(year, month)
      ? "선택한 달에는 해당 날짜가 없어요. 평달·윤달 선택과 날짜를 확인해 주세요."
      : "음력에 없는 날짜예요. 월과 일을 확인해 주세요.",
  );
}
function range(time: string) {
  if (time === "unknown") return [0, 1439];
  // A missing minute is a whole civil hour, distinct from an explicit :00.
  if (/^([01]\d|2[0-3])$/.test(time)) {
    const start = Number(time) * 60;
    return [start, start + 59];
  }
  if (/^([01]\d|2[0-3]):[0-5]\d$/.test(time)) {
    const n = Number(time.slice(0, 2)) * 60 + Number(time.slice(3));
    return [n, n];
  }
  if (time.length === 1 && branches.includes(time)) {
    const h = branches.indexOf(time) * 120;
    return [h - 60, h + 59];
  }
  throw Error("시는 0~23, 분은 0~59 사이로 입력해 주세요. 분은 비워도 돼요.");
}
export function chart(input: Birth) {
  const solar = calendarDate(input);
  const date = Date.UTC(solar.year, solar.month - 1, solar.day);
  if (date > Date.now() + 9 * 3600000)
    throw Error("미래의 날짜예요. 생년월일을 확인해 주세요.");
  const [start, end] = range(input.time);
  const readings: ReturnType<typeof calculateFourPillars>[] = [];
  const standard =
    date >= Date.UTC(1954, 2, 21) && date < Date.UTC(1961, 7, 10) ? 510 : 540;
  // Midnight changes the day. For 자시 both ends refer to the same civil date.
  for (let i = start; i <= end; i++) {
    const minutes = (i + 1440) % 1440;
    if (
      solar.year <= 1988 &&
      clockOffsets(date + minutes * 60000).length !== 1
    ) {
      if (start === end)
        throw Error(
          "당시 한국 시계 변경으로 확정하기 어려운 시각이에요. ‘모름’으로 확인해 주세요.",
        );
      continue;
    }
    readings.push(
      calculateFourPillars({
        ...solar,
        hour: Math.floor(minutes / 60),
        minute: minutes % 60,
        dayBoundary: "midnight",
        trueSolarTime: {
          longitude: standard / 4,
          applyEquationOfTime: false,
          applyHistoricalDst: true,
        },
      }),
    );
  }
  if (!readings.length)
    throw Error(
      "당시 한국 시계 변경으로 확정하기 어려운 시간대예요. ‘모름’으로 확인해 주세요.",
    );
  const first = readings[0];
  const common = (
    k: "yearString" | "monthString" | "dayString" | "hourString",
  ) => (readings.every((v) => v[k] === first[k]) ? first[k] : undefined);
  const columns = [
    common("yearString"),
    common("monthString"),
    common("dayString"),
    input.time === "unknown" ? undefined : common("hourString"),
  ];
  if (!columns[2])
    throw Error("날짜가 바뀌는 시간대예요. 정확한 시각을 입력해 주세요.");
  const day = first.day.heavenlyStem,
    branch = first.day.earthlyBranch;
  const signals: TenGod[] = [];
  const season = columns[1]
    ? getBranchTenGod(day, first.month.earthlyBranch)
    : undefined;
  for (const [i, k] of (["month", "day", "hour", "year"] as const).entries()) {
    if (!columns[[1, 2, 3, 0][i]]) continue;
    signals.push(getBranchTenGod(day, first[k].earthlyBranch));
    if (k !== "day") signals.push(getTenGod(day, first[k].heavenlyStem));
  }
  const count = (s: TenGod) => signals.filter((x) => x === s).length;
  const dominant =
    season && count(season) > 1
      ? season
      : [...signals].sort((a, b) => count(b) - count(a))[0];
  return {
    solar,
    columns,
    day,
    branch,
    dominant,
    repeated: count(dominant) > 1,
    season,
    signals,
  };
}
export type Chart = ReturnType<typeof chart>;
const joins = ["자축", "인해", "묘술", "진유", "사신", "오미"];
function relation(a: EarthlyBranch, b: EarthlyBranch) {
  if (a === b) return "same";
  if (joins.some((p) => p === a + b || p === b + a)) return "join";
  if (Math.abs(branches.indexOf(a) - branches.indexOf(b)) === 6) return "move";
  return "normal";
}
export function months(day: HeavenlyStem, branch: EarthlyBranch) {
  return Array.from({ length: 12 }, (_, i) => {
    const solar = getSolarTerm(2027, 2 * i),
      at = new Date(solar.date.getTime() + 9 * 3600000);
    const m = calculateFourPillars({
      year: 2027,
      month: i + 1,
      day: 16,
      hour: 12,
      minute: 0,
    });
    const stem = getTenGod(day, m.month.heavenlyStem),
      root = getBranchTenGod(day, m.month.earthlyBranch);
    return {
      month: i + 1,
      after: at.getUTCDate(),
      term: solar.name,
      pillar: m.monthString,
      stem,
      root,
      relation: relation(branch, m.month.earthlyBranch),
    };
  });
}
export function yearTheme(day: HeavenlyStem) {
  return getTenGod(day, "정");
}
