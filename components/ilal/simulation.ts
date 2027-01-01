import type { Study, Route, Evidence } from "./engine";
import type { Context } from "./research";

export type Scenario = {
  routes: number[];
  links: string[];
  evidence: string[];
  late: boolean;
  replacement?: { route: number; index: number; person: number };
};
export const initial: Scenario = {
  routes: [],
  links: [],
  evidence: [],
  late: false,
};
export type Target = {
  key: string;
  label: string;
  ids: number[];
  other: number[];
  side?: string;
  cluster?: number;
};
export const join = (...items: unknown[]) => items.filter(Boolean).join(" · ");
const valid = (r: Route) =>
  r.chain.length > 1 &&
  r.chain.every((p) => p.id > 0) &&
  new Set(r.chain.map((p) => p.id)).size === r.chain.length;
const signature = (r: Route) => r.chain.map((p) => p.id).join("/");
const edges = (r: Route) =>
  r.chain.slice(1).map((p, i) => r.chain[i].id + "/" + p.id);
const dates = (c: Context, id: string) =>
  c.hearing.filter((h) => h.timing && h.student + "/" + h.teacher === id);
function late(c: Context, id: string) {
  const rows = dates(c, id);
  return (
    rows.length > 0 &&
    rows.every((h) => h.period === "بعد الاختلاط" && !!h.source && !h.disputed)
  );
}
export function connections(s: Study, c: Context) {
  const list = new Map<
    string,
    { name: string; codes: string[]; proof: string; late: boolean }
  >();
  for (const r of s.routes)
    if (!r.excluded && valid(r))
      edges(r).forEach((id, i) => {
        if (!list.has(id))
          list.set(id, {
            name: r.chain[i].name + " عن " + r.chain[i + 1].name,
            codes: [],
            late: late(c, id),
            proof: c.hearing
              .filter((h) => h.student + "/" + h.teacher === id)
              .map((h) => join(h.text, h.disputed))
              .join("، "),
          });
        list.get(id)!.codes.push(r.code);
      });
  return list;
}
const side = (status: string) =>
  status === "مرفوع" ? "الرفع" : status === "موقوف" ? "الوقف" : undefined;
export function targets(s: Study) {
  const rs = s.routes.filter((r) => !r.excluded);
  const list: Target[] = [];
  const recorded = s.judgments?.find(
    (j) => j.target === "مخرج" && j.subject === s.id,
  );
  const pref = recorded?.preference?.replace(/[ً-ْ]/g, "") || "";
  const preferred = /^(صحيح |حسن )?(موقوفا?|الوقف)( |$)/.test(pref)
    ? "موقوف"
    : /^(صحيح |حسن )?(مرفوعا?|الرفع)( |$)/.test(pref)
      ? "مرفوع"
      : "";

  function group(
    key: string,
    title: string,
    values: Map<number, string>,
    status = false,
  ) {
    for (const value of new Set(values.values())) {
      if (!value) continue;
      const direction = status ? side(value) : undefined;
      list.push({
        key: key + "/" + value,
        label: join(title, value),
        ids: rs.filter((r) => values.get(r.id) === value).map((r) => r.id),
        other: rs
          .filter((r) => {
            const v = values.get(r.id);
            return v && v !== value && (!direction || side(v));
          })
          .map((r) => r.id),
        side: direction,
      });
    }
  }
  group("status", "النسبة", new Map(rs.map((r) => [r.id, r.status])), true);
  if (preferred && !/(أو|غير|لا |دون)/.test(pref))
    list.sort(
      (a, b) =>
        Number(b.key === "status/" + preferred) -
        Number(a.key === "status/" + preferred),
    );
  for (const [i, p] of s.points.entries()) {
    const values = new Map<number, string>();
    for (const r of rs) {
      const rows = p.readings.filter((v) => v.route === r.code);
      if (rows.length !== 1) continue;
      const v = rows[0];
      if (v.presence === "أثبته") values.set(r.id, v.value || v.presence);
      else if (v.presence === "لم يذكره والنص كامل")
        values.set(r.id, v.presence);
    }
    group("point/" + i, p.title, values);
  }
  for (const r of rs)
    list.push({
      key: "route/" + r.id,
      label: "طريق " + r.code,
      ids: [r.id],
      other: [],
      cluster: r.cluster,
    });
  return list;
}
const applies = (e: Evidence, r: Route) =>
  (!e.cluster || r.cluster === e.cluster) &&
  (!e.route || e.route === r.id) &&
  (!e.narrator ||
    r.chain.some(
      (p, i) =>
        p.id === e.narrator && (!e.teacher || r.chain[i + 1]?.id === e.teacher),
    )) &&
  (!e.teacher || !!e.narrator || r.chain.some((p) => p.id === e.teacher));
export function simulate(s: Study, c: Context, t: Target, x: Scenario) {
  const removed: { route: Route; reason: string }[] = [],
    active: Route[] = [];
  const change = x.replacement;
  const person =
    change &&
    s.routes.flatMap((r) => r.chain).find((p) => p.id === change.person);
  let assumption = "";
  const checks: string[] = [];
  for (const r of s.routes) {
    if (r.excluded) continue;
    let route = r;
    const reasons = [];
    if (x.routes.includes(r.id)) reasons.push("استبعاد الطريق");
    if (change?.route === r.id && r.chain[change.index]) {
      const old = r.chain[change.index];
      if (!change.person) {
        reasons.push("تعليق التعيين");
        assumption = join(r.code, "تعليق تعيين " + old.name);
      } else if (
        person &&
        person.id !== old.id &&
        !r.chain.some((p) => p.id === person.id)
      ) {
        route = {
          ...r,
          chain: r.chain.map((p, i) => (i === change.index ? person : p)),
        };
        assumption = join(
          r.code,
          "بدل " +
            old.name +
            " (" +
            old.id +
            ") افترض " +
            person.name +
            " (" +
            person.id +
            ")",
        );
      }
    }
    for (const [i, k] of edges(route).entries()) {
      const pair = route.chain[i].name + " عن " + route.chain[i + 1].name;
      if (
        change?.route === r.id &&
        route !== r &&
        (i === change.index || i + 1 === change.index)
      ) {
        const a = c.profiles[route.chain[i].id],
          b = c.profiles[route.chain[i + 1].id];
        const conflict =
          (a?.born != null && b?.died != null && a.born > b.died) ||
          (b?.born != null && a?.died != null && b.born > a.died);
        const facts = c.hearing.filter(
          (h) => !h.timing && h.student + "/" + h.teacher === k,
        );
        checks.push(
          join(
            pair,
            conflict && "تعارض زمني محتمل",
            ...facts.map((h) => join(h.text, h.source)),
            !facts.length && "لا إفادة سماع في هذا النطاق",
            a?.source,
            b?.source,
          ),
        );
      }
      if (x.links.includes(k)) reasons.push("تعليق السماع · " + pair);
      if (x.late && late(c, k))
        reasons.push(
          join("بعد الاختلاط", pair, ...dates(c, k).map((h) => h.source)),
        );
    }
    if (reasons.length) removed.push({ route: r, reason: join(...reasons) });
    else active.push(route);
  }
  const support = active.filter((r) => t.ids.includes(r.id)),
    other = active.filter((r) => t.other.includes(r.id));
  const signatures = new Set(support.filter(valid).map(signature));
  const opposite = new Set(other.filter(valid).map(signature));
  const evidence = s.evidence.filter(
    (e) =>
      e.key &&
      !x.evidence.includes(e.key) &&
      ((!e.route && !e.narrator && !e.teacher && !e.cluster) ||
        support.some((r) => applies(e, r))),
  );
  // Only explicit direction labels in this madar can count as directional evidence.
  const clues = t.side
    ? s.evidence.filter(
        (e) =>
          e.key?.startsWith("clue:") &&
          !x.evidence.includes(e.key) &&
          !e.cluster,
      )
    : [];
  const pro = clues.filter((e) => e.favors === t.side);
  const con = clues.filter(
    (e) => e.favors === (t.side === "الرفع" ? "الوقف" : "الرفع"),
  );
  const structural = support.filter(valid);
  const common = structural.length
    ? edges(structural[0]).filter((k) =>
        structural.every((r) => edges(r).includes(k)),
      )
    : [];
  const counts = new Map<string, number>();
  for (const r of structural)
    counts.set(signature(r), (counts.get(signature(r)) ?? 0) + 1);
  const without = new Map(
    support.map((r) => [
      r.id,
      signatures.size - Number(counts.get(signature(r)) === 1),
    ]),
  );
  return {
    without,
    checks,
    active,
    removed,
    support,
    other,
    evidence,
    pro,
    con,
    assumption,
    common,
    signatures,
    opposite,
    shared: [...signatures].filter((k) => opposite.has(k)).length,
    missing: support.length - structural.length,
    texts: new Set(
      support.flatMap((r) =>
        (r.matns ?? []).filter((m) => !m.omitted).map((m) => m.id),
      ),
    ).size,
  };
}
export type Snapshot = ReturnType<typeof simulate>;
export function assessment(before: Snapshot, after: Snapshot) {
  const notes: string[] = [...after.checks];
  if (!after.support.length)
    return [
      ...notes,
      "لم يبق طريق للوجه المختار في هذا النطاق. راجع مستند الحكم.",
    ];
  if (!after.signatures.size) notes.push("لا تتوفر سلسلة مكتملة للمقارنة.");
  else if ([...before.signatures].some((k) => !after.signatures.has(k)))
    notes.push("تغيّرت الأسانيد التي يستند إليها الوجه المختار.");
  else if (after.support.length < before.support.length)
    notes.push("بقيت صور الأسانيد مع انخفاض عدد الطرق.");
  if (before.pro.length && !after.pro.length)
    notes.push("لم تبق قرينة مصنّفة صراحة لصالح الوجه المختار.");
  if (before.other.length > after.other.length && after.other.length)
    notes.push("انخفض عدد طرق الأوجه المقابلة. تحقق من استقلال ما بقي منها.");
  if (before.con.length && !after.con.length)
    notes.push("لم تبق قرينة مصنفة صراحة للوجه المقابل.");
  if (before.other.length && !after.other.length)
    notes.push("اختفت طرق الوجه المقابل من المحاكاة.");
  if (before.texts && !after.texts)
    notes.push("لم يبق متن كامل للوجه المختار.");
  if (before.evidence.some((e) => !after.evidence.includes(e)))
    notes.push("تغيّر رصيد الأدلة المتاحة للمراجعة.");
  if (after.common.length)
    notes.push(
      "توجد صلات يمر بها كل إسناد مكتمل لهذا الوجه. تعليق إحداها يوقف الاعتماد على هذه الأسانيد.",
    );
  if (after.missing)
    notes.push(
      "توجد طرق لا يمكن التحقق من بنيتها، وقد تتأثر بفرضية لم يمكن اختبارها.",
    );
  return notes.length
    ? notes
    : ["لم يظهر تغيّر في مستند الوجه ضمن الاختبارات المختارة."];
}
