import Link from "next/link";
import { UsersRound, Search } from "lucide-react";
import { findRawi } from "@/lib/search";
import { PageTitle, gradeChip } from "../ui";

export const dynamic = "force-dynamic";

export default async function RawiSearch({ searchParams }: { searchParams: Promise<{ q?: string }> }) {
  const { q = "" } = await searchParams;
  const rows = q.trim() ? await findRawi(q) : [];
  return (
    <div>
      <PageTitle icon={UsersRound} tone="info" title="الرواة"
        sub="تراجم تهذيب الكمال للمزي مع حكم ابن حجر في التقريب: الأسماء والكنى، والشيوخ والتلاميذ، وأقوال النقاد." />
      <form className="card flex gap-3" action="/rawi">
        <input name="q" defaultValue={q} className="field flex-1 px-3 py-2 text-lg" placeholder="اسم أو كنية أو نسبة: أبو حاجب، سليمان التيمي، الطيالسي…" />
        <button className="btn"><Search size={17} />ابحث</button>
      </form>
      {q && (
        <table className="tbl card mt-4">
          <thead><tr><th>الراوي</th><th>حكم التقريب</th><th>الطبقة</th><th>رموز</th></tr></thead>
          <tbody>
            {rows.map((r) => (
              <tr key={r.id as number}>
                <td><Link href={`/rawi/${r.id}`} className="link font-semibold">{r.nasab}</Link>
                  <span className="text-sm text-[var(--muted)]"> {(r.nisbas as string[] | null)?.slice(0, 2).join(" ")} {(r.kunyas as string[] | null)?.[0] ?? ""}</span></td>
                <td>{r.grade ? <span className={gradeChip(r.grade as string)}>{r.grade}</span> : <span className="text-[var(--muted)]">—</span>}</td>
                <td className="text-sm">{r.tabaqa ?? "—"}</td>
                <td className="text-sm text-[var(--muted)]">{r.codes}</td>
              </tr>
            ))}
            {!rows.length && <tr><td colSpan={4} className="text-[var(--muted)]">لا نتائج. التراجم هنا لرجال الكتب الستة فقط (تهذيب الكمال).</td></tr>}
          </tbody>
        </table>
      )}
    </div>
  );
}
