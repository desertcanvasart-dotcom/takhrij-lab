// All identities are database IDs. Both the route and the madar are scoped by the caller.
export type Person = {
  id: number;
  name: string;
  grade?: string;
  rid?: number;
  nisba?: string;
  nisbas?: string[];
  death?: number;
  flags?: string[];
};
export type Route = {
  originals?: unknown[];
  recordedLinks?: Row[];
  id: number;
  cluster?: number;
  code: string;
  chain: Person[];
  status: string;
  kind: string;
  wording: string;
  note: string;
  excluded?: boolean;
  sources: string[];
  works?: { source: string; death: number }[];
  matns?: { id: number; text: string; source: string; omitted: string }[];
  text: boolean;
  naming: string;
};
export type Reading = { route: string; presence: string; value: string };
export type Point = { id?: number; title: string; place: string; readings: Reading[] };
export type Evidence = {
  key?: string;
  favors?: string;
  label: string;
  body: string;
  source: string;
  cluster?: number;
  kind?: string;
  teacher?: number;
  scope?: string;
  explained?: boolean;
  route?: number;
  narrator?: number;
};
export type Judgment = {
  id: number;
  target: string;
  subject: number;
  author: string;
  at: string;
  preference?: string;
  outcome: string;
  body: string;
  reason: string;
};
export type Study = {
  hadith?: number;
  sharedCritics?: Row[];
  judgments?: Judgment[];
  identifications?: Row[];
  issues?: Row[];
  id: number;
  title: string;
  routes: Route[];
  points: Point[];
  evidence: Evidence[];
};
export type Group = { label: string; routes: Route[] };
export type Finding = {
  kind: string;
  title: string;
  groups: Group[];
  unknown: number;
  guide: string;
};
export type Row = Record<string, unknown>;
export type Query = {
  cluster: Row;
  routes: Row[];
  links: Row[];
  sources: Row[];
  variants: Row[];
  sharedCritics?: Row[];
  judgments?: Row[];
  identifications?: Row[];
  issues?: Row[];
  critics: Row[];
  qarain: Row[];
};
const str = (a: unknown) =>
  typeof a === "string" || typeof a === "number" ? String(a).trim() : "";
const unique = <T>(a: T[]) => Array.from(new Set(a));
const citation = (x: Row) =>
  [
    x.author,
    x.work,
    x.cited_as,
    [x.volume, x.page].filter(Boolean).join("/"),
    x.hadith_no,
    x.edition,
  ]
    .map(str)
    .filter(Boolean)
    .join(" · ");
export function adapt(
  d: Query,
  briefs: Record<
    number,
    {
      grade?: unknown;
      rid?: number | null;
      nisba?: string | null;
      nisbas?: string[];
      death?: number | null;
      flags?: string[];
    }
  > = {},
): Study {
  const routes = d.routes.map((r) => {
    const links = d.links
      .filter((l) => l.route_id === r.id && l.location_id == null)
      .sort((a, b) => Number(a.position) - Number(b.position));
    const sources = d.sources.filter(
      (s) => s.route_id === r.id && !s.superseded,
    );
    const chain = links.map((l) => ({
      id: Number(l.narrator_id),
      name: str(l.display_name),
      nisbas: briefs[Number(l.narrator_id)]?.nisbas,
      nisba: briefs[Number(l.narrator_id)]?.nisba ?? undefined,
      flags: briefs[Number(l.narrator_id)]?.flags,
      death: briefs[Number(l.narrator_id)]?.death ?? undefined,
      grade: str(briefs[Number(l.narrator_id)]?.grade),
      rid: briefs[Number(l.narrator_id)]?.rid ?? undefined,
    }));
    const valid = chain.every(
      (p, i) =>
        Number.isSafeInteger(p.id) &&
        p.id > 0 &&
        Number(links[i].position) === i + 1,
    );
    return {
      recordedLinks: d.links.filter((l) => l.route_id === r.id),
      originals: d.sources
        .filter((s) => s.route_id === r.id)
        .map((s) => [
          s.location_id,
          s.superseded,
          s.edition,
          s.image_ref,
          s.transcriptions,
        ]),
      id: Number(r.id),
      cluster: r.cluster_id == null ? undefined : Number(r.cluster_id),
      code: str(r.slug) || String(r.id),
      status: str(r.status),
      kind: str(r.kind),
      wording: str(r.wording),
      excluded: r.usable === "لا يُستشهد به",
      note: str(r.note),
      naming: str(r.sahabi_as_named),
      chain: valid ? chain : [],
      sources: unique(sources.map(citation).filter(Boolean)),
      works: sources
        .filter(
          (s) =>
            Number.isSafeInteger(s.author_death) && s.author_death !== null,
        )
        .map((s) => ({ source: citation(s), death: Number(s.author_death) })),
      matns: sources.flatMap((s) =>
        Array.isArray(s.transcriptions)
          ? s.transcriptions
              .filter((w: Row) => str(w.matn))
              .map((w: Row) => ({
                id: Number(w.id),
                text: str(w.matn),
                source: citation(s),
                omitted: str(w.omitted),
              }))
          : [],
      ),
      text: sources.some((s) => !!s.witness),
    };
  });
  const points = d.variants.map((v) => ({
    id: Number(v.id),
    title: str(v.description),
    place: str(v.place),
    readings: (Array.isArray(v.readings) ? v.readings : []).map((x: Row) => ({
      route: str(x.route),
      presence: str(x.presence),
      value: str(x.value),
    })),
  }));
  const evidence: Evidence[] = d.critics.map((x) => ({
    key: "critic:" + x.id,
    label: [x.critic, x.via, x.target_label].filter(Boolean).join(" · "),
    body: [x.text_verbatim, x.reason].filter(Boolean).join(" — "),
    source: citation(x),
    scope: str(x.target_type),
    kind: str(x.verdict_kind),
    explained: typeof x.explained === "boolean" ? x.explained : undefined,
    teacher:
      x.scope_teacher_id == null ? undefined : Number(x.scope_teacher_id),
    cluster:
      x.target_type === "مخرج" && Number(x.target_id) !== Number(d.cluster.id)
        ? Number(x.target_id)
        : undefined,
    route: x.target_type === "طريق" ? Number(x.target_id) : undefined,
    narrator: x.target_type === "راو" ? Number(x.target_id) : undefined,
  }));
  for (const q of d.qarain)
    evidence.push({
      key: "clue:" + q.id,
      favors: str(q.favors),
      cluster:
        q.cluster_id != null && Number(q.cluster_id) !== Number(d.cluster.id)
          ? Number(q.cluster_id)
          : undefined,
      label: [q.kind, q.favors].filter(Boolean).join(" · "),
      body: str(q.description),
      source: str(q.source),
    });
  return {
    sharedCritics: d.sharedCritics,
    identifications: d.identifications,
    issues: d.issues,
    hadith: Number(d.cluster.hadith_id),
    id: Number(d.cluster.id),
    title: str(d.cluster.hadith_title),
    judgments: (d.judgments ?? []).map((j) => ({
      id: Number(j.id),
      target: str(j.target_type),
      subject: Number(j.target_id),
      author: str(j.by_whom),
      at:
        j.created_at instanceof Date
          ? j.created_at.toISOString()
          : str(j.created_at),
      preference: str(j.rajih),
      outcome: [j.status, j.rajih, j.degree]
        .map(str)
        .filter(Boolean)
        .join(" · "),
      body: str(j.verdict_text),
      reason: str(j.reasoning),
    })),
    routes,
    points,
    evidence,
  };
}
function group(routes: Route[], key: (r: Route) => string): Group[] {
  const map = new Map<string, Route[]>();
  for (const r of routes) {
    const k = key(r);
    if (!k) continue;
    if (!map.has(k)) map.set(k, []);
    map.get(k)!.push(r);
  }
  return Array.from(map, ([label, routes]) => ({ label, routes }));
}
export function branches(routes: Route[], pivot: number) {
  return group(routes, (r) => {
    const i = r.chain.findIndex((p) => p.id === pivot);
    if (i < 1 || r.chain.filter((p) => p.id === pivot).length !== 1) return "";
    const student = r.chain[i - 1];
    return student.name + " · " + student.id;
  });
}
export const hubs = (rs: Route[]) =>
  Array.from(
    new Map(rs.flatMap((r) => r.chain.slice(1)).map((p) => [p.id, p])).values(),
  )
    .map((p) => ({ ...p, count: branches(rs, p.id).length }))
    .filter((p) => p.count > 1)
    .sort((a, b) => b.count - a.count);
export function variants(p: Point, r: Route) {
  const rows = p.readings.filter((x) => x.route === r.code);
  if (rows.length !== 1) return "";
  const x = rows[0];
  if (x.presence === "لم يذكره والنص كامل") return x.presence;
  if (x.presence !== "أثبته") return "";
  return x.value || "أثبته";
}
export function scan(s: Study, rs = s.routes) {
  rs = rs.filter((r) => !r.excluded);
  const out: Finding[] = [];
  function add(kind: string, title: string, groups: Group[], guide: string) {
    if (groups.length < 2) return;
    out.push({
      kind,
      title,
      groups,
      guide,
      unknown: rs.length - groups.reduce((n, g) => n + g.routes.length, 0),
    });
  }
  const status = group(rs, (r) =>
    ["مرفوع", "موقوف"].includes(r.status) ? r.status : "",
  );
  add(
    "رفع",
    "الرفع والوقف",
    status,
    "راجع الضمير وصيغة النسبة والقصة. افحص تعدد المخارج قبل الترجيح بالعدد.",
  );
  add(
    "وصل",
    "الوصل والإرسال",
    group(rs, (r) => {
      const forms = unique(
        [r.status, r.kind]
          .map((k) =>
            ["موصول", "متصل", "وصل"].includes(k)
              ? "وصل"
              : ["مرسل", "إرسال"].includes(k)
                ? "إرسال"
                : "",
          )
          .filter(Boolean),
      );
      return forms.length === 1 ? forms[0] : "";
    }),
    "افحص ثبوت ذكر الواسطة في الأصل. قصر السند وحده لا يثبت الإرسال.",
  );
  const parallel = group(rs, (r) =>
    r.chain.length ? r.chain.map((p) => p.id).join("/") : "",
  );
  for (const g of parallel)
    if (g.routes.length > 1) {
      const forms = group(g.routes, (r) => r.status + " · " + r.wording);
      if (forms.length > 1)
        out.push({
          kind: "اتحاد",
          title:
            "اختلاف مع اتحاد السند · " + g.routes.map((r) => r.code).join("، "),
          groups: forms,
          guide:
            "قارن مواضع العطف والاختصار وألفاظ الأصول. لا تعدّ المخرّجين متابعتين مستقلتين.",
          unknown: 0,
        });
    }
  for (const p of s.points) {
    const g = group(rs, (r) => variants(p, r));
    const extra = g.some((v) => v.label === "لم يذكره والنص كامل");
    const form = g.map((v) => v.label);
    const connection =
      form.some((t) => /^(وصل|موصول|متصل)( |$)/.test(t)) &&
      form.some((t) => /^(إرسال|مرسل)( |$)/.test(t));
    add(
      connection ? "وصل" : extra ? "زيادة" : "صيغة",
      p.place + " · " + p.title,
      g,
      connection
        ? "قارن تسمية الواسطة في الأصول وسماع من أثبتها."
        : extra
          ? "إثبات مقابل سكوت في نص كامل. تحقّق من ضبط صاحب الزيادة ومن احتمال تعدد المجلس أو الاختصار."
          : "هذه أوصاف مسجلة. افحص المعنى وإمكان الجمع قبل عدّها اختلافًا مؤثرًا.",
    );
  }
  add(
    "تسمية",
    "اختلاف تسمية الصحابي",
    group(rs, (r) => r.naming),
    "قارن المبهم بالمسمّى، فقد يراد بهما شخص واحد.",
  );
  add(
    "لفظ",
    "ألفاظ الطرق المدوّنة",
    group(rs, (r) => r.wording.replace(/[\s،؛.]+/g, " ").trim()),
    "تفاوت الألفاظ قد يكون رواية بالمعنى. راجع النصوص في مصادرها.",
  );
  for (const hub of hubs(rs)) {
    const g = branches(rs, hub.id);
    const isolated = g.filter((v) => v.routes.length === 1);
    if (isolated.length)
      add(
        "تفرد",
        "فحص التفرّد عن " + hub.name,
        g,
        "فروع لها طريق واحد هنا · " +
          isolated.map((v) => v.routes[0].code).join("، ") +
          ". لا يثبت التفرد المطلق أو الضعف من هذه العينة.",
      );
  }
  return out;
}
export function locate(a: Route, b: Route) {
  const x = a.chain,
    y = b.chain;
  if (!x.length || !y.length) return "الإسناد الموحّد ناقص. راجع المصدر.";
  if ([x, y].some((v) => unique(v.map((p) => p.id)).length !== v.length))
    return "تكرر معرّف في السند. راجع ترتيب الرواة.";
  let i = 0;
  while (
    i < Math.min(x.length, y.length) &&
    x[x.length - 1 - i].id === y[y.length - 1 - i].id
  )
    i++;
  if (i === x.length && i === y.length)
    return "تطابق السند الموحّد. راجع ألفاظ المصادر قبل عدّ الطريقين مستقلين.";
  if (i === Math.min(x.length, y.length))
    return "أحد السندين جزء من الآخر. تحقّق من الاختصار أو التعليق.";
  const shared = x.find((p) =>
    y.some(
      (q) =>
        q.id === p.id && y[y.indexOf(q) + 1]?.id !== x[x.indexOf(p) + 1]?.id,
    ),
  );
  const path = (z: Person[]) =>
    z[z.length - i - 1].name + " (#" + z[z.length - i - 1].id + ")";
  return [
    i
      ? "تفرّع النقل عن " +
        x[x.length - i].name +
        " بين " +
        path(x) +
        " و" +
        path(y)
      : "اختلف طرفا السندين. تحقّق من وحدة المخرج.",
    shared
      ? "اختلف الشيخ المنقول عنه عند " +
        shared.name +
        ". راجع الوصل وتعدد الشيوخ."
      : "",
    "موضع الفحص لا يعيّن الواهم.",
  ]
    .filter(Boolean)
    .join(" ");
}
export type Checks = {
  incompatible: boolean;
  equal: boolean;
  stronger: boolean;
  grade: string;
  verified: boolean;
};
export function assess(c: Checks) {
  if (!c.verified) return "راجع الأصول وتعيين الرواة أولًا.";
  if (!c.incompatible) return "افحص إمكان الجمع وتعدّد الواقعة.";
  if (c.equal && c.stronger)
    return "راجع التعارض بين تكافؤ الوجهين ووجود مرجّح.";
  if (c.equal)
    return "احتمال اضطراب يستدعي مراجعة استيعاب الطرق وتعذّر الترجيح.";
  if (!c.stronger) return "لم يثبت وجه أقوى بعد. حرّر قرائن الحفظ والملازمة.";
  if (c.grade === "مقبول")
    return "افحص احتمال الشذوذ في مخالفة المقبول للأرجح.";
  if (c.grade === "ضعيف") return "افحص احتمال النكارة في مخالفة الضعيف للأرجح.";
  return "وثّق حال المخالف قبل توصيف المخالفة.";
}
