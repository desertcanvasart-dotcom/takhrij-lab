import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowRight, ArrowLeft, Library, BookOpen, GitBranch } from "lucide-react";
import { getRecord } from "@/lib/search";
import { identifyChain } from "@/lib/rijal";
import { PageTitle, Section, gradeChip } from "../../ui";
import { gradeClass } from "@/lib/grade";
import { GradeLegend } from "../../rawi-panel";

export const dynamic = "force-dynamic";

export default async function RecordPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const d = await getRecord(Number(id));
  if (!d) notFound();
  const { rec, segs, prev, next } = d;
  const idents: Awaited<ReturnType<typeof identifyChain>>[] = [];
  for (const s of segs) {
    try { idents.push(await identifyChain(s.chain as { phrase: string | null; name: string }[])); } catch { idents.push([]); }
  }
  return (
    <div>
      <div className="flex items-center gap-3 text-sm">
        {prev && <span className="pill-nav"><Link href={`/corpus/${prev}`}><ArrowRight />السابق</Link></span>}
        <Link href="/library" className="text-[var(--muted)] inline-flex items-center gap-1"><Library size={14} />المكتبة</Link>
        {next && <span className="pill-nav ms-auto"><Link href={`/corpus/${next}`}>التالي<ArrowLeft /></Link></span>}
      </div>
      <div className="mt-4">
        <PageTitle icon={BookOpen} tone="warn" title={<>{rec.book} — رقم {rec.hadith_no}</>} sub={<>
          {String(rec.author ?? "").split("،")[0]} · {rec.editor ? `تحقيق ${rec.editor} · ` : ""}{rec.publisher ?? ""} {rec.edition_no ? `· ط${rec.edition_no}` : ""}
          {rec.page ? <span className="chip chip-warn ms-2">{rec.volume ? rec.volume + "/" : ""}{rec.page}</span> : null}</>} />
      </div>
      <div className="card" style={{ background: "#fffdf7" }}><p className="nass whitespace-pre-wrap text-lg">{rec.raw}</p></div>

      <Section icon={GitBranch} tone="info" title="الأسانيد كما قطّعتها الأداة" count={segs.length} />
      <p className="text-sm text-[var(--muted)] mb-1">تقطيع آلي للمراجعة؛ قد يخطئ في المقرونين والتحويل وحدّ المتن.</p>
      <div className="mb-3"><GradeLegend /></div>
      <div className="grid gap-3">
        {segs.map((s, si) => (
          <div key={s.id as number} className="card">
            <p className="nass mb-2">
              {(s.chain as { phrase: string | null; name: string }[]).map((l, i) => {
                const id = idents[si]?.[i];
                return (
                  <span key={i}>
                    {i > 0 && <span className="sigha">{l.phrase && l.phrase !== "—" ? l.phrase : "←"}</span>}
                    {l.name === "ح" ? <span className="chip">تحويل</span>
                      : id && id.confirmed ? <a href={`/rawi/${id.id}`} data-rawi={id.id} className={`rawi g-${gradeClass(id.grade)}`}>{l.name}</a>
                      : <span>{l.name}</span>}
                  </span>
                );
              })}
            </p>
            <details><summary className="text-xs link cursor-pointer">جدول التعريف والأدلة</summary>
            <table className="tbl">
              <thead><tr><th className="w-24">الصيغة</th><th>الراوي كما ورد</th><th>من هو (اقتراح الأداة)</th><th>حكم التقريب</th></tr></thead>
              <tbody>
                {(s.chain as { phrase: string | null; name: string }[]).map((l, i) => {
                  const id = idents[si]?.[i];
                  return (
                    <tr key={i}>
                      <td className="phrase">{l.phrase}</td>
                      <td className="nass">{l.name === "ح" ? "— تحويل —" : l.name}</td>
                      <td className="text-sm">
                        {id ? <>
                          <a href={`/rawi/${id.id}`} data-rawi={id.id} className={id.confirmed ? "link" : "text-[var(--muted)] hover:underline"}>{id.label}</a>
                          {!id.confirmed && <span className="chip ms-1">غير مؤكد</span>}
                          {id.evidence.length > 0 && <div className="text-xs text-[var(--muted)]">{id.evidence.join(" · ")}</div>}
                          {id.alternatives > 0 && <div className="text-xs text-[var(--warn)]">{id.alternatives} مرشح آخر</div>}
                        </> : <span className="text-[var(--muted)]">{l.name === "ﷺ" || l.name === "ح" ? "" : "غير معروف في التهذيب"}</span>}
                      </td>
                      <td>{id?.grade && id.confirmed ? <span className={gradeChip(id.grade)}>{id.grade}</span> : null}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
            </details>
            {s.matn && <p className="nass mt-2"><span className="phrase">المتن: </span>{s.matn as string}</p>}
          </div>
        ))}
      </div>
      <p className="text-xs text-[var(--muted)] mt-6">المصدر: OpenITI ({rec.uri}). النص للتجربة المغلقة فقط.</p>
    </div>
  );
}
