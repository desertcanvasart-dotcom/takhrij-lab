import Link from "next/link";
import { notFound } from "next/navigation";
import { computeMadar, getMadar, type Link as L } from "@/lib/queries";

export const dynamic = "force-dynamic";

function Chain({ links }: { links: L[] }) {
  return (
    <span className="nass">
      {links.map((l, i) => (
        <span key={i}>
          <Link href={`/narrator/${l.narrator_id}`} className="hover:text-[var(--accent)]">
            {l.mention_text || l.display_name}
          </Link>
          {l.phrase_from_above && <span className="phrase"> [{l.phrase_from_above}] </span>}
          {i < links.length - 1 && !l.phrase_from_above && <span className="phrase"> ← </span>}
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
  const d = await getMadar(Number(id));
  if (!d) notFound();
  const { cluster, routes, links, sources, variants, critics, qarain, issues, pairs, identifications, judgment } = d;
  const routeIds = routes.map((r) => r.id as number);
  const { madar, byRoute } = computeMadar(links, routeIds);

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
  const withText = routes.filter((r) => (srcByRoute.get(r.id) || []).some((s) => s.witness)).length;

  return (
    <div>
      <Link href={`/hadith/${cluster.hadith_id}`} className="text-sm text-[var(--muted)]">← {cluster.hadith_title}</Link>
      <h1 className="text-2xl font-bold mt-1">{madar ? `المدار: ${madar.name}` : cluster.label}</h1>
      <div className="mt-2 flex gap-2 flex-wrap">
        <span className="chip">{routes.length} طريقًا</span>
        <span className="chip chip-accent">{withText} لها نص من مصدرها</span>
        <span className="chip">{sources.length} موضعًا</span>
      </div>

      <nav className="mt-4 flex flex-wrap gap-3 text-sm">
        {[["wujuh", "الرواة عن المدار"], ["critics", "أقوال الأئمة"], ["qarain", "القرائن"], ["variants", "مواضع الاختلاف"], ["routes", "الطرق ونصوصها"], ["ittisal", "الاتصال والتعيين"], ["issues", "مشكلات الطبعات"]].map(([a, t]) => (
          <a key={a} href={`#${a}`} className="link">{t}</a>
        ))}
      </nav>

      {judgment && (
        <div className="card mt-5 border-[var(--accent)]">
          <div className="text-sm text-[var(--muted)]">حكم الباحث ({judgment.by_whom}) — {judgment.status}</div>
          <div className="mt-1">{judgment.verdict_text}</div>
        </div>
      )}

      <h2 id="wujuh" className="sec">الرواة عن {madar?.name ?? "المدار"}</h2>
      <table className="tbl card">
        <thead><tr><th>الراوي عنه</th><th>الوجه</th><th>تسمية الصحابي</th><th>الطرق</th></tr></thead>
        <tbody>
          {studentRows.map((r) => (
            <tr key={r.studentId}>
              <td className="w-44"><Link href={`/narrator/${r.studentId}`} className="font-semibold hover:text-[var(--accent)]">{r.student}</Link></td>
              <td className="w-28">{[...r.status].map((s) => <span key={s} className={s === "موقوف" ? "chip chip-warn ms-1" : "chip ms-1"}>{s}</span>)}</td>
              <td className="text-sm w-72">{[...r.naming].join(" · ")}</td>
              <td className="text-sm">{r.routes.map((s) => <a key={s} href={`#${s}`} className="link ms-2">{s}</a>)}</td>
            </tr>
          ))}
        </tbody>
      </table>

      <h2 id="critics" className="sec">أقوال الأئمة</h2>
      <div className="grid gap-3">
        {critics.map((c) => (
          <div key={c.id} className="card">
            <div className="flex gap-2 items-baseline flex-wrap">
              <span className="font-semibold">{c.critic}</span>
              {c.target_label && <span className="chip">على {c.target_label}</span>}
              {c.via && <span className="chip chip-warn">{c.via}</span>}
              <span className="ms-auto text-xs text-[var(--muted)]">{c.work} {c.volume ? `${c.volume}/` : ""}{c.page ?? ""} {c.hadith_no ? `رقم ${c.hadith_no}` : ""}</span>
            </div>
            <p className="nass mt-1">«{c.text_verbatim}»</p>
            {c.reason && <p className="text-sm text-[var(--muted)]">{c.reason}</p>}
          </div>
        ))}
      </div>

      <h2 id="qarain" className="sec">قرائن الترجيح</h2>
      <p className="text-sm text-[var(--muted)] mb-2">تُعرض ولا تُجمع في نتيجة حسابية.</p>
      <table className="tbl card">
        <thead><tr><th>القرينة</th><th>لصالح</th><th>البيان</th><th>المصدر</th></tr></thead>
        <tbody>
          {qarain.map((q) => (
            <tr key={q.id}><td className="w-32">{q.kind}</td><td className="w-32">{q.favors ? <span className="chip chip-accent">{q.favors}</span> : "—"}</td>
              <td className="text-sm">{q.description}</td><td className="text-xs text-[var(--muted)] w-48">{q.source}</td></tr>
          ))}
        </tbody>
      </table>

      <h2 id="variants" className="sec">مواضع الاختلاف</h2>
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

      <h2 id="routes" className="sec">الطرق ونصوصها</h2>
      <div className="grid gap-3">
        {routes.map((r) => {
          const chain = (byRoute.get(r.id) || []).sort((a, b) => a.position - b.position);
          const srcs = srcByRoute.get(r.id) || [];
          const hasText = srcs.some((s) => s.witness);
          return (
            <details key={r.id} id={r.slug} className="card">
              <summary className="cursor-pointer">
                <span className="font-mono text-xs text-[var(--muted)] me-2">{r.slug}</span>
                <span className={r.status === "موقوف" ? "chip chip-warn me-2" : "chip me-2"}>{r.status}</span>
                {r.kind !== "مسندة" && <span className="chip me-2">{r.kind}</span>}
                {hasText ? <span className="chip chip-accent me-2">له نص</span> : <span className="chip chip-warn me-2">بلا نص بعد</span>}
                <span className="text-sm">{chain.map((l) => l.display_name).join(" ← ")}</span>
              </summary>
              <div className="mt-3 grid gap-3">
                {r.sahabi_as_named && <div className="text-sm"><span className="text-[var(--muted)]">تسمية الصحابي كما وردت: </span>{r.sahabi_as_named}</div>}
                {r.verdict && <div className="text-sm"><span className="text-[var(--muted)]">حكم الباحث: </span>{r.verdict}</div>}
                {r.note && <div className="text-sm"><span className="text-[var(--muted)]">ملاحظة: </span>{r.note}</div>}
                {srcs.filter((s) => !s.superseded).map((s, i) => {
                  let own = links.filter((l) => l.route_id === r.id && l.location_id === s.location_id).sort((a, b) => a.position - b.position);
                  if (s.witness && !own.some((l) => l.position > 0)) own = [...own, ...chain.filter((l) => l.mention_text)];
                  const w = s.witness as { raw: string; isnad: string; matn: string } | null;
                  return (
                    <div key={i} className="border-t border-[var(--line)] pt-2">
                      <div className="text-sm font-semibold">
                        {s.author ? `${s.author}، ` : ""}{s.work} {s.volume ? `${s.volume}/` : ""}{s.page ?? ""} {s.hadith_no ? `رقم ${s.hadith_no}` : ""}
                        {s.via_text && <span className="chip ms-2">{s.via_text}{s.via_work ? ` (${s.via_work})` : ""}</span>}
                      </div>
                      {s.edition ? <div className="text-xs text-[var(--muted)]">{s.edition} — {s.editor} — {s.publisher} {s.year}</div>
                        : <div className="text-xs text-[var(--warn)]">إحالة الباحث: {s.cited_as} — الطبعة غير محددة</div>}
                      {s.khalid_ref && <div className="text-xs text-[var(--muted)]">يقابلها في إحالة الباحث: {s.khalid_ref}</div>}
                      {own.length > 0 && <div className="mt-1"><Chain links={own} /></div>}
                      {w && (
                        <details className="mt-1">
                          <summary className="text-xs link cursor-pointer">النص كما في المصدر</summary>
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

      <h2 id="ittisal" className="sec">الاتصال والتعيين</h2>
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

      <h2 id="issues" className="sec">مشكلات الطبعات</h2>
      <table className="tbl card">
        <tbody>
          {issues.map((x) => <tr key={x.id}><td className="w-44"><span className="chip chip-warn">{x.kind}</span></td><td className="text-sm">{x.evidence}</td><td className="text-xs text-[var(--muted)] w-40">{x.author}، {x.work}</td></tr>)}
        </tbody>
      </table>
    </div>
  );
}
