// واجهة «بسيط» للصفحة الرئيسة وصفحة الحديث: مدخل هادئ، والحديث نفسه في الصدر
import Link from "next/link";
import Resume from "./resume";
import { spaces } from "./spaces";

type Lead = { matn: string; work: string; no: string | null; author: string | null; chosen?: boolean } | null;
const clean = (m: string) => m.replace(/^\s*(?:قال|قالت|أنه|أن)\s*[:：]?\s*/, "").replace(/^[\s«"“]+|[\s»"”]+$/g, "");
const src = (l: NonNullable<Lead>) => [l.work, l.no].filter(Boolean).join(" ");

export function HomeSimple({ items, counts }: {
  items: { id: number; title: string; madars: number; routes: number; with_text: number; critics: number; lead: Lead }[];
  counts: { books: number; narrators: number };
}) {
  const routes = items.reduce((n, i) => n + i.routes, 0);
  return (
    <div className="home">
      <section className="home-hero">
        <h1>من اللفظ إلى طرقه، ومن الطرق إلى الحكم</h1>
        <p>اكتب لفظ حديث، فتجمع لك الأداة طرقه من كتب المكتبة وتعرّف رجاله. الأداة تعرض، والحكم للباحث.</p>
        <form action="/search" className="home-search" role="search">
          <label htmlFor="home-q" className="sr-only">لفظ الحديث</label>
          <input id="home-q" name="q" required placeholder="مثلًا: نهى أن يتوضأ الرجل بفضل طهور المرأة" />
          <button type="submit">ابحث عن الطرق</button>
        </form>
        <p className="home-stats">
          <span><b>{items.length}</b> {items.length === 1 ? "حديث مدروس" : "أحاديث مدروسة"}</span><span aria-hidden="true">·</span>
          <span><b>{routes}</b> طريقًا</span><span aria-hidden="true">·</span>
          <Link href="/library"><b>{counts.books}</b> كتابًا في المكتبة</Link><span aria-hidden="true">·</span>
          <Link href="/rawi"><b>{counts.narrators.toLocaleString("en")}</b> راويًا</Link>
        </p>
        <Resume />
      </section>

      <section aria-label="الأحاديث المدروسة">
        <h2 className="ov-h2">الأحاديث المدروسة</h2>
        <div className="home-cards">
          {items.map((h) => (
            <Link key={h.id} href={`/hadith/${h.id}`} className="home-card">
              <span className="home-title">{h.title}</span>
              {h.lead && <span className="home-matn">«{clean(h.lead.matn)}» <small>{src(h.lead)}</small></span>}
              <span className="home-meta">{h.madars} مدارات · {h.routes} طريقًا · {h.with_text} بنص من مصادرها{h.critics ? ` · ${h.critics} قولًا للأئمة` : ""}</span>
              <span className="home-go">افتح الحديث ←</span>
            </Link>
          ))}
        </div>
      </section>

      <AdvancedTools />

      <nav className="home-more" aria-label="أقسام أخرى">
        <Link href="/rawi">دليل الرواة</Link>
        <Link href="/library">المكتبة</Link>
        <Link href="/settings">المسائل الخلافية</Link>
        <Link href="/critics">موسوعة النقاد</Link>
      </nav>
    </div>
  );
}

export function HadithSimple({ hadith, madars, lead }: {
  hadith: { id: number; title: string };
  madars: { id: number; title: string; intro?: string; parent?: string; parent_id?: number | null; routes: number; with_text: number; verdict?: string | null }[];
  lead: Lead;
}) {
  const top = madars.filter((m) => !m.parent_id);
  const total = madars.reduce((n, m) => n + m.routes, 0);
  return (
    <div className="home">
      <div className="ws-context"><Link href="/">الأحاديث</Link></div>
      <h1 className="hadith-h1">{hadith.title}</h1>
      <p className="ov-stats"><span><b>{top.length}</b> مدارات</span><span aria-hidden="true">·</span><span><b>{total}</b> طريقًا</span>
        <span className="ov-report"><Link href={`/hadith/${hadith.id}/report`}>التقرير العلمي</Link></span></p>
      {lead && (
        <section className="ov-hadith" aria-label="لفظ الحديث">
          <div className="ov-label">{lead.chosen ? "اللفظ الذي اعتمده الباحث" : "من ألفاظه"} · {src(lead)}</div>
          <p className="ov-text">«{clean(lead.matn)}»</p>
        </section>
      )}
      <section aria-label="المدارات">
        <h2 className="ov-h2">مداراته <small>اختر مدارًا لتدرس طرقه</small></h2>
        <div className="home-cards">
          {top.map((m) => (
            <Link key={m.id} href={`/madar/${m.id}`} className="home-card">
              <span className="home-title">{m.title}</span>
              {m.intro && !/^[a-z0-9_-]+$/i.test(m.intro) && <span className="home-intro">{m.intro}</span>}
              {m.verdict
                ? <span className="home-verdict"><b>حكم الباحث:</b> {m.verdict.length > 160 ? m.verdict.slice(0, 160) + "…" : m.verdict}</span>
                : <span className="home-intro">لم يُسجَّل حكم بعد</span>}
              <span className="home-meta">{m.routes} طريقًا{m.with_text ? ` · ${m.with_text} بنص من مصادرها` : " · نصوصها لم تُضف بعد"}
                {madars.some((c) => c.parent_id === m.id) && ` · مدارات فرعية: ${madars.filter((c) => c.parent_id === m.id).map((c) => c.title).join("، ")}`}</span>
              <span className="home-go">ادرس المدار ←</span>
            </Link>
          ))}
        </div>
      </section>
      <AdvancedTools hadith={hadith.id} />
    </div>
  );
}

/** في الوضع المتقدم: مداخل المساحات السبع والأدوات المتقدمة، تحت التصميم نفسه */
export function AdvancedTools({ hadith }: { hadith?: number }) {
  const base = hadith ? `/hadith/${hadith}` : "/";
  const extra: [string, string][] = hadith
    ? [[`/hadith/${hadith}/audit`, "تدقيق الحديث"], [`/hadith/${hadith}/report`, "إعداد التقرير العلمي"], ["/assistant", "المساعد البحثي"], ["/critics", "موسوعة النقاد"], ["/patterns", "الأنماط"]]
    : [["/assistant", "المساعد البحثي"], ["/critics", "موسوعة النقاد"], ["/patterns", "الأنماط"], ["/settings", "المسائل الخلافية"], ["/library", "المكتبة"]];
  return (
    <section className="ws-advanced adv-tools" aria-label="الأدوات المتقدمة">
      <h2 className="ov-h2">الأدوات المتقدمة <small>اختر مساحة ثم أداة، ثم الحديث أو المدار</small></h2>
      <div className="adv-spaces">
        {spaces.slice(1).map((sp) => (
          <Link key={sp.id} href={`${base}?space=${sp.id}`}><b>{sp.label}</b><span>{sp.tools.map(([, n]) => n).slice(0, 4).join(" · ")}</span></Link>
        ))}
      </div>
      <div className="adv-links">{extra.map(([u, l]) => <Link key={u} href={u}>{l} ←</Link>)}</div>
    </section>
  );
}
