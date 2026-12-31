import type { Evidence, Person, Route, Row, Study } from "./engine";

export type Policy = {
  key: string;
  question: string;
  value: string;
  source: string;
  options: string[];
};
export type Profile = {
  aliases: string[];
  places: { place: string; kind: string; period: string; source: string }[];
  born: number | null;
  died: number | null;
  latestBirth: number | null;
  earliestDeath: number | null;
  source: string;
};
export type Entry = {
  title: string;
  body: string;
  source: string;
  opinion?: {
    route: number;
    narrator: number;
    teacher?: number;
    kind: string;
    critic: string;
  };
};
export type Context = {
  profiles: Record<number, Profile>;
  policies: Policy[];
  hearing: { student: number; teacher: number; text: string }[];
};
const join = (...args: unknown[]) => args.filter(Boolean).join(" · ");
export function researchData(
  rows: Row[],
  rules: Row[],
  pairs: Row[],
  changes: Row[],
): Context {
  const profiles: Context["profiles"] = {};
  for (const p of rows) {
    profiles[Number(p.id)] = {
      aliases: Array.isArray(p.aliases) ? p.aliases : [],
      places: Array.isArray(p.places) ? p.places : [],
      born: p.birth_from == null ? null : Number(p.birth_from),
      died: p.death_to == null ? null : Number(p.death_to),
      latestBirth: p.birth_to == null ? null : Number(p.birth_to),
      earliestDeath: p.death_from == null ? null : Number(p.death_from),
      source: join(p.birth_source, p.death_source),
    };
  }
  return {
    profiles,
    policies: rules.map((p) => ({
      key: String(p.key),
      question: String(p.question),
      options: Array.isArray(p.options) ? p.options : [],
      value: join(p.value),
      source: join(p.decided_by, p.source),
    })),
    hearing: [
      ...pairs.map((x) => ({
        student: Number(x.student_id),
        teacher: Number(x.teacher_id),
        text: join(x.hearing, x.relation, x.evidence, x.source),
      })),
      ...changes.map((x) => ({
        student: Number(x.student_id),
        teacher: Number(x.narrator_id),
        text: join(x.timing, x.heard_year, x.heard_place, x.source),
      })),
    ],
  };
}
export function chronology(a?: Profile, b?: Profile) {
  if (!a || !b) return "تواريخ غير كافية";
  if ([a, b].some((p) => p.born != null && p.died != null && p.born > p.died))
    return "راجع تواريخ الترجمة المتعارضة";
  if (
    (a.born != null && b.died != null && a.born > b.died) ||
    (b.born != null && a.died != null && b.born > a.died)
  )
    return "تعارض زمني يحتاج مراجعة المصدر";
  if (a.born == null || b.born == null || a.died == null || b.died == null)
    return "لا تكفي التواريخ المسجّلة لحساب المعاصرة";
  return (
    "أوسع فترة محتملة للمعاصرة " +
    Math.max(a.born, b.born) +
    "–" +
    Math.min(a.died, b.died) +
    " هـ"
  );
}
export function geography(a?: Profile, b?: Profile) {
  const matches = (a?.places ?? []).flatMap((p) =>
    (b?.places ?? [])
      .filter((q) => q.place === p.place)
      .map((q) => join(p.place, p.kind, p.period, "/", q.kind, q.period)),
  );
  return matches.join("، ") || "لا بلد مشترك موثّق في البيانات المتاحة";
}
export function relevant(e: Evidence, r: Route) {
  if (e.route != null && e.route !== r.id) return false;
  if (e.cluster != null && r.cluster !== e.cluster) return false;
  if (e.narrator != null)
    return r.chain.some(
      (p, i) =>
        p.id === e.narrator &&
        (e.teacher == null || r.chain[i + 1]?.id === e.teacher),
    );
  return e.teacher == null || r.chain.some((p) => p.id === e.teacher);
}
export function evidenceLabel(e: Evidence, study: Study) {
  const name = (id: number) =>
    study.routes.flatMap((r) => r.chain).find((x) => x.id === id)?.name ??
    "#" + id;
  return join(
    e.label,
    e.scope,
    e.route != null ? study.routes.find((r) => r.id === e.route)?.code : null,
    e.teacher != null ? "في " + name(e.teacher) : null,
    e.kind,
    e.explained === true ? "مفسّر" : null,
  );
}
export function contrast(a: Evidence, b: Evidence) {
  if (a.label === b.label && a.body === b.body)
    return "نقل مكرر محتمل. تحقّق من استقلال المرجعين.";
  if (
    (["teacher", "route", "narrator", "cluster"] as const).some(
      (key) => a[key] != null && b[key] != null && a[key] !== b[key],
    )
  )
    return "مختلفا النطاق. افحص إمكان الجمع قبل الترجيح.";
  if (a.kind !== b.kind || a.scope !== b.scope)
    return "حرّر محلّ القولين. الحكم على رواية لا يعمّ الراوي.";
  return "تحقّق من ثبوت النقل واتحاد المحل وسياق كل ناقد قبل الترجيح.";
}
export function edges(rs: Route[]) {
  const map = new Map<string, { a: Person; b: Person; codes: string[] }>();
  for (const r of rs)
    r.chain.slice(1).forEach((b, i) => {
      const a = r.chain[i],
        k = a.id + "/" + b.id;
      if (!map.has(k)) map.set(k, { a, b, codes: [] });
      const codes = map.get(k)!.codes;
      if (!codes.includes(r.code)) codes.push(r.code);
    });
  return [...map.values()];
}
export function readBook(raw: string, key: string): Entry[] {
  const file = JSON.parse(raw);
  if (
    file?.key !== key ||
    !Array.isArray(file.entries) ||
    file.entries.some(
      (e: Entry) =>
        !e || [e.title, e.body, e.source].some((v) => typeof v !== "string"),
    )
  )
    throw Error("Invalid notebook");
  return file.entries.map(({ title, body, source, opinion }: Entry) => {
    if (!opinion) return { title, body, source };
    const { route, narrator, teacher, kind, critic } = opinion;
    if (
      !Number.isSafeInteger(route) ||
      !Number.isSafeInteger(narrator) ||
      (teacher != null && !Number.isSafeInteger(teacher)) ||
      typeof kind !== "string" ||
      typeof critic !== "string"
    )
      throw Error("Invalid opinion");
    return {
      title,
      body,
      source,
      opinion: { route, narrator, teacher, kind, critic },
    };
  });
}

// Treat replacements as removal + addition. Preserve both variants on concurrent edits.
export function mergeNotes(base: Entry[], local: Entry[], remote: Entry[]) {
  const token = (e: Entry) => JSON.stringify(e);
  const original = new Set(base.map(token)),
    here = new Set(local.map(token));
  const result = new Map<string, Entry>();
  for (const e of remote)
    if (!original.has(token(e)) || here.has(token(e))) result.set(token(e), e);
  for (const e of local) if (!original.has(token(e))) result.set(token(e), e);
  return [...result.values()];
}
