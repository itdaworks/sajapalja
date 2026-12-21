export const SHARE_CODE = /^[A-Za-z0-9_-]{32}$/;
export const zodiacNames = {
  "01": "쥐띠",
  "02": "소띠",
  "03": "호랑이띠",
  "04": "토끼띠",
  "05": "용띠",
  "06": "뱀띠",
  "07": "말띠",
  "08": "양띠",
  "09": "원숭이띠",
  "10": "닭띠",
  "11": "개띠",
  "12": "돼지띠",
} as const;
export type Zodiac = keyof typeof zodiacNames;
export function isZodiac(value: unknown): value is Zodiac {
  return typeof value === "string" && Object.hasOwn(zodiacNames, value);
}
export type ShareSnapshot = {
  typeId: string;
  zodiac?: Zodiac;
  level: 1 | 2 | 3;
  contentVersion: "2.0";
};
export function validSnapshot(value: unknown): value is ShareSnapshot {
  if (!value || typeof value !== "object" || Array.isArray(value)) return false;
  const r = value as Record<string, unknown>;
  return (
    (!("zodiac" in r) || isZodiac(r.zodiac)) &&
    Object.keys(r).every((key) =>
      ["typeId", "level", "contentVersion", "zodiac"].includes(key),
    ) &&
    typeof r.typeId === "string" &&
    /^(0[1-9]|1[0-2])$/.test(r.typeId) &&
    [1, 2, 3].includes(r.level as number) &&
    r.contentVersion === "2.0"
  );
}
