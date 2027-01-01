import { researchData } from "@/components/ilal/research";
import Ilal from "@/components/ilal/Ilal";
import { adapt as adaptIlal } from "@/components/ilal/engine";
import Link from "next/link";
import { notFound } from "next/navigation";
import { computeMadar, getMadar, getPolicies, type Link as L } from "@/lib/queries";
import { Users, Quote, Scale, GitCompare, Route as RouteIcon, Link2, AlertTriangle, Gavel, ArrowRight,
  FileCheck2, FileX2, BookMarked, ChevronDown, ScrollText } from "lucide-react";
import { Section, Stat, statusChip } from "../../ui";
import RouteTree from "./tree";
import Compare from "./compare";
import {readings} from "@/lib/diff";
import { SubMadars, NarratorAlerts, chainsOf } from "./analysis";
import Usability from "./Usability";
import { setLeadMatn } from "./actions";
import Studio,{Pane,ReportLink} from "../../Studio";
import Matrix, { type MRow, type Cell } from "./matrix";
import Filters, { type FRoute } from "./filters";
import { sighaOf } from "@/lib/sigha";
import { Table2 } from "lucide-react";
import { Layers, ShieldAlert, Ban } from "lucide-react";
import { Network } from "lucide-react";
import { mapNarrators, type Brief } from "@/lib/rijal";
import { gradeClass } from "@/lib/grade";
import { GradeLegend } from "../../rawi-panel";

export const dynamic = "force-dynamic";

/** اسم راوٍ ملوّن بلفظ التقريب؛ الضغط يفتح ترجمته في اللوحة الجانبية */
function Rawi({ l, briefs, text }: { l: L; briefs: Record<number, Brief>; text?: string }) {
  const b = briefs[l.narrator_id];
  const label = text ?? (l.mention_text || l.display_name);
  if (!b || b.rid === null) return <Link href={`/narrator/${l.narrator_id}`} className={`rawi g-${gradeClass(b?.grade)}`}>{label}</Link>;
  return <a href={`/rawi/${b.rid}`} data-rawi={b.rid} className={`rawi g-${gradeClass(b.grade)}`}
    title={[b.grade, b.death ? `ت ${b.death}هـ` : null].filter(Boolean).join(" · ")}>{label}</a>;
}

/** الإسناد بصيغ الأداء: الراوي [صيغته عمّن فوقه] الراوي ... */
function Chain({ links, briefs, short }: { links: L[]; briefs: Record<number, Brief>; short?: boolean }) {
  return (
    <span className={short ? "" : "nass"}>
      {links.map((l, i) => (
        <span key={i}>
          <Rawi l={l} briefs={briefs} text={short ? l.display_name : undefined} />
          {i < links.length - 1 && (l.phrase_from_above
            ? <span className="sigha"> {l.phrase_from_above.replace(/\s*\((?:مرفوع|موقوف)\)/, "")} </span>
            : <span className="sigha"> ← </span>)}
        </span>
      ))}
    </span>
  );
}

const presenceChip: Record<string, string> = {
  "أثبته": "chip chip-accent",
  "لم يذكره والنص كامل": "chip",
  "لم يُفحص": "chip chip-warn",
  "مختصر": "chip chip-warn",
};

export default async function MadarPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const [d, policies] = await Promise.all([getMadar(Number(id)), getPolicies()]);
  if (!d) notFound();
  const { cluster, parent, children, links, sources, variants, critics, qarain, issues, pairs, identifications, judgment, ikhtilatStudents } = d;
  // ترتيب الطرق بمصادرها: الصحيحان أولًا، ثم بوفاة المصنف، ومن روى من طريق مصنف قبله يأتي بعده مباشرة
  const firstSrc = new Map<number, (typeof d.sources)[number]>();
  for (const s of d.sources) if (!s.superseded && !firstSrc.has(s.route_id)) firstSrc.set(s.route_id, s);
  const key = (id: number) => { const s = firstSrc.get(id); return s ? [s.sort_group ?? 2, s.via_death ?? s.author_death ?? 9999, s.author_death ?? 9999] : [3, 9999, 9999]; };
  const routes = [...d.routes].sort((a, b) => {
    const ka = key(a.id), kb = key(b.id);
    for (let i = 0; i < 3; i++) if (ka[i] !== kb[i]) return ka[i] - kb[i];
    return String(a.slug).localeCompare(String(b.slug));
  });
  const routeIds = routes.map((r) => r.id as number);
  const computed = computeMadar(links, routeIds);
  const byRoute = computed.byRoute;
  const madar = cluster.madar_narrator_id
    ? { ...computed.madar!, id: cluster.madar_narrator_id as number, name: links.find((l) => l.narrator_id === cluster.madar_narrator_id)?.display_name ?? computed.madar?.name ?? "" }
    : computed.madar;
  const briefs: Record<number, Brief> = await mapNarrators(links).catch(() => ({}));

  // الرواة عن المدار
  type Row = { student: string; studentId: number; routes: string[]; status: Set<string>; naming: Set<string> };
  const rows = new Map<number, Row>();
  for (const r of routes) {
    const chain = (byRoute.get(r.id) || []).sort((a, b) => a.position - b.position);
    const idx = chain.findIndex((l) => l.narrator_id === madar?.id);
    if (idx <= 0) continue;
    const s = chain[idx - 1];
    const row: Row = rows.get(s.narrator_id) ?? { student: s.display_name, studentId: s.narrator_id, routes: [], status: new Set<string>(), naming: new Set<string>() };
    row.routes.push(r.slug); row.status.add(r.status ?? "—"); row.naming.add(r.sahabi_as_named || chain.at(-1)?.display_name || "—");
    rows.set(s.narrator_id, row);
  }
  const studentRows = [...rows.values()].sort((a, b) => b.routes.length - a.routes.length);

  const srcByRoute = new Map<number, (typeof sources)[number][]>();
  for (const s of sources) srcByRoute.set(s.route_id, [...(srcByRoute.get(s.route_id) || []), s]);
  // نصوص المصادر للمقارنة
  const witnesses = readings(routes as unknown as Parameters<typeof readings>[0],sources as unknown as Parameters<typeof readings>[1]);
  // الأوجه: الطرق مجموعة بالرفع والوقف، ومواضع الاختلاف صفوفًا
  const statusOf = new Map(routes.map((r) => [r.slug as string, (r.status as string | null) ?? "غير محدد"]));
  const wujuh = [...new Set(routes.map((r) => (r.status as string | null) ?? "غير محدد"))];
  const clusterCritics = critics.filter((c) => c.target_type === "مخرج");

  // مصفوفة الأسانيد: من الصحابي نزولًا، ويُحاذى عمود المدار
  const mxRaw = routes.map((r) => {
    const chain = [...(byRoute.get(r.id) || [])].sort((a, b) => b.position - a.position).filter((l) => !l.display_name.includes("النبي"));
    const fs = srcByRoute.get(r.id)?.find((s) => !s.superseded);
    const phrases = new Map<number, string | null>();
    if (fs) for (const l of links) if (l.route_id === r.id && l.location_id === fs.location_id) phrases.set(l.narrator_id, l.phrase_from_above);
    const k = chain.findIndex((l) => l.narrator_id === madar?.id);
    return { r, chain, k, fs, phrases };
  });
  const between = Math.max(0, ...mxRaw.map((x) => (x.k > 0 ? x.k - 1 : 0)));
  const below = Math.max(0, ...mxRaw.map((x) => x.chain.length - 1 - (x.k >= 0 ? x.k : 1)));
  const mxCols = ["الصحابي", ...Array.from({ length: between }, (_, i) => `بينهما ${i + 1}`), madar ? "المدار" : "الثاني",
    ...Array.from({ length: below }, (_, i) => (i === 0 ? "الراوي عن المدار" : `الطبقة ${i + 1} دونه`))];
  const cellOf = (l: L): Cell => {
    const b = briefs[l.narrator_id];
    const ph = l.phrase_from_above;
    return { nid: l.narrator_id, name: l.display_name, phrase: ph ? ph.replace(/\s*\((?:مرفوع|موقوف)\)/, "") : null, rid: b?.rid ?? null, gc: gradeClass(b?.grade) };
  };
  const mxRows: MRow[] = mxRaw.map(({ r, chain, k, fs, phrases }) => {
    const kk = k >= 0 ? k : Math.min(1, chain.length - 1);
    const cells: Cell[] = Array(mxCols.length).fill(null);
    const withPh = (l: L) => cellOf(l.phrase_from_above || !phrases.has(l.narrator_id) ? l : { ...l, phrase_from_above: phrases.get(l.narrator_id) ?? null });
    if (chain[0]) cells[0] = withPh(chain[0]);
    for (let i = 1; i < kk; i++) cells[i] = withPh(chain[i]);
    if (chain[kk] && kk > 0) cells[1 + between] = withPh(chain[kk]);
    for (let j = kk + 1; j < chain.length; j++) cells[1 + between + (j - kk)] = withPh(chain[j]);
    return { id:Number(r.id), slug: r.slug as string, status: r.status as string | null, usable: (r.usable as string | null) ?? null, cells,
      source: fs ? [String(fs.author ?? fs.work ?? "").split("،")[0], fs.hadith_no].filter(Boolean).join(" ") : "—" };
  });
  // بيانات التصفية
  const fRoutes: FRoute[] = routes.map((r) => {
    const ph: Record<number, string[]> = {};
    for (const l of links) if (l.route_id === r.id) { const k = sighaOf(l.phrase_from_above); if (k.length) ph[l.narrator_id] = [...new Set([...(ph[l.narrator_id] ?? []), ...k])]; }
    return { slug: r.slug as string, status: r.status as string | null, usable: (r.usable as string | null) ?? null, ph,
      hasText: (srcByRoute.get(r.id) || []).some((s) => !s.superseded && s.witness), nids: [...new Set((byRoute.get(r.id) || []).map((l) => l.narrator_id))] };
  });
  const narCount = new Map<number, { id: number; name: string; n: number }>();
  for (const r of routes) for (const l of byRoute.get(r.id) || []) {
    if (l.display_name.includes("النبي")) continue;
    const c = narCount.get(l.narrator_id) ?? { id: l.narrator_id, name: l.display_name, n: 0 };
    c.n++; narCount.set(l.narrator_id, c);
  }
  const fNarrators = [...narCount.values()].sort((a, b) => b.n - a.n || a.name.localeCompare(b.name, "ar"));
  const marfu = routes.filter((r) => r.status === "مرفوع").length, mawquf = routes.filter((r) => r.status === "موقوف").length;
  const withText = fRoutes.filter(r=>r.hasText).length;

  // رواية تُعرض في رأس الصفحة: أول طريق له نص، بترتيب المصادر (الصحيحان ثم الأقدم وفاة)
  const lead = (() => {
    // أول طريق له نص بترتيب المصادر، ويُقدَّم ما يسمّي الصحابي في لفظ مصدره على «رجل من الصحابة»
    const cands = routes.flatMap((r) => {
      const s = (srcByRoute.get(r.id) || []).find((x) => !x.superseded && (x.witness as { matn?: string } | null)?.matn);
      if (!s) return [];
      const chain = links.filter((l) => l.route_id === r.id && l.location_id === s.location_id).sort((a, b) => a.position - b.position);
      const top = chain.filter((l) => !l.display_name.includes("النبي")).slice(-1)[0];
      const named = !!top && !/رجل|بعض/.test((top.mention_text || "") + " " + top.display_name);
      return [{ slug: r.slug as string, matn: (s.witness as { matn: string }).matn, chain, named, chosen: s.location_id === cluster.leading_matn_location,
        label: [s.work, s.hadith_no].filter(Boolean).join(" ") || String(s.author ?? "") }];
    });
    // أشيعها طريقًا: مجموع تكرار رواته في طرق المدار، فلا يتصدّر طريقٌ شاذ المخرج
    const common = (slug: string) => {
      const r = routes.find((x) => x.slug === slug)!;
      return (byRoute.get(r.id) || []).reduce((t, l) => t + (narCount.get(l.narrator_id)?.n ?? 0), 0);
    };
    const ranked = [...cands].sort((a, b) => Number(b.chosen) - Number(a.chosen) || Number(b.named) - Number(a.named) || common(b.slug) - common(a.slug));
    return ranked[0] ?? null;
  })();

  // ما يحتاج انتباهك: يُحسب من الأسانيد وعبارات التقريب، ولا يحكم
  type Att = { kind: string; tone: "rose" | "warn" | "info"; text: string; href: string };
  const attention: Att[] = [];
  {
    const per = new Map<number, { name: string; routes: Set<number>; by: Map<number, { name: string; st: Set<string> }> }>();
    for (const r of routes) {
      const chain = [...(byRoute.get(r.id) || [])].sort((a, b) => a.position - b.position);
      const mi = chain.findIndex((l) => l.narrator_id === madar?.id);
      for (let i = 1; i < mi; i++) {
        const x = chain[i], st = chain[i - 1];
        const e = per.get(x.narrator_id) ?? { name: x.display_name, routes: new Set<number>(), by: new Map() };
        e.routes.add(r.id);
        const b = e.by.get(st.narrator_id) ?? { name: st.display_name, st: new Set<string>() };
        b.st.add(String(r.status ?? "")); e.by.set(st.narrator_id, b); per.set(x.narrator_id, e);
      }
    }
    for (const e of [...per.values()].sort((a, b) => b.routes.size - a.routes.size)) {
      const sts = routes.filter((r) => e.routes.has(r.id)).map((r) => String(r.status ?? ""));
      const count = new Map<string, number>(); sts.forEach((x) => count.set(x, (count.get(x) ?? 0) + 1));
      if (e.routes.size < 3 || count.size < 2) continue;
      const major = [...count.entries()].sort((a, b) => b[1] - a[1])[0][0];
      const minor = [...e.by.values()].filter((b) => [...b.st].some((x) => x !== major));
      attention.push({ kind: "اختلاف", tone: "rose", href: "#sub",
        text: `${e.name}: رواه عنه ${minor.map((b) => b.name).join(" و")} ${[...new Set(minor.flatMap((b) => [...b.st].filter((x) => x !== major)))].join("/")}، والباقون ${major}` });
      if (attention.length >= 2) break;
    }
    if (issues.length) attention.push({ kind: "الطبعات", tone: "warn", href: "#issues", text: `${issues.length} مواضع اختلفت فيها الطبعات في الأسماء أو الأرقام أو الألفاظ` });
    const ids = new Set(links.map((l) => l.narrator_id));
    const name = (id: number) => links.find((l) => l.narrator_id === id)?.display_name ?? "";
    const ikh = [...ids].filter((id) => briefs[id]?.flags?.some((f) => /اختلط|اختلاط|تغي/.test(f))).map(name);
    const tad = [...ids].filter((id) => briefs[id]?.flags?.some((f) => /دلس|تدليس/.test(f))).map(name);
    if (ikh.length || tad.length)
      attention.push({ kind: "رجال", tone: "warn", href: "#alerts",
        text: [ikh.length ? `وُصف بالاختلاط أو التغير: ${ikh.slice(0, 3).join("، ")}` : "", tad.length ? `وبالتدليس: ${tad.slice(0, 3).join("، ")}` : ""].filter(Boolean).join(" · ") });
    const weak = routes.filter((r) => r.usable === "لا يُستشهد به").length;
    if (weak) attention.push({ kind: "اعتبار", tone: "info", href: "#routes", text: `${weak} طرق حكم الباحث بأنها لا يُستشهد بها` });
    if (children.length) attention.push({ kind: "مدارات", tone: "info", href: `/madar/${children[0].id}`, text: `مدارات فرعية حددها الباحث: ${children.map((c) => c.label).join("، ")}` });
  }

  return (
    <Studio scope={{hadith:cluster.hadith_id,madar:cluster.id,hadithTitle:cluster.hadith_title,people:fNarrators,
      routes:routes.map(r=>({id:Number(r.id),code:String(r.slug),excluded:r.usable==="لا يُستشهد به"}))}} key={cluster.id} madar={cluster.id} hadith={cluster.hadith_id} title={madar ? "المدار · "+madar.name : cluster.label}>
      <Pane tools="overview">
      <div id="overview" className="ov">
        <p className="ov-stats">
          <a href="#matrix-all"><b>{routes.length}</b> طريقًا</a><span aria-hidden="true">·</span>
          <a href="#matrix-marfu" className="ov-marfu"><b>{marfu}</b> مرفوع</a><span aria-hidden="true">·</span>
          <a href="#matrix-mawquf" className="ov-mawquf"><b>{mawquf}</b> موقوف</a><span aria-hidden="true">·</span>
          <a href="#critics"><b>{critics.length}</b> قولًا للأئمة</a>
          {issues.length > 0 && <><span aria-hidden="true">·</span><a href="#issues" className="ov-issue"><b>{issues.length}</b> مشكلات في الطبعات</a></>}
          <span className="ov-report"><ReportLink hadith={cluster.hadith_id} /></span>
        </p>
        {parent && <p className="ov-parent">مدار فرعي داخل <Link href={`/madar/${parent.id}`}>{parent.label}</Link></p>}

        {lead && (
          <section className="ov-hadith" aria-label="نص الحديث">
            <div className="ov-label">{lead.chosen ? "اللفظ الذي اعتمده الباحث" : "رواية من الطرق"} · {lead.label}</div>
            <p className="ov-text">
              {lead.chain.length > 0 ? <Chain links={lead.chain} briefs={briefs} /> : null}
              {lead.matn && <span className="ov-matn"> «{lead.matn.replace(/^[\s«"“]+|[\s»"”]+$/g, "")}»</span>}
            </p>
            <div className="ov-foot">
              <GradeLegend />
              <a href={`#${lead.slug}`}>اعرض هذا الطريق ومصادره ←</a>
            </div>
          </section>
        )}

        {judgment && (
          <section className="ov-verdict" aria-label="حكم الباحث">
            <div className="ov-label">حكم الباحث · {judgment.by_whom}{judgment.status ? ` · ${judgment.status}` : ""}</div>
            <p>{judgment.verdict_text}</p>
          </section>
        )}

        <section aria-label="أدوات الدراسة">
          <h2 className="ov-h2">ادرس المدار</h2>
          <div className="ov-tiles">
            <a href="#tree"><b>شجرة الطرق</b><span>كيف وصل الحديث، وأين تجتمع الطرق</span></a>
            <a href="#matrix"><b>مصفوفة الأسانيد</b><span>الرواة في أعمدة، فيظهر موضع الاختلاف</span></a>
            <a href="#compare"><b>قارن الروايات</b><span>الأوجه ومواضع الاختلاف، ولفظان جنبًا إلى جنب</span></a>
            <a href="#ilal-notes"><b>دفتر الباحث</b><span>ملاحظاتك وقراراتك، محفوظة للمشروع</span></a>
          </div>
        </section>

        {attention.length > 0 && (
          <section aria-label="ما يحتاج انتباهك">
            <h2 className="ov-h2">ما يحتاج انتباهك</h2>
            <div className="ov-list">
              {attention.map((a, i) => (
                <a key={i} href={a.href}>
                  <span className={`ov-kind ov-${a.tone}`}>{a.kind}</span>
                  <span className="ov-what">{a.text}</span>
                  <span className="ov-go">افتح ←</span>
                </a>
              ))}
            </div>
          </section>
        )}

        {clusterCritics.length > 0 && (
          <section aria-label="أقوال الأئمة">
            <h2 className="ov-h2">ماذا قال الأئمة؟ <small>الأقوال كما وردت، ولا نرجّح بينها</small></h2>
            <div className="ov-quotes">
              {clusterCritics.slice(0, 3).map((c) => (
                <figure key={c.id}>
                  <figcaption>{c.critic}</figcaption>
                  <blockquote>«{String(c.text_verbatim).length > 180 ? String(c.text_verbatim).slice(0, 180) + "…" : c.text_verbatim}»</blockquote>
                  <span>{[c.work, c.page ? `ص${c.page}` : null].filter(Boolean).join("، ")}</span>
                </figure>
              ))}
            </div>
            <a href="#critics" className="ov-more">كل الأقوال ({critics.length}) ←</a>
          </section>
        )}
      </div>
      </Pane>
      <Pane tools="tree">
      <Section id="tree" icon={Network} title="شجرة الطرق" count={routes.length} />
      <RouteTree key={"RouteTree-" + cluster.id} routes={routes as unknown as { id: number; slug: string; status: string | null; usable: string | null }[]} links={links}
        sources={sources as unknown as { route_id: number; author: string | null; work: string | null; hadith_no: string | null; cited_as: string | null; superseded?: boolean }[]}
        madarId={madar?.id ?? null} briefs={briefs} />

      </Pane>
      <Pane tools="matn">
      <Section id="matn" icon={BookMarked} title="تحليل المتون والمقارنة اللفظية" />
      <Compare key={"Compare-" + cluster.id} ws={witnesses} links={links.map(({route_id,location_id,narrator_id,display_name,position})=>({route_id,location_id,narrator_id,display_name,position}))} />
      </Pane>
      <Pane tools="compare">
      <Section id="compare" icon={GitCompare} tone="info" title="قارن الروايات">
        <span className="text-sm font-normal text-[var(--muted)]">الحديث واحد، لكن كل راوٍ نقله بلفظه</span>
      </Section>
      {variants.length > 0 && (
        <>
          <h3 className="font-semibold mb-2">أهم مواضع الاختلاف بين الأوجه</h3>
          <div className="grid gap-3 mb-4" style={{ gridTemplateColumns: `repeat(${wujuh.length}, minmax(0, 1fr))` }}>
            {wujuh.map((wj) => (
              <div key={wj} className="card wajh-col !p-3" style={{ ["--stripe" as string]: wj === "موقوف" ? "var(--warn)" : wj === "مرفوع" ? "var(--accent)" : "var(--line)" }}>
                <div className="font-semibold mb-2"><span className={statusChip(wj)}>{wj}</span> <span className="text-xs text-[var(--muted)]">{routes.filter((r) => ((r.status as string | null) ?? "غير محدد") === wj).length} طريقًا</span></div>
                <ol className="grid gap-1.5">
                  {variants.map((v, i) => {
                    const rs = (v.readings as { route: string; presence: string; value: string | null }[]).filter((x) => statusOf.get(x.route) === wj);
                    const groups = new Map<string, string[]>();
                    for (const x of rs) { const k = x.presence === "أثبته" ? (x.value || "أثبته") : x.presence === "لم يذكره والنص كامل" ? "— لم يذكره" : x.presence; groups.set(k, [...(groups.get(k) ?? []), x.route]); }
                    const missing = rs.some((x) => x.presence === "لم يذكره والنص كامل");
                    const present = rs.some((x) => x.presence === "أثبته");
                    return (
                      <li key={v.id} className={`rounded-lg px-2.5 py-1.5 text-sm border ${present && missing ? "border-[#f0c9c1] bg-[#fdf1ee]" : "border-[var(--line)] bg-[#fbfaf6]"}`}>
                        <div className="flex gap-2"><span className="text-[var(--muted)]">{i + 1}</span><span className="font-semibold">{v.description}</span></div>
                        {groups.size === 0 ? <div className="text-xs text-[var(--muted)]">لم يُفحص في هذا الوجه</div>
                          : [...groups.entries()].map(([k, slugs]) => (
                            <div key={k} className="text-xs mt-0.5">
                              <span className={k.startsWith("—") ? "text-[var(--rose)]" : "text-[var(--ink)]"}>{k}</span>{" "}
                              {slugs.map((sl) => <a key={sl} href={`#${sl}`} className="link ms-1">{sl}</a>)}
                            </div>
                          ))}
                      </li>
                    );
                  })}
                </ol>
              </div>
            ))}
          </div>
        </>
      )}
      {clusterCritics.length > 0 && (
        <>
          <h3 className="font-semibold">ماذا قال الأئمة في هذا الاختلاف؟ <span className="text-xs font-normal text-[var(--muted)]">الأقوال كما وردت، ولا نرجّح بينها</span></h3>
          <div className="grid gap-3 md:grid-cols-3 mt-2 mb-4">
            {clusterCritics.map((c) => (
              <div key={c.id} className="card !p-3 flex flex-col">
                <div className="font-semibold text-[var(--rose)]">{c.critic}</div>
                <p className="nass !text-base flex-1">«{String(c.text_verbatim).length > 220 ? String(c.text_verbatim).slice(0, 220) + "…" : c.text_verbatim}»</p>
                {c.reason && <div className="text-xs text-[var(--muted)]">{c.reason}</div>}
                <div className="text-xs link mt-1">{c.work} {c.volume ? `${c.volume}/` : ""}{c.page ?? ""}</div>
              </div>
            ))}
          </div>
        </>
      )}


      </Pane>
      <Pane tools="wujuh">
      <Section id="wujuh" icon={Users} tone="info" title={<>الرواة عن {madar?.name ?? "المدار"}</>} count={studentRows.length} />
      <table className="tbl card">
        <thead><tr><th>الراوي عنه</th><th>الوجه</th><th>تسمية الصحابي</th><th>الطرق</th></tr></thead>
        <tbody>
          {studentRows.map((r) => (
            <tr key={r.studentId}>
              <td className="w-44 font-semibold"><Rawi l={{ narrator_id: r.studentId, display_name: r.student } as L} briefs={briefs} text={r.student} /></td>
              <td className="w-28">{[...r.status].map((s) => <span key={s} className={statusChip(s) + " ms-1"}>{s}</span>)}</td>
              <td className="text-sm w-72">{[...r.naming].join(" · ")}</td>
              <td className="text-sm">{r.routes.map((s) => <a key={s} href={`#${s}`} className="link ms-2">{s}</a>)}</td>
            </tr>
          ))}
        </tbody>
      </table>

      </Pane>
      <Pane tools="sub">
      <Section id="sub" icon={Layers} tone="info" title="الاختلاف على الرواة دون المدار">
        <span className="text-sm font-normal text-[var(--muted)]">مدارات فرعية مقترحة آليًا من الأسانيد</span>
      </Section>
      <SubMadars chains={chainsOf(routes as unknown as Parameters<typeof chainsOf>[0], byRoute)} madarId={madar?.id ?? null} briefs={briefs} />

      </Pane>
      <Pane tools="alerts">
      <Section id="alerts" icon={ShieldAlert} tone="warn" title="الاختلاط والتدليس في رجال الأسانيد">
        <span className="text-sm font-normal text-[var(--muted)]">بعبارة التقريب، والحكم في أثره للباحث</span>
      </Section>
      <NarratorAlerts chains={chainsOf(routes as unknown as Parameters<typeof chainsOf>[0], byRoute)} links={links} sources={sources as never} briefs={briefs}
        manual={ikhtilatStudents as never} />

      </Pane>
      <Pane tools="critics">
      <Section id="critics" icon={Quote} tone="rose" title="أقوال الأئمة" count={critics.length} />
      <div className="grid gap-3">
        {critics.map((c) => (
          <div id={"critic-"+c.id} tabIndex={-1} key={c.id} className="card card-stripe" style={{ ["--stripe" as string]: "var(--rose)" }}>
            <div className="flex gap-2 items-baseline flex-wrap">
              <span className="font-semibold text-[var(--rose)]">{c.critic}</span>
              {c.target_label && <span className="chip">على {c.target_label}</span>}
              {c.via && <span className="chip chip-warn">{c.via}</span>}
              <span className="ms-auto text-xs text-[var(--muted)] inline-flex items-center gap-1"><BookMarked size={12} />{c.work} {c.volume ? `${c.volume}/` : ""}{c.page ?? ""} {c.hadith_no ? `رقم ${c.hadith_no}` : ""}</span>
            </div>
            <p className="nass mt-1">«{c.text_verbatim}»</p>
            {c.reason && <p className="text-sm text-[var(--muted)]">{c.reason}</p>}
          </div>
        ))}
      </div>

      </Pane>
      <Pane tools="qarain">
      <Section id="qarain" icon={Scale} tone="warn" title="قرائن الترجيح" count={qarain.length}>
        <span className="text-sm font-normal text-[var(--muted)]">تُعرض ولا تُجمع في نتيجة حسابية</span>
      </Section>
      <table className="tbl card">
        <thead><tr><th>القرينة</th><th>لصالح</th><th>البيان</th><th>المصدر</th></tr></thead>
        <tbody>
          {qarain.map((q) => (
            <tr key={q.id}><td className="w-32">{q.kind}</td><td className="w-32">{q.favors ? <span className={String(q.favors).startsWith("الوقف") ? "chip chip-warn" : String(q.favors).startsWith("الرفع") ? "chip chip-accent" : "chip"}>{q.favors}</span> : <span className="text-[var(--muted)]">—</span>}</td>
              <td className="text-sm">{q.description}</td><td className="text-xs text-[var(--muted)] w-48">{q.source}</td></tr>
          ))}
        </tbody>
      </table>

      </Pane>
      <Pane tools="investigation assistant audit simulation impact solitary support atlas investigate-pair connections opinions policy methods decisions ilal-notes">
      <Ilal key={"Ilal-" + cluster.id} study={adaptIlal(d, briefs)} context={researchData(d.profiles, policies, pairs, ikhtilatStudents)} />

      </Pane>
      <Pane tools="variants">
      <Section id="variants" icon={GitCompare} tone="info" title="مواضع الاختلاف" count={variants.length} />
      <div className="grid gap-4">
        {variants.map((v) => (
          <div key={v.id} className="card">
            <div className="font-semibold">{v.description} <span className="chip ms-2">{v.place}</span></div>
            <table className="tbl mt-2"><tbody>
              {(v.readings as { route: string; presence: string; value: string | null }[]).map((r, i) => (
                <tr key={i}><td className="w-16"><a href={`#${r.route}`} className="link">{r.route}</a></td>
                  <td className="w-44"><span className={presenceChip[r.presence] ?? "chip"}>{r.presence}</span></td>
                  <td className="text-sm">{r.value}</td></tr>
              ))}
            </tbody></table>
          </div>
        ))}
      </div>

      </Pane>
      <Pane tools="matrix">
      <a href="#routes" className="link">عرض الطرق بنفس المرشحات</a>
      <Section id="matrix" icon={Table2} tone="info" title="مصفوفة الأسانيد" count={routes.length}>
        <span className="text-sm font-normal text-[var(--muted)]">الرواة في أعمدة من الصحابي نزولًا، فيظهر موضع الاختلاف</span>
      </Section>
      </Pane>
      <Pane tools="matrix routes">
      <Filters key={"Filters-" + cluster.id} routes={fRoutes} narrators={fNarrators} />
      </Pane>
      <Pane tools="matrix">
      <div className="mt-3"><Matrix key={"Matrix-" + cluster.id} rows={mxRows} cols={mxCols} /></div>

      </Pane>
      <Pane tools="routes">
      <Section id="routes" icon={RouteIcon} title="الطرق ونصوصها" count={routes.length}>
        <a href="#matrix" className="text-sm font-normal link">عرض المصفوفة</a>
      </Section>
      <div className="mb-3"><GradeLegend /></div>
      <div className="grid gap-3">
        {routes.map((r) => {
          const chain = (byRoute.get(r.id) || []).sort((a, b) => a.position - b.position);
          const srcs = srcByRoute.get(r.id) || [];
          const hasText = srcs.some((s) => !s.superseded && s.witness);
          // صيغ الأداء تُحفظ مع إسناد كل مصدر؛ نأخذها من أول مصدر له إسناد مقطّع
          const firstLoc = srcs.find((s) => !s.superseded && links.some((l) => l.route_id === r.id && l.location_id === s.location_id));
          const phrases = new Map<number, string | null>();
          if (firstLoc) for (const l of links) if (l.route_id === r.id && l.location_id === firstLoc.location_id) phrases.set(l.narrator_id, l.phrase_from_above);
          const shown = chain.map((l) => (l.phrase_from_above || !phrases.has(l.narrator_id) ? l : { ...l, phrase_from_above: phrases.get(l.narrator_id) ?? null }));
          return (
            <details key={r.id} tabIndex={-1} id={r.slug} data-route={r.slug} data-route-id={r.id} className="card card-hover card-stripe group" style={{ ["--stripe" as string]: r.status === "موقوف" ? "var(--warn)" : "var(--accent)" }}>
              <summary className="cursor-pointer list-none flex flex-wrap items-center gap-2">
                <ChevronDown size={16} className="text-[var(--muted)] transition-transform group-open:rotate-180" />
                <span className="font-mono text-xs text-[var(--muted)]">{r.slug}</span>
                <span className={statusChip(r.status)}>{r.status}</span>
                {r.kind !== "مسندة" && <span className="chip">{r.kind}</span>}
                {r.usable === "لا يُستشهد به" && <span className="chip chip-rose" title={r.usable_reason ?? ""}><Ban />لا يُستشهد به</span>}
                {hasText ? <span className="chip chip-accent"><FileCheck2 />له نص</span> : <span className="chip chip-warn"><FileX2 />بلا نص بعد</span>}
                <span className="flex-1 min-w-[min(18rem,100%)] leading-8"><Chain links={shown} briefs={briefs} short /></span>
              </summary>
              <div className="mt-3 grid grid-cols-1 gap-3">
                <div className="flex flex-wrap gap-3 text-sm">
                  <a className="link" href="#routes">العودة إلى المرشحات</a>
                  <a className="link" href={`/hadith/${cluster.hadith_id}/report?route=${r.id}`}>تقرير بمرجع <bdi>{r.slug}</bdi></a>
                </div>
                {r.sahabi_as_named && <div className="text-sm"><span className="text-[var(--muted)]">تسمية الصحابي كما وردت: </span>{r.sahabi_as_named}</div>}
                {r.verdict && <div className="text-sm"><span className="text-[var(--muted)]">حكم الباحث: </span>{r.verdict}</div>}
                {r.note && <div className="text-sm"><span className="text-[var(--muted)]">ملاحظة: </span>{r.note}</div>}
                <Usability route={r.id} madar={cluster.id} usable={r.usable??""} reason={r.usable_reason??""}/>
                {srcs.filter((s) => !s.superseded).map((s, i) => {
                  let own = links.filter((l) => l.route_id === r.id && l.location_id === s.location_id).sort((a, b) => a.position - b.position);
                  if (s.witness && !own.some((l) => l.position > 0)) own = [...own, ...chain.filter((l) => l.mention_text)];
                  const w = s.witness as { raw: string; isnad: string; matn: string } | null;
                  return (
                    <div key={i} className="rounded-lg bg-[#fbfaf6] border border-[var(--line)] p-3">
                      <div className="text-sm font-semibold flex flex-wrap items-center gap-1"><BookMarked size={14} className="text-[var(--warn)]" />
                        {s.author ? `${s.author}، ` : ""}{s.work} {s.volume ? `${s.volume}/` : ""}{s.page ?? ""} {s.hadith_no ? `رقم ${s.hadith_no}` : ""}
                        {s.via_text && <span className="chip ms-2">{s.via_text}{s.via_work ? ` (${s.via_work})` : ""}</span>}
                      </div>
                      {s.edition ? <div className="text-xs text-[var(--muted)]">{s.edition} — {s.editor} — {s.publisher} {s.year}</div>
                        : <div className="text-xs text-[var(--warn)]">إحالة الباحث: {s.cited_as} — الطبعة غير محددة</div>}
                      {s.khalid_ref && <div className="text-xs text-[var(--muted)]">يقابلها في إحالة الباحث: {s.khalid_ref}</div>}
                      {own.length > 0 && <div className="mt-1"><Chain links={own} briefs={briefs} /></div>}
                      {w && (
                        <details className="mt-1">
                          <summary className="text-xs link cursor-pointer inline-flex items-center gap-1"><ScrollText size={13} />النص كما في المصدر</summary>
                          <p className="nass whitespace-pre-wrap mt-1">{w.raw}</p>
                        </details>
                      )}
                      {w?.matn && (
                        <form action={setLeadMatn} className="mt-1">
                          <input type="hidden" name="hadith" value={cluster.hadith_id} /><input type="hidden" name="madar" value={cluster.id} />
                          <input type="hidden" name="location" value={s.location_id} />
                          {s.location_id === cluster.leading_matn_location
                            ? <><span className="text-xs text-[var(--accent)] font-semibold">✓ اللفظ المعتمد للحديث</span> <button name="clear" value="1" className="text-xs link">إلغاء</button></>
                            : <button className="text-xs link">اعتمده لفظًا للحديث</button>}
                        </form>
                      )}
                      {s.image_ref && <a href={s.image_ref} target="_blank" className="text-xs link">الموضع</a>}
                    </div>
                  );
                })}
              </div>
            </details>
          );
        })}
      </div>

      </Pane>
      <Pane tools="ittisal">
      <Section id="ittisal" icon={Link2} tone="info" title="الاتصال والتعيين" />
      <table className="tbl card">
        <thead><tr><th>الصلة</th><th>السماع</th><th>الدليل</th></tr></thead>
        <tbody>
          {pairs.map((p, i) => <tr key={i}><td>{p.student} ← {p.teacher}</td><td><span className="chip chip-accent">{p.hearing}</span></td><td className="text-sm">{p.evidence}</td></tr>)}
        </tbody>
      </table>
      {identifications.length > 0 && (
        <table className="tbl card mt-3">
          <thead><tr><th>الطريق</th><th>الاسم كما ورد</th><th>المقترَح</th><th>الدليل</th><th>الدرجة</th></tr></thead>
          <tbody>
            {identifications.map((x, i) => <tr key={i}><td>{x.route}</td><td>{x.mention_text}</td><td>{x.candidate}</td><td className="text-sm">{x.evidence}</td><td><span className="chip">{x.strength}</span></td></tr>)}
          </tbody>
        </table>
      )}

      </Pane>
      <Pane tools="issues">
      <Section id="issues" icon={AlertTriangle} tone="warn" title="مشكلات الطبعات" count={issues.length} />
      <table className="tbl card">
        <tbody>
          {issues.map((x) => <tr key={x.id}><td className="w-44"><span className="chip chip-warn">{x.kind}</span></td><td className="text-sm">{x.evidence}</td><td className="text-xs text-[var(--muted)] w-40">{x.author}، {x.work}</td></tr>)}
        </tbody>
      </table>
      </Pane>
    </Studio>
  );
}
