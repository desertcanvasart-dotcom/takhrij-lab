import Link from "next/link";
import { ListTree, GitFork, Route, FileCheck2, ChevronLeft } from "lucide-react";
import { getHadiths } from "@/lib/queries";
import { PageTitle } from "./ui";

export const dynamic = "force-dynamic";

export default async function Home() {
  const hadiths = await getHadiths();
  return (
    <div>
      <PageTitle icon={ListTree} title="الأحاديث" sub="كل حديث: طرقه مرتبة بحسب المدار، ونصوص المصادر، وأقوال الأئمة، وحكم الباحث." />
      <div className="grid gap-4">
        {hadiths.map((h) => (
          <Link key={h.id} href={`/hadith/${h.id}`} className="card block">
            <div className="flex items-center gap-2">
              <div className="nass font-bold text-xl flex-1">{h.title}</div>
              <ChevronLeft className="text-[var(--muted)]" size={18} />
            </div>
            <div className="mt-3 flex gap-2 flex-wrap">
              <span className="chip chip-info"><GitFork />{h.madars} مدارات</span>
              <span className="chip"><Route />{h.routes} طريقًا</span>
              <span className="chip chip-accent"><FileCheck2 />{h.with_text} طريقًا لها نص من مصدرها</span>
            </div>
          </Link>
        ))}
      </div>
    </div>
  );
}
