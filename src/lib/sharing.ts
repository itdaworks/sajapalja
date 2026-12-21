import { SHARE_CODE, isZodiac } from "../../shared/share-contract";
import { tags, types, type PublicResult } from "./model";
export function validPublic(value: unknown): value is PublicResult {
  if (!value || typeof value !== "object") return false;
  const r = value as PublicResult;
  return (
    r.contentVersion === "2.0" &&
    (r.zodiac === undefined || isZodiac(r.zodiac)) &&
    types.some((t) => t.id === r.typeId) &&
    [1, 2, 3].includes(r.level) &&
    Array.isArray(r.tags) &&
    r.tags.length <= 2 &&
    new Set(r.tags).size === r.tags.length &&
    r.tags.every((id) => tags.some((t) => t.id === id))
  );
}
export function shareQuery(code: string): string {
  if (!SHARE_CODE.test(code)) throw new Error("유효하지 않은 공유 코드");
  return new URLSearchParams({ s: code }).toString();
}
export function readShared(
  search: string,
  path = "/",
): { code: string } | "invalid" | undefined {
  const params = new URLSearchParams(search);
  // Legacy numeric result links must never select a type on any entry route.
  if (
    ["typeId", "level", "tags", "contentVersion"].some((key) => params.has(key))
  )
    return "invalid";
  // Only our dedicated result route opts into shared-result validation.
  // Host launch metadata is opaque and is never interpreted as result data.
  if (path.replace(/\/+$/, "") !== "/result") return undefined;
  const codes = params.getAll("s");
  if (codes.length !== 1 || !SHARE_CODE.test(codes[0])) return "invalid";
  return { code: codes[0] };
}
export function shareSummary(r: PublicResult): string {
  const t = types.find((t) => t.id === r.typeId)!;
  return t.share[r.level - 1].replace(/[.。]\s*$/, "");
}
export function shareMessage(r: PublicResult, link: string): string {
  const t = types.find((t) => t.id === r.typeId)!;
  return [
    `내 사자성격 : ${t.name}`,
    shareSummary(r),
    `자세히 보기 : ${link}`,
  ].join("\n");
}
