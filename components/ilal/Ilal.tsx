"use client";
import {onRestore, rememberStudy} from "@/lib/studySession";
import { useMemo, useState, useEffect } from "react";
import {
  branches,
  hubs,
  locate,
  scan,
  variants,
  type Study,
  type Route,
  type Evidence,
} from "./engine";
import Solitary from "./Solitary";
import Support from "./Support";
import StudyMethods from "./Methods";
import Audit from "./Audit";
import Simulator from "./Simulator";
import {Pane,jumpTo} from "../../app/Studio";
import Assistant from "./Assistant";
import Impact from "./Impact";
import History from "./History";
import { Notebook, Connections, Critics, useBook } from "./Panels";
import Balance from "./Balance";
import { type Context } from "./research";
import Atlas from "./Atlas";
import Dashboard from "./Dashboard";
import "./ilal.css";

type Pick = { study: Study; context: Context };
function citations(r: Route) {
  return r.sources.join("، ") || "مصدر غير موثّق";
}
export default function Ilal({ study: base, context }: Pick) {
  const book = useBook(base, context);
  const [witnesses, pickWitnesses] = useState<number[]>([]);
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
        jumpTo("ilal-notes");
      }
    };
    window.addEventListener("matn:save", record);
    return () => window.removeEventListener("matn:save", record);
  }, [book]);
  useEffect(() => {
    const compare = (event: Event) => {
      const detail = (
        event as CustomEvent<
          string[] | { codes: string[]; witnesses: number[] }
        >
      ).detail;
      const codes = Array.isArray(detail) ? detail : detail.codes;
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
      pickWitnesses(Array.isArray(detail) ? [] : detail.witnesses);
      pick(-1);
      rememberStudy({reference:chosen[0].id});
      first(chosen[0].id);
      second(chosen[1].id);
      jumpTo("investigate-pair");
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
  useEffect(()=>{
    if(left && a?.id===left && b) rememberStudy({pair:[left,b.id]});
  },[left,a?.id,b?.id]);
  useEffect(()=>onRestore(s=>{
    filter(0);pick(s.pair.length===2?-1:0);first(s.pair[0]??0);second(s.pair[1]??0);pickWitnesses([]);
  }),[]);
  const label = (r: Route) =>
    f?.groups.find((g) => g.routes.includes(r))?.label ??
    (f ? "غير مفحوص في هذا الموضع" : r.status);

  function change(i: number) {
    rememberStudy({pair:[]});
    pickWitnesses([]);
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
                rememberStudy({reference:+e.target.value});first(+e.target.value);
                second(other.id);
              } else {
                second(+e.target.value);
                rememberStudy({reference:other.id});first(other.id);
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
          {study.hadith && <a className="link" href={`/hadith/${study.hadith}/report?route=${r.id}`}>تقرير بمرجع <bdi>{r.code}</bdi></a>}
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
      <Pane tools="assistant">
      <Assistant key={study.id} book={book} />
      </Pane>
      <Pane tools="audit">
      <Audit key={"audit-"+study.id} book={book} context={context} />
      </Pane>
      <Pane tools="simulation">
      <Simulator key={"sim-"+study.id} book={book} context={context} />
      </Pane>
      <Pane tools="impact">
      <Impact book={book} />
      </Pane>
      <Pane tools="investigation">
      <Dashboard
        context={context}
        study={study}
        book={book}
        compare={(i) => {
          filter(0);
          change(i);
          jumpTo("investigate-pair");
        }}
      />
      </Pane>
      <Pane tools="solitary">
      <Solitary book={book}/>
      </Pane>
      <Pane tools="support">
      <Support book={book} />
      </Pane>
      <Pane tools="atlas">
      <Atlas study={study} context={context} book={book} />
      </Pane>
      <Pane tools="investigate-pair">
      <div className="il-head" id="investigate-pair">
        <strong>وضع التحقيق</strong>
        {a && b && (
          <a className="link" href="#balance">
            ميزان الترجيح ↓
          </a>
        )}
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
                      rememberStudy({reference:r.id});first(r.id);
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
          <Balance
            entries={book.entries}
            record={book.save}
            context={context}
            witnesses={witnesses}
            key={[pivot, topic, a.id, b.id, ...witnesses].join("/")}
            study={study}
            a={a}
            b={b}
            finding={f}
            message={book.message}
          />
        </>
      ) : (
        <p>تحتاج المقارنة إلى طريقين في هذا النطاق.</p>
      )}
      </Pane>
      <Pane tools="connections">
      <Connections {...props} />
      </Pane>
      <Pane tools="opinions">
      <Critics key={pairKey} {...props} />
      </Pane>
      <Pane tools="policy">
      <details id="policy" className="il-review">
        <summary>منهج التحقيق · {context.policies.length} مسائل</summary>
        {context.policies.map((p) => (
          <article key={p.key}>
            <b>{p.question}</b>
            <p>{p.value || p.options.join(" / ")}</p>
            <small>{p.source || "لم يُحسم"}</small>
          </article>
        ))}
      </details>
      </Pane>
      <Pane tools="methods">
      <StudyMethods book={book}/>
      </Pane>
      <Pane tools="decisions">
      <History study={study} book={book} />
      </Pane>
      <Pane tools="ilal-notes">
      <Notebook {...props} />
      </Pane>
      <small role="status">{book.message}</small>
    </section>
  );
}
