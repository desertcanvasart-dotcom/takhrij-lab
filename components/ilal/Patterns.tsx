"use client";
import { useMemo, useState } from "react";
import type { loadPatterns } from "@/lib/patternData";
import {
  detect,
  families,
  filterPatterns,
  join,
  normalize,
  type Family,
  type Occurrence,
  type Pattern,
} from "@/lib/patterns";
import { currentDecisions, threadOf } from "./research";
import { reportEntries } from "./sync";
import { download } from "./Panels";
type Data = Awaited<ReturnType<typeof loadPatterns>>;
const cautions: Record<Family, string> = {
  divergence:
    "تظهر النسبتان في الصلة نفسها داخل مدار واحد على الأقل. راجع المتن والمجلس قبل افتراض التعارض.",
  narrator: "الاشتراك في راوٍ لا يثبت اتحاد الرواية أو اتصال السند.",
  link: "التتابع في السند الأساسي لا يثبت السماع بذاته.",
  segment: "تطابق المعرّفات المرتّبة لا يعني استقلال المخارج.",
  wording:
    "عبارة من أربع كلمات متجاورة بعد التطبيع. راجع النفي والاستثناء وسياق المتن كاملًا قبل الجمع.",
  critic:
    "المسألة فهرس لفظي في كلام منسوب إلى الناقد. عند غياب معرّفه يُجمع الاسم كما سُجّل. افحص النفي وحكاية قول الغير.",
  clue: "اتحد نوع القرينة وقد تختلف دلالتها وجهة ترجيحها.",
  judgment:
    "تطابق نص الحكم بعد التطبيع ضمن نوع الهدف نفسه. راجع التعليل وحال كل طريق.",
  decision: "تكرار صيغة القرار داخل دفاترك لا يعني اتفاق العلل أو صحة النتيجة.",
};
function Evidence({ p, titles }: { p: Pattern; titles: Map<number, string> }) {
  const [limit, show] = useState(6);
  const [study, selectStudy] = useState(0),
    [side, selectSide] = useState("");
  const refs = p.refs;
  const visible = refs.filter(
    (r) => (!study || r.hadith === study) && (!side || side === r.status),
  );

  const counts = new Map<number, number>();
  for (const r of refs) counts.set(r.hadith, (counts.get(r.hadith) || 0) + 1);
  const status = (s: string) => refs.filter((r) => r.status === s).length;
  function exportReport() {
    const text = [
      "مختبر التخريج · الأنماط الحديثية ٤٫٤",
      families[p.family],
      p.label,
      cautions[p.family],
      "أحاديث " + p.hadiths.length + " · سجلات متميزة " + p.count,
      "تكرار السجلات لا يثبت استقلالها.",
      ...refs.map((r, i) =>
        [
          "[" +
            (i + 1) +
            "] " +
            join(
              titles.get(r.hadith),
              "حديث " + r.hadith,
              r.cluster && "مدار " + r.cluster,
              r.title,
            ),
          r.body,
          r.source,
          r.href,
        ].join("\n"),
      ),
    ].join("\n\n");
    download("pattern-" + p.family + ".txt", text);
  }
  return (
    <div>
      <p className="pt-note">{cautions[p.family]}</p>
      {!!p.chains && (
        <p>
          أسانيد متميّزة بالمعرّفات · {p.chains}{" "}
          {status("مرفوع") + status("موقوف") > 0 && (
            <>
              {" "}
              · مرفوع {status("مرفوع")} · موقوف {status("موقوف")}
            </>
          )}
        </p>
      )}
      <div className="pt-studies">
        {[...counts].map(([id, n]) => (
          <a key={id} className="link" href={"/hadith/" + id}>
            {titles.get(id)} · {n} ↗
          </a>
        ))}
      </div>
      {(counts.size > 1 || (status("موقوف") > 0 && status("مرفوع") > 0)) && (
        <div className="il-row">
          {counts.size > 1 && (
            <label>
              شواهد الحديث
              <select
                value={study}
                onChange={(e) => selectStudy(Number(e.target.value))}
              >
                <option value={0}>الجميع</option>
                {[...counts].map(([id, n]) => (
                  <option key={id} value={id}>
                    {titles.get(id)} · {n}
                  </option>
                ))}
              </select>
            </label>
          )}
          {status("موقوف") > 0 && status("مرفوع") > 0 && (
            <label>
              النسبة
              <select value={side} onChange={(e) => selectSide(e.target.value)}>
                <option value="">جميع النسب</option>
                <option>مرفوع</option>
                <option>موقوف</option>
              </select>
            </label>
          )}
          <small>الشواهد المعروضة بالمرشّحات · {visible.length}</small>
        </div>
      )}
      {visible.slice(0, limit).map((r, i) => (
        <article key={r.hadith + "/" + r.id}>
          <div className="il-head">
            <b>
              [{i + 1}] {r.title}
            </b>
            <a className="link" href={r.href} target="_blank" rel="noopener">
              فتح السجل ↗
            </a>
          </div>
          <small>
            {join(
              titles.get(r.hadith),
              "حديث " + r.hadith,
              r.cluster && "مدار " + r.cluster,
            )}
          </small>
          <p className="nass">{r.body}</p>
          <small>{r.source}</small>
        </article>
      ))}
      {visible.length > limit && (
        <button onClick={() => show(limit + 12)}>عرض المزيد من الشواهد</button>
      )}
      <button onClick={exportReport}>تصدير النمط وجميع شواهده</button>
    </div>
  );
}
export default function Patterns({
  data,
  initial,
}: {
  data: Data;
  initial: number;
}) {
  const [scope, range] = useState("all"),
    [family, choose] = useState(""),
    [focus, pick] = useState(initial),
    [query, search] = useState(""),
    [minimum, threshold] = useState(2),
    [limit, more] = useState(12);
  const [privateRows, personal] = useState<Pattern[]>([]),
    [message, notify] = useState(""),
    [busy, loading] = useState(false),
    [open, expand] = useState("");
  const { coverage: c, studies, clusters } = data;
  const titles = useMemo(
    () => new Map(studies.map((h) => [h.id, h.title])),
    [studies],
  );
  const rows = useMemo(
    () => [
      ...data.patterns.map((p) => ({
        ...p,
        refs: p.refs.map((i) => data.refs[i]),
      })),
      ...privateRows,
    ],
    [data, privateRows],
  );
  const filtered = useMemo(
    () => filterPatterns(rows, "", scope, minimum, query, focus),
    [rows, scope, minimum, query, focus],
  );
  const result = filtered.filter((p) => !family || p.family === family);
  const cross = rows.filter((r) => r.hadiths.length > 1).length;
  const reset = () => {
    range("all");
    choose("");
    pick(0);
    search("");
    threshold(2);
    more(12);
    expand("");
  };
  async function review() {
    loading(true);
    notify("جارٍ قراءة القرارات…");
    const events: Occurrence[] = [];
    let offline = 0,
      skipped = 0,
      conflicts = 0;
    try {
      for (const cluster of clusters) {
        try {
          const book = await reportEntries(cluster.id);
          if (book.offline) offline++;
          const heads = currentDecisions(book.entries).filter(
            (e) => e.revision,
          );
          const threads = heads.map(threadOf);
          for (const e of heads) {
            const thread = threadOf(e);
            if (threads.indexOf(thread) !== threads.lastIndexOf(thread)) {
              conflicts++;
              continue;
            }
            const revision = e.revision!;
            const category = thread.split(":")[0];
            const value = normalize(revision.outcome);
            if (!value) continue;
            events.push({
              family: "decision",
              key: category + "/" + value,
              label: revision.outcome,
              ref: {
                id: revision.id,
                hadith: cluster.hadith,
                cluster: cluster.id,
                title: e.title,
                body: join(revision.outcome, revision.reason),
                source: e.source,
                href: "/madar/" + cluster.id + "#decisions",
              },
            });
          }
        } catch {
          skipped++;
        }
      }
      const patterns = detect(events);
      personal(patterns);
      reset();
      if (patterns.length) choose("decision");
      notify(
        join(
          "قرارات حالية " + events.length,
          "أنماط " + patterns.length,
          offline && "نسخ محلية دون مزامنة " + offline,
          skipped && "دفاتر تعذرت قراءتها " + skipped,
          conflicts && "مراجعات متوازية مستبعدة " + conflicts,
        ),
      );
    } finally {
      loading(false);
    }
  }
  return (
    <section dir="rtl" className="ilal28 pt44">
      <div className="pt-stats">
        {[
          [studies.length, "حديثًا مفهرسًا"],
          [c.routes, "طريقًا مسجّلًا"],
          [c.texts, "نصًا كاملًا"],
          [cross, "أنماط بين أحاديث مختلفة"],
        ].map(([n, l]) => (
          <div key={l}>
            <b>{n}</b>
            {l}
          </div>
        ))}
      </div>
      {studies.length < 2 && (
        <aside className="pt-note">
          لا تتوفر حاليًا أحاديث متعددة للمقارنة. تقتصر النتائج على التكرار داخل
          البحث المفهرس.
        </aside>
      )}
      <details>
        <summary>كيف حُسبت الأنماط؟</summary>
        <p>
          يلزم سجلان متميزان على الأقل. يقيس الانتشار عدد الأحاديث المختلفة، لا
          عدد الطرق أو الكتب. قد تتشارك السجلات إسنادًا أو مصدرًا. هذه قرائن للفحص
          ولا تصدر حكمًا على راوٍ أو حديث.
        </p>
        <p>
          استُبعد من تحليل الطرق {c.excluded} مما لا يُستشهد به. لم يدخل{" "}
          {c.incomplete} طريقًا غير مسند أو غير منتظم في عدّ السلاسل. تُفحص نصوص
          المتون الكاملة ذات الصلة بالسند الأساسي، ويُجمع تكرار الشاهد بمعرّفه.
        </p>
        {c.skipped.length > 0 && (
          <div className="pt-studies">
            {c.skipped.map((r) => (
              <a className="link" key={r.id} href={r.href}>
                {r.label} ↗
              </a>
            ))}
          </div>
        )}
        <p>
          يشمل فهرس النقاد {c.statements} نقلًا منسوبًا مرتبطًا مباشرة بحديث أو
          مخرج أو طريق أو لفظة. يؤخذ أحدث حكم لكل باحث وموضوع في الحديث والمخرج
          والطريق. تُفحص أنواع القرائن المحددة دون فئة «أخرى».
        </p>
      </details>
      <div className="pt-controls">
        <div className="il-row">
          <label>
            محور البحث
            <select
              value={focus}
              onChange={(e) => pick(Number(e.target.value))}
            >
              <option value={0}>كل الأحاديث</option>
              {studies.map((h) => (
                <option key={h.id} value={h.id}>
                  {h.title}
                </option>
              ))}
            </select>
          </label>
          <label>
            الانتشار
            <select value={scope} onChange={(e) => range(e.target.value)}>
              <option value="all">كل الأنماط</option>
              <option value="cross">بين أحاديث مختلفة</option>
              <option value="clusters">بين مدارات مختلفة</option>
              <option value="local">داخل حديث واحد فقط</option>
            </select>
          </label>
          <label>
            الحد الأدنى للسجلات
            <select
              value={minimum}
              onChange={(e) => threshold(Number(e.target.value))}
            >
              {[2, 3, 5, 10, 20].map((n) => (
                <option key={n}>{n}</option>
              ))}
            </select>
          </label>
        </div>
        {!!focus && (
          <small>
            تظهر الأنماط التي تشمل الحديث المختار مع شواهدها في بقية الأبحاث.
          </small>
        )}
        <label>
          البحث في الأنماط والشواهد
          <input
            type="search"
            value={query}
            onChange={(e) => search(e.target.value)}
            placeholder="راوٍ، رمز طريق، عبارة من المتن، مصدر…"
          />
        </label>
      </div>
      <div className="pt-tabs">
        <button className={!family ? "il-main" : ""} onClick={() => choose("")}>
          الكل · {filtered.length}
        </button>
        {Object.entries(families).map(([k, label]) =>
          k === "decision" && !privateRows.length ? null : (
            <button
              key={k}
              aria-pressed={family === k}
              className={family === k ? "il-main" : ""}
              onClick={() => {
                choose(k);
                more(12);
              }}
            >
              {label} · {filtered.filter((p) => p.family === k).length}
            </button>
          ),
        )}
      </div>
      <details>
        <summary>قرارات دفتر الباحث الخاصة</summary>
        <small>
          قراءة اختيارية للقرارات الحالية في دفاترك المحلية والمتزامنة عبر
          المدارات. تبقى المقارنة في هذا المتصفح دون تعديل الدفاتر. لا تدخل
          الملاحظات الحرة والمراجعات السابقة في العدّ.
        </small>
        <button disabled={busy} onClick={review}>
          فحص قراراتي
        </button>
        <button
          disabled={busy}
          onClick={() => {
            personal([]);
            notify("");
            choose("");
            expand("");
          }}
        >
          إخفاء ومسح النتائج الخاصة
        </button>
        <small role="status">{message}</small>
      </details>
      <div className="il-head">
        <h3 aria-live="polite">{result.length} نمطًا مطابقًا</h3>
        <button onClick={reset}>مسح المرشحات</button>
      </div>
      {!result.length && (
        <p>لم يتكرر ما يطابق المرشحات في السجلات المتاحة. جرّب توسيع النطاق.</p>
      )}
      {result.slice(0, limit).map((p) => (
        <div className="pt-card" key={p.key}>
          <button
            className="pt-title"
            aria-expanded={open === p.key}
            onClick={() => expand(open === p.key ? "" : p.key)}
          >
            <small>
              {families[p.family]} ·{" "}
              {p.hadiths.length > 1 ? "عابر للأحاديث" : "داخل حديث واحد"}
            </small>
            <b>{p.label}</b>
            <span>
              {p.count} سجلات · {p.clusters.length} مدارات · {p.hadiths.length}{" "}
              أحاديث {open === p.key ? "−" : "+"}
            </span>
          </button>
          {open === p.key && <Evidence p={p} titles={titles} />}
        </div>
      ))}
      {result.length > limit && (
        <button onClick={() => more(limit + 12)}>عرض المزيد من الأنماط</button>
      )}
    </section>
  );
}
