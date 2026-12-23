import Link from "next/link";
import { searchRoutes, type Hit } from "@/lib/search";

export const dynamic = "force-dynamic";

const STAGE: Record<number, string> = { 1: "chip chip-accent", 2: "chip", 3: "chip chip-warn" };

function Chain({ chain }: { chain: Hit["chain"] }) {
  return (
    <span className="nass text-[0.98rem]">
      {chain.map((l, i) => (
        <span key={i}>
          {i > 0 && <span className="phrase"> {l.phrase && l.phrase !== "—" ? l.phrase : "←"} </span>}
          {l.name === "ح" ? <span className="chip">تحويل</span> : <span className="font-semibold">{l.name}</span>}
        </span>
      ))}
    </span>
  );
}

export default async function SearchPage({ searchParams }: { searchParams: Promise<{ q?: string }> }) {
  const { q = "" } = await searchParams;
  const res = q.trim() ? await searchRoutes(q) : null;
  const byBook = new Map<number, Hit[]>();
  for (const h of res?.hits ?? []) byBook.set(h.book_id, [...(byBook.get(h.book_id) ?? []), h]);

  return (
    <div>
      <h1 className="text-2xl font-bold">البحث عن طرق حديث</h1>
      <p className="text-sm text-[var(--muted)] mt-1">
        اكتب متن الحديث أو أهم ألفاظه. تبحث الأداة في <Link href="/library" className="link">الكتب المحمّلة</Link> فقط،
        وتذكر مع كل نتيجة سبب ظهورها. النتائج اقتراحات، والباحث يقبلها أو يردّها.
      </p>
      <form className="card mt-4 flex gap-3 items-start" action="/search">
        <textarea name="q" defaultValue={q} rows={2} required
          className="nass flex-1 border border-[var(--line)] rounded-md p-2 focus:outline-[var(--accent)]"
          placeholder="مثال: نهى أن يتوضأ الرجل بفضل وضوء المرأة" />
        <button className="bg-[var(--accent)] text-white rounded-md px-5 py-2">ابحث</button>
      </form>

      {res && (
        <>
          <div className="mt-4 text-sm flex flex-wrap gap-2 items-center">
            <span className="text-[var(--muted)]">كلمات البحث ووزنها:</span>
            {res.seedW.map((w) => <span key={w} className="chip">{w} · {res.idf[w].toFixed(1)}</span>)}
          </div>
          {res.names.length > 0 && (
            <div className="mt-2 text-sm flex flex-wrap gap-2 items-center">
              <span className="text-[var(--muted)]">رواة أعلى الإسناد الذين وُسِّع بهم البحث:</span>
              {res.names.map((n) => <span key={n} className="chip">{n}</span>)}
            </div>
          )}
          <p className="mt-3 text-sm">
            <b>{res.hits.length}</b> موضعًا في <b>{byBook.size}</b> كتب.
            {res.hits.length === 0 && " جرّب لفظًا آخر للحديث، أو كلمات أقل."}
            {res.hits.length > 0 && <span className="text-[var(--muted)]"> إن فاتك طريق تعرفه فجرّب لفظًا آخر من ألفاظ الحديث؛ فالبحث يتأثر باللفظ.</span>}
          </p>

          {[...byBook.entries()].map(([bid, hs]) => (
            <section key={bid}>
              <h2 className="sec">{hs[0].book} <span className="text-sm font-normal text-[var(--muted)]">— {hs[0].author}</span></h2>
              <div className="grid gap-3">
                {hs.map((h) => (
                  <div key={h.id} className="card">
                    <div className="flex flex-wrap gap-2 items-center text-sm">
                      <Link href={`/corpus/${h.record_id}`} className="link font-semibold">رقم {h.hadith_no}</Link>
                      {h.page && <span className="text-[var(--muted)]">{h.volume ? `${h.volume}/` : ""}{h.page}</span>}
                      {h.sseq > 0 && <span className="chip">إسناد {h.sseq + 1} في الرقم</span>}
                      <span className={STAGE[h.stage]}>{h.why}</span>
                      <span className="ms-auto text-xs text-[var(--muted)]">تشابه المتن {Math.round(h.coverage * 100)}٪</span>
                    </div>
                    <div className="mt-2"><Chain chain={h.chain || []} /></div>
                    {h.matn && <p className="nass mt-1 text-[var(--muted)]">{h.matn.length > 220 ? h.matn.slice(0, 220) + "…" : h.matn}</p>}
                  </div>
                ))}
              </div>
            </section>
          ))}
        </>
      )}
    </div>
  );
}
