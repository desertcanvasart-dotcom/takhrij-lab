"use client";
import {jumpTo} from "../../Studio";
import { useMemo, useState } from "react";
import {
  tracePeople,
  type LinkRef,
  diff,
  tokenize,
  phraseHits,
  type Mode,
  type Tok,
  type Witness,
} from "@/lib/diff";
import "./matn.css";

const types = {
  matn: "متون المصادر",
  raw: "النص بالإسناد",
  summary: "صياغات الطرق",
};
type View = keyof typeof types;
const modes = {
  exact: "مطابقة حرفية",
  plain: "تجاهل التشكيل والتطويل",
  alef: "تجاهل التشكيل وتوحيد الألف",
};
const colors = {
  same: "مشترك",
  only: "في جانب واحد",
  moved: "تغيّر موضع محتمل",
  replacement: "اختلاف لفظي",
  spelling: "فرق في الرسم أو الضبط",
};
const label = (w: Witness) =>
  [w.slug, w.status, w.label, w.excluded ? "لا يُستشهد به" : ""]
    .filter(Boolean)
    .join(" · ");
function textOf(w: Witness, view: View) {
  return view === "raw" ? w.raw : w.matn;
}
function pool(ws: Witness[], v: View) {
  return ws.filter(
    (w) => w.summary === (v === "summary") && textOf(w, v).trim(),
  );
}
function initial(ws: Witness[], v: View) {
  const first = ws[0];
  if (!first) return [];
  const other =
    ws.find(
      (w) =>
        w.route !== first.route &&
        textOf(first, v) !== textOf(w, v) &&
        w.status !== first.status,
    ) ??
    ws.find(
      (w) => w.route !== first.route && textOf(first, v) !== textOf(w, v),
    ) ??
    ws[1];
  return other ? [first.key, other.key] : [first.key];
}
function Passage({
  tokens,
  needle,
  search,
}: {
  tokens: Tok[];
  needle: Tok[];
  search: (s: string) => void;
}) {
  const hits = phraseHits(tokens, needle);
  return (
    <p className="nass mt-passage">
      {tokens.map((t, i) =>
        t.k === "space" ? (
          t.t
        ) : (
          <button
            key={i}
            type="button"
            tabIndex={-1}
            title={"تتبّع «" + t.t + "»"}
            className={"mt-" + t.k + (hits.has(t) ? " mt-hit" : "")}
            onClick={() => search(t.t)}
          >
            {t.t}
          </button>
        ),
      )}
    </p>
  );
}
export default function Compare({
  ws,
  links,
}: {
  ws: Witness[];
  links: LinkRef[];
}) {
  const counts = {
    matn: pool(ws, "matn").length,
    raw: pool(ws, "raw").length,
    summary: pool(ws, "summary").length,
  };
  const [view, setView] = useState<View>(
    counts.matn ? "matn" : counts.summary ? "summary" : "raw",
  );
  const available = useMemo(() => pool(ws, view), [ws, view]);
  const [keys, choose] = useState(() => initial(available, view));
  const [mode, setMode] = useState<Mode>("plain");
  const [query, search] = useState("");
  const selected = useMemo(
    () => keys.map((k) => available.find((w) => w.key === k)!),
    [available, keys],
  );
  const base = selected[0];
  const comparisons = useMemo(
    () =>
      selected
        .slice(1)
        .map((w) => diff(textOf(selected[0], view), textOf(w, view), mode)),
    [selected, mode, view],
  );
  const needle = tokenize(query, mode);
  const matches = useMemo(() => {
    const q = tokenize(query, mode);
    return q.some((t) => t.key)
      ? available
          .filter((w) => phraseHits(tokenize(textOf(w, view), mode), q).size)
          .sort((a, b) => (a.death ?? Infinity) - (b.death ?? Infinity))
      : [];
  }, [available, query, mode, view]);
  const routes = [...new Set(matches.map((w) => w.route))];
  const people = useMemo(
    () => tracePeople(links, available, matches),
    [links, available, matches],
  );
  if (!base) return <p>لا تتوفر نصوص أو صياغات في هذا المدار بعد.</p>;
  function change(v: View) {
    if (v === view) return;
    const next = pool(ws, v);
    setView(v);
    choose(
      keys.every((k) => next.some((w) => w.key === k)) && keys.length >= 2
        ? keys
        : initial(next, v),
    );
    search("");
  }
  function trace() {
    window.dispatchEvent(
      new CustomEvent("matn:trace", {
        detail: { ids: routes, phrase: query, view: types[view] },
      }),
    );
    jumpTo("tree");
  }
  function save(phrase: boolean) {
    const texts = phrase ? matches : selected;
    const report = phrase
      ? []
      : comparisons.map(
          (res, i) =>
            "فروق النص " +
            (i + 2) +
            " عن المرجع · " +
            (res
              ? res.changes
                  .map((c) => [c.left || "—", c.right || "—"].join(" ⇐ "))
                  .join(" | ") || "لا فرق في الكلمات"
              : "تعذّرت المحاذاة"),
        );
    const body = [
      types[view] + " · " + modes[mode],
      phrase
        ? "تتبّع «" + query + "» · " + routes.length + " من الطرق"
        : "المقارنة بحسب ترتيب النصوص",
      ...report,
      ...texts.map((w, i) =>
        [
          i + 1 + " · " + w.slug,
          textOf(w, view),
          w.omitted && "تنبيه المصدر · " + w.omitted,
        ]
          .filter(Boolean)
          .join("\n"),
      ),
    ].join("\n\n");
    window.dispatchEvent(
      new CustomEvent("matn:save", {
        detail: {
          title: phrase
            ? "تتبّع لفظ · " + query
            : "مقارنة لفظية · " + selected.map((w) => w.slug).join("، "),
          body,
          source: texts.map(label).join("\n"),
        },
      }),
    );
  }
  function pick(w: Witness, index: number) {
    return (
      <div className="mt-pick" key={w.key}>
        <label>
          {index ? "النص " + (index + 1) : "النص المرجعي"}
          <select
            value={w.key}
            onChange={(e) =>
              choose(keys.map((k, i) => (index === i ? e.target.value : k)))
            }
          >
            {available
              .filter((x) => x === w || !keys.includes(x.key))
              .map((x) => (
                <option value={x.key} key={x.key}>
                  {label(x)}
                </option>
              ))}
          </select>
        </label>
        {index > 0 && (
          <div>
            <button
              className="link"
              onClick={() =>
                choose(
                  keys.map((k, i) =>
                    i === 0 ? w.key : i === index ? base.key : k,
                  ),
                )
              }
            >
              جعله مرجعًا
            </button>
            {keys.length > 2 && (
              <button
                className="link"
                onClick={() => choose(keys.filter((k) => k !== w.key))}
              >
                إزالة
              </button>
            )}
          </div>
        )}
      </div>
    );
  }
  function panel(w: Witness, tokens: Tok[]) {
    return (
      <article>
        <a
          className="link"
          href={"#" + w.slug}
          onClick={() => {
            const el = document.getElementById(w.slug);
            if (el instanceof HTMLDetailsElement) el.open = true;
          }}
        >
          {label(w)}
        </a>
        <Passage tokens={tokens} needle={needle} search={search} />
        {w.omitted && <small>تنبيه الشاهد · {w.omitted}</small>}
      </article>
    );
  }
  return (
    <div className="card mt-lab" dir="rtl">
      <div className="mt-bar">
        {(Object.keys(types) as View[]).map((v) => (
          <button
            className="chip"
            disabled={!counts[v]}
            aria-pressed={view === v}
            key={v}
            onClick={() => change(v)}
          >
            {types[v]} · {counts[v]}
          </button>
        ))}
        <select
          value={mode}
          aria-label="طريقة المطابقة"
          onChange={(e) => setMode(e.target.value as Mode)}
        >
          {(Object.keys(modes) as Mode[]).map((m) => (
            <option key={m} value={m}>
              {modes[m]}
            </option>
          ))}
        </select>
      </div>
      {view === "summary" && (
        <p className="mt-warning">
          هذه صياغات مسجّلة للطرق وقد تكون ملخّصات. لا تنسب ألفاظها إلى المصادر
          دون مراجعة الأصل.
        </p>
      )}
      {view === "raw" && (
        <p className="mt-warning">
          تشمل المطابقة الإسناد والمتن معًا، وقد يقع اللفظ في السند.
        </p>
      )}
      <div className="mt-grid">{selected.map(pick)}</div>
      <div className="mt-bar">
        {keys.length < Math.min(4, available.length) && (
          <button
            className="chip"
            onClick={() =>
              choose([
                ...keys,
                available.find((w) => !keys.includes(w.key))!.key,
              ])
            }
          >
            ＋ إضافة نص للمقارنة
          </button>
        )}
        {selected.length > 1 && (
          <button className="btn" onClick={() => save(false)}>
            حفظ المقارنة في الدفتر
          </button>
        )}
      </div>
      <section className="mt-search">
        <div className="mt-bar">
          <b>تتبّع لفظ عبر الطرق</b>
          <input
            type="search"
            value={query}
            maxLength={160}
            aria-label="اللفظ أو العبارة"
            placeholder="انقر كلمة أو اكتب عبارة متصلة"
            onChange={(e) => search(e.target.value)}
          />
          {query && (
            <button className="link" onClick={() => search("")}>
              مسح
            </button>
          )}
        </div>
        {query.trim() && (
          <>
            <div className="mt-bar">
              <span role="status">
                {matches.length} من {available.length} نصًا · {routes.length} من
                الطرق المطابقة
              </span>
              {matches.length > 0 && (
                <>
                  <button className="btn" onClick={trace}>
                    إبراز الطرق في الشجرة
                  </button>
                  <button className="link" onClick={() => save(true)}>
                    حفظ التتبّع
                  </button>
                </>
              )}
            </div>
            {matches.length > 0 && (
              <details open>
                <summary>المواضع المطابقة</summary>
                {view !== "summary" && (
                  <small>
                    مرتّبة حسب وفاة المؤلف حيث عُرفت. لا يؤرّخ ذلك لظهور اللفظ ولا
                    يعيّن من زاده.
                  </small>
                )}
                <div className="mt-results">
                  {matches.map((w) => (
                    <div key={w.key}>
                      <div className="mt-bar">
                        <b>
                          {w.death ? "ت " + w.death + " هـ · " : ""}
                          {label(w)}
                        </b>
                        {!keys.includes(w.key) && (
                          <button
                            className="link"
                            onClick={() => choose([base.key, w.key])}
                          >
                            مقارنة بالمرجع
                          </button>
                        )}
                      </div>
                      <Passage
                        tokens={tokenize(textOf(w, view), mode).map((t) =>
                          t.key ? { ...t, k: "same" } : t,
                        )}
                        needle={needle}
                        search={search}
                      />
                    </div>
                  ))}
                </div>
              </details>
            )}
            {people.length > 0 && (
              <details>
                <summary>الرواة في الطرق المطابقة · {people.length}</summary>
                <small>
                  العدد الأول للطرق التي طابق فيها شاهد واحد على الأقل، والثاني
                  لكل طرق الراوي ذات النص المتاح هنا. الاشتراك لا يثبت نسبة
                  اللفظ إلى الراوي.
                </small>
                <div className="mt-results">
                  {people.map(([id, p]) => (
                    <div key={id}>
                      <a href={"/narrator/" + id} className="link">
                        {p.name}
                      </a>{" "}
                      · {p.matched.size} من {p.routes.size} ·{" "}
                      {[
                        ...new Set(
                          matches
                            .filter((w) => p.matched.has(w.route))
                            .map((w) => w.slug),
                        ),
                      ].join("، ")}
                    </div>
                  ))}
                </div>
              </details>
            )}
            <small>
              يقتصر البحث على النصوص المتاحة في العرض الحالي. غياب المطابقة لا
              يثبت سقوط اللفظ من الرواية.
            </small>
          </>
        )}
      </section>
      <div className="mt-bar">
        {Object.entries(colors).map(([k, t]) => (
          <span key={k} className={"mt-" + k}>
            {t}
          </span>
        ))}
      </div>
      <small>
        تُهمل المسافات وعلامات الترقيم في حساب توافق الكلمات المرتبة. لا يدل
        التوافق على صحة الرواية أو استقلال الطرق.
      </small>
      {selected.length === 1 && (
        <>
          <small>يتوفر نص واحد في هذا العرض.</small>
          {panel(
            base,
            tokenize(textOf(base, view), mode).map((t) =>
              t.key ? { ...t, k: "same" } : t,
            ),
          )}
        </>
      )}
      {comparisons.map((res, i) => {
        const w = selected[i + 1];
        return (
          <section key={w.key} className="mt-pair">
            <div className="mt-bar">
              <b>
                <bdi>{base.slug}</bdi> مع <bdi>{w.slug}</bdi>
              </b>
              {res && (
                <span className="chip chip-accent">
                  توافق الكلمات · {res.similarity}٪
                </span>
              )}
              {w.route !== base.route && !w.excluded && !base.excluded && (
                <button
                  className="link"
                  onClick={() =>
                    window.dispatchEvent(
                      new CustomEvent("ilal:compare", {
                        detail: {
                          codes: [base.slug, w.slug],
                          witnesses: [base.witnessId, w.witnessId],
                        },
                      }),
                    )
                  }
                >
                  تحقيق السندين
                </button>
              )}
            </div>
            {res ? (
              <>
                <div className="mt-grid">
                  {panel(base, res.left)}
                  {panel(w, res.right)}
                </div>
                {res.changes.length ? (
                  <details>
                    <summary>مواضع الاختلاف · {res.changes.length}</summary>
                    <div className="mt-results">
                      {res.changes.map((c, j) => (
                        <div key={j} className="mt-change">
                          <span className={"mt-" + c.kind}>
                            {colors[c.kind as keyof typeof colors]}
                          </span>
                          {[c.left, c.right].map((s, k) => (
                            <button
                              key={k}
                              disabled={!s}
                              onClick={() => search(s)}
                            >
                              {s || "—"}
                            </button>
                          ))}
                        </div>
                      ))}
                    </div>
                  </details>
                ) : (
                  <small>
                    لم يظهر فرق في الكلمات وفق طريقة المطابقة المختارة.
                  </small>
                )}
              </>
            ) : (
              <p>
                تعذّرت المحاذاة لطول النص أو خلوّه من الكلمات. يمكنك استخدام تتبّع
                اللفظ.
              </p>
            )}
          </section>
        );
      })}
    </div>
  );
}
