import type { Study, Route, Judgment } from "./engine";
import type { Context } from "./research";

export const levels = [
  "تعارض جوهري",
  "إشكال مؤثر",
  "نقص توثيقي",
  "ملاحظة بحثية",
];
export type Alert = {
  key: string;
  level: number;
  area: string;
  title: string;
  body: string;
  source: string;
  anchor: string;
  routes: number[];
};
const join = (...v: unknown[]) => v.filter(Boolean).join(" · ");
export const plain = (v: string) =>
  v
    .normalize("NFC")
    .replace(/[\u0640\u064b-\u065f\u0670]/g, "")
    .replace(/[أإآ]/g, "ا")
    .replace(/[^\p{L}\p{N}]+/gu, " ")
    .trim();
const denied = (s?: string) => plain(s || "") === "نفي";
const direction = (v: string) => {
  const s = plain(v);
  if (/(^| )(لا|ليس|غير|لم|او|دون|عدم)( |$)/.test(s)) return "";
  const a = /(^| )(الرفع|مرفوعا?)( |$)/.test(s),
    b = /(^| )(الوقف|موقوفا?)( |$)/.test(s);
  return a === b ? "" : a ? "الرفع" : "الوقف";
};
const cite = (r: Route) => join(r.code, ...r.sources);
const judgment = (j: Judgment) =>
  join("حكم " + j.id, j.author, j.outcome, j.body, j.reason);
export function audit(s: Study, c: Context) {
  const alerts: Alert[] = [];
  function add(
    key: string,
    level: number,
    area: string,
    title: string,
    body: string,
    source: string,
    anchor: string,
    rs: Route[] = [],
  ) {
    alerts.push({
      key: s.id + "/" + key,
      level,
      area,
      title,
      body,
      source: source || "سجل المدار " + s.id,
      anchor,
      routes: rs.map((r) => r.id),
    });
  }
  const edges = new Map<
    string,
    { student: number; teacher: number; name: string; rs: Route[] }
  >();
  const chains = new Map<string, Route[]>();
  const routes = new Map(s.routes.map((r) => [r.id, r]));
  let full = 0,
    documented = 0;
  for (const r of s.routes) {
    const missing = [
      !r.sources.length && "لا توجد إحالة",
      !r.chain.length && "سلسلة الرواة ناقصة أو غير منتظمة",
      !r.matns?.some((t) => !t.omitted) && "لا يوجد متن كامل منسوخ",
    ].filter(Boolean);
    if (missing.length)
      add(
        "record/" + r.id,
        2,
        "الطرق",
        "استكمال الطريق " + r.code,
        missing.join(" · "),
        cite(r),
        r.code,
        [r],
      );
    else full++;
    if (r.excluded || !r.chain.length) continue;
    const k = r.chain.map((p) => p.id).join("/");
    if (!chains.has(k)) chains.set(k, []);
    chains.get(k)!.push(r);
    r.chain.slice(1).forEach((b, i) => {
      const a = r.chain[i],
        key = a.id + "/" + b.id;
      if (!edges.has(key))
        edges.set(key, {
          student: a.id,
          teacher: b.id,
          name: a.name + " عن " + b.name,
          rs: [],
        });
      const rs = edges.get(key)!.rs;
      if (!rs.includes(r)) rs.push(r);
    });
  }
  for (const [key, { student, teacher, name, rs }] of edges) {
    const a = c.profiles[student],
      b = c.profiles[teacher];
    const facts = c.hearing.filter(
      (h) => !h.timing && h.student === student && h.teacher === teacher,
    );
    const source = join(
      rs.map((r) => r.code).join("، "),
      ...facts.map((h) => join(h.text, h.source)),
      a?.source,
      b?.source,
    );
    const report = (id: string, l: number, title: string, body: string) =>
      add(
        id + "/" + key,
        l,
        "الاتصال",
        title + " · " + name,
        body,
        source,
        "ittisal",
        rs,
      );
    const invalid = [a, b].some(
      (p) => p?.born != null && p.died != null && p.born > p.died,
    );
    if (invalid)
      report(
        "dates",
        1,
        "اضطراب تواريخ الترجمة",
        "الميلاد بعد الوفاة في إحدى الترجمتين. راجع حدود التاريخ قبل حساب المعاصرة.",
      );
    else if (
      (a?.born != null && b?.died != null && a.born > b.died) ||
      (b?.born != null && a?.died != null && b.born > a.died)
    )
      report(
        "time",
        0,
        "لا تتداخل فترتا الحياة المسجلتان",
        join(
          ...[a, b].map(
            (p) => (p?.born ?? "؟") + "–" + (p?.died ?? "؟") + " هـ",
          ),
          "تحقق من الهوية والتاريخ واحتمال الواسطة.",
        ),
      );
    const heard = facts.some((h) => h.heard === "ثبت"),
      met = facts.some((h) => h.meeting === "ثبت");
    const conflict =
      (met && facts.some((h) => denied(h.meeting))) ||
      (heard && facts.some((h) => denied(h.heard) || denied(h.meeting))) ||
      ((heard || met) && facts.some((h) => denied(h.contemporary)));
    const details = facts
      .map((h) =>
        join(
          "السماع " + (h.heard || "؟"),
          "اللقاء " + (h.meeting || "؟"),
          "المعاصرة " + (h.contemporary || "؟"),
          h.partial,
        ),
      )
      .join(" / ");
    if (conflict) report("hearing", 0, "تعارض في بيانات الصلة", details);
    else if (
      facts.some(
        (h) =>
          denied(h.heard) ||
          denied(h.meeting) ||
          denied(h.contemporary) ||
          h.heard === "مختلف فيه",
      )
    )
      report("dispute", 1, "راجع الاتصال وصيغة الأداء", details);
    if (facts.some((h) => h.source && h.heard && h.heard !== "لم يُبحث"))
      documented++;
    else
      report(
        "proof",
        2,
        "السماع يحتاج إلى توثيق",
        join(details, "غياب الإفادة الموثقة لا ينفي السماع."),
      );
  }
  const accepted = new Map<number, Set<number>>();
  for (const i of s.identifications ?? []) {
    const r = routes.get(Number(i.route_id));
    if (!r || i.status === "مرفوض") continue;
    const id = Number(i.route_link_id);
    if (i.status === "مقبول" && id && i.candidate_id) {
      if (!accepted.has(id)) accepted.set(id, new Set());
      accepted.get(id)!.add(Number(i.candidate_id));
    } else if (i.status !== "مقبول")
      add(
        "identity/" + i.id,
        1,
        "التعيين",
        "تعيين غير محسوم · " + r.code,
        join(i.mention_text, i.candidate, i.status, i.strength, i.evidence),
        join("تعيين " + i.id, cite(r)),
        "ittisal",
        [r],
      );
  }
  for (const [id, names] of accepted)
    if (names.size > 1) {
      const rows = s.identifications!.filter(
        (i) => Number(i.route_link_id) === id && i.status === "مقبول",
      );
      add(
        "names/" + id,
        0,
        "التعيين",
        "أكثر من تعيين مقبول للموضع نفسه",
        rows
          .map((i) => join(i.candidate, i.candidate_id, i.evidence))
          .join(" / "),
        rows.map((i) => "تعيين " + i.id).join("، "),
        "ittisal",
        [routes.get(Number(rows[0].route_id))!],
      );
    }
  for (const [key, rs] of chains)
    if (
      ["مرفوع", "موقوف"].every((status) => rs.some((r) => r.status === status))
    )
      add(
        "status/" + key,
        1,
        "الأحكام",
        "اختلاف الرفع والوقف مع اتحاد رجال السند",
        join(
          rs.map((r) => join(r.code, r.status)).join("، "),
          "قارن الألفاظ والمجالس قبل الترجيح.",
        ),
        rs.map(cite).join("\n"),
        "routes",
        rs,
      );
  for (const [index, p] of s.points.entries()) {
    if (p.place !== "متن") continue;
    for (const v of p.readings) {
      const r = s.routes.find((r) => r.code === v.route);
      const texts = r?.matns?.filter((t) => !t.omitted);
      if (
        !r ||
        !texts?.length ||
        v.presence !== "أثبته" ||
        !v.value ||
        /[«»…/—()]/.test(v.value)
      )
        continue;
      const phrase = plain(v.value);
      if (
        phrase.split(" ").length < 3 ||
        texts.some((t) =>
          (" " + plain(t.text) + " ").includes(" " + phrase + " "),
        )
      )
        continue;
      add(
        "text/" + (p.id || index) + "/" + r.id + "/" + phrase,
        3,
        "المتون",
        "تحقق من اللفظ · " + r.code,
        join(
          p.title,
          "«" + v.value + "»",
          "لم تقع العبارة حرفيًا في النصوص الكاملة المفهرسة للطريق. قد تكون تلخيصًا أو اختلاف ضبط.",
        ),
        texts.map((t) => join("نص " + t.id, t.source)).join("\n"),
        r.code,
        [r],
      );
    }
  }
  for (const e of s.evidence)
    if (!e.source && e.key)
      add(
        e.key,
        2,
        "العزو",
        "استكمال العزو · " + e.label,
        e.body || "راجع أصل النقل.",
        join(e.key, s.title),
        e.key.startsWith("critic:") ? "critics" : "qarain",
      );
  // Shared narrator reports may have an intermediary but no indexed book location.
  const unlinked = new Map<number, string[]>();
  for (const rec of s.sharedCritics ?? []) {
    const id = Number(rec.target_id);
    if (!id || rec.work || rec.is_researcher || !rec.text_verbatim) continue;
    if (rec.scope_teacher_id && !edges.has(id + "/" + rec.scope_teacher_id))
      continue;
    if (!unlinked.has(id)) unlinked.set(id, []);
    unlinked
      .get(id)!
      .push(
        join(
          "قول " + rec.id,
          rec.critic,
          rec.via,
          rec.scope_teacher_id && "عن الشيخ رقم " + rec.scope_teacher_id,
          rec.text_verbatim,
        ),
      );
  }
  for (const [id, lines] of unlinked) {
    const rs = s.routes.filter((r) => r.chain.some((p) => p.id === id));
    const person = rs[0]?.chain.find((p) => p.id === id);
    if (person)
      add(
        "critic-links/" + id,
        2,
        "العزو",
        "ربط أقوال بمصادرها · " + person.name,
        "تحقق من واسطة النقل وأضف موضع الكتاب إن تيسّر. غياب الربط لا ينفي وجود العزو في النص.",
        lines.sort().join("\n"),
        "methods",
        rs,
      );
  }
  const latest = new Map<string, Judgment>();
  // getMadar returns decisions newest first. Earlier revisions are history.
  for (const j of s.judgments ?? []) {
    const k = join(j.target, j.subject, j.author);
    if (!latest.has(k)) latest.set(k, j);
  }
  // Only explicit, unqualified chain grades. Do not infer a grade from a narrator comment.
  const grades = new Map<string, { r: Route; j: Judgment; grade: string }[]>();
  for (const j of latest.values()) {
    if (j.target !== "طريق") continue;
    const r = routes.get(j.subject);
    const grade = plain(j.body).match(/^اسناده (صحيح|حسن|ضعيف|منكر|شاذ)$/)?.[1];
    if (!r?.chain.length || r.excluded || !grade) continue;
    const key = [
      r.cluster ?? s.id,
      r.status,
      r.kind,
      ...r.chain.map((p) => p.id),
    ].join("/");
    if (!grades.has(key)) grades.set(key, []);
    grades.get(key)!.push({ r, j, grade });
  }
  for (const [key, items] of grades) {
    if (
      !items.some((i) => ["صحيح", "حسن"].includes(i.grade)) ||
      !items.some((i) => ["منكر", "شاذ", "ضعيف"].includes(i.grade))
    )
      continue;
    add(
      "grade/" + key,
      1,
      "الأحكام",
      "تباين الحكم على إسناد واحد",
      "اتحد ترتيب الرجال ونوع الطريق والرفع أو الوقف. افحص اختلاف اللفظ وصيغ الأداء والسياق.",
      items.map((i) => join(cite(i.r), judgment(i.j))).join("\n"),
      "decisions",
      [...new Set(items.map((i) => i.r))],
    );
  }
  const prefs = new Map<number, Judgment[]>();
  for (const j of latest.values()) {
    const r = j.target === "طريق" ? routes.get(j.subject) : undefined;
    if (!j.reason && (j.body || j.preference))
      add(
        "reason/" + j.id,
        2,
        "الأحكام",
        "التعليل غير مسجّل في حقله · " + join(j.target, r?.code || j.subject),
        join(j.body, j.outcome, "راجع النص قبل طلب تعليل إضافي."),
        judgment(j),
        "decisions",
        r ? [r] : [],
      );
    if (j.target !== "مخرج") continue;
    const side = direction(j.preference || "");
    if (!side) continue;
    if (!prefs.has(j.subject)) prefs.set(j.subject, []);
    prefs.get(j.subject)!.push(j);
    const opposing = s.evidence.filter(
      (e) =>
        e.key?.startsWith("clue:") &&
        (e.cluster ?? s.id) === j.subject &&
        e.label.split(" · ").at(-1) === (side === "الرفع" ? "الوقف" : "الرفع"),
    );
    if (opposing.length)
      add(
        "counter/" + j.id,
        3,
        "الأدلة المخالفة",
        "مراجعة ترجيح " + side + " · مخرج " + j.subject,
        join(judgment(j), "كيف يجاب عن القرائن المقابلة؟") +
          "\n" +
          opposing.map((e) => join(e.label, e.body)).join("\n"),
        opposing.map((e) => join(e.key, e.source || "العزو ناقص")).join("\n"),
        "qarain",
      );
  }
  for (const [id, js] of prefs)
    if (new Set(js.map((j) => direction(j.preference!))).size > 1)
      add(
        "judgments/" + id,
        1,
        "الأحكام",
        "اختلاف الترجيح في المخرج " + id,
        "راجع سياق كل حكم وأدلته قبل الجمع.",
        js.map(judgment).join("\n"),
        "decisions",
      );
  return {
    alerts: alerts.sort(
      (a, b) => a.level - b.level || a.key.localeCompare(b.key),
    ),
    full,
    documented,
    edges: edges.size,
  };
}
