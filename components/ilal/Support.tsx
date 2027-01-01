"use client";
import { useEffect, useRef, useState } from "react";
import {
  labels,
  type Match,
  type Reading,
  type Group,
} from "@/lib/corroboration";
import { revise } from "./research";
import type { useBook } from "./Panels";
import type { Route } from "./engine";
type Book = ReturnType<typeof useBook>;
type Result = {
  hits: Match[];
  reading: Reading;
  checked: number;
  excluded: number;
  missing: number;
  next: number | null;
};
const groups = Object.keys(labels) as Group[];
function cite(r: Reading) {
  return (r.id ? "نص رقم " + r.id : "ملخص الطريق") + " · " + r.source;
}
function Pair({
  hit,
  base,
  reading,
  pivot,
  book,
}: {
  hit: Match;
  base: Route;
  reading: Reading;
  pivot: number;
  book: Book;
}) {
  const [reason, write] = useState(""),
    [choice, choose] = useState("للمراجعة"),
    [saved, mark] = useState("");
  const r = hit.path;
  const local = book.study.routes.some((x) => x.id === r.id && !x.excluded);
  const name = base.chain[pivot].name;
  const title = "تخريج · " + base.code + " / " + r.code + " · " + name;
  const url = r.cluster
    ? "/madar/" + r.cluster + "#" + encodeURIComponent(r.code)
    : "/hadith/" + r.hadith;
  const junction = hit.join < 0 ? null : base.chain[hit.join];
  function save() {
    if (!reason.trim()) return;
    const thread = "personal:" + crypto.randomUUID();
    const entry = revise(
      book.entries,
      {
        title,
        body: [
          labels[hit.group],
          hit.reason,
          ...hit.warnings,
          base.code + " · " + reading.text,
          r.code + " · " + hit.reading.text,
          "قرار الباحث · " + choice,
          reason,
        ].join("\n"),
        source: [
          book.study.title + " · " + base.code + " · " + cite(reading),
          r.title + " · " + r.code + " · " + cite(hit.reading) + " · " + url,
        ].join("\n"),
      },
      thread,
      choice,
      reason,
    );
    book.save(entry, local ? [base.id, r.id] : [base.id]);
    mark(thread);
  }
  return (
    <article>
      <div className="il-head">
        <h3>{labels[hit.group]}</h3>
        <a className="link" href={url}>
          {r.title} · <bdi>{r.code}</bdi> ↗
        </a>
      </div>
      <p>{hit.reason}</p>
      {hit.warnings.length > 0 && (
        <ul className="il-hint">
          {hit.warnings.map((s) => (
            <li key={s}>{s}</li>
          ))}
        </ul>
      )}
      <div className="il-pair">
        {[reading, hit.reading].map((t, i) => (
          <div className="support-text" key={i}>
            <b>
              <bdi>{i ? r.code : base.code}</bdi> ·{" "}
              {(i ? r.status : base.status) || "غير محدد"}
            </b>
            <p>
              {(i ? r.chain : base.chain).map((p, k) => (
                <span key={k}>
                  {k > 0 ? " عن " : ""}
                  {p.id === junction?.id ? (
                    <mark>{p.name}</mark>
                  ) : !i && k === pivot ? (
                    <strong>{p.name}</strong>
                  ) : (
                    p.name || "غير معيّن"
                  )}
                </span>
              ))}
            </p>
            <p>{t.text}</p>
            <small>{cite(t)}</small>
          </div>
        ))}
      </div>
      <small>الألفاظ المشتركة بعد التطبيع · {hit.common.join("، ")}</small>
      {local && (
        <button
          onClick={() =>
            window.dispatchEvent(
              new CustomEvent("ilal:compare", {
                detail: {
                  codes: [base.code, r.code],
                  witnesses: [reading.id ?? 0, hit.reading.id ?? 0],
                },
              }),
            )
          }
        >
          فحص الطريقين في الميزان
        </button>
      )}
      <details>
        <summary>تدوين نتيجة الفحص</summary>
        <small>
          يُحفظ القرار مع النصين والإحالات.{" "}
          {local
            ? "تتابع التنبيهات الطريقين."
            : "تقتصر متابعة التغييرات على الطريق داخل هذا المدار."}
        </small>
        <div className="il-row">
          <label>
            رأي الباحث
            <select
              disabled={!!saved}
              value={choice}
              onChange={(e) => choose(e.target.value)}
            >
              <option>للمراجعة</option>
              <option>يصلح للاعتبار</option>
              <option>لا يصلح للاعتبار</option>
              <option>توقّف</option>
            </select>
          </label>
          <label>
            التعليل
            <input
              disabled={!!saved}
              value={reason}
              onChange={(e) => write(e.target.value)}
            />
          </label>
        </div>
        {saved ? (
          <a
            href="#decisions"
            className="link"
            onClick={() => book.showHistory({ thread: saved })}
          >
            عرض القرار في السجل
          </a>
        ) : (
          <button className="il-main" disabled={!reason.trim()} onClick={save}>
            حفظ نتيجة الفحص
          </button>
        )}
        <small role="status">{book.message}</small>
      </details>
    </article>
  );
}
export default function Support({ book }: { book: Book }) {
  const routes = book.study.routes.filter(
    (r) =>
      !r.excluded &&
      r.chain.length >= 2 &&
      (r.matns?.length || r.wording.trim()),
  );
  const [id, select] = useState(0),
    [pivot, setPivot] = useState(0),
    [text, pick] = useState(0);
  const base =
    routes.find((r) => r.id === id) ??
    routes.find((r) => r.matns?.length && !r.naming && r.kind === "مسندة") ??
    routes.find((r) => r.matns?.length) ??
    routes[0];
  const active = base?.matns?.find((x) => x.id === text) ?? base?.matns?.[0];
  const [result, show] = useState<Result>(),
    [message, status] = useState(""),
    [busy, working] = useState(false);
  const [scope, filter] = useState(""),
    [external, limit] = useState(false),
    [pos, move] = useState(0);
  const controller = useRef<AbortController | null>(null);
  useEffect(() => () => controller.current?.abort(), []);
  function clear() {
    controller.current?.abort();
    working(false);
    show(undefined);
    status("");
    filter("");
    limit(false);
    move(0);
  }
  useEffect(() => {
    function receive(e: Event) {
      const route = (e as CustomEvent<number>).detail;
      if (!routes.some((r) => r.id === route)) return;
      clear();
      select(route);
      pick(0);
      setPivot(0);
    }
    window.addEventListener("support:select", receive);
    return () => window.removeEventListener("support:select", receive);
  }, [routes]);
  async function search() {
    clear();
    const request = new AbortController();
    controller.current = request;
    working(true);
    try {
      let cursor = 0,
        combined: Result | undefined;
      do {
        const res = await fetch(
          "/api/support/" +
            base.id +
            "?pivot=" +
            pivot +
            "&text=" +
            (active?.id ?? 0) +
            "&after=" +
            cursor,
          { signal: request.signal, cache: "no-store" },
        );
        if (!res.ok) throw Error();
        const data: Result = await res.json();
        if (request.signal.aborted) return;
        if (!combined) combined = data;
        else {
          combined.hits.push(...data.hits);
          combined.checked += data.checked;
          combined.missing += data.missing;
          combined.excluded += data.excluded;
        }
        if (data.next !== null && !(data.next > cursor)) throw Error();
        cursor = data.next ?? 0;
        status("فُحص من الطرق " + combined.checked);
      } while (cursor);
      combined.hits.sort(
        (a, b) =>
          groups.indexOf(a.group) - groups.indexOf(b.group) ||
          b.score - a.score ||
          a.path.id - b.path.id,
      );
      show(combined);
      status("");
    } catch {
      if (!request.signal.aborted)
        status("لم يكتمل البحث. تحقّق من الاتصال وبيانات السند وأعد المحاولة.");
    } finally {
      if (!request.signal.aborted) working(false);
    }
  }
  const hits =
    result?.hits.filter(
      (x) => !external || x.path.hadith !== book.study.hadith,
    ) ?? [];
  const matches = hits.filter((x) => !scope || x.group === scope);
  const current = matches[pos];
  return (
    <section id="support">
      <div className="il-head">
        <h3>المتابعات والشواهد عبر الأحاديث</h3>
        <span>بحث في الطرق المفهرسة</span>
      </div>
      <small>
        حدّد الراوي الذي تبحث له عن متابع. التامة عن شيخه نفسه، والقاصرة عمّن
        فوقه. اختلاف الصحابي مع تقارب المتن يرشّح شاهدًا يحتاج إلى تحقيق.
      </small>
      {!base ? (
        <p>لا يتوفّر طريق صالح للبحث بسند ونص أو ملخص.</p>
      ) : (
        <>
          <div className="il-row">
            <label>
              الطريق الأصل
              <select
                value={base.id}
                onChange={(e) => {
                  clear();
                  select(Number(e.target.value));
                  pick(0);
                  setPivot(0);
                }}
              >
                {routes.map((r) => (
                  <option key={r.id} value={r.id}>
                    {r.code} · {r.status} · {r.chain.at(-1)?.name}
                  </option>
                ))}
              </select>
            </label>
            <label>
              الراوي محل البحث
              <select
                value={pivot}
                onChange={(e) => {
                  clear();
                  setPivot(Number(e.target.value));
                }}
              >
                {base.chain.slice(0, -1).map((p, i) => (
                  <option key={i} value={i}>
                    {p.name} عن {base.chain[i + 1].name}
                  </option>
                ))}
              </select>
            </label>
            <label>
              النص المعتمد
              <select
                value={active?.id ?? 0}
                onChange={(e) => {
                  clear();
                  pick(Number(e.target.value));
                }}
              >
                {active ? (
                  base.matns?.map((t) => (
                    <option key={t.id} value={t.id}>
                      {t.id} · {t.source}
                    </option>
                  ))
                ) : (
                  <option value={0}>ملخص الطريق فقط</option>
                )}
              </select>
            </label>
          </div>
          <p>{active?.text ?? base.wording}</p>
          <div className="il-head">
            <button className="il-main" disabled={busy} onClick={search}>
              {busy ? "جارٍ الفحص…" : "اكتشاف المتابعات والشواهد"}
            </button>
            <a
              className="link"
              href={
                "/search?q=" +
                encodeURIComponent((active?.text ?? base.wording).slice(0, 300))
              }
            >
              توسيع البحث في مكتبة النصوص ↗
            </a>
          </div>
          <small role="status">{message}</small>
          <details>
            <summary>كيف تُقرأ النتائج؟</summary>
            <p>
              نقارن ألفاظ النصوص بعد حذف التشكيل واستبعاد الكلمات الشائعة. يشترط
              اشتراك ثلاثة ألفاظ مميزة على الأقل ونصف ألفاظ النص الأقصر، أو
              تطابق نصين فيهما لفظان مميزان على الأقل. قد تفوت الشواهد بالمعنى
              وحده.
            </p>
            <p>
              نعرض أفضل تطابق لفظي لكل طريق، ونقارن السند العام بمعرّفات الرواة
              من جهة الصحابي. الأعداد للطرق وليست للأسانيد المستقلة. لا يُحكم
              بالتقوية آليًا.
            </p>
          </details>
          {result && (
            <>
              <small role="status">
                فُحص {result.checked} طريقًا آخر · مستبعد من الاستشهاد{" "}
                {result.excluded} · بلا متن أو ملخص {result.missing}
              </small>
              <label>
                <input
                  type="checkbox"
                  checked={external}
                  onChange={(e) => {
                    limit(e.target.checked);
                    filter("");
                    move(0);
                  }}
                />
                أحاديث أخرى فقط
              </label>
              <div className="il-groups">
                {["", ...groups].map((g) => (
                  <button
                    key={g}
                    aria-pressed={scope === g}
                    className={scope === g ? "il-main" : ""}
                    onClick={() => {
                      filter(g);
                      move(0);
                    }}
                  >
                    {g ? labels[g as Group] : "الكل"} ·{" "}
                    {g ? hits.filter((x) => x.group === g).length : hits.length}
                  </button>
                ))}
              </div>
              {current ? (
                <>
                  <label>
                    نتائج الفحص
                    <select
                      value={pos}
                      onChange={(e) => move(Number(e.target.value))}
                    >
                      {matches.map((x, i) => (
                        <option key={x.path.id} value={i}>
                          {x.path.code} · {labels[x.group]} · {x.path.title}
                        </option>
                      ))}
                    </select>
                  </label>
                  <Pair
                    key={current.path.id}
                    book={book}
                    base={base}
                    reading={result.reading}
                    pivot={pivot}
                    hit={current}
                  />
                </>
              ) : (
                <p>
                  لم تظهر نتائج بهذه الشروط. جرّب نصًا آخر أو وسّع البحث في
                  المكتبة.
                </p>
              )}
            </>
          )}
        </>
      )}
    </section>
  );
}
