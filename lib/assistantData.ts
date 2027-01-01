import { sql } from "./db";
import { criticRecords, supportPaths } from "./queries";
import {
  attributed,
  subject,
  scope,
  cite,
  type Statement,
} from "./criticMethods";
import { analyze, layerLabels, complete } from "./solitary";
import { discover, labels, type Path } from "./corroboration";
import { answer, plan, type Topic, type Fact } from "./assistant";

const join = (...values: unknown[]) => values.filter(Boolean).join(" · ");
export async function research(
  question: string,
  mode: Topic,
  hadith: number | null,
  cluster: number | null,
) {
  const { topic, codes, terms } = plan(question, mode);
  const groups =
    await sql`select id,hadith_id,label,to_jsonb(c)->>'parent_id' as parent from clusters c`;
  const root = groups.find((c) => c.id === cluster);
  if (cluster) {
    if (!root || (hadith && root.hadith_id !== hadith)) return null;
    hadith = root.hadith_id;
  }
  const studies =
    await sql`select id,title from hadiths where (${hadith}::int is null or id=${hadith})`;
  if (!studies.length && hadith) return null;
  const ids = new Set<number>(
    cluster
      ? [cluster]
      : groups
          .filter((c) => !hadith || c.hadith_id === hadith)
          .map((c) => c.id),
  );
  if (cluster)
    for (const id of ids)
      for (const g of groups)
        if (Number(g.parent) === id && g.hadith_id === hadith) ids.add(g.id);
  const paths: Path[] = [];
  let after = 0;
  for (;;) {
    const page = (await supportPaths(after, null, hadith)) as unknown as Path[];
    paths.push(...page.filter((r) => !cluster || ids.has(r.cluster!)));
    if (page.length < 200) break;
    after = page.at(-1)!.id;
  }
  const facts: Fact[] = [];
  const url = (c: number | null, h: number, anchor: string) =>
    c ? "/madar/" + c + "#" + encodeURIComponent(anchor) : "/hadith/" + h;
  const routeUrl = (r: Path) => url(r.cluster, r.hadith, r.code);
  const source = (r: Path) =>
    join(r.title, r.code, ...new Set(r.texts.map((t) => t.source)));
  const code = (r: Path) => r.code.toLowerCase();
  const pairs = new Map<string, Path[]>();
  for (const r of paths) {
    const chain = r.chain.map((p) => p.name || "غير معيّن").join(" ← ");
    const base = {
      codes: [code(r)],
      context: r.title,
      href: routeUrl(r),
      source: source(r),
      limited: !r.texts.some((t) => t.source),
    };
    facts.push({
      ...base,
      key: "r" + r.id,
      topic: "routes",
      title: join(r.code, r.kind, r.usable),
      body: chain || "الإسناد غير مدوّن",
      view: r.status || "غير مصنّف",
    });
    for (const t of r.texts)
      if (t.id && t.text?.trim())
        facts.push({
          ...base,
          key: r.id + "t" + t.id,
          topic: "texts",
          title: join(
            r.code,
            "نص " + t.id,
            t.variant && "إسناد خاص بالموضع",
            t.omitted,
          ),
          body: t.text,
          source: join(r.title, t.source, "موضع " + t.location),
          limited: !!(t.variant || t.omitted || !t.source),
        });
    const gaps = join(
      !complete(r).length && "لا يوجد متن كامل مرتبط بالإسناد الأساسي",
      base.limited && "العزو ناقص",
      (!chain || r.chain.some((p) => !p.id)) && "الإسناد أو تعيين رجاله ناقص",
    );
    if (gaps)
      facts.push({
        ...base,
        key: "gap" + r.id,
        topic: "gaps",
        title: r.code,
        body: gaps,
        context: join(chain, r.title),
      });
    r.chain.forEach((p, i) => {
      const next = r.chain[i + 1];
      if (!p.id || !next?.id || next.position !== p.position + 1) return;
      const k = p.id + "/" + next.id;
      if (!pairs.has(k)) pairs.set(k, []);
      pairs.get(k)!.push(r);
    });
  }
  const wants = (t: Topic) => topic === "auto" || t === topic;
  if (wants("critics"))
    for (const s of (await criticRecords()) as unknown as Statement[]) {
      if (!attributed(s) || !s.body || !s.subject) continue;
      const relevant =
        s.kind === "صلة"
          ? pairs.get(s.student + "/" + s.mentor) || []
          : paths.filter((r) =>
              s.kind === "راو"
                ? s.teacher
                  ? pairs.get(s.subject + "/" + s.teacher)?.includes(r)
                  : r.chain.some((p) => p.id === s.subject)
                : s.kind === "طريق"
                  ? r.id === s.subject
                  : s.cluster
                    ? r.cluster === s.cluster
                    : r.hadith === s.hadith,
            );
      if (
        !relevant.length &&
        !(s.cluster
          ? ids.has(s.cluster)
          : !cluster && s.hadith && (!hadith || hadith === s.hadith))
      )
        continue;
      facts.push({
        key: "c" + s.id,
        topic: "critics",
        author: s.critic,
        title: join(subject(s), scope(s)),
        body: s.body,
        source: cite(s),
        limited: !s.location,
        context: join(s.canonical, s.hadith_title),
        codes: relevant.map(code),
        href:
          s.kind === "راو"
            ? "/narrator/" + s.subject
            : s.cluster
              ? url(s.cluster, s.hadith!, "critics")
              : "/critics",
      });
    }
  if (wants("clues"))
    for (const q of await sql`select * from qarain where cluster_id=any(${[...ids]}::int[]) order by id`) {
      const g = groups.find((c) => c.id === q.cluster_id)!;
      facts.push({
        key: "q" + q.id,
        topic: "clues",
        title: join(q.kind, g.label),
        body: q.description,
        view: q.favors || "غير مصنّف",
        source: join("قرينة " + q.id, q.source),
        limited: !q.source,
        href: url(g.id, g.hadith_id, "qarain"),
        context: q.favors || "",
        codes: [],
      });
    }
  const links = new Map<number, Path[]>();
  if (wants("hearing") || wants("rulings"))
    for (const p of await sql`select p.*,s.display_name as student,t.display_name as teacher from pair_facts p join narrators s on s.id=p.student_id join narrators t on t.id=p.teacher_id order by p.id`) {
      const rs = pairs.get(p.student_id + "/" + p.teacher_id);
      if (!rs) continue;
      links.set(p.id, rs);
      if (wants("hearing"))
        facts.push({
          key: "p" + p.id,
          topic: "hearing",
          title: p.student + " عن " + p.teacher,
          body: join(
            "السماع " + (p.hearing || "غير مسجّل"),
            p.partial_hearing,
            p.meeting && "اللقاء " + p.meeting,
            p.contemporary && "المعاصرة " + p.contemporary,
            p.evidence,
          ),
          source: join("صلة " + p.id, p.source),
          limited: !p.source,
          href: url(rs[0].cluster, rs[0].hadith, "ittisal"),
          codes: rs.map(code),
          context: "",
        });
    }
  if (wants("rulings"))
    for (const j of await sql`select j.*,v.cluster_id,v.hadith_id,v.description from judgments j left join variant_points v on j.target_type='لفظة' and j.target_id=v.id order by case j.target_type when 'حديث' then 0 when 'مخرج' then 1 else 2 end, j.created_at desc nulls last,j.id desc`) {
      const id = j.target_id;
      const rs =
        j.target_type === "طريق"
          ? paths.filter((r) => r.id === id)
          : j.target_type === "صلة"
            ? links.get(id) || []
            : [];
      const g = groups.find(
        (c) =>
          c.id === (j.target_type === "مخرج" ? id : j.cluster_id) &&
          ids.has(c.id),
      );
      const h = studies.find(
        (h) => h.id === (j.target_type === "حديث" ? id : j.hadith_id),
      );
      if (!rs.length && !g && !(h && !cluster && !j.cluster_id)) continue;
      const body = join(j.verdict_text, j.degree, j.rajih, j.reasoning);
      if (body)
        facts.push({
          key: "j" + j.id,
          topic: "rulings",
          title: join(
            j.target_type,
            id,
            j.description || g?.label || h?.title || rs[0]?.code,
            j.status,
            j.by_whom,
          ),
          body,
          source: join("حكم " + j.id, j.by_whom),
          context: "",
          codes: rs.map(code),
          href: url(
            g?.id || rs[0]?.cluster,
            h?.id || g?.hadith_id || rs[0]?.hadith,
            "decisions",
          ),
        });
    }
  if (topic === "solitary" || topic === "support") {
    const bases = paths.filter((r) => codes.includes(code(r)));
    if (codes.length !== 1 || bases.length !== 1)
      return {
        ...answer(question, mode, []),
        limits: ["حدّد طريقًا واحدًا برمزه في النطاق المختار، ثم أعد السؤال."],
      };
    const r = bases[0];
    const base = {
      codes: [code(r)],
      context: r.title,
      href: routeUrl(r),
      source: source(r),
    };
    if (topic === "solitary") {
      const analysis = analyze(
        paths.filter((p) => p.hadith === r.hadith),
        r.id,
      );
      for (const l of analysis?.layers || [])
        facts.push({
          ...base,
          key: "l" + l.pivot,
          topic,
          title: join(r.code, l.student.name + " عن " + l.teacher.name),
          body: join(
            layerLabels[l.kind],
            "عدد الفروع " + l.branches.length,
            l.covering.map((x) => x.code).join("، "),
            analysis!.warnings.length &&
              "طرق تحتاج مراجعة " + analysis!.warnings.length,
          ),
          href: url(r.cluster, r.hadith, "solitary"),
        });
    } else {
      const reading = complete(r)[0];
      if (reading && r.usable !== "لا يُستشهد به")
        for (const m of discover(r, 0, reading, paths).hits) {
          if (!["full", "partial", "witness"].includes(m.group)) continue;
          facts.push({
            ...base,
            key: "s" + m.path.id,
            topic,
            title: join(r.code, m.path.code, labels[m.group]),
            body: join(m.reason, ...m.warnings, m.reading.text),
            source: join(r.code, reading.source, m.path.code, m.reading.source),
            href: url(m.path.cluster, m.path.hadith, m.path.code),
          });
        }
    }
  }
  // Do not answer a broad grading question with ten unrelated individual route decisions.
  if (topic === "rulings" && !codes.length && !terms.length) {
    const broad = facts.filter(
      (f) => f.topic === "rulings" && /^(حديث|مخرج)/.test(f.title),
    );
    if (broad.length) return answer(question, mode, broad);
  }
  const result = answer(question, mode, facts);
  if (topic === "routes" && codes.length === 2 && result.matched === 2) {
    const [left, right] = result.sources.map((f) =>
      paths.find((r) => "r" + r.id === f.key)!,
    );
    if (left.hadith === right.hadith && code(left) !== code(right)) {
      const shared: string[] = [];
      for (
        let i = 1;
        i <= Math.min(left.chain.length, right.chain.length);
        i++
      ) {
        const l = left.chain.at(-i)!,
          r = right.chain.at(-i)!;
        if (!l.id || l.id !== r.id) break;
        shared.unshift(l.name);
      }
      if (shared.length)
        result.statements.unshift({
          text:
            "الجزء المشترك في نهاية الإسناد بحسب معرّفات الرواة — " +
            shared.join(" ← "),
          refs: [1, 2],
        });
    }
  }
  if (topic === "support" && result.matched)
    result.limits.push(
      "تبدأ المقارنة من أول راوٍ في الطريق وأول متن كامل مسجّل له، ضمن النطاق المختار.",
    );
  return result;
}
