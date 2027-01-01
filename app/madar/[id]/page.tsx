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
import { setUsable } from "./actions";
import Matrix, { type MRow, type Cell } from "./matrix";
import Filters, { type FRoute } from "./filters";
import { sighaOf } from "@/lib/sigha";
import { Table2 } from "lucide-react";
import { Layers, ShieldAlert, Ban } from "lucide-react";
import { Network, MapPin } from "lucide-react";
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
    return { slug: r.slug as string, status: r.status as string | null, usable: (r.usable as string | null) ?? null, cells,
      source: fs ? [String(fs.author ?? fs.work ?? "").split("،")[0], fs.hadith_no].filter(Boolean).join(" ") : "—" };
  });
  // بيانات التصفية
  const fRoutes: FRoute[] = routes.map((r) => {
    const ph: Record<number, string[]> = {};
    for (const l of links) if (l.route_id === r.id) { const k = sighaOf(l.phrase_from_above); if (k.length) ph[l.narrator_id] = [...new Set([...(ph[l.narrator_id] ?? []), ...k])]; }
    return { slug: r.slug as string, status: r.status as string | null, usable: (r.usable as string | null) ?? null, ph,
      hasText: (srcByRoute.get(r.id) || []).some((s) => s.witness), nids: [...new Set((byRoute.get(r.id) || []).map((l) => l.narrator_id))] };
  });
  const narCount = new Map<number, { id: number; name: string; n: number }>();
  for (const r of routes) for (const l of byRoute.get(r.id) || []) {
    if (l.display_name.includes("النبي")) continue;
    const c = narCount.get(l.narrator_id) ?? { id: l.narrator_id, name: l.display_name, n: 0 };
    c.n++; narCount.set(l.narrator_id, c);
  }
  const fNarrators = [...narCount.values()].sort((a, b) => b.n - a.n || a.name.localeCompare(b.name, "ar"));
  const marfu = routes.filter((r) => r.status === "مرفوع").length, mawquf = routes.filter((r) => r.status === "موقوف").length;
  const withText = routes.filter((r) => (srcByRoute.get(r.id) || []).some((s) => s.witness)).length;

  return (
    <div>
      <div className="text-sm text-[var(--muted)] flex flex-wrap items-center gap-1">
        <Link href={`/hadith/${cluster.hadith_id}`} className="inline-flex items-center gap-1"><ArrowRight size={14} />{cluster.hadith_title}</Link>
        <Link className="link" href={`/patterns?hadith=${cluster.hadith_id}`}>الأنماط الحديثية</Link>
        <Link className="link ms-auto" href={`/hadith/${cluster.hadith_id}/report`}><BookMarked className="inline" size={15}/> التقرير العلمي للحديث</Link>
        {parent && <><span>/</span><Link href={`/madar/${parent.id}`} className="hover:text-[var(--accent)]">{parent.label}</Link></>}
      </div>
      <h1 className="text-2xl font-bold mt-1">{madar ? `المدار: ${madar.name}` : cluster.label}</h1>
      <div className="mt-4 grid gap-3 grid-cols-2 md:grid-cols-6">
        <a href="#matrix" className="hover:opacity-80"><Stat icon={RouteIcon} tone="info" value={routes.length} label="طريقًا" /></a>
        <a href="#matrix" className="hover:opacity-80"><Stat icon={Table2} value={marfu} label="مرفوع" /></a>
        <a href="#matrix" className="hover:opacity-80"><Stat icon={Table2} tone="warn" value={mawquf} label="موقوف" /></a>
        <a href="#routes" className="hover:opacity-80"><Stat icon={FileCheck2} value={withText} label="لها نص من مصدرها" /></a>
        <a href="#critics" className="hover:opacity-80"><Stat icon={Quote} tone="rose" value={critics.length} label="قولًا للأئمة" /></a>
        <a href="#issues" className="hover:opacity-80"><Stat icon={AlertTriangle} tone="warn" value={issues.length} label="مشكلة في الطبعات" /></a>
      </div>

      {judgment && (
        <div className="card mt-4 card-stripe flex gap-3 items-start" style={{ ["--stripe" as string]: "var(--accent)", background: "linear-gradient(to left, var(--accent-bg), #fff 70%)" }}>
          <Gavel className="text-[var(--accent)] mt-1 shrink-0" size={20} />
          <div>
            <div className="text-sm text-[var(--muted)]">حكم الباحث ({judgment.by_whom}) — <span className="chip chip-accent">{judgment.status}</span></div>
            <div className="mt-1 font-medium">{judgment.verdict_text}</div>
          </div>
        </div>
      )}

      {children.length > 0 && (
        <div className="card mt-4 flex flex-wrap items-center gap-2">
          <Layers size={18} className="text-[var(--info)]" /><span className="font-semibold">مدارات فرعية حددها الباحث:</span>
          {children.map((c) => <Link key={c.id} href={`/madar/${c.id}`} className="chip chip-info hover:underline">{c.label} · {c.routes} طرق</Link>)}
          <span className="text-xs text-[var(--muted)]">طرقها داخلة في هذه الصفحة أيضًا</span>
        </div>
      )}

      <nav className="pill-nav mt-5 flex flex-wrap gap-2">
        {([["tree", "شجرة الطرق", Network], ["atlas", "خريطة الانتقال", MapPin], ["matn", "تحليل المتون", GitCompare], ["compare", "أوجه الروايات", GitCompare], ["wujuh", "الرواة عن المدار", Users], ["sub", "الاختلاف دون المدار", Layers], ["alerts", "الاختلاط والتدليس", ShieldAlert], ["critics", "أقوال الأئمة", Quote], ["qarain", "القرائن", Scale], ["ilal", "لوحة التحقيق والعلل", Scale], ["investigate-pair", "ميزان الترجيح", Scale], ["methods", "مناهج النقاد", BookMarked], ["simulation", "اختبار المتانة", BookMarked], ["audit", "التدقيق العلمي", BookMarked], ["assistant", "المساعد البحثي", BookMarked], ["solitary", "التفرد والغرابة", Network], ["support", "المتابعات والشواهد", Network], ["impact", "أثر الأدلة", ShieldAlert], ["decisions", "سجل القرارات", ScrollText], ["variants", "مواضع الاختلاف", GitCompare],
          ["matrix", "مصفوفة الأسانيد", Table2], ["routes", "الطرق ونصوصها", RouteIcon], ["ittisal", "الاتصال والتعيين", Link2], ["issues", "مشكلات الطبعات", AlertTriangle]] as const).map(([a, t, Icon]) => (
          <a key={a} href={`#${a}`}><Icon />{t}</a>
        ))}
      </nav>

      <Section id="tree" icon={Network} title="شجرة الطرق" count={routes.length} />
      <RouteTree key={"RouteTree-" + cluster.id} routes={routes as unknown as { id: number; slug: string; status: string | null; usable: string | null }[]} links={links}
        sources={sources as unknown as { route_id: number; author: string | null; work: string | null; hadith_no: string | null; cited_as: string | null; superseded?: boolean }[]}
        madarId={madar?.id ?? null} briefs={briefs} />

      <Section id="matn" icon={BookMarked} title="تحليل المتون والمقارنة اللفظية" />
      <Compare key={"Compare-" + cluster.id} ws={witnesses} links={links.map(({route_id,location_id,narrator_id,display_name,position})=>({route_id,location_id,narrator_id,display_name,position}))} />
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

      <Section id="sub" icon={Layers} tone="info" title="الاختلاف على الرواة دون المدار">
        <span className="text-sm font-normal text-[var(--muted)]">مدارات فرعية مقترحة آليًا من الأسانيد</span>
      </Section>
      <SubMadars chains={chainsOf(routes as unknown as Parameters<typeof chainsOf>[0], byRoute)} madarId={madar?.id ?? null} briefs={briefs} />

      <Section id="alerts" icon={ShieldAlert} tone="warn" title="الاختلاط والتدليس في رجال الأسانيد">
        <span className="text-sm font-normal text-[var(--muted)]">بعبارة التقريب، والحكم في أثره للباحث</span>
      </Section>
      <NarratorAlerts chains={chainsOf(routes as unknown as Parameters<typeof chainsOf>[0], byRoute)} links={links} sources={sources as never} briefs={briefs}
        manual={ikhtilatStudents as never} />

      <Section id="critics" icon={Quote} tone="rose" title="أقوال الأئمة" count={critics.length} />
      <div className="grid gap-3">
        {critics.map((c) => (
          <div key={c.id} className="card card-stripe" style={{ ["--stripe" as string]: "var(--rose)" }}>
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

      <Section id="ilal" icon={Scale} title="العلل الخفية والترجيح بين الروايات" />
      <Ilal key={"Ilal-" + cluster.id} study={adaptIlal(d, briefs)} context={researchData(d.profiles, policies, pairs, ikhtilatStudents)} />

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

      <Section id="matrix" icon={Table2} tone="info" title="مصفوفة الأسانيد" count={routes.length}>
        <span className="text-sm font-normal text-[var(--muted)]">الرواة في أعمدة من الصحابي نزولًا، فيظهر موضع الاختلاف</span>
      </Section>
      <Filters key={"Filters-" + cluster.id} routes={fRoutes} narrators={fNarrators} />
      <div className="mt-3"><Matrix key={"Matrix-" + cluster.id} rows={mxRows} cols={mxCols} /></div>

      <Section id="routes" icon={RouteIcon} title="الطرق ونصوصها" count={routes.length}>
        <a href="#matrix" className="text-sm font-normal link">التصفية من الشريط فوق المصفوفة</a>
      </Section>
      <div className="mb-3"><GradeLegend /></div>
      <div className="grid gap-3">
        {routes.map((r) => {
          const chain = (byRoute.get(r.id) || []).sort((a, b) => a.position - b.position);
          const srcs = srcByRoute.get(r.id) || [];
          const hasText = srcs.some((s) => s.witness);
          // صيغ الأداء تُحفظ مع إسناد كل مصدر؛ نأخذها من أول مصدر له إسناد مقطّع
          const firstLoc = srcs.find((s) => !s.superseded && links.some((l) => l.route_id === r.id && l.location_id === s.location_id));
          const phrases = new Map<number, string | null>();
          if (firstLoc) for (const l of links) if (l.route_id === r.id && l.location_id === firstLoc.location_id) phrases.set(l.narrator_id, l.phrase_from_above);
          const shown = chain.map((l) => (l.phrase_from_above || !phrases.has(l.narrator_id) ? l : { ...l, phrase_from_above: phrases.get(l.narrator_id) ?? null }));
          return (
            <details key={r.id} id={r.slug} data-route={r.slug} className="card card-hover card-stripe group" style={{ ["--stripe" as string]: r.status === "موقوف" ? "var(--warn)" : "var(--accent)" }}>
              <summary className="cursor-pointer list-none flex flex-wrap items-center gap-2">
                <ChevronDown size={16} className="text-[var(--muted)] transition-transform group-open:rotate-180" />
                <span className="font-mono text-xs text-[var(--muted)]">{r.slug}</span>
                <span className={statusChip(r.status)}>{r.status}</span>
                {r.kind !== "مسندة" && <span className="chip">{r.kind}</span>}
                {r.usable === "لا يُستشهد به" && <span className="chip chip-rose" title={r.usable_reason ?? ""}><Ban />لا يُستشهد به</span>}
                {hasText ? <span className="chip chip-accent"><FileCheck2 />له نص</span> : <span className="chip chip-warn"><FileX2 />بلا نص بعد</span>}
                <span className="flex-1 min-w-[18rem] leading-8"><Chain links={shown} briefs={briefs} short /></span>
              </summary>
              <div className="mt-3 grid gap-3">
                {r.sahabi_as_named && <div className="text-sm"><span className="text-[var(--muted)]">تسمية الصحابي كما وردت: </span>{r.sahabi_as_named}</div>}
                {r.verdict && <div className="text-sm"><span className="text-[var(--muted)]">حكم الباحث: </span>{r.verdict}</div>}
                {r.note && <div className="text-sm"><span className="text-[var(--muted)]">ملاحظة: </span>{r.note}</div>}
                <form action={setUsable} className="flex flex-wrap items-center gap-2 text-sm rounded-lg border border-dashed border-[var(--line)] px-3 py-2">
                  <input type="hidden" name="route" value={r.id} /><input type="hidden" name="madar" value={cluster.id} />
                  <span className="text-[var(--muted)]">صلاحيته للاعتبار:</span>
                  <select name="usable" defaultValue={r.usable ?? ""} className="field px-2 py-1">
                    <option value="">لم يُحكم بعد</option><option>يُستشهد به</option><option>لا يُستشهد به</option>
                  </select>
                  <input name="reason" defaultValue={r.usable_reason ?? ""} placeholder="السبب (مثلًا: فيه متروك)" className="field px-2 py-1 flex-1 min-w-[12rem]" />
                  <button className="chip chip-accent">حفظ</button>
                </form>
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
                      {s.image_ref && <a href={s.image_ref} target="_blank" className="text-xs link">الموضع</a>}
                    </div>
                  );
                })}
              </div>
            </details>
          );
        })}
      </div>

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

      <Section id="issues" icon={AlertTriangle} tone="warn" title="مشكلات الطبعات" count={issues.length} />
      <table className="tbl card">
        <tbody>
          {issues.map((x) => <tr key={x.id}><td className="w-44"><span className="chip chip-warn">{x.kind}</span></td><td className="text-sm">{x.evidence}</td><td className="text-xs text-[var(--muted)] w-40">{x.author}، {x.work}</td></tr>)}
        </tbody>
      </table>
    </div>
  );
}
