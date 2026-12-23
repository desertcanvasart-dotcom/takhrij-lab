import Link from "next/link";
import { notFound } from "next/navigation";
import { getRecord } from "@/lib/search";

export const dynamic = "force-dynamic";

export default async function RecordPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const d = await getRecord(Number(id));
  if (!d) notFound();
  const { rec, segs, prev, next } = d;
  return (
    <div>
      <div className="flex items-center gap-3 text-sm">
        {prev && <Link href={`/corpus/${prev}`} className="link">→ السابق</Link>}
        <Link href="/library" className="text-[var(--muted)]">المكتبة</Link>
        {next && <Link href={`/corpus/${next}`} className="link ms-auto">التالي ←</Link>}
      </div>
      <h1 className="text-2xl font-bold mt-2">{rec.book} — رقم {rec.hadith_no}</h1>
      <div className="text-sm text-[var(--muted)]">
        {rec.author} · {rec.editor ? `تحقيق ${rec.editor} · ` : ""}{rec.publisher ?? ""} {rec.edition_no ? `· ط${rec.edition_no}` : ""}
        {rec.page ? ` · ${rec.volume ? rec.volume + "/" : ""}${rec.page}` : ""}
      </div>
      <div className="card mt-4"><p className="nass whitespace-pre-wrap">{rec.raw}</p></div>

      <h2 className="sec">الأسانيد كما قطّعتها الأداة</h2>
      <p className="text-sm text-[var(--muted)] mb-2">تقطيع آلي للمراجعة؛ قد يخطئ في المقرونين والتحويل وحدّ المتن.</p>
      <div className="grid gap-3">
        {segs.map((s) => (
          <div key={s.id as number} className="card">
            <table className="tbl">
              <thead><tr><th className="w-24">الصيغة</th><th>الراوي كما ورد</th></tr></thead>
              <tbody>
                {(s.chain as { phrase: string | null; name: string }[]).map((l, i) => (
                  <tr key={i}><td className="phrase">{l.phrase}</td><td className="nass">{l.name === "ح" ? "— تحويل —" : l.name}</td></tr>
                ))}
              </tbody>
            </table>
            {s.matn && <p className="nass mt-2"><span className="phrase">المتن: </span>{s.matn as string}</p>}
          </div>
        ))}
      </div>
      <p className="text-xs text-[var(--muted)] mt-6">المصدر: OpenITI ({rec.uri}). النص للتجربة المغلقة فقط.</p>
    </div>
  );
}
