"use client";
import { useMemo, useState, useEffect } from "react";
import {
  assess,
  branches,
  hubs,
  locate,
  scan,
  variants,
  type Study,
  type Route,
  type Checks,
  type Evidence,
} from "./engine";
import {
  Notebook,
  Connections,
  Critics,
  useBook,
  download,
  type Save,
} from "./Panels";
import { relevant, evidenceLabel, type Context } from "./research";
import Dashboard from "./Dashboard";
import "./ilal.css";

type Pick = { study: Study; context: Context };
const empty: Checks = {
  incompatible: false,
  equal: false,
  stronger: false,
  grade: "",
  verified: false,
};
const checks = [
  ["verified", "راجعت الأصول وهوية الرواة"],
  ["incompatible", "تعذّر الجمع بعد فحص السياق"],
  ["equal", "تكافأت الأوجه وتعذّر الترجيح"],
] as const;
function citations(r: Route) {
  return r.sources.join("، ") || "مصدر غير موثّق";
}
function Review({
  study,
  a,
  b,
  title,
  detail,
  record,
  context,
}: {
  record: Save;
  context: Context;
  study: Study;
  a: Route;
  b: Route;
  title: string;
  detail: string;
}) {
  const [c, set] = useState(empty),
    [strong, prefer] = useState(""),
    [note, write] = useState(""),
    [source, cite] = useState(""),
    [decision, choose] = useState("توقف");
  const [selected, select] = useState<number[]>([]);
  const evidence = study.evidence.filter(
    (e) => relevant(e, a) || relevant(e, b),
  );
  const policy = context.policies.find((p) => p.key === "shadh_munkar");
  const policyText = policy?.value || "لم يُعتمد اصطلاح";

  const clue =
    strong &&
    c.grade &&
    c.verified &&
    c.incompatible &&
    !c.equal &&
    policyText !== "متغايران"
      ? "راجع اصطلاح الشاذ والمنكر · " + policyText
      : assess({ ...c, stronger: !!strong });
  const blocked =
    (c.equal && !!strong) ||
    !note.trim() ||
    !source.trim() ||
    (decision === "ترجيح" && (!strong || c.equal || !c.verified)) ||
    (decision === "جمع" && c.incompatible);
  function save(toBook = false) {
    if (blocked) return;
    const report = [
      "مختبر التخريج · دراسة العلل",
      study.title,
      "المدار رقم " + study.id,
      title,
      detail,
      locate(a, b),
      ...[a, b].map((r) =>
        [
          r.code,
          r.status,
          r.kind,
          r.chain.map((n) => n.name).join(" عن "),
          r.wording,
          r.chain
            .filter((n) => n.grade)
            .map((n) => n.name + " · " + n.grade)
            .join("، "),
          citations(r),
        ].join(" · "),
      ),
      "القرائن المختارة",
      ...selected.map((i) =>
        [
          evidenceLabel(evidence[i], study),
          evidence[i].body,
          evidence[i].source,
        ].join(" · "),
      ),
      ...checks.filter(([k]) => c[k]).map(([, text]) => text),
      strong ? "الأرجح عند الباحث · " + strong : "",
      c.grade ? "حال المخالف · " + c.grade : "",
      "تنبيه للفحص · " + clue,
      "قرار الباحث · " + decision,
      note,
      source,
      window.location.href.split("#")[0],
      policyText,
    ]
      .filter(Boolean)
      .join("\n\n");
    if (toBook)
      record({
        title,
        body: report,
        source: [
          a.code,
          citations(a),
          b.code,
          citations(b),
          ...selected.map((i) => evidence[i].source),
        ].join(" · "),
      });
    else
      download("ilal-" + study.id + "-" + a.id + "-" + b.id + ".txt", report);
  }
  return (
    <details className="il-review">
      <summary>
        الموازنة والترجيح · {evidence.length} من الأقوال والقرائن المتاحة
      </summary>
      <p>اختر ما ينطبق على هذه المقارنة. تشمل القائمة قرائن عامة للمدار.</p>
      <div className="il-scroll">
        {evidence.map((e, i) => (
          <label key={i}>
            <input
              type="checkbox"
              checked={selected.includes(i)}
              onChange={(t) =>
                select(
                  t.target.checked
                    ? [...selected, i]
                    : selected.filter((n) => n !== i),
                )
              }
            />
            <span>
              <b>{evidenceLabel(e, study)}</b> · {e.body}
              <small>{e.source}</small>
            </span>
          </label>
        ))}
      </div>
      <div className="il-row">
        {checks.map(([key, text]) => (
          <label key={key}>
            <input
              type="checkbox"
              checked={c[key]}
              onChange={(t) => set({ ...c, [key]: t.target.checked })}
            />
            {text}
          </label>
        ))}
      </div>
      <div className="il-row">
        <label>
          الأحفظ أو الأثبت في هذا الوجه
          <select
            value={strong}
            onChange={(t) => {
              prefer(t.target.value);
              set({ ...c, grade: "" });
            }}
          >
            <option value="">لم يتعيّن</option>
            {[a, b].map((r) => (
              <option key={r.id}>{r.code}</option>
            ))}
          </select>
        </label>
        <label>
          حال المخالف
          <select
            disabled={!strong}
            value={c.grade}
            onChange={(t) => set({ ...c, grade: t.target.value })}
          >
            <option value="">غير محرّر</option>
            <option>مقبول</option>
            <option>ضعيف</option>
          </select>
        </label>
        <label>
          قرار الباحث
          <select value={decision} onChange={(t) => choose(t.target.value)}>
            <option>توقف</option>
            <option>جمع</option>
            <option>ترجيح</option>
            <option>مزيد من البحث</option>
          </select>
        </label>
      </div>
      <p className="il-hint" role="status">
        {clue}
      </p>
      <label>
        مستند الموازنة
        <input
          value={source}
          onChange={(t) => cite(t.target.value)}
          placeholder="الكتاب والموضع، أو دليل ضبط الراوي في شيخه"
        />
      </label>
      <label>
        تعليل القرار
        <textarea
          rows={3}
          value={note}
          onChange={(t) => write(t.target.value)}
          placeholder="وازن الحفظ وطول الملازمة وزمن السماع، وبيّن وجه الإجابة عن المخالف وموضع الوهم إن ثبت."
        />
      </label>
      <button className="il-main" disabled={blocked} onClick={() => save(true)}>
        حفظ في دفتر الباحث
      </button>
      <button disabled={blocked} onClick={() => save()}>
        تنزيل البحث بإحالاته
      </button>
      <small>
        {blocked
          ? "أكمل المستند والتعليل. للترجيح عيّن الوجه الأقوى وراجع الأصول، وللجمع راجع قيد التعذّر."
          : "تُنزل نسخة نصية على جهازك دون تغيير حكم الباحث في الموقع."}{" "}
        احفظ قبل تغيير المقارنة.
      </small>
    </details>
  );
}
export default function Ilal({ study: base, context }: Pick) {
  const book = useBook(base);
  const study = useMemo(() => {
    const notes: Evidence[] = book.entries.flatMap(
      ({ body, source, opinion: o }) =>
        o
          ? [{ ...o, body, source, label: o.critic, scope: "دفتر الباحث" }]
          : [],
    );
    return { ...base, evidence: [...base.evidence, ...notes] };
  }, [base, book.entries]);
  useEffect(() => {
    const record = (event: Event) => {
      book.save((event as CustomEvent).detail);
      const notebook = document.getElementById("ilal-notes");
      if (notebook instanceof HTMLDetailsElement) {
        notebook.open = true;
        notebook.scrollIntoView({ block: "start" });
      }
    };
    window.addEventListener("matn:save", record);
    return () => window.removeEventListener("matn:save", record);
  }, [book]);
  useEffect(() => {
    const compare = (event: Event) => {
      const codes = (event as CustomEvent<string[]>).detail;
      const chosen = codes.map((code) =>
        study.routes.find((r) => r.code === code && !r.excluded),
      );
      if (
        chosen.length !== 2 ||
        !chosen[0] ||
        !chosen[1] ||
        chosen[0] === chosen[1]
      )
        return;
      filter(0);
      pick(-1);
      first(chosen[0].id);
      second(chosen[1].id);
      document
        .getElementById("investigate-pair")
        ?.scrollIntoView({ block: "start" });
    };
    window.addEventListener("ilal:compare", compare);
    return () => window.removeEventListener("ilal:compare", compare);
  }, [study]);
  const [pivot, filter] = useState(0),
    [topic, pick] = useState(0),
    [left, first] = useState(0),
    [right, second] = useState(0);
  const all = useMemo(() => study.routes.filter((r) => !r.excluded), [study]);
  const options = useMemo(() => hubs(all), [all]);
  const rs = useMemo(
    () => (pivot ? branches(all, pivot).flatMap((g) => g.routes) : all),
    [all, pivot],
  );
  const findings = useMemo(() => scan(study, rs), [study, rs]);
  const f = findings[topic];
  const a = rs.find((r) => r.id === left) ?? f?.groups[0].routes[0] ?? rs[0];
  const b =
    rs.find((r) => r.id === right && r !== a) ??
    f?.groups.find((g) => !g.routes.includes(a))?.routes[0] ??
    rs.find((r) => r !== a);
  const label = (r: Route) =>
    f?.groups.find((g) => g.routes.includes(r))?.label ??
    (f ? "غير مفحوص في هذا الموضع" : r.status);
  const title = f?.title ?? "مقارنة حرّة";
  function change(i: number) {
    pick(i);
    first(0);
    second(0);
  }
  function card(r: Route, other: Route, isLeft: boolean) {
    return (
      <article>
        <div className="il-head">
          <select
            aria-label={isLeft ? "الطريق الأول" : "الطريق الثاني"}
            value={r.id}
            onChange={(e) => {
              if (isLeft) {
                first(+e.target.value);
                second(other.id);
              } else {
                second(+e.target.value);
                first(other.id);
              }
            }}
          >
            {rs
              .filter((v) => v.id !== other.id)
              .map((v) => (
                <option key={v.id} value={v.id}>
                  {v.code} · {v.status} · {v.sources[0] || v.kind}
                </option>
              ))}
          </select>
          <a className="link" href={"#" + r.code}>
            الأصل
          </a>
        </div>
        <h3>{label(r)}</h3>
        {r.chain.some((p) => p.grade) && (
          <details>
            <summary>ألفاظ التقريب في رجال الطريق</summary>
            {r.chain
              .filter((p) => p.grade)
              .map((p, i) => (
                <div key={i}>
                  {p.rid ? (
                    <a className="link" href={"/rawi/" + p.rid}>
                      {p.name}
                    </a>
                  ) : (
                    p.name
                  )}{" "}
                  · {p.grade}
                </div>
              ))}
          </details>
        )}
        <small>
          {r.kind} · {r.text ? "له نص" : "راجع توافر النص"}
        </small>
        <div>
          {r.chain.map((p, i) => (
            <span key={i}>
              {i > 0 ? " عن " : ""}
              <span
                className={
                  other.chain.some((v) => v.id === p.id) ? "" : "il-diff"
                }
              >
                {p.name}
              </span>
            </span>
          ))}
        </div>
        {r.wording && <p className="nass">{r.wording}</p>}
        <small>{citations(r)}</small>
        {r.note && (
          <details>
            <summary>ملاحظة الطريق</summary>
            {r.note}
          </details>
        )}
      </article>
    );
  }
  const pair = [a, b].filter((r): r is Route => !!r);
  const props = { study, context, book, pair };
  const pairKey = pair.map((r) => r.id).join("/") + "-" + study.evidence.length;
  return (
    <section className="ilal28" dir="rtl">
      <Dashboard
        context={context}
        study={study}
        book={book}
        compare={(i) => {
          filter(0);
          change(i);
          document
            .getElementById("investigate-pair")
            ?.scrollIntoView({ block: "start" });
        }}
      />
      <div className="il-head" id="investigate-pair">
        <strong>وضع التحقيق</strong>
        <span>
          {rs.length} طريقًا · {findings.length} موضعًا للفحص
        </span>
      </div>
      {study.routes.length > all.length && (
        <small>
          استُبعد من المقارنة ما وُسم بأنه لا يُستشهد به ·{" "}
          {study.routes
            .filter((r) => r.excluded)
            .map((r) => r.code)
            .join("، ")}
        </small>
      )}
      <p>
        اختر شيخًا لتتبع اختلاف تلاميذه. الأعداد تصف الطرق المسجّلة ولا تحدّد الوجه
        الراجح.
      </p>
      <div className="il-row">
        <label>
          نطاق المقارنة
          <select
            value={pivot}
            onChange={(e) => {
              filter(+e.target.value);
              change(0);
            }}
          >
            <option value={0}>كل طرق المدار</option>
            {options.map((p) => (
              <option key={p.id} value={p.id}>
                {p.name} · {p.count} تلاميذ
              </option>
            ))}
          </select>
        </label>
        <label>
          موضع الاختلاف
          <select
            value={f ? topic : -1}
            onChange={(e) => change(+e.target.value)}
          >
            {findings.map((x, i) => (
              <option key={i} value={i}>
                {x.title}
              </option>
            ))}
            <option value={-1}>مقارنة حرّة</option>
          </select>
        </label>
      </div>
      {f ? (
        <>
          <div className="il-groups">
            {f.groups.map((g) => (
              <details key={g.label}>
                <summary>
                  {g.label} <b>{g.routes.length}</b>
                </summary>
                {g.routes.map((r) => (
                  <button
                    key={r.id}
                    onClick={() => {
                      first(r.id);
                      second(0);
                    }}
                  >
                    {r.code}
                  </button>
                ))}
              </details>
            ))}
          </div>
          <p className="il-hint">
            {f.guide} {f.unknown > 0 ? "خارج التصنيف هنا · " + f.unknown : ""}
          </p>
        </>
      ) : (
        <p>
          {!findings.length
            ? "لم تظهر فروق قابلة للتجميع في البيانات المتاحة. لا يدل ذلك على انتفاء العلة."
            : ""}
        </p>
      )}
      {a && b ? (
        <>
          <div className="il-pair">
            {card(a, b, true)}
            {card(b, a, false)}
          </div>
          <p className="il-hint">
            {locate(a, b)}{" "}
            {f && label(a) === label(b)
              ? "الطريقان في الفئة نفسها أو بياناتهما ناقصة. راجع الاختيار."
              : ""}
          </p>
          <details>
            <summary>تفاصيل الاختلاف في السند والمتن</summary>
            {study.points.map((p, i) => (
              <div className="il-line" key={i}>
                <b>{p.title}</b>
                {[a, b].map((r) => (
                  <div key={r.id}>
                    {r.code} · {variants(p, r) || "غير محسوم أو مختصر"}
                  </div>
                ))}
              </div>
            ))}
          </details>
          <Review
            record={book.save}
            context={context}
            key={[pivot, topic, a.id, b.id, study.evidence.length].join("/")}
            study={study}
            a={a}
            b={b}
            title={title}
            detail={[a, b].map((r) => r.code + " · " + label(r)).join(" / ")}
          />
        </>
      ) : (
        <p>تحتاج المقارنة إلى طريقين في هذا النطاق.</p>
      )}
      <Connections {...props} />
      <Critics key={pairKey} {...props} />
      <details className="il-review">
        <summary>منهج التحقيق · {context.policies.length} مسائل</summary>
        {context.policies.map((p) => (
          <article key={p.key}>
            <b>{p.question}</b>
            <p>{p.value || p.options.join(" / ")}</p>
            <small>{p.source || "لم يُحسم"}</small>
          </article>
        ))}
      </details>
      <Notebook {...props} />
      <small role="status">{book.message}</small>
    </section>
  );
}
