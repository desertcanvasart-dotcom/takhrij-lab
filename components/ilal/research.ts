import type { Finding, Evidence, Person, Route, Row, Study } from "./engine";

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
export type Review = { issue: string; state: "deferred" | "reviewed" };
export type Entry = {
  revision?: Revision;
  site?: { person: number; place: string; kind: string; period: string };
  review?: Review;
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
  hearing: {
    student: number;
    teacher: number;
    text: string;
    source?: string;
    timing?: boolean;
    period?: string;
    meeting?: string;
    contemporary?: string;
    heard?: string;
    partial?: string;
    place?: string;
    year?: string;
    disputed?: string;
  }[];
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
        source: join(x.source),
        meeting: join(x.meeting),
        contemporary: join(x.contemporary),
        heard: join(x.hearing),
        partial: join(x.partial_hearing),
        text: join(x.hearing, x.relation, x.evidence, x.source),
      })),
      ...changes.map((x) => ({
        student: Number(x.student_id),
        teacher: Number(x.narrator_id),
        source: join(x.source),
        timing: true,
        period: join(x.timing),
        place: join(x.heard_place),
        year: join(x.heard_year),
        disputed: join(x.disputed),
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
  const seen = new Set<string>();
  const parsed: Entry[] = file.entries.map((entry: Entry) => {
    const { title, body, source, opinion, review, site } = entry;
    const revision =
      entry.revision === undefined
        ? undefined
        : parseRevision(entry.revision, entry);
    if (revision) {
      if (seen.has(revision.id)) throw Error("Duplicate decision");
      seen.add(revision.id);
    }
    if (site !== undefined) {
      if (
        !site ||
        opinion ||
        review ||
        !Number.isSafeInteger(site.person) ||
        site.person <= 0 ||
        typeof site.place !== "string" ||
        !site.place.trim() ||
        typeof site.period !== "string" ||
        !["رحلة", "سكن", "وفاة", "مولد"].includes(site.kind) ||
        !source.trim()
      )
        throw Error("Invalid location");
      const { person, place, kind, period } = site;
      return { title, body, source, site: { person, place, kind, period } };
    }
    if (review !== undefined) {
      if (
        opinion ||
        !review ||
        typeof review.issue !== "string" ||
        !/^v3-[0-9a-f]{16}$/.test(review.issue) ||
        !["deferred", "reviewed"].includes(review.state) ||
        !body.trim() ||
        !source.trim()
      )
        throw Error("Invalid review");
      return {
        title,
        body,
        source,
        review: { issue: review.issue, state: review.state },
        ...(revision ? { revision } : {}),
      };
    }
    if (!opinion)
      return revision
        ? { title, body, source, revision }
        : { title, body, source };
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
  const graph = new Map(
    parsed.filter((e) => threadOf(e)).map((e) => [versionId(e), e]),
  );
  const done = new Set<string>();
  for (const [id, e] of graph) {
    const r = e.revision;
    if (!r) {
      done.add(id);
      continue;
    }
    for (const ref of [...r.parents, ...(r.restored ? [r.restored] : [])]) {
      const linked = graph.get(ref);
      if (!linked || threadOf(linked) !== r.thread)
        throw Error("Invalid decision link");
    }
  }
  // Validate arbitrary import order without recursive traversal of untrusted data.
  const pending = new Map<string, string[]>();
  const counts = new Map<string, number>();
  for (const [id, e] of graph) {
    const r = e.revision;
    if (!r) continue;
    const refs = [...r.parents, ...(r.restored ? [r.restored] : [])];
    counts.set(id, refs.length);
    if (!refs.length) done.add(id);
    for (const ref of refs) {
      if (!pending.has(ref)) pending.set(ref, []);
      pending.get(ref)!.push(id);
    }
  }
  for (const id of done)
    for (const next of pending.get(id) ?? []) {
      counts.set(next, counts.get(next)! - 1);
      if (!counts.get(next)) done.add(next);
    }
  if (done.size !== graph.size) throw Error("Circular history");
  return parsed;
}

// Treat replacements as removal + addition. Preserve both variants on concurrent edits.
export function mergeNotes(base: Entry[], local: Entry[], remote: Entry[]) {
  const token = (e: Entry) => JSON.stringify(e);
  const original = new Set(base.map(token)),
    here = new Set(local.map(token));
  const result = new Map<string, Entry>();
  for (const e of remote)
    if (e.revision || !original.has(token(e)) || here.has(token(e)))
      result.set(token(e), e);
  for (const e of local)
    if (e.revision || !original.has(token(e))) result.set(token(e), e);
  return [...result.values()];
}

// Compact change marker, not an identity or authorization credential.
// A changed set of routes, citations or applicable evidence needs fresh review.
function marker(value: unknown) {
  let a = 2166136261,
    b = 5381;
  const text = JSON.stringify(value);
  for (let i = 0; i < text.length; i++) {
    const c = text.charCodeAt(i);
    a = Math.imul(a ^ c, 16777619);
    b = Math.imul(b, 33) ^ c;
  }
  return (
    "v3-" + [a, b].map((n) => (n >>> 0).toString(16).padStart(8, "0")).join("")
  );
}

export function investigation(
  study: Study,
  findings: Finding[],
  entries: Entry[],
  context?: Context,
  pendingReviews: Entry[] = [],
) {
  const routes = study.routes.filter((r) => !r.excluded);
  const checks = [...findings];
  function gap(title: string, guide: string, missing: Route[]) {
    if (missing.length)
      checks.push({
        kind: "توثيق",
        title,
        guide,
        groups: [{ label: title, routes: missing }],
        unknown: 0,
      });
  }
  gap(
    "طرق بلا إحالة",
    "ابحث عن أصل الطريق ودوّن المرجع أو سبب تعذّر الوصول إليه.",
    routes.filter((r) => !r.sources.length),
  );
  gap(
    "أسانيد تحتاج إلى استكمال",
    "راجع ترتيب الرواة وهوياتهم في الأصل قبل المقارنة.",
    routes.filter((r) => !r.chain.length),
  );
  gap(
    "طرق بلا شاهد نصّي",
    "راجع النص في المصدر. لا تستدل بغياب الشاهد هنا على غياب اللفظ في الأصل.",
    routes.filter((r) => !r.text),
  );
  const records = [...study.evidence];
  if (context) {
    const profiles = context.profiles;
    for (const { a, b } of edges(routes)) {
      const label = a.name + " عن " + b.name;
      const scope = { narrator: a.id, teacher: b.id, label };
      for (const row of context.hearing) {
        if (row.student === a.id && row.teacher === b.id && row.text)
          records.push({
            ...scope,
            scope: "سجل السماع والاختلاط",
            body: row.text,
            source: "سجل الصلة · " + label,
          });
      }
      const period = chronology(profiles[a.id], profiles[b.id]);
      if (period.startsWith("تعارض") || period.startsWith("راجع")) {
        const alert = {
          ...scope,
          body: period,
          source: join(profiles[a.id]?.source, profiles[b.id]?.source),
          scope: "مقارنة التواريخ",
        };
        records.push(alert);
        gap(
          "تحقّق من تواريخ " + label,
          period + " · راجع تاريخَي الميلاد والوفاة وهوية الراويين.",
          routes.filter((r) => relevant(alert, r)),
        );
      }
    }
  }
  const routeKeys = new Map(
    routes.map((r) => [
      r.id,
      marker([
        r.id,
        r.code,
        r.status,
        r.kind,
        r.wording,
        r.naming,
        r.note,
        r.text,
        r.chain.map((p) => p.id),
        [...r.sources].sort(),
      ]),
    ]),
  );
  const current = currentDecisions(entries);
  const issues = checks.map((finding, index) => {
    const members = finding.groups.flatMap((g) => g.routes);
    const evidence = records.flatMap((e) => {
      const matched = members.filter((r) => relevant(e, r));
      if (!matched.length || !e.body.trim()) return [];
      const scoped = e.route != null || e.narrator != null || e.teacher != null;
      return [{ e, matched, scoped }];
    });
    const chains = new Map<string, string[]>();
    for (const r of members) {
      if (!r.chain.length) continue;
      const path = r.chain.map((p) => p.id).join("/");
      const codes = chains.get(path) ?? [];
      codes.push(r.code);
      chains.set(path, codes);
    }
    const repeated = [...chains.values()].filter((codes) => codes.length > 1);
    const id = marker([
      study.id,
      finding.kind,
      finding.title,
      finding.groups
        .map((g) =>
          JSON.stringify([
            g.label,
            g.routes.map((r) => routeKeys.get(r.id)).sort(),
          ]),
        )
        .sort(),
      evidence
        .map(({ e }) =>
          marker([
            e.label,
            e.body,
            e.source,
            e.route,
            e.narrator,
            e.teacher,
            e.kind,
            e.scope,
            e.explained,
          ]),
        )
        .sort(),
    ]);
    const notes = current.filter((e) => e.review?.issue === id);
    const state: Review["state"] | "conflict" | "open" =
      notes.length > 1
        ? "conflict"
        : pendingReviews.includes(notes[0])
          ? "open"
          : (notes[0]?.review?.state ?? "open");
    return {
      id,
      finding,
      index: index < findings.length ? index : null,
      members,
      repeated,
      evidence,
      notes,
      state,
    };
  });
  const unique = [...new Map(issues.map((x) => [x.id, x])).values()];
  const done = unique.filter((x) => x.state === "reviewed").length;
  return {
    issues: unique,
    done,
    percent: unique.length ? Math.floor((100 * done) / unique.length) : null,
    routes,
    sources: [...new Set(routes.flatMap((r) => r.sources))],
    people: [
      ...new Map(routes.flatMap((r) => r.chain).map((p) => [p.id, p])).values(),
    ],
  };
}

export type BalanceItem = {
  category: string;
  title: string;
  body: string;
  source: string;
  scope: string;
};
export type Direction = "first" | "second" | "both" | "reserve";
export type Assessment = { direction: Direction; reason: string };
export function balance(
  study: Study,
  context: Context,
  a: Route,
  b: Route,
  finding?: Finding,
) {
  const pair = [a, b];
  const sides = pair.map((route) => {
    const group = finding?.groups.find((g) =>
      g.routes.some((r) => r.id === route.id),
    );
    const members = (group?.routes ?? [route]).filter((r) => !r.excluded);
    const signatures = new Map<string, string[]>();
    for (const r of members) {
      const ids = r.chain.map((p) => p.id);
      if (!ids.length || new Set(ids).size !== ids.length) continue;
      const key = ids.join("/");
      signatures.set(key, [...(signatures.get(key) ?? []), r.code]);
    }
    const missing = members.length - [...signatures.values()].flat().length;
    const gaps = [
      !route.sources.length && "لا إحالة مسجّلة",
      !route.matns?.length && "لا متن منقول للمقارنة",
      !route.chain.length && "السند غير مكتمل",
      new Set(route.chain.map((p) => p.id)).size !== route.chain.length &&
        "تكرّر معرّف راوٍ",
      route.chain.some((p) => !p.grade) && "لم تتوفر مراتب جميع الرواة",
    ].filter(Boolean);
    return { route, group, members, signatures, missing, gaps };
  });
  const shared = [...sides[0].signatures.keys()].filter((k) =>
    sides[1].signatures.has(k),
  );
  // Compare immediate pupils only where the same teacher occurs unambiguously on both sides.
  const teachers = a.chain.filter((t) =>
    pair.every(
      (r) =>
        r.chain.findIndex((p) => p.id === t.id) > 0 &&
        r.chain.filter((p) => p.id === t.id).length === 1,
    ),
  );
  const branches = teachers.map((teacher) => {
    const groups = sides.map((side) => {
      const pupils = new Map<number, { name: string; codes: string[] }>();
      for (const r of side.members) {
        const index = r.chain.findIndex((p) => p.id === teacher.id);
        if (
          index < 1 ||
          new Set(r.chain.map((p) => p.id)).size !== r.chain.length
        )
          continue;
        const student = r.chain[index - 1];
        const row = pupils.get(student.id) ?? { name: student.name, codes: [] };
        row.codes.push(r.code);
        pupils.set(student.id, row);
      }
      return pupils;
    });
    const common = [...groups[0].keys()].filter((id) => groups[1].has(id));
    return { teacher, groups, common };
  });
  const rows = new Map<string, BalanceItem>();
  const add = (
    category: string,
    title: string,
    body: string,
    source: string,
    scope: string,
  ) => {
    if (!body.trim()) return;
    const item = { category, title, body, source, scope };
    rows.set(JSON.stringify(item), item);
  };
  const codes = (rs: Route[]) => rs.map((r) => r.code).join("، ");
  for (const e of study.evidence) {
    const applicable = pair.filter((r) => relevant(e, r));
    if (!applicable.length) continue;
    const specific =
      e.route != null ||
      e.narrator != null ||
      e.teacher != null ||
      e.cluster != null;
    add(
      e.scope === "دفتر الباحث"
        ? "دفتر الباحث"
        : e.scope
          ? "أقوال النقاد"
          : "القرائن المسجّلة",
      evidenceLabel(e, study),
      e.body,
      e.source,
      specific ? codes(applicable) : "سياق عام",
    );
  }
  for (const r of pair) {
    for (const w of r.matns ?? [])
      add(
        "المتون",
        "شاهد " + w.id,
        w.text + (w.omitted ? " · " + w.omitted : ""),
        w.source,
        r.code,
      );
    if (r.note) add("ملاحظات الطرق", "ملاحظة الطريق", r.note, "", r.code);
  }
  const people = new Map(pair.flatMap((r) => r.chain).map((p) => [p.id, p]));
  for (const p of people.values()) {
    const scope = codes(pair.filter((r) => r.chain.some((x) => x.id === p.id)));
    if (p.grade || p.flags?.length)
      add(
        "الضبط والاختصاص",
        p.name,
        join(p.grade, p.flags?.join("، ")),
        p.grade
          ? "قاعدة الرواة · " + p.name + (p.rid ? " · سجل " + p.rid : "")
          : "",
        scope,
      );
  }
  for (const { a: x, b: y, codes: rs } of edges(pair)) {
    const title = x.name + " عن " + y.name,
      scope = rs.join("، ");
    const student = context.profiles[x.id],
      teacher = context.profiles[y.id];
    for (const row of context.hearing)
      if (row.student === x.id && row.teacher === y.id)
        add(
          row.timing ? "زمن السماع والاختلاط" : "السماع والاتصال",
          title,
          row.text,
          row.source ?? "",
          scope,
        );
    const span = chronology(student, teacher);
    if (
      span.startsWith("أوسع") ||
      span.startsWith("تعارض") ||
      span.startsWith("راجع")
    )
      add(
        "الزمن والبلد",
        title,
        span,
        join(student?.source, teacher?.source),
        scope,
      );
    if (
      student?.places.some((p) =>
        teacher?.places.some((q) => q.place === p.place),
      )
    ) {
      const places = [...student.places, ...teacher.places].filter(
        (p) =>
          student.places.some((s) => s.place === p.place) &&
          teacher.places.some((t) => t.place === p.place),
      );
      add(
        "الزمن والبلد",
        title,
        geography(student, teacher),
        [...new Set(places.map((p) => p.source).filter(Boolean))].join("، "),
        scope,
      );
    }
  }
  const comparable =
    !finding ||
    !!(sides[0].group && sides[1].group && sides[0].group !== sides[1].group);
  return { sides, shared, branches, comparable, items: [...rows.values()] };
}

export function decisionGaps(input: {
  decision: string;
  strong: Direction | "";
  equal: boolean;
  incompatible: boolean;
  verified: boolean;
  comparable: boolean;
  source: string;
  note: string;
  answer: string;
  chosen: (Assessment & { item: BalanceItem })[];
}) {
  const {
    decision,
    strong,
    equal,
    incompatible,
    verified,
    comparable,
    source,
    note,
    answer,
    chosen,
  } = input;
  const gaps: string[] = [];
  if (!note.trim()) gaps.push("اكتب تعليل القرار");
  if (
    !source.trim() &&
    (!chosen.length || chosen.some((c) => !c.item.source.trim()))
  )
    gaps.push("وثّق المستند الناقص");
  if (chosen.some((c) => !c.reason.trim()))
    gaps.push("بيّن دلالة كل قرينة مختارة");
  if (decision === "جمع" && incompatible)
    gaps.push("راجع التعارض بين الجمع وتعذّره");
  if (decision === "ترجيح") {
    if (!comparable)
      gaps.push("اختر طريقين من وجهين مختلفين أو انتقل للمقارنة الحرّة");
    if (!verified) gaps.push("راجع الأصول وهوية الرواة");
    if (equal) gaps.push("راجع التعارض بين التكافؤ والترجيح");
    if (!strong) gaps.push("عيّن الطريق الراجح");
    else if (!chosen.some((c) => c.direction === strong))
      gaps.push("عيّن قرينة تؤيّد الطريق المختار");
    if (!answer.trim()) gaps.push("ناقش الوجه المخالف وإمكان الجمع");
  }
  return gaps;
}

// Each row holds a stable fact key, comparison marker and short source label.
export type Fact = [string, string, string];
export type Watch = {
  pin?: string;
  routes: number[];
  link: string;
  stage: "saved" | "checking" | "confirmed" | "changed" | "baseline";
  facts: Fact[];
};
export function parseWatch(w: Watch): Watch {
  if (
    !w ||
    (w.pin !== undefined && typeof w.pin !== "string") ||
    !Array.isArray(w.routes) ||
    w.routes.some((x) => !Number.isSafeInteger(x) || x < 1) ||
    typeof w.link !== "string" ||
    !["saved", "checking", "confirmed", "changed", "baseline"].includes(
      w.stage,
    ) ||
    !Array.isArray(w.facts) ||
    w.facts.some(
      (f) =>
        !Array.isArray(f) ||
        f.length !== 3 ||
        f.some((s) => typeof s !== "string"),
    ) ||
    new Set(w.facts.map((f) => f[0])).size !== w.facts.length
  )
    throw Error("Invalid evidence baseline");
  return {
    routes: w.routes,
    link: w.link,
    stage: w.stage,
    ...(w.pin ? { pin: w.pin } : {}),
    facts: w.facts,
  };
}
export type Revision = {
  watch?: Watch;
  id: string;
  thread: string;
  parents: string[];
  at: string;
  outcome: string;
  reason: string;
  restored: string;
};
export function versionId(entry: Entry) {
  return (
    entry.revision?.id ??
    marker([
      entry.title,
      entry.body,
      entry.source,
      entry.review?.issue,
      entry.review?.state,
    ])
  );
}
export function balanceThread(title: string) {
  return "balance:" + marker(title);
}
export function threadOf(e: Entry) {
  if (e.revision) return e.revision.thread;
  if (e.review) return "review:" + e.review.issue;
  if (e.title.startsWith("ميزان الترجيح · ") && e.body.includes("قرار الباحث"))
    return balanceThread(e.title);
  return "";
}
export function currentDecisions(entries: Entry[]) {
  const superseded = new Set(
    entries.flatMap(
      (e) => e.revision?.parents.map((p) => threadOf(e) + "/" + p) ?? [],
    ),
  );
  return entries.filter(
    (e) => !superseded.has(threadOf(e) + "/" + versionId(e)),
  );
}
export function revise(
  entries: Entry[],
  entry: Entry,
  thread: string,
  outcome: string,
  reason: string,
  restored = "",
): Entry {
  const parents = currentDecisions(
    entries.filter((e) => threadOf(e) === thread),
  )
    .map(versionId)
    .sort();
  return {
    ...entry,
    revision: {
      id: crypto.randomUUID(),
      thread,
      parents,
      at: new Date().toISOString(),
      outcome: outcome.trim(),
      reason: reason.trim(),
      restored,
    },
  };
}
const validId = (s: unknown) =>
  typeof s === "string" &&
  /^(?:v3-[0-9a-f]{16}|[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12})$/.test(
    s,
  );
function parseRevision(r: Revision, entry: Entry): Revision {
  if (
    !r ||
    !validId(r.id) ||
    r.id.length !== 36 ||
    typeof r.thread !== "string" ||
    !/^(?:review:v3-[a-f0-9]{16}|balance:v3-[a-f0-9]{16}|personal:[a-f0-9-]{36}|record:[1-9]\d*)$/.test(
      r.thread,
    ) ||
    (entry.review
      ? r.thread !== "review:" + entry.review.issue
      : r.thread.startsWith("review:")) ||
    !Array.isArray(r.parents) ||
    r.parents.some((p) => !validId(p) || p === r.id) ||
    typeof r.at !== "string" ||
    !Number.isFinite(Date.parse(r.at)) ||
    typeof r.outcome !== "string" ||
    !r.outcome.trim() ||
    typeof r.reason !== "string" ||
    !r.reason.trim() ||
    (r.restored !== "" && !validId(r.restored)) ||
    !entry.title.trim() ||
    !entry.source.trim() ||
    !entry.body.trim() ||
    entry.site ||
    entry.opinion
  )
    throw Error("Invalid decision revision");
  const { id, thread, parents, at, outcome, reason, restored } = r;
  return {
    id,
    thread,
    parents,
    at,
    outcome,
    reason,
    restored,
    ...(r.watch === undefined ? {} : { watch: parseWatch(r.watch) }),
  };
}
