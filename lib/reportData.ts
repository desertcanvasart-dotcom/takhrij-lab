import { getHadith, getMadar, criticRecords, supportPaths } from "./queries";
import { mapNarrators, type Brief } from "./rijal";
import { analyze, complete, layerLabels } from "./solitary";
import { discover, labels, type Path } from "./corroboration";
import {
  cite,
  scope,
  subject,
  attributed,
  related,
  type Statement,
} from "./criticMethods";
import { adapt, scan, type Row, type Query } from "../components/ilal/engine";
import { edges } from "../components/ilal/research";
import { order, type StudyReport, type Part, type Block } from "./report";

const join = (...items: unknown[]) =>
  items.filter((x) => x != null && x !== "").join(" · ");
const refs = (r: Path) => [
  ...new Set(r.texts.map((t) => t.source).filter(Boolean)),
];
const pathRef = (r: Path) =>
  "طريق " + r.code + " · حديث " + r.hadith + " · سجل " + r.id;
const eligible = (r: Path) =>
  r.usable !== "لا يُستشهد به" &&
  r.kind === "مسندة" &&
  ["موقوف", "مرفوع"].includes(r.status ?? "") &&
  r.chain.length > 1 &&
  r.chain.every((p, i) => p.id && p.position === i + 1) &&
  new Set(r.chain.map((x) => x.id)).size === r.chain.length;
export async function loadReport(id: number, anchor?: number) {
  if (!Number.isSafeInteger(id) || id < 1 || id > 2147483647) return null;
  const meta = await getHadith(id);
  if (!meta) return null;
  const clusters = meta.madars.map((m) => ({
    id: Number(m.id),
    label: String(m.label),
  }));
  const paths: Path[] = [];
  let cursor = 0;
  do {
    const rows = (await supportPaths(cursor, null, id)) as unknown as Path[];
    paths.push(...rows);
    cursor = rows.length === 200 ? rows.at(-1)!.id : 0;
  } while (cursor);
  const models = [];
  const covered = new Set<number>();
  // Parent madars include their descendants. Read each subtree once.
  for (const m of [...meta.madars].sort(
    (a, b) => Number(!!a.parent_id) - Number(!!b.parent_id),
  )) {
    if (covered.has(Number(m.id))) continue;
    const d = await getMadar(Number(m.id));
    if (!d) continue;
    models.push(d);
    covered.add(Number(m.id));
    for (const r of d.routes) covered.add(Number(r.cluster_id));
  }
  const links = models.flatMap((d) => d.links);
  const briefs: Record<number, Brief> = await mapNarrators(links).catch(
    () => ({}),
  );
  const studies = models.map((d) => adapt(d as unknown as Query, briefs));
  const statements = ((await criticRecords()) as unknown as Statement[]).filter(
    (s) =>
      attributed(s) &&
      (s.hadith === id || studies.some((study) => related(s, study))),
  );
  const sections = Object.fromEntries(
    order.map((k) => [k, []]),
  ) as unknown as Record<Part, Block[]>;
  function add(part: Part, label: string, body: string, refs: string[] = []) {
    if (body.trim()) sections[part].push({ label, body, refs });
  }
  const selected = paths.filter(eligible);
  const base =
    selected.find((x) => x.id === anchor) ??
    selected.find(
      (x) => complete(x).length && !x.naming && x.status === "مرفوع",
    ) ??
    selected.find((x) => complete(x).length) ??
    selected[0];
  const report: StudyReport = {
    id,
    title: String(meta.hadith.title),
    clusters,
    sections,
    routes: paths.length,
    anchor: base?.id,
    choices: selected.map((p) => ({
      id: p.id,
      label: join(p.code, p.status, p.chain.at(-1)?.name),
    })),
  };
  add(
    "scope",
    "نطاق التقرير",
    join(
      meta.hadith.title,
      "الحديث رقم " + id,
      clusters.length + " مدارات",
      paths.length + " طريقًا",
      paths.filter((r) => complete(r).length).length +
        " طرق لها نص صالح للمقارنة",
    ),
  );
  for (const m of clusters) {
    const members = paths.filter((r) => r.cluster === m.id);
    add("scope", "مدار " + m.id, join(m.label, members.length + " طرق مباشرة"));
  }
  add(
    "scope",
    "حدود الاستقراء",
    "يشمل الجمع الطرق المفهرسة لهذا الحديث، بما فيها المستبعدة من الاعتبار مع بيانها. تُفصل ملخصات الطرق عن النصوص المنقولة. نتائج المقارنة قرائن للفحص، والحكم للباحث.",
  );
  const names = new Map<number, { name: string; codes: Set<string> }>();
  const points = new Map<number, Row>();
  const editions = new Map<number, Row>();
  for (const p of paths) {
    const citations = refs(p);
    const chain = p.chain.map((x) => x.name || "راوٍ غير معيّن").join(" عن ");
    const m = clusters.find((x) => x.id === p.cluster);
    add(
      "routes",
      join(p.code, p.status, p.kind, m && "مدار " + m.id, p.usable),
      join(
        chain || "لا يتوفر سند عام",
        p.naming && "تسمية الصحابي في الطريق · " + p.naming,
        !citations.length ? "إحالة المصدر غير مسجّلة" : "",
      ),
      citations,
    );
    for (const n of p.chain) {
      if (!n.id) continue;
      if (!names.has(n.id)) names.set(n.id, { name: n.name, codes: new Set() });
      names.get(n.id)!.codes.add(p.code);
    }
    const texts = p.texts.filter((t) => t.id && t.text?.trim());
    for (const t of texts)
      add(
        "texts",
        join(
          p.code,
          "نص " + t.id,
          t.omitted && "اختصار · " + t.omitted,
          t.variant ? "يختلف سند الموضع عن السند العام" : "",
        ),
        "«" + t.text + "»",
        [t.source],
      );
    if (!texts.length && p.wording)
      add(
        "texts",
        p.code + " · ملخص الطريق دون نقل حرفي",
        p.wording,
        citations,
      );
  }
  const profiles = new Map<number, Row>();
  const pairs = new Map<string, Row>();
  const judgments = new Map<number, Row>();
  const clues = new Map<number, Row>();
  for (const d of models) {
    for (const p of d.profiles) profiles.set(Number(p.id), p);
    for (const p of d.pairs) pairs.set(p.student_id + "/" + p.teacher_id, p);
    for (const j of d.judgments) judgments.set(Number(j.id), j);
    for (const x of d.variants) points.set(Number(x.id), x);
    for (const x of d.issues) editions.set(Number(x.id), x);
    for (const x of d.qarain) clues.set(Number(x.id), x);
  }
  for (const [nid, n] of [...names].sort((a, b) =>
    a[1].name.localeCompare(b[1].name, "ar"),
  )) {
    const b = briefs[nid],
      p = profiles.get(nid);
    const bio = join(
      b?.grade,
      b?.tabaqa,
      b?.death ? "توفي سنة " + b.death + " هـ" : "",
      b?.flags?.join("، "),
    );
    const opinions = statements.filter(
      (s) => s.kind === "راو" && s.subject === nid,
    );
    const opinionsRef = opinions.length
      ? "أقوال النقاد · " +
        opinions.map((s) => s.critic + " (" + s.id + ")").join("، ")
      : "";
    if (bio || p?.death_from || p?.birth_from || opinions.length)
      add(
        "narrators",
        n.name,
        join(
          bio,
          opinionsRef,
          p?.birth_from ? "الميلاد من " + p.birth_from + " هـ" : "",
          !b?.death && p?.death_from ? "الوفاة من " + p.death_from + " هـ" : "",
        ),
        [
          b?.rid ? "بطاقة الراوي رقم " + b.rid : "سجل الراوي " + nid,
          String(p?.birth_source ?? ""),
          String(p?.death_source ?? ""),
        ],
      );
    add("index", n.name + " · " + nid, [...n.codes].join("، "));
  }
  const linksInScope = edges(studies.flatMap((s) => s.routes));
  let found = 0;
  for (const { a, b, codes } of linksInScope) {
    const x = pairs.get(a.id + "/" + b.id);
    if (!x) continue;
    found++;
    add(
      "connection",
      a.name + " عن " + b.name,
      join(
        x.hearing && "السماع · " + x.hearing,
        x.meeting && "اللقاء · " + x.meeting,
        x.contemporary,
        x.relation,
        x.partial_hearing,
        x.evidence,
        codes.join("، "),
      ),
      [String(x.source ?? "")],
    );
  }
  add(
    "connection",
    "تغطية بيانات الاتصال",
    "توجد بيانات لـ " +
      found +
      " من " +
      linksInScope.length +
      " صلة في الأسانيد العامة. عدم وجود سجل لا يثبت الانقطاع.",
  );
  for (const v of points.values()) {
    const rs = Array.isArray(v.readings) ? (v.readings as Row[]) : [];
    add(
      v.place === "متن" ? "texts" : "defects",
      String(v.description),
      rs.map((r) => join(r.route, r.presence, r.value)).join("؛ "),
      ["موضع الاختلاف رقم " + v.id],
    );
  }
  for (const s of statements)
    add(
      "critics",
      join(s.critic, subject(s), scope(s)),
      join("«" + s.body + "»", s.reason),
      [cite(s)],
    );
  for (const study of studies)
    for (const finding of scan(study))
      add(
        "defects",
        join("مدار " + study.id, finding.title),
        finding.groups
          .map((g) => join(g.label, g.routes.map((r) => r.code).join("، ")))
          .join("؛ ") +
          "\n" +
          finding.guide,
      );
  for (const q of clues.values())
    add("defects", join(q.kind, q.favors), String(q.description ?? ""), [
      String(q.source ?? ""),
    ]);
  for (const e of editions.values())
    add("defects", join("مراجعة الطبعة", e.kind), String(e.evidence ?? ""), [
      join(e.author, e.work, "موضع " + e.location_id),
    ]);
  for (const j of judgments.values()) {
    const target =
      j.target_type === "طريق"
        ? paths.find((r) => r.id === j.target_id)?.code
        : j.target_id;
    add(
      "judgments",
      join(j.target_type, target, j.status, j.by_whom),
      join(j.verdict_text, j.reasoning, j.rajih, j.degree),
      [
        join(
          "سجل الحكم " + j.id,
          j.created_at instanceof Date
            ? j.created_at.toISOString().slice(0, 10)
            : j.created_at,
        ),
      ],
    );
  }
  if (base) {
    const result = analyze(paths, base.id);
    if (result) {
      add(
        "solitary",
        "الطريق المرجعي " + base.code,
        join(
          result.paths.length + " طرق في المقارنة",
          result.unique.size + " أسانيد متميزة",
          result.skipped.length + " خارج المقارنة",
          result.warnings.length + " للمراجعة",
          result.origin
            ? "قرينة تفرد في أصل السند ضمن العينة"
            : "لم تثبت قرينة التفرد المطلق بهذه المقارنة",
        ),
        refs(base),
      );
      for (const l of result.layers)
        add(
          "solitary",
          join(l.student.name + " عن " + l.teacher.name, layerLabels[l.kind]),
          l.branches
            .map(
              (b) =>
                b.person.name + " · " + b.paths.map((p) => p.code).join("، "),
            )
            .join("؛ "),
        );
    }
    const reading = complete(base)[0];
    if (reading) {
      add(
        "support",
        "أصل المقارنة",
        join(
          pathRef(base),
          "نص " + reading.id,
          "محل البحث · " + base.chain[0].name + " عن " + base.chain[1].name,
          "فحص لفظي للطرق المفهرسة عبر الأحاديث. قد تفوت الروايات بالمعنى.",
        ),
        [reading.source],
      );
      let count = 0,
        review = 0;
      do {
        const batch = (await supportPaths(cursor, null)) as unknown as Path[];
        const { hits } = discover(base, 0, reading, batch);
        for (const hit of hits) {
          if (hit.group === "review") review++;
          if (!["full", "partial", "witness"].includes(hit.group)) continue;
          count++;
          add(
            "support",
            join(
              labels[hit.group],
              hit.path.title,
              hit.path.code,
              "حديث " + hit.path.hadith,
            ),
            join(hit.reason, "«" + hit.reading.text + "»"),
            [hit.reading.source],
          );
        }
        cursor = batch.length === 200 ? batch.at(-1)!.id : 0;
      } while (cursor);
      add(
        "support",
        "حصيلة الفحص",
        join(
          count + " طرق مرشحة",
          review + " مواضع تحتاج إلى تحرير",
          "لا يلزم من التشابه ثبوت التقوية.",
        ),
      );
    }
  }
  if (!sections.support.length)
    add(
      "support",
      "حدود الفحص",
      "لا يوجد في الطريق المختار متن منقول صالح للمقارنة اللفظية. لا يُستنتج من ذلك انتفاء المتابعات.",
    );
  return report;
}
