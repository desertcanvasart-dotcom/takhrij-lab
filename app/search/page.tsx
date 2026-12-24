import Link from "next/link";
import { Search, FileText, GitBranch, Layers, Library, Lightbulb, BookMarked, ExternalLink } from "lucide-react";
import { searchRoutes, type Hit } from "@/lib/search";
import { identifyChain } from "@/lib/rijal";
import { PageTitle, Section, Stat, gradeChip } from "../ui";

export const dynamic = "force-dynamic";

const STAGE: Record<number, { cls: string; color: string; Icon: typeof FileText }> = {
  1: { cls: "chip chip-accent", color: "var(--accent)", Icon: FileText },
  2: { cls: "chip chip-info", color: "var(--info)", Icon: GitBranch },
  3: { cls: "chip chip-warn", color: "var(--warn)", Icon: Layers },
};

type Ident = Awaited<ReturnType<typeof identifyChain>>;

function Chain({ chain, ident }: { chain: Hit["chain"]; ident?: Ident }) {
  return (
    <span className="nass text-[0.98rem] leading-[2.4]">
      {chain.map((l, i) => {
        const id = ident?.[i];
        return (
          <span key={i}>
            {i > 0 && <span className="phrase"> {l.phrase && l.phrase !== "—" ? l.phrase : "←"} </span>}
            {l.name === "ح" ? <span className="chip">تحويل</span>
              : id && id.confirmed ? (
                <Link href={`/rawi/${id.id}`} className="font-semibold hover:text-[var(--accent)] border-b border-dotted border-[var(--muted)]"
                  title={`${id.label}${id.grade ? " — " + id.grade : ""}${id.evidence.length ? "\n" + id.evidence.join("\n") : ""}${id.alternatives ? `\n(${id.alternatives} مرشح آخر)` : ""}`}>
                  {l.name}
                  {id.grade && <sup className={gradeChip(id.grade) + " ms-1 !text-[0.65rem] !px-1.5 !py-0"}>{id.grade.split(" ")[0]}</sup>}
                </Link>)
              : <span className="font-semibold">{l.name}</span>}
          </span>
        );
      })}
    </span>
  );
}

export default async function SearchPage({ searchParams }: { searchParams: Promise<{ q?: string }> }) {
  const { q = "" } = await searchParams;
  const res = q.trim() ? await searchRoutes(q) : null;
  const idents = new Map<number, Ident>();
  if (res) {
    try { for (const h of res.hits) idents.set(h.id, await identifyChain(h.chain || [])); } catch { /* قاعدة الرواة غير محمّلة */ }
  }
  const byBook = new Map<number, Hit[]>();
  for (const h of res?.hits ?? []) byBook.set(h.book_id, [...(byBook.get(h.book_id) ?? []), h]);

  return (
    <div>
      <PageTitle icon={Search} title="البحث عن طرق حديث" sub={<>
        اكتب متن الحديث أو أهم ألفاظه. تبحث الأداة في <Link href="/library" className="link">الكتب المحمّلة</Link> فقط،
        وتذكر مع كل نتيجة سبب ظهورها. النتائج اقتراحات، والباحث يقبلها أو يردّها.</>} />
      <form className="card flex gap-3 items-stretch" action="/search" style={{ background: "linear-gradient(to left, var(--accent-bg), #fff 60%)" }}>
        <textarea name="q" defaultValue={q} rows={2} required
          className="nass field flex-1 p-3 text-lg"
          placeholder="مثال: نهى أن يتوضأ الرجل بفضل وضوء المرأة" />
        <button className="btn self-start"><Search size={17} />ابحث</button>
      </form>
      {!res && (
        <div className="mt-4 grid gap-3 md:grid-cols-3 text-sm">
          {[1, 2, 3].map((k) => {
            const { Icon, color } = STAGE[k];
            const [t, d] = k === 1 ? ["تشابه المتن", "الكلمات المميزة في المتن، موزونة بندرتها في الكتب كلها."]
              : k === 2 ? ["التوسيع بالإسناد", "مواضع فيها راوٍ من أعلى أسانيد ما وُجد، حيث يكون المدار."]
              : ["الجوار في الباب", "ما يلي المواضع المعثور عليها في الكتاب نفسه."];
            return <div key={k} className="card card-stripe" style={{ ["--stripe" as string]: color }}>
              <div className="font-semibold flex items-center gap-2" style={{ color }}><Icon size={16} />{t}</div>
              <div className="text-[var(--muted)] mt-1">{d}</div>
            </div>;
          })}
        </div>
      )}

      {res && (
        <>
          <div className="mt-5 grid gap-3 grid-cols-2 md:grid-cols-4">
            <Stat icon={BookMarked} value={res.hits.length} label="موضعًا" />
            <Stat icon={Library} tone="warn" value={byBook.size} label="كتب" />
            <Stat icon={FileText} tone="accent" value={res.hits.filter((h) => h.stage === 1).length} label="بتشابه المتن" />
            <Stat icon={GitBranch} tone="info" value={res.hits.filter((h) => h.stage > 1).length} label="بالإسناد والجوار" />
          </div>
          <div className="mt-4 text-sm flex flex-wrap gap-2 items-center">
            <span className="text-[var(--muted)]">كلمات البحث ووزنها:</span>
            {res.seedW.map((w) => <span key={w} className="chip">{w} · {res.idf[w].toFixed(1)}</span>)}
          </div>
          {res.names.length > 0 && (
            <div className="mt-2 text-sm flex flex-wrap gap-2 items-center">
              <span className="text-[var(--muted)]">رواة أعلى الإسناد الذين وُسِّع بهم البحث:</span>
              {res.names.map((n) => <span key={n} className="chip chip-info">{n}</span>)}
              <span className="text-xs text-[var(--muted)]">· الاسم المنقّط يفتح ترجمة الراوي كما عرّفته الأداة، والشارة حكم التقريب</span>
            </div>
          )}
          {res.aliases.length > 0 && (
            <div className="mt-2 text-sm flex flex-wrap gap-2 items-center">
              <span className="text-[var(--muted)]">أسماء أخرى للرواة أنفسهم من قاعدة الرواة:</span>
              {res.aliases.slice(0, 12).map((n) => <span key={n} className="chip chip-warn">{n.split(" (")[0]}</span>)}
              {res.aliases.length > 12 && <span className="chip">+{res.aliases.length - 12}</span>}
            </div>
          )}
          <p className="mt-3 text-sm flex items-center gap-2 text-[var(--muted)]">
            <Lightbulb size={15} className="text-[var(--warn)]" />
            {res.hits.length === 0 ? "لم يُعثر على شيء. جرّب لفظًا آخر للحديث، أو كلمات أقل."
              : "إن فاتك طريق تعرفه فجرّب لفظًا آخر من ألفاظ الحديث؛ فالبحث يتأثر باللفظ."}
          </p>

          {[...byBook.entries()].map(([bid, hs]) => (
            <section key={bid}>
              <Section icon={Library} tone="warn" title={hs[0].book} count={hs.length}>
                <span className="text-xs font-normal text-[var(--muted)] truncate max-w-md">{hs[0].author}</span>
              </Section>
              <div className="grid gap-3">
                {hs.map((h) => (
                  <div key={h.id} className="card card-stripe" style={{ ["--stripe" as string]: STAGE[h.stage].color }}>
                    <div className="flex flex-wrap gap-2 items-center text-sm">
                      <Link href={`/corpus/${h.record_id}`} className="link font-semibold inline-flex items-center gap-1">رقم {h.hadith_no}<ExternalLink size={12} /></Link>
                      {h.page && <span className="text-[var(--muted)]">{h.volume ? `${h.volume}/` : ""}{h.page}</span>}
                      {h.sseq > 0 && <span className="chip">إسناد {h.sseq + 1} في الرقم</span>}
                      {(() => { const { cls, Icon } = STAGE[h.stage]; return <span className={cls}><Icon />{h.why}</span>; })()}
                      <span className="ms-auto flex items-center gap-2 text-xs text-[var(--muted)]">
                        تشابه المتن
                        <span className="w-20 h-1.5 rounded-full bg-[var(--line)] overflow-hidden inline-block">
                          <span className="block h-full rounded-full" style={{ width: `${Math.round(h.coverage * 100)}%`, background: STAGE[h.stage].color }} />
                        </span>
                        {Math.round(h.coverage * 100)}٪
                      </span>
                    </div>
                    <div className="mt-2"><Chain chain={h.chain || []} ident={idents.get(h.id)} /></div>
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
