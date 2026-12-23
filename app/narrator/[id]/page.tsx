import Link from "next/link";
import { notFound } from "next/navigation";
import { getNarrator } from "@/lib/queries";

export const dynamic = "force-dynamic";

export default async function NarratorPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const d = await getNarrator(Number(id));
  if (!d) notFound();
  const { n, names, statements, mentions, appears, pairs } = d;
  return (
    <div>
      <h1 className="text-2xl font-bold">{n.display_name}</h1>
      {n.full_name && <p className="text-[var(--muted)]">{n.full_name}</p>}
      {n.notes && <p className="text-sm mt-1">{n.notes}</p>}

      <h2 className="sec">أقوال النقاد فيه</h2>
      {statements.length === 0 ? <p className="text-[var(--muted)]">لا أقوال مسجلة بعد.</p> : (
        <table className="grid card"><tbody>
          {statements.map((s, i) => (
            <tr key={i}><td className="w-40 font-semibold">{s.critic}{s.is_researcher && <span className="chip ms-2">اجتهاد باحث</span>}</td>
              <td><span className="nass">{s.text_verbatim}</span>{s.via && <div className="text-xs text-[var(--muted)]">نقلًا عن: {s.via}</div>}
                {s.reason && <div className="text-xs text-[var(--muted)]">{s.reason}</div>}</td>
              <td className="text-xs text-[var(--muted)] w-40">{s.work ? `${s.work} ${s.hadith_no ?? s.page ?? ""}` : "بلا موضع بعد"}</td></tr>
          ))}
        </tbody></table>)}

      <h2 className="sec">كيف ورد اسمه في المصادر</h2>
      <div className="flex flex-wrap gap-2">
        {[...new Set(mentions.map((m) => m.mention_text as string))].map((m) => <span key={m} className="chip">{m}</span>)}
        {names.map((x, i) => <span key={"n" + i} className="chip chip-accent">{x.form}</span>)}
      </div>

      <h2 className="sec">الصلات</h2>
      {pairs.length === 0 ? <p className="text-[var(--muted)]">لم تُبحث بعد.</p> : (
        <table className="grid card"><tbody>
          {pairs.map((p, i) => <tr key={i}><td>{p.student} ← {p.teacher}</td><td><span className="chip chip-accent">السماع: {p.hearing}</span></td><td className="text-sm">{p.evidence}</td></tr>)}
        </tbody></table>)}

      <h2 className="sec">ورد في الطرق</h2>
      <div className="flex flex-wrap gap-2">
        {appears.map((a, i) => <Link key={i} href={`/madar/${a.cluster_id}#${a.slug}`} className="chip">{a.slug}</Link>)}
      </div>
    </div>
  );
}
