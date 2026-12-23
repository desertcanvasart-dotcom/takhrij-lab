import Link from "next/link";
import { getHadiths } from "@/lib/queries";

export const dynamic = "force-dynamic";

export default async function Home() {
  const hadiths = await getHadiths();
  return (
    <div>
      <h1 className="text-2xl font-bold mb-2">الأحاديث</h1>
      <p className="text-[var(--muted)] mb-6">كل حديث: طرقه مرتبة بحسب المدار، ونصوص المصادر، وأقوال الأئمة، وحكم الباحث.</p>
      <div className="grid gap-4">
        {hadiths.map((h) => (
          <Link key={h.id} href={`/hadith/${h.id}`} className="card hover:border-[var(--accent)] block">
            <div className="font-semibold text-lg">{h.title}</div>
            <div className="mt-2 flex gap-2 flex-wrap">
              <span className="chip">{h.madars} مدارات</span>
              <span className="chip">{h.routes} طريقًا</span>
              <span className="chip chip-accent">{h.with_text} طريقًا لها نص من مصدرها</span>
            </div>
          </Link>
        ))}
      </div>
    </div>
  );
}
