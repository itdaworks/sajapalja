import ingredients from "../data/daily-materials.json";

export interface MaterialVariant {
  sceneId: string;
  instruction: string;
  status: string;
  equivalentTo?: string;
  duplicateReason?: string;
}
export interface MaterialAction {
  id: string;
  name: string;
  behaviorFamily: string;
  aliasOf?: string;
  variants?: MaterialVariant[];
}
export interface DailyMaterials {
  version: string;
  scenes: { id: string; name: string; definition: string }[];
  sceneAliases: Record<string, string>;
  types: { typeId: string; typeName: string; actions: MaterialAction[] }[];
}
export interface DailyVariant extends MaterialVariant {
  id: string;
  actionId: string;
  actionName: string;
  behaviorFamily: string;
  donorTypeId: string;
}
export interface DailyCandidate {
  key: string;
  donorTypeIds: string[];
  actionIds: string[];
  sceneIds: string[];
  behaviorFamilies: string[];
  variant: DailyVariant;
}
export interface DailyCatalog {
  version: string;
  candidates: DailyCandidate[];
  aliases: Record<string, string>;
  typeNames: Record<string, string>;
  sceneNames: Record<string, string>;
}
const normalize = (s: string) =>
  s
    .normalize("NFKC")
    .toLowerCase()
    .replace(/[\p{P}\p{S}\s]/gu, "");
function required<T>(value: T | undefined, message: string): T {
  if (value === undefined) throw new Error(message);
  return value;
}
export function buildDailyCatalog(materials: DailyMaterials): DailyCatalog {
  const sceneNames = Object.fromEntries(
    materials.scenes.map((s) => [s.id, s.name]),
  );
  const typeNames = Object.fromEntries(
    materials.types.map((t) => [t.typeId, t.typeName]),
  );
  const sceneRoot = (id: string, seen = new Set<string>()): string => {
    if (seen.has(id)) throw new Error("장면 별칭 순환");
    seen.add(id);
    if (Object.hasOwn(sceneNames, id)) return id;
    return sceneRoot(
      required(materials.sceneAliases[id], "없는 장면: " + id),
      seen,
    );
  };
  const actions = new Map<string, MaterialAction & { donorTypeId: string }>();
  for (const t of materials.types)
    for (const a of t.actions) {
      if (actions.has(a.id)) throw new Error("행동 ID 중복");
      actions.set(a.id, { ...a, donorTypeId: t.typeId });
    }
  const actionRoot = (
    id: string,
    seen = new Set<string>(),
  ): MaterialAction & { donorTypeId: string } => {
    if (seen.has(id)) throw new Error("행동 별칭 순환");
    seen.add(id);
    const a = required(actions.get(id), "없는 행동: " + id);
    return a.aliasOf ? actionRoot(a.aliasOf, seen) : a;
  };
  const nodes: DailyVariant[] = [];
  const parent: number[] = [];
  const byId = new Map<string, number>(),
    byPair = new Map<string, number>(),
    byText = new Map<string, number>();
  const find = (i: number): number =>
    parent[i] === i ? i : (parent[i] = find(parent[i]));
  const union = (a: number, b: number) => {
    parent[find(b)] = find(a);
  };
  for (const a of actions.values()) {
    const owner = actionRoot(a.id);
    for (const v of a.variants ?? []) {
      const id = a.id + "@" + v.sceneId,
        sceneId = sceneRoot(v.sceneId);
      if (byId.has(id) || !v.instruction.trim())
        throw new Error("잘못된 행동·장면 재료");
      const i = nodes.length;
      nodes.push({
        ...v,
        id,
        sceneId,
        actionId: owner.id,
        actionName: owner.name,
        behaviorFamily: owner.behaviorFamily,
        donorTypeId: owner.donorTypeId,
      });
      parent.push(i);
      byId.set(id, i);
      const key = owner.id + "@" + sceneId,
        text = normalize(v.instruction);
      if (byPair.has(key)) union(byPair.get(key)!, i);
      else byPair.set(key, i);
      if (byText.has(text)) union(byText.get(text)!, i);
      else byText.set(text, i);
    }
  }
  const checkEquivalent = (id: string, seen = new Set<string>()): void => {
    if (seen.has(id)) throw new Error("의미 병합 순환");
    seen.add(id);
    const n = nodes[required(byId.get(id), "없는 의미 병합 대상: " + id)];
    if (n.equivalentTo) checkEquivalent(n.equivalentTo, seen);
  };
  for (const n of nodes)
    if (n.equivalentTo) {
      checkEquivalent(n.id);
      union(
        required(byId.get(n.equivalentTo), "없는 의미 병합 대상"),
        byId.get(n.id)!,
      );
    }
  const groups = new Map<number, DailyVariant[]>();
  nodes.forEach((n, i) => {
    const id = find(i);
    if (!groups.has(id)) groups.set(id, []);
    groups.get(id)!.push(n);
  });
  const candidates: DailyCandidate[] = [],
    aliases: Record<string, string> = {};
  const unique = (list: string[]) => [...new Set(list)].sort();
  for (const members of groups.values()) {
    const key = members.map((n) => n.actionId + "@" + n.sceneId).sort()[0];
    for (const n of members) aliases[n.id] = key;
    aliases[key] = key;
    const active = members
      .filter((n) => n.status !== "withdrawn")
      .sort((a, b) => a.id.localeCompare(b.id));
    if (!active.length) continue;
    candidates.push({
      key,
      donorTypeIds: unique(members.map((n) => n.donorTypeId)),
      actionIds: unique(members.map((n) => n.actionId)),
      sceneIds: unique(members.map((n) => n.sceneId)),
      behaviorFamilies: unique(members.map((n) => n.behaviorFamily)),
      variant: active[0],
    });
  }
  return {
    version: materials.version,
    candidates: candidates.sort((a, b) => a.key.localeCompare(b.key)),
    aliases,
    typeNames,
    sceneNames,
  };
}
let cached: DailyCatalog | undefined;
export function dailyCatalog() {
  return (cached ??= buildDailyCatalog(ingredients as DailyMaterials));
}
