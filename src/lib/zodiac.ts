import {
  isZodiac,
  zodiacNames,
  type Zodiac,
} from "../../shared/share-contract";
export { zodiacNames, type Zodiac };

// Object.keys would put 10, 11, 12 ahead of the zero-padded keys.
export const zodiacIds = Object.keys(zodiacNames).filter(isZodiac).sort();
export const currentYear = () =>
  new Date(Date.now() + 9 * 3600000).getUTCFullYear();
export function zodiacForYear(value: string): Zodiac | undefined {
  if (!/^\d{4}$/.test(value)) return;
  const year = Number(value);
  if (year < 1900 || year > currentYear()) return;
  // 1900 and 2020 are both years of the rat.
  return zodiacIds[(year - 1900) % 12];
}

// Vite resolves URLs at build time. Only rendered images are downloaded.
const images = import.meta.glob<string>("../assets/zodiac/*.png", {
  eager: true,
  import: "default",
  query: "?url",
});
export function portrait(zodiac: Zodiac, typeId: string) {
  return images["../assets/zodiac/" + zodiac + "-" + typeId + ".png"];
}
