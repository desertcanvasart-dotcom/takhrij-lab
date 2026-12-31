import type { Path, Reading, Person } from "./corroboration";

const words = (s: string) =>
  s
    .normalize("NFC")
    .replace(
      /[\u0610-\u061a\u0640\u064b-\u065f\u0670\u06d6-\u06ed\u200b-\u200f]/g,
      "",
    )
    .match(/[\p{L}\p{N}]+/gu) ?? [];
const vague = (name: string) =>
  !name.trim() ||
  /^(رجل|امرأة|أحد|فلان|بعض|مبهم|مجهول|صحابي|شيخ)( |$)/.test(
    words(name).join(" "),
  );
const key = (p: Path) => p.chain.map((n) => n.id).join("/");
const excluded = (r: Path) => r.usable === "لا يُستشهد به";
function invalid(r: Path) {
  if (r.kind !== "مسندة") return "ليست مسندة";
  if (!["مرفوع", "موقوف"].includes(r.status ?? ""))
    return "جهة النسبة غير محررة";
  if (
    r.chain.length < 2 ||
    r.chain.some((p, i) => !p.id || p.position !== i + 1) ||
    new Set(r.chain.map((p) => p.id)).size !== r.chain.length
  )
    return "سند ناقص أو غير منتظم";
  return "";
}
function caution(r: Path) {
  const end = r.chain.at(-1);
  if (
    !end?.companion ||
    end.id !== r.companion ||
    (r.naming && vague(r.naming))
  )
    return "راجع تعيين الصحابي";
  if (r.chain.some((p) => vague(p.name))) return "إبهام في السند";
  if (r.texts.some((t) => t.variant)) return "اختلاف سند الموضع";
  return "";
}
export const layerLabels = {
  origin: "تفرد محتمل في أصل السند",
  relative: "تفرد نسبي محتمل",
  uncertain: "انفراد ظاهري",
  multiple: "تعدّد الرواة",
  conflict: "اختلاف فوق الشيخ",
};
export type LayerKind = keyof typeof layerLabels;
export function analyze(rows: Path[], routeId: number) {
  const base = rows.find((r) => r.id === routeId);
  if (!base || excluded(base) || invalid(base)) return null;
  const pool = rows.filter((r) => r.hadith === base.hadith);
  const warnings: { route: Path; reason: string }[] = [];
  const skipped: { route: Path; reason: string }[] = [];
  const paths = pool.filter((r) => {
    const reason = excluded(r)
      ? "مستبعد من الاستشهاد"
      : invalid(r) || (r.status !== base.status ? "اختلاف الرفع والوقف" : "");
    if (reason) {
      skipped.push({ route: r, reason });
      return false;
    }
    const note = caution(r);
    if (note) warnings.push({ route: r, reason: note });
    return true;
  });
  const unique = new Map<string, Path[]>();
  for (const r of paths) {
    const id = key(r);
    if (!unique.has(id)) unique.set(id, []);
    unique.get(id)!.push(r);
  }
  const ends = new Set(paths.map((r) => r.chain.at(-1)!.id));
  const roots = [...ends].map((id) => {
    const group = paths.filter((r) => r.chain.at(-1)!.id === id);
    return {
      person: group[0].chain.at(-1)!,
      students: new Set(group.map((r) => r.chain.at(-2)!.id)).size,
      paths: group,
      flagged: group.filter(caution).length,
    };
  });
  const uncertain =
    warnings.length > 0 ||
    skipped.some(
      (x) => !excluded(x.route) && x.reason !== "اختلاف الرفع والوقف",
    );
  const layers = base.chain
    .slice(0, -1)
    .map((student, pivot) => {
      const teacher = base.chain[pivot + 1];
      const suffix = base.chain
        .slice(pivot + 1)
        .map((p) => p.id)
        .join("/");
      const students = new Map<number, { person: Person; paths: Path[] }>();
      const different: Path[] = [],
        incomplete: Path[] = [];
      for (const r of paths) {
        const i = r.chain.findIndex((p) => p.id === teacher.id);
        if (i < 0) continue;
        if (!i) {
          incomplete.push(r);
          continue;
        }
        if (
          r.chain
            .slice(i)
            .map((p) => p.id)
            .join("/") !== suffix
        ) {
          different.push(r);
          continue;
        }
        const person = r.chain[i - 1];
        if (!students.has(person.id!))
          students.set(person.id!, { person, paths: [] });
        students.get(person.id!)!.paths.push(r);
      }
      const covering = [...students.values()].flatMap((x) => x.paths);
      const common = covering.length === paths.length;
      const weak = covering.some((r) => !!caution(r)) || incomplete.length > 0;
      const kind: LayerKind =
        students.size > 1
          ? "multiple"
          : different.length
            ? "conflict"
            : weak || (common && (uncertain || base.status !== "مرفوع"))
              ? "uncertain"
              : common
                ? "origin"
                : "relative";
      return {
        kind,
        student,
        teacher,
        pivot,
        branches: [...students.values()],
        covering,
        different,
        incomplete,
        common,
      };
    })
    .reverse();
  const root = layers[0];
  // A single chain, even if copied many times, provides no independent comparison.
  if (unique.size === 1) for (const layer of layers) layer.kind = "uncertain";
  const origin =
    base.status === "مرفوع" &&
    ends.size === 1 &&
    !uncertain &&
    unique.size > 1 &&
    root.branches.length === 1;
  return {
    base,
    paths,
    skipped,
    warnings,
    uncertain,
    unique,
    ends,
    roots,
    layers,
    origin,
  };
}
export type Analysis = NonNullable<ReturnType<typeof analyze>>;
export type Layer = Analysis["layers"][number];
export function complete(r: Path) {
  return r.texts.filter(
    (t) => t.id != null && t.text?.trim() && !t.variant && !t.omitted,
  );
}
export function contains(text: string, query: string) {
  const phrase = words(query).join(" ");
  return (
    !!phrase && (" " + words(text).join(" ") + " ").includes(" " + phrase + " ")
  );
}
// Absence from an abridgment or a summary is not negative evidence.
export function wording(
  layer: Layer,
  base: Path,
  reading: Reading,
  query: string,
) {
  const phrase = words(query).join(" ");
  if (
    !phrase ||
    !complete(base).some(
      (t) => t.id === reading.id && t.text === reading.text,
    ) ||
    !contains(reading.text, phrase)
  )
    return null;
  const matches: { route: Path; source: Reading }[] = [],
    others: { route: Path; source: Reading }[] = [];
  const seen = new Set<number>();
  const missing: Path[] = [];
  for (const r of layer.covering) {
    const usable = complete(r);
    if (!usable.length) missing.push(r);
    for (const t of usable) {
      if (seen.has(t.id!)) continue;
      seen.add(t.id!);
      const hit = contains(t.text, phrase);
      (hit ? matches : others).push({ route: r, source: t });
    }
  }
  const branches = layer.branches.filter((b) =>
    b.paths.some((r) => complete(r).some((t) => contains(t.text, phrase))),
  );
  const counter = layer.branches.filter(
    (b) =>
      !branches.includes(b) &&
      b.paths.some((r) =>
        complete(r).some(
          (t) =>
            !matches.some(
              (m) =>
                m.source.location != null && m.source.location === t.location,
            ),
        ),
      ),
  );
  const state: "shared" | "insufficient" | "uncertain" | "candidate" =
    branches.length > 1
      ? "shared"
      : !counter.length
        ? "insufficient"
        : missing.length ||
            layer.covering.some((r) => !!caution(r)) ||
            layer.kind === "conflict" ||
            layer.incomplete.length ||
            layer.different.length
          ? "uncertain"
          : "candidate";
  return { phrase, branches, counter, state, matches, others, missing };
}
export function suggestions(layer: Layer, base: Path, reading: Reading) {
  const tokens = words(reading.text);
  const candidates = new Set<string>();
  const other = layer.branches
    .filter((x) => x.person.id !== layer.student.id)
    .flatMap((x) => x.paths.flatMap(complete));
  if (
    !other.some((x) => x.location !== reading.location) ||
    !complete(base).some((t) => t.id === reading.id)
  )
    return [];
  const texts = other.map((t) => " " + words(t.text).join(" ") + " ");
  for (const size of [1, 2, 3]) {
    for (let i = 0; i + size <= tokens.length && candidates.size < 10; i++) {
      const s = tokens.slice(i, i + size).join(" ");
      if (s.length < 3 || texts.some((t) => t.includes(" " + s + " ")))
        continue;
      if (![...candidates].some((x) => (" " + s + " ").includes(" " + x + " ")))
        candidates.add(s);
    }
  }
  return [...candidates];
}
