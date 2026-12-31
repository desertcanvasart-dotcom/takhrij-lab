import type { Study } from "./engine";
import type { Context, Entry, Watch, Fact } from "./research";

// Canonicalize database field and row order. Ordered chains use explicit positions.
function canonical(x: unknown): string {
  if (Array.isArray(x)) return "[" + x.map(canonical).sort().join(",") + "]";
  if (x && typeof x === "object")
    return (
      "{" +
      Object.entries(x)
        .filter(([, v]) => v !== undefined)
        .sort(([a], [b]) => (a < b ? -1 : 1))
        .map(([k, v]) => JSON.stringify(k) + ":" + canonical(v))
        .join(",") +
      "}"
    );
  return JSON.stringify(x) ?? "null";
}
function signature(value: unknown) {
  const s = canonical(value);
  let a = 2166136261,
    b = 5381;
  for (let i = 0; i < s.length; i++) {
    a = Math.imul(a ^ s.charCodeAt(i), 16777619);
    b = Math.imul(b, 33) ^ s.charCodeAt(i);
  }
  return (a >>> 0).toString(36) + "-" + (b >>> 0).toString(36);
}
const short = (s: string) => s.replace(/\s+/g, " ").trim().slice(0, 110);
export const kinds: Record<string, string> = {
  chain: "الإسناد والهوية",
  route: "الطريق",
  text: "الشواهد والألفاظ",
  source: "التوثيق",
  person: "ترجمة الراوي",
  pair: "السماع واللقاء",
  critic: "قول ناقد",
  clue: "قرينة",
  judgment: "حكم مسجل",
  decision: "قرار مرتبط",
  edition: "مشكلة طبعة",
  place: "بلد الراوي",
  other: "طرق أخرى بالمدار",
};
type Item = { fact: Fact; routes: number[] };
export function catalog(study: Study, context: Context, entries: Entry[]) {
  const facts: Item[] = [];
  const add = (
    key: string,
    data: unknown,
    label: string,
    routes: number[] = [],
  ) => facts.push({ fact: [key, signature(data), short(label)], routes });
  const people = new Map<number, Set<number>>(),
    pairs = new Map<string, Set<number>>();
  function include<K>(map: Map<K, Set<number>>, key: K, id: number) {
    if (!map.has(key)) map.set(key, new Set());
    map.get(key)!.add(id);
  }
  for (const r of study.routes) {
    const ids = [r.id],
      ref = r.code + " · ";
    const chain = r.chain.map((p, i) => {
      include(people, p.id, r.id);
      if (i) include(pairs, r.chain[i - 1].id + "/" + p.id, r.id);
      return { i, id: p.id, name: p.name };
    });
    const identities = study.identifications?.filter(
      (x) => x.route_id === r.id,
    );
    add(
      "route:" + r.id,
      {
        code: r.code,
        status: r.status,
        kind: r.kind,
        excluded: r.excluded,
        note: r.note,
        naming: r.naming,
      },
      ref + [r.status, r.kind, r.note].filter(Boolean).join(" · "),
      ids,
    );
    add(
      "chain:" + r.id,
      { chain, identities, links: r.recordedLinks },
      ref + chain.map((x) => x.name).join(" عن "),
      ids,
    );
    add(
      "source:" + r.id,
      r.sources,
      ref + [...r.sources].sort().join("، "),
      ids,
    );
    const readings = study.points.flatMap((p) =>
      p.readings
        .filter((v) => v.route === r.code)
        .map((v) => ({ ...v, title: p.title, place: p.place })),
    );
    add(
      "text:" + r.id,
      {
        readings,
        originals: r.originals,
        wording: r.wording,
        matns: r.matns?.map((x) => ({
          id: x.id,
          text: x.text,
          omitted: x.omitted,
        })),
      },
      ref +
        (r.matns?.length ?? 0) +
        " شاهد · " +
        (r.wording || r.matns?.[0]?.text || r.sources[0] || "بلا نص"),
      ids,
    );
  }
  for (const [id, set] of people) {
    const p = study.routes.flatMap((r) => r.chain).find((p) => p.id === id)!;
    const bio = context.profiles[id];
    add(
      "person:" + id,
      { p, bio },
      [p.name, p.grade, bio?.born, bio?.died ?? p.death, bio?.source]
        .filter(Boolean)
        .join(" · "),
      [...set],
    );
  }
  for (const [key, set] of pairs) {
    const rows = context.hearing.filter(
      (x) => x.student + "/" + x.teacher === key,
    );
    if (rows.length)
      add(
        "pair:" + key,
        rows,
        key +
          " · " +
          rows
            .map((x) => [x.source, x.heard, x.text].filter(Boolean).join(" · "))
            .sort()
            .join("، "),
        [...set],
      );
  }
  for (const e of study.evidence) {
    const ids = study.routes
      .filter(
        (r) =>
          (!e.cluster || r.cluster === e.cluster) &&
          (!e.route || e.route === r.id) &&
          (!e.narrator ||
            r.chain.some(
              (p, i) =>
                p.id === e.narrator &&
                (!e.teacher || r.chain[i + 1]?.id === e.teacher),
            )) &&
          (!e.teacher || r.chain.some((p) => p.id === e.teacher)),
      )
      .map((r) => r.id);
    if (ids.length)
      add(
        e.key ?? "critic:" + signature(e),
        e,
        [e.label, e.source, e.body].join(" · "),
        ids,
      );
  }
  for (const c of study.sharedCritics ?? []) {
    const key = "critic:" + c.id;
    if (study.evidence.some((e) => e.key === key)) continue;
    const ids = study.routes
      .filter((r) =>
        r.chain.some(
          (p, i) =>
            p.id === c.target_id &&
            (!c.scope_teacher_id || r.chain[i + 1]?.id === c.scope_teacher_id),
        ),
      )
      .map((r) => r.id);
    if (ids.length)
      add(
        key,
        c.is_researcher ? c : { ...c, is_researcher: undefined },
        [c.critic, c.work, c.volume, c.page, c.text_verbatim]
          .filter(Boolean)
          .join(" · "),
        ids,
      );
  }
  for (const e of entries) {
    if (e.opinion)
      add(
        "critic:private-" + signature(e),
        e,
        [e.opinion.critic, e.source, e.body].join(" · "),
        [e.opinion.route],
      );
    if (e.site)
      add("place:" + signature(e), e, e.site.place + " · " + e.source, [
        ...(people.get(e.site.person) ?? []),
      ]);
  }
  for (const j of study.judgments ?? [])
    add(
      "judgment:" + j.id,
      j,
      [j.target, j.subject, j.author, j.body].join(" · "),
      j.target === "طريق" ? [j.subject] : [],
    );
  for (const x of study.issues ?? [])
    add(
      "edition:" + x.id,
      x,
      [x.work, x.kind, x.evidence].join(" · "),
      study.routes
        .filter((r) =>
          r.originals?.some((o) => Array.isArray(o) && o[0] === x.location_id),
        )
        .map((r) => r.id),
    );
  return facts;
}
export function snapshot(
  items: Item[],
  routes: number[],
  link: string,
  linked: Entry[],
  stage: Watch["stage"] = "saved",
  pin = "",
): Watch {
  const facts = new Map<string, Fact>();
  const other: string[] = [];
  for (const { fact, routes: ids } of items) {
    if (
      fact[0] === pin ||
      !routes.length ||
      !ids.length ||
      ids.some((id) => routes.includes(id))
    )
      facts.set(fact[0], fact);
    else if (fact[0].startsWith("route:")) other.push(fact[0]);
  }
  if (routes.length)
    facts.set("other:routes", [
      "other:routes",
      signature(other),
      other.length + " طرق أخرى",
    ]);
  if (link && linked.length)
    facts.set("decision:" + link, [
      "decision:" + link,
      signature(
        linked.map((e) => ({
          title: e.title,
          body: e.body,
          source: e.source,
          outcome: e.revision?.outcome,
        })),
      ),
      short(
        linked
          .map((e) => e.title + " · " + (e.revision?.outcome ?? e.body))
          .sort()
          .join("، "),
      ),
    ]);
  return {
    routes,
    link,
    stage,
    ...(pin ? { pin } : {}),
    facts: [...facts.values()].sort(([a], [b]) => (a < b ? -1 : 1)),
  };
}
export function changes(before: Watch, now: Watch, record = "") {
  const prev = new Map(before.facts.map((x) => [x[0], x])),
    next = new Map(now.facts.map((x) => [x[0], x]));
  return [...new Set([...prev.keys(), ...next.keys()])]
    .flatMap((key) => {
      const a = prev.get(key),
        b = next.get(key);
      if (a?.[1] === b?.[1]) return [];
      const [kind, id] = key.split(":");
      const direct =
        before.pin === key ||
        kind === "decision" ||
        (kind === "judgment" && record === "record:" + id) ||
        (["route", "chain", "source", "text"].includes(kind) &&
          before.routes.includes(Number(id)));
      const priority = direct
        ? 3
        : kind === "source" || kind === "edition"
          ? 1
          : 2;
      return [
        {
          key,
          kind,
          direct,
          priority,
          old: a?.[2],
          current: b?.[2],
          action: !a ? "إضافة" : !b ? "لم يعد ظاهرًا" : "تعديل",
        },
      ];
    })
    .sort((a, b) => b.priority - a.priority);
}
