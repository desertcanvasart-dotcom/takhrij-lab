import Link from "next/link";
import { notFound } from "next/navigation";
import { UserRound, Quote, Tags, Link2, Route } from "lucide-react";
import { getNarrator } from "@/lib/queries";
import { PageTitle, Section } from "../../ui";

export const dynamic = "force-dynamic";

export default async function NarratorPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const d = await getNarrator(Number(id));
  if (!d) notFound();
  const { n, names, statements, mentions, appears, pairs } = d;
  return (
    <div>
      <PageTitle icon={UserRound} tone="info" title={n.display_name} sub={<>{n.full_name}{n.notes && <div className="mt-1 text-[var(--ink)]">{n.notes}</div>}</>} />

      <Section icon={Quote} tone="rose" title="أقوال النقاد فيه" count={statements.length} />
      {statements.length === 0 ? <p className="text-[var(--muted)]">لا أقوال مسجلة بعد.</p> : (
        <table className="tbl card"><tbody>
          {statements.map((s, i) => (
            <tr key={i}><td className="w-40 font-semibold text-[var(--rose)]">{s.critic}{s.is_researcher && <span className="chip ms-2">اجتهاد باحث</span>}</td>
              <td><span className="nass">{s.text_verbatim}</span>{s.via && <div className="text-xs text-[var(--muted)]">نقلًا عن: {s.via}</div>}
                {s.reason && <div className="text-xs text-[var(--muted)]">{s.reason}</div>}</td>
              <td className="text-xs text-[var(--muted)] w-40">{s.work ? `${s.work} ${s.hadith_no ?? s.page ?? ""}` : "بلا موضع بعد"}</td></tr>
          ))}
        </tbody></table>)}

      <Section icon={Tags} tone="warn" title="كيف ورد اسمه في المصادر" />
      <div className="flex flex-wrap gap-2">
        {[...new Set(mentions.map((m) => m.mention_text as string))].map((m) => <span key={m} className="chip">{m}</span>)}
        {names.map((x, i) => <span key={"n" + i} className="chip chip-accent">{x.form}</span>)}
      </div>

      <Section icon={Link2} tone="info" title="الصلات" count={pairs.length} />
      {pairs.length === 0 ? <p className="text-[var(--muted)]">لم تُبحث بعد.</p> : (
        <table className="tbl card"><tbody>
          {pairs.map((p, i) => <tr key={i}><td>{p.student} ← {p.teacher}</td><td><span className="chip chip-accent">السماع: {p.hearing}</span></td><td className="text-sm">{p.evidence}</td></tr>)}
        </tbody></table>)}

      <Section icon={Route} title="ورد في الطرق" count={appears.length} />
      <div className="flex flex-wrap gap-2">
        {appears.map((a, i) => <Link key={i} href={`/madar/${a.cluster_id}#${a.slug}`} className="chip chip-accent hover:underline">{a.slug}</Link>)}
      </div>
    </div>
  );
}
