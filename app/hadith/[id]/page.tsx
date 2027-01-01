import Link from "next/link";
import { notFound } from "next/navigation";
import { GitFork, Route, FileCheck2, FileX2, Gavel, ArrowRight } from "lucide-react";
import { getHadith } from "@/lib/queries";
import { Section } from "../../ui";

export const dynamic = "force-dynamic";

export default async function HadithPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const data = await getHadith(Number(id));
  if (!data) notFound();
  const { hadith, madars } = data;
  return (
    <div>
      <Link href="/" className="text-sm text-[var(--muted)] inline-flex items-center gap-1"><ArrowRight size={14} />الأحاديث</Link>
      <h1 className="nass text-3xl font-bold mt-1">{hadith.title}</h1>
      <Link className="btn mt-3 me-2" href={`/patterns?hadith=${hadith.id}`}>الأنماط الحديثية</Link>
      <Link className="btn mt-3 me-2" href={`/critics?hadith=${hadith.id}`}>موسوعة النقاد</Link>
      <Link className="btn mt-3 me-2" href={`/hadith/${hadith.id}/audit`}>التدقيق العلمي</Link>
      <Link className="btn mt-3 me-2" href={`/assistant?hadith=${hadith.id}`}>المساعد البحثي</Link>
      <Link className="btn mt-3" href={`/hadith/${hadith.id}/report`}><FileCheck2 size={17}/> إعداد التقرير العلمي</Link>
      <details className="card mt-3">
        <summary className="link cursor-pointer">المحاكاة العلمية واختبار متانة الأحكام</summary>
        <p>اختر مدارًا لاختبار أثر تغيّر الطرق والقرائن ضمنه وفي فروعه.</p>
        <div className="flex flex-wrap gap-2 mt-2">
          {madars.map(m=><Link key={m.id} className="btn" href={`/madar/${m.id}#simulation`}>{m.sahabi || m.label} · {m.id}</Link>)}
          {!madars.length && "لا توجد مدارات لهذا الحديث بعد."}
        </div>
      </details>
      <Section icon={GitFork} tone="info" title="المدارات" count={madars.filter((m) => !m.parent_id).length} />
      <div className="grid gap-4 md:grid-cols-2">
        {madars.filter((m) => !m.parent_id).map((m) => (
          <Link key={m.id} href={`/madar/${m.id}`} className="card block card-stripe"
            style={{ ["--stripe" as string]: m.with_text > 0 ? "var(--accent)" : "var(--warn)" }}>
            <div className="font-semibold text-lg">{m.sahabi ? `حديث ${m.sahabi}` : m.label}</div>
            <div className="text-sm text-[var(--muted)]">{m.label}</div>
            <div className="mt-2 flex gap-2 flex-wrap">
              <span className="chip"><Route />{m.routes} طريقًا</span>
              {m.with_text > 0 ? <span className="chip chip-accent"><FileCheck2 />{m.with_text} لها نص</span>
                : <span className="chip chip-warn"><FileX2 />لا نصوص بعد</span>}
            </div>
            {madars.some((c) => c.parent_id === m.id) && (
              <div className="mt-2 flex flex-wrap gap-1.5 text-sm"><span className="text-[var(--muted)]">مدارات فرعية:</span>
                {madars.filter((c) => c.parent_id === m.id).map((c) => <span key={c.id} className="chip chip-info">{c.label}</span>)}
              </div>
            )}
            {m.verdict && (
              <p className="mt-3 text-sm flex gap-2 items-start bg-[var(--accent-bg)] rounded-lg p-2">
                <Gavel size={15} className="mt-1 text-[var(--accent)] shrink-0" /><span>{m.verdict}</span>
              </p>
            )}
          </Link>
        ))}
      </div>
    </div>
  );
}
