import Link from "next/link";
import { notFound } from "next/navigation";
import { getHadith } from "@/lib/queries";

export const dynamic = "force-dynamic";

export default async function HadithPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const data = await getHadith(Number(id));
  if (!data) notFound();
  const { hadith, madars } = data;
  return (
    <div>
      <Link href="/" className="text-sm text-[var(--muted)]">← الأحاديث</Link>
      <h1 className="text-2xl font-bold mt-1 mb-6">{hadith.title}</h1>
      <h2 className="sec">المدارات</h2>
      <div className="grid gap-4 md:grid-cols-2">
        {madars.map((m) => (
          <Link key={m.id} href={`/madar/${m.id}`} className="card hover:border-[var(--accent)] block">
            <div className="font-semibold">{m.sahabi ? `حديث ${m.sahabi}` : m.label}</div>
            <div className="text-sm text-[var(--muted)]">{m.label}</div>
            <div className="mt-2 flex gap-2 flex-wrap">
              <span className="chip">{m.routes} طريقًا</span>
              {m.with_text > 0 ? <span className="chip chip-accent">{m.with_text} لها نص</span> : <span className="chip chip-warn">لا نصوص بعد</span>}
            </div>
            {m.verdict && <p className="mt-3 text-sm"><span className="text-[var(--muted)]">حكم الباحث: </span>{m.verdict}</p>}
          </Link>
        ))}
      </div>
    </div>
  );
}
