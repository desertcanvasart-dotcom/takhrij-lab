import Link from "next/link";
import { notFound } from "next/navigation";
import { UserRound, ArrowDownToLine, ArrowUpFromLine, Quote, Tags, ArrowRight, BookMarked } from "lucide-react";
import { getRawi } from "@/lib/search";
import { PageTitle, Section, gradeChip } from "../../ui";

export const dynamic = "force-dynamic";

function NameList({ items }: { items: { name_norm: string; linked_id: number | null; grade: string | null }[] }) {
  return (
    <div className="card flex flex-wrap gap-2">
      {items.map((l, i) => l.linked_id
        ? <Link key={i} href={`/rawi/${l.linked_id}`} className={gradeChip(l.grade) + " hover:underline"}>{l.name_norm}</Link>
        : <span key={i} className="chip">{l.name_norm}</span>)}
      {!items.length && <span className="text-[var(--muted)] text-sm">لا شيء في التهذيب.</span>}
    </div>
  );
}

export default async function RawiPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const d = await getRawi(Number(id));
  if (!d) notFound();
  const { r, links, notes, forms } = d;
  const sh = links.filter((l) => l.role === "شيخ") as unknown as { name_norm: string; linked_id: number | null; grade: string | null }[];
  const tl = links.filter((l) => l.role === "تلميذ") as unknown as { name_norm: string; linked_id: number | null; grade: string | null }[];
  return (
    <div>
      <Link href="/rawi" className="text-sm text-[var(--muted)] inline-flex items-center gap-1"><ArrowRight size={14} />الرواة</Link>
      <div className="mt-2">
        <PageTitle icon={UserRound} tone="info" title={r.heading} sub={<span className="flex flex-wrap gap-2 items-center">
          {r.grade && <span className={gradeChip(r.grade)}>{r.grade}</span>}
          {r.tabaqa && <span className="chip">الطبقة {r.tabaqa}</span>}
          {r.death && <span className="chip">{r.death}</span>}
          {r.codes && <span className="chip chip-warn">{r.codes}</span>}
          <span className="text-xs">تهذيب الكمال {r.tk_no}{r.taqrib_no ? ` · التقريب ${r.taqrib_no}` : ""}</span>
        </span>} />
      </div>
      {r.taqrib_text && (
        <div className="card card-stripe" style={{ ["--stripe" as string]: "var(--accent)" }}>
          <div className="text-xs text-[var(--muted)] mb-1 inline-flex items-center gap-1"><BookMarked size={12} />تقريب التهذيب</div>
          <p className="nass">{r.taqrib_text}</p>
        </div>
      )}
      <Section icon={ArrowUpFromLine} tone="info" title="شيوخه (روى عن)" count={sh.length} />
      <NameList items={sh} />
      <Section icon={ArrowDownToLine} tone="info" title="تلاميذه (روى عنه)" count={tl.length} />
      <NameList items={tl} />
      <Section icon={Quote} tone="rose" title="ما في ترجمته من أقوال" count={notes.length} />
      <div className="grid gap-2">
        {notes.map((n, i) => <div key={i} className="card nass card-stripe" style={{ ["--stripe" as string]: "var(--rose)" }}>{n.text as string}</div>)}
      </div>
      <Section icon={Tags} tone="warn" title="صور اسمه التي تبحث بها الأداة" count={forms.length} />
      <div className="card flex flex-wrap gap-2">
        {forms.map((f, i) => <span key={i} className={String(f.kind).startsWith("إحالة") ? "chip chip-warn" : "chip"} title={f.kind as string}>{f.form as string}</span>)}
      </div>
      <p className="text-xs text-[var(--muted)] mt-6">المصدر: تهذيب الكمال للمزي (تحقيق بشار عواد، الرسالة) وتقريب التهذيب (تحقيق عوامة)، من OpenITI. الربط بين الكتابين والأسماء آلي للمراجعة.</p>
    </div>
  );
}
