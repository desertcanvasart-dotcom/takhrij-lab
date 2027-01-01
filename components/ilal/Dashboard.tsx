"use client";

import {onRestore, rememberStudy} from "@/lib/studySession";
import { useEffect, useMemo, useState } from "react";
import { scan, type Study, type Route } from "./engine";
import {
  investigation,
  revise,
  evidenceLabel,
  type Entry,
  type Context,
  type Review,
} from "./research";
import type { useBook } from "./Panels";

type Props = {
  study: Study;
  context: Context;
  book: ReturnType<typeof useBook>;
  compare: (index: number) => void;
};
const states = {
  open: "بانتظار المراجعة",
  reviewed: "تمت المراجعة",
  deferred: "مؤجلة",
  conflict: "تعارض المراجعات",
};
function routeRef(r: Route) {
  return r.code + " · " + (r.sources.join("، ") || "بلا إحالة");
}
function origin(r: Route) {
  return (
    <a
      className="link"
      key={r.id}
      href={"#" + r.code}
      onClick={() => {
        const el = document.getElementById(r.code);
        if (el instanceof HTMLDetailsElement) el.open = true;
      }}
    >
      <bdi>{r.code}</bdi>
    </a>
  );
}
type Draft = { reason: string; references: string[] };
export default function Dashboard({ study, book, compare, context }: Props) {
  const data = useMemo(
    () =>
      investigation(
        study,
        scan(study),
        book.entries,
        context,
        book.reports
          .filter((x) => x.deltas.length || x.watch?.stage === "checking")
          .map((x) => x.entry),
      ),
    [study, book.entries, context],
  );
  const { issues, done, percent, routes, sources, people } = data;
  const [filter, setFilter] = useState("all"),
    [chosen, select] = useState(""),
    [metric, expand] = useState(""),
    [drafts, update] = useState<Record<string, Draft>>({});
  useEffect(()=>{
    function reveal(id:string){setFilter("all");expand("");select(id)}
    const focus=(e:Event)=>reveal((e as CustomEvent).detail);
    window.addEventListener("study:issue",focus);
    const off=onRestore(s=>reveal(s.issue));
    return ()=>{off();window.removeEventListener("study:issue",focus)};
  },[]);
  const pending = issues.length - done;
  const visible = issues.filter(
    (x) =>
      filter === "all" ||
      (filter === "pending" ? x.state !== "reviewed" : x.state === filter),
  );
  const issue = visible.find((x) => x.id === chosen) ?? visible[0];
  const draft = drafts[issue?.id] ?? { reason: "", references: [] };
  function patch(fields: Partial<Draft>) {
    update({ ...drafts, [issue.id]: { ...draft, ...fields } });
  }
  function cite(reference: string, label: string) {
    return (
      <label>
        <input
          type="checkbox"
          checked={draft.references.includes(reference)}
          onChange={(e) =>
            patch({
              references: e.target.checked
                ? [...draft.references, reference]
                : draft.references.filter((x) => x !== reference),
            })
          }
        />
        {label}
      </label>
    );
  }
  function save(state: Review["state"]) {
    const entry: Entry = {
      title: states[state] + " · " + issue.finding.title,
      body: draft.reason.trim(),
      source:
        draft.references.join("\n") ||
        "طرق المسألة · " + issue.members.map((r) => r.code).join("، "),
      review: { issue: issue.id, state },
    };
    book.save(
      revise(
        book.entries,
        entry,
        "review:" + issue.id,
        states[state],
        draft.reason,
      ),
      issue.members.map((r) => r.id),
    );
    patch({ reason: "", references: [] });
  }
  const metrics = [
    { key: "routes", label: "طرق الدراسة", count: routes.length },
    { key: "sources", label: "إحالات مميزة", count: sources.length },
    { key: "people", label: "الرواة", count: people.length },
    { key: "pending", label: "مسائل مفتوحة", count: pending },
    { key: "reviewed", label: "مسائل روجعت", count: done },
  ];
  return (
    <section className="inv" id="investigation">
      <div className="il-head">
        <h2>لوحة التحقيق الشاملة</h2>
        <a
          className="link"
          href="#ilal-notes"
          onClick={() => {
            const b = document.getElementById("ilal-notes");
            if (b instanceof HTMLDetailsElement) b.open = true;
          }}
        >
          دفتر الباحث ←
        </a>
      </div>
      <div className="inv-metrics">
        {metrics.map((m) => (
          <button
            key={m.key}
            aria-pressed={metric === m.key || filter === m.key}
            onClick={() => {
              if (["pending", "reviewed"].includes(m.key)) {
                expand("");
                setFilter(filter === m.key ? "all" : m.key);
              } else expand(metric === m.key ? "" : m.key);
            }}
          >
            <strong>{m.count}</strong>
            {m.label}
          </button>
        ))}
      </div>
      {metric && (
        <div className="il-scroll inv-list">
          {metric === "routes"
            ? routes.map((r) => (
                <div key={r.id}>
                  {origin(r)} · {r.status} ·{" "}
                  {r.sources.join("، ") || "بلا إحالة"}
                </div>
              ))
            : metric === "people"
              ? people.map((p) => (
                  <div key={p.id}>
                    {p.rid ? (
                      <a className="link" href={"/rawi/" + p.rid}>
                        {p.name}
                      </a>
                    ) : (
                      p.name
                    )}{" "}
                    ·{" "}
                    {routes
                      .filter((r) => r.chain.some((x) => x.id === p.id))
                      .map(origin)}
                  </div>
                ))
              : sources.map((s) => (
                  <div key={s}>
                    {s} ·{" "}
                    {routes.filter((r) => r.sources.includes(s)).map(origin)}
                  </div>
                ))}
        </div>
      )}
      <div className="inv-progress">
        <div className="il-row">
          <b>اكتمال مراجعة المسائل</b>
          <span>
            {percent === null
              ? "لا توجد مسائل قابلة للقياس"
              : done + " من " + issues.length + " · " + percent + "٪"}
          </span>
        </div>
        {percent !== null && (
          <progress
            max={issues.length}
            value={done}
            aria-label="اكتمال مراجعة المسائل"
          />
        )}
        <small>
          يشمل مواضع الاختلاف ونواقص التوثيق في الطرق المعتمدة للدراسة. لا تقيس
          النسبة صحة الحديث. يعاد فتح المسألة إذا تغيّرت قرائنها.
        </small>
      </div>
      {issues.length === 0 ? (
        <p>لم تُكتشف مسائل في البيانات المتاحة. لا يدل ذلك على انتفاء العلل.</p>
      ) : (
        <div className="inv-work">
          <aside>
            <h3>مسائل التحقيق</h3>
            <select
              aria-label="تصفية المسائل"
              value={filter}
              onChange={(e) => setFilter(e.target.value)}
            >
              <option value="all">جميع المسائل ({issues.length})</option>
              <option value="pending">غير المحسومة ({pending})</option>
              <option value="deferred">المؤجلة</option>
              <option value="conflict">المتعارضة</option>
              <option value="reviewed">المراجعة ({done})</option>
            </select>
            <div className="inv-queue">
              {visible.map((x) => (
                <button
                  key={x.id}
                  aria-pressed={x === issue}
                  onClick={() => {select(x.id);rememberStudy({issue:x.id,question:x.finding.title})}}
                >
                  {x.finding.title}
                  <small>
                    {states[x.state]} · {x.members.length} من الطرق
                  </small>
                </button>
              ))}
            </div>
          </aside>
          {!issue ? (
            <p>لا توجد مسائل ضمن هذا الاختيار.</p>
          ) : (
            <article key={issue.id}>
              <div className="il-row">
                <strong>بطاقة التحقيق · {issue.finding.kind}</strong>
                <span className="il-diff">{states[issue.state]}</span>
              </div>
              <h3>{issue.finding.title}</h3>
              <p>{issue.finding.guide}</p>
              {issue.finding.unknown > 0 && (
                <small>خارج تصنيف هذا الموضع · {issue.finding.unknown}</small>
              )}
              {issue.index !== null && (
                <button
                  className="il-main"
                  onClick={() => compare(issue.index!)}
                >
                  مقارنة الأوجه في وضع التحقيق
                </button>
              )}
              <h3>القرائن والمستندات</h3>
              <small>
                حدّد ما استندت إليه من الطرق والنقول. قد تتكرر الأسانيد في أكثر
                من مصدر، والعدد وحده لا يفيد الترجيح.
              </small>
              {issue.repeated.length > 0 && (
                <details>
                  <summary>
                    أسانيد متطابقة في السجل <b>{issue.repeated.length}</b>
                  </summary>
                  <small>
                    جُمعت بحسب تطابق معرّفات الرواة وترتيبهم. راجع استقلال
                    المخارج.
                  </small>
                  {issue.repeated.map((codes) => (
                    <div key={codes[0]}>
                      {cite(
                        "تطابق تسلسل الرواة · " + codes.join("، "),
                        codes.join("، "),
                      )}
                    </div>
                  ))}
                </details>
              )}
              <div className="inv-list il-scroll">
                {issue.finding.groups.map((g) => (
                  <details key={g.label}>
                    <summary>
                      {g.label} <b>{g.routes.length}</b>
                    </summary>
                    {g.routes.map((r) => (
                      <div key={r.id}>
                        {origin(r)}{" "}
                        {cite(
                          g.label + " · " + routeRef(r),
                          r.sources.join("، ") || "بلا إحالة",
                        )}
                        <small>
                          {r.chain.map((p) => p.name).join(" عن ") ||
                            "السند غير مكتمل"}
                        </small>
                      </div>
                    ))}
                  </details>
                ))}
              </div>
              <details>
                <summary>
                  النقول ذات الصلة <b>{issue.evidence.length}</b>
                </summary>
                <div className="il-scroll inv-list">
                  {issue.evidence.map(({ e, matched, scoped }, i) => {
                    const label = evidenceLabel(e, study);
                    const ref = [label, e.body, e.source || "بلا إحالة"].join(
                      " · ",
                    );
                    return (
                      <div key={i}>
                        {cite(ref, label)}
                        <p>{e.body}</p>
                        <small>{e.source || "بلا إحالة"}</small>
                        <small>
                          {scoped
                            ? "ينطبق النطاق على " +
                              matched.map((r) => r.code).join("، ")
                            : "سياق عام · لم يخصّص لطريق"}
                        </small>
                      </div>
                    );
                  })}
                  {!issue.evidence.length && (
                    <small>لا توجد نقول مرتبطة في السجل المتاح.</small>
                  )}
                </div>
              </details>
              {issue.notes.length > 1 && (
                <p className="il-hint">
                  تعددت المراجعات. قارن النسخ قبل حفظ مراجعة موحّدة تحلّ محلها.
                </p>
              )}
              {issue.notes.map((n, i) => (
                <div className="il-hint" key={i}>
                  <b>{n.title}</b>
                  <p>{n.body}</p>
                  <small className="whitespace-pre-wrap">{n.source}</small>
                </div>
              ))}
              <label>
                تعليل الباحث أو سبب التأجيل
                <textarea
                  rows={3}
                  value={draft.reason}
                  onChange={(e) => patch({ reason: e.target.value })}
                />
              </label>
              <small>
                لإتمام المراجعة اختر مستندًا واكتب التعليل. يُحفظ القرار في دفتر
                الباحث مع الاحتفاظ بالمراجعات السابقة. بيّن سبب التغيير عند
                المراجعة. المسودة مؤقتة.
              </small>
              <div className="il-row">
                <button
                  className="il-main"
                  disabled={!draft.reason.trim() || !draft.references.length}
                  onClick={() => save("reviewed")}
                >
                  حفظ المراجعة ({draft.references.length})
                </button>
                <button
                  disabled={!draft.reason.trim()}
                  onClick={() => save("deferred")}
                >
                  تأجيل المسألة
                </button>
              </div>
              <small role="status">{book.message}</small>
            </article>
          )}
        </div>
      )}
    </section>
  );
}
