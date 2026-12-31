"use client";
import { useEffect, useMemo, useState } from "react";
import type { useBook } from "./Panels";
import { changes, kinds, snapshot } from "./dependencies";
import {
  parseWatch,
  threadOf,
  versionId,
  currentDecisions,
  readBook,
  type Watch,
} from "./research";
type Book = ReturnType<typeof useBook>;
type Delta = ReturnType<typeof changes>[number];
type Row = {
  id: number;
  slug: string;
  cluster_id: number;
  label: string;
  hadith: number;
  title: string;
  judgments?: { id: number; target: string; body: string; status: string }[];
};
const levels = ["", "منخفضة", "متوسطة", "عالية"];
function Evidence({ list }: { list: Delta[] }) {
  return (
    <div className="impact-list">
      {list.map((d) => (
        <article key={d.key}>
          <b>
            {kinds[d.kind] ?? d.kind} · {d.action}
          </b>{" "}
          <small>
            {d.direct ? "ارتباط مباشر" : "أثر محتمل"} · أولوية{" "}
            {levels[d.priority]} · <bdi>{d.key.split(":").slice(1, 2)}</bdi>
          </small>
          <div className="il-pair">
            <div>السابق · {d.old ?? "غير موجود"}</div>
            <div>الحالي · {d.current ?? "غير موجود"}</div>
          </div>
          {d.old && d.old === d.current && (
            <small>تغيّرت تفاصيل السجل مع بقاء الملخص الظاهر. راجع الأصل.</small>
          )}
        </article>
      ))}
    </div>
  );
}
function Across({ book }: { book: Book }) {
  const people = [
    ...new Map(
      book.study.routes.flatMap((r) => r.chain).map((p) => [p.id, p]),
    ).values(),
  ];
  const [id, choose] = useState(""),
    [rows, set] = useState<Row[]>([]),
    [status, msg] = useState(""),
    [saved, show] = useState<{ cid: string; title: string }[]>([]);
  async function run() {
    msg("جارٍ البحث…");
    set([]);
    show([]);
    try {
      const res = await fetch("/api/impact/" + id);
      if (!res.ok) throw Error();
      const result: Row[] = await res.json();
      if (!Array.isArray(result)) throw Error();
      set(result);
      msg(
        result.length
          ? new Set(result.map((r) => r.hadith)).size +
              " حديث · " +
              result.length +
              " طريق"
          : "لا توجد طرق مطابقة",
      );
    } catch {
      msg("تعذّر تحميل الطرق. أعد المحاولة.");
      return;
    }
    const matches = [];
    try {
      for (const key of Object.keys(localStorage).filter((k) =>
        /^takhrij:madar:[1-9]\d*$/.test(k),
      )) {
        const entries = readBook(localStorage.getItem(key)!, key);
        for (const e of currentDecisions(entries))
          if (e.revision?.watch?.facts.some((f) => f[0] === "person:" + id))
            matches.push({ cid: key.split(":")[2], title: e.title });
      }
      show(matches);
    } catch {
      msg("تعذّر فحص بعض الدفاتر المحلية.");
    }
  }
  return (
    <details>
      <summary>أثر الراوي في جميع الأحاديث</summary>
      <small>
        تعرض النتائج مواضع الراوي بالمعرّف وأحكام الطرق والمدارات المرتبطة بها.
        وجوده في السند لا يثبت اعتماد الحكم عليه.
      </small>
      <div className="il-row">
        <label>
          الراوي
          <select
            disabled={status === "جارٍ البحث…"}
            value={id}
            onChange={(e) => {
              choose(e.target.value);
              set([]);
              show([]);
              msg("");
            }}
          >
            <option value="">اختر راويًا</option>
            {people.map((p) => (
              <option key={p.id} value={p.id}>
                {p.name} · {p.id}
              </option>
            ))}
          </select>
        </label>
        <button disabled={!id || status === "جارٍ البحث…"} onClick={run}>
          تتبّع الراوي
        </button>
      </div>
      <small role="status">{status}</small>
      <div className="impact-list">
        {rows.map((r) => (
          <article key={r.id}>
            <a
              className="link"
              href={
                r.cluster_id
                  ? "/madar/" + r.cluster_id + "#" + encodeURIComponent(r.slug)
                  : "/hadith/" + r.hadith
              }
            >
              {r.title} · {r.label} · <bdi>{r.slug}</bdi>
            </a>
            {r.judgments?.map((j) => (
              <div key={j.id}>
                {j.target} · {j.id} · {j.status} · {j.body}
              </div>
            ))}
          </article>
        ))}
      </div>
      {saved.length > 0 && (
        <>
          <b>قرارات في دفاتر هذا الجهاز تشمل الراوي ضمن نطاقها</b>
          {saved.map((x, i) => (
            <div key={i}>
              <a className="link" href={"/madar/" + x.cid + "#impact"}>
                {x.title} · مدار {x.cid}
              </a>
            </div>
          ))}
        </>
      )}
    </details>
  );
}
export default function Impact({ book }: { book: Book }) {
  const key = "takhrij:impact:" + book.study.id;
  const baseline = useMemo(
    () =>
      snapshot(
        book.items.filter(
          (x) =>
            !x.fact[0].startsWith("critic:private-") &&
            !x.fact[0].startsWith("place:"),
        ),
        [],
        "",
        [],
      ),
    [book.items],
  );
  const [prior, setPrior] = useState<{ at: string; watch: Watch }>(),
    [error, warn] = useState(false);
  function update() {
    try {
      const value = { at: new Date().toISOString(), watch: baseline };
      localStorage.setItem(key, JSON.stringify(value));
      setPrior(value);
      warn(false);
    } catch {
      warn(true);
    }
  }
  useEffect(() => {
    try {
      const raw = localStorage.getItem(key);
      if (!raw) update();
      else {
        const v = JSON.parse(raw);
        setPrior({ at: String(v.at), watch: parseWatch(v.watch) });
      }
    } catch {
      warn(true);
    }
  }, [key]);
  const global = prior ? changes(prior.watch, baseline) : [];
  const [scope, filter] = useState("all"),
    [fact, pick] = useState("");
  const reports = book.reports
    .map((r) => ({ ...r, priority: r.deltas[0]?.priority ?? 0 }))
    .sort((a, b) => b.priority - a.priority);
  const open = reports.filter(
    (x) => x.priority || x.watch?.stage === "checking",
  );
  const facts = new Map(
    [
      ...book.items.map((x) => x.fact),
      ...reports.flatMap((x) => x.watch?.facts ?? []),
    ].map((f) => [f[0], f[2]]),
  );
  const visible = reports.filter(
    (r) =>
      (!fact ||
        r.watch?.facts.some((f) => f[0] === fact) ||
        r.deltas.some((x) => x.key === fact)) &&
      (scope === "all" ||
        (scope === "open" && (r.priority || r.watch?.stage === "checking")) ||
        (scope === "old" && !r.watch) ||
        String(r.priority) === scope),
  );
  return (
    <section id="impact">
      <div className="il-head">
        <h3>مركز التنبيهات العلمية</h3>
        <span aria-live="polite">
          {open.length} للمراجعة · {global.length} تغييرات بالمدار
        </span>
      </div>
      <small>
        تُفحص الأدلة عند تحميل المدار وعند تحديث الدفتر. الأولوية لترتيب العمل
        فقط، ولا يتغيّر الحكم تلقائيًا.
      </small>
      <details open={global.length > 0}>
        <summary>
          تغييرات بيانات المدار على هذا الجهاز ({global.length})
        </summary>
        {prior && (
          <small>
            منذ {prior.at.slice(0, 10)} · المقارنة محلية ولا تشمل ملاحظات
            الدفتر.
          </small>
        )}
        {error && <p>تعذّر حفظ المقارنة المحلية أو قراءتها.</p>}
        <Evidence list={global} />
        {global.length > 0 && (
          <details>
            <summary>أحكام مسجلة ضمن نطاق التغييرات</summary>
            {(book.study.judgments ?? [])
              .filter((j) =>
                global.some((d) => {
                  const routes = book.items.find(
                    (i) => i.fact[0] === d.key,
                  )?.routes;
                  return (
                    j.target !== "طريق" ||
                    !routes?.length ||
                    routes.includes(j.subject)
                  );
                }),
              )
              .map((j) => (
                <p key={j.id}>
                  {j.target} · {j.subject} · {j.author} · {j.body}
                </p>
              ))}
            <a className="link" href="#decisions">
              افتح السجل للمراجعة
            </a>
          </details>
        )}
        {(global.length > 0 || error) && (
          <button onClick={update}>بدء مقارنة محلية من الآن</button>
        )}
      </details>
      <Across book={book} />
      <details open={open.length > 0}>
        <summary>ارتباط الأدلة بقرارات الدفتر ({reports.length})</summary>
        <small>
          الارتباط المباشر يشمل الطريق المحدد والحكم أو القرار المرتبط صراحةً.
          أما بقية القرائن في النطاق فتحتاج إلى فحص الباحث.
        </small>
        <div className="il-row">
          <label>
            حالة القرار
            <select value={scope} onChange={(e) => filter(e.target.value)}>
              <option value="all">كل القرارات</option>
              <option value="open">بحاجة إلى مراجعة</option>
              <option value="old">بلا مقارنة سابقة</option>
              {levels.slice(1).map((v, i) => (
                <option key={i} value={i + 1}>
                  أولوية {v}
                </option>
              ))}
            </select>
          </label>
          <label>
            الدليل ضمن نطاق القرار
            <select value={fact} onChange={(e) => pick(e.target.value)}>
              <option value="">جميع الأدلة</option>
              {[...facts].map(([k, label]) => (
                <option key={k} value={k}>
                  {kinds[k.split(":")[0]]} · {label}
                </option>
              ))}
            </select>
          </label>
        </div>
        {!visible.length && (
          <p>
            لا توجد قرارات مطابقة.{" "}
            <a className="link" href="#decisions">
              افتح سجل القرارات
            </a>
          </p>
        )}
        {visible.map(({ entry, watch, deltas, priority }) => {
          const t = threadOf(entry),
            conflict =
              reports.filter((r) => threadOf(r.entry) === t).length > 1;
          const checking = watch?.stage === "checking";
          const status = !watch
            ? "بلا مقارنة سابقة"
            : checking
              ? "قيد التحقيق"
              : priority
                ? "بحاجة إلى إعادة النظر"
                : watch.stage === "confirmed"
                  ? "أُعيد اعتماد الحكم"
                  : watch.stage === "changed"
                    ? "عُدّل القرار"
                    : entry.review?.state === "deferred"
                      ? "مؤجلة"
                      : "لا تغيّر مرصود";
          return (
            <article key={versionId(entry)}>
              <div className="il-head">
                <b>{entry.title}</b>
                <span>
                  {status}
                  {priority ? " · " + levels[priority] : ""}
                </span>
              </div>
              <small>
                {entry.revision?.outcome} ·{" "}
                {watch?.routes.length
                  ? watch.routes
                      .map(
                        (id) =>
                          book.study.routes.find((r) => r.id === id)?.code ??
                          id,
                      )
                      .join("، ")
                  : "المدار كاملًا"}
              </small>
              {watch?.pin && (
                <p>
                  الدليل المباشر ·{" "}
                  {watch.facts.find((f) => f[0] === watch.pin)?.[2] ??
                    "لم يعد ظاهرًا"}
                </p>
              )}
              {watch?.link && (
                <p>
                  يستند إلى{" "}
                  {watch.facts.find(
                    (f) => f[0] === "decision:" + watch.link,
                  )?.[2] ?? "قرار مرتبط"}
                </p>
              )}
              <Evidence list={deltas} />
              <a
                href="#decisions"
                className="link"
                onClick={() => book.showHistory({ thread: t })}
              >
                مقارنة القرار وتعديله
              </a>
              {entry.review && (
                <a className="link" href="#investigation">
                  {" "}
                  · مراجعة المسألة في لوحة التحقيق
                </a>
              )}
              {t.startsWith("balance:") && (
                <a className="link" href="#balance">
                  {" "}
                  · فتح الميزان
                </a>
              )}
              {conflict ? (
                <p>احسم المراجعات المتوازية في السجل أولًا.</p>
              ) : (
                (!watch || priority > 0 || checking) && (
                  <form
                    onSubmit={(e) => {
                      e.preventDefault();
                      const reason = String(
                        new FormData(e.currentTarget).get("reason") ?? "",
                      ).trim();
                      if (!reason) return book.notify("اكتب سبب الإجراء");
                      const action = (
                        (e.nativeEvent as SubmitEvent)
                          .submitter as HTMLButtonElement
                      )?.value;
                      if (
                        action === "baseline" ||
                        action === "checking" ||
                        action === "confirmed"
                      )
                        book.reassess(entry, reason, action);
                    }}
                  >
                    {!watch && (
                      <small>
                        لا يمكن استنتاج التغييرات السابقة. تبدأ المتابعة
                        بالبيانات الحالية.
                      </small>
                    )}
                    <label>
                      سبب الإجراء وإحالته
                      <input name="reason" required />
                    </label>
                    {!watch ? (
                      <button value="baseline">بدء المتابعة</button>
                    ) : (
                      <>
                        {!checking && (
                          <button value="checking">فتح التحقيق</button>
                        )}
                        {entry.review && (
                          <small>
                            اعتماد هذه النسخة يخص المسألة بأدلتها الأصلية فقط.
                            راجع أي مسألة جديدة في لوحة التحقيق.
                          </small>
                        )}
                        <button value="confirmed">إعادة اعتماد القرار</button>
                      </>
                    )}
                  </form>
                )
              )}
            </article>
          );
        })}
        <small role="status">{book.message}</small>
      </details>
    </section>
  );
}
