"use client";
import { useMemo, useState } from "react";
import { ClipboardCheck } from "lucide-react";
import { audit, plain, levels, type Alert } from "./auditRules";
import type { useBook } from "./Panels";
import { revise, versionId, type Context } from "./research";
type Book = ReturnType<typeof useBook>;
const actions = [
  "تمت المعالجة",
  "رفض التنبيه",
  "تأجيل المراجعة",
  "إضافة دليل",
  "إعادة فتح",
];
const open = "للمراجعة",
  closed = "منجزة",
  deferred = "مؤجلة";
function row(a: Alert, book: Book) {
  const issue = versionId({
    title: "audit41",
    body: a.key,
    source: String(book.study.hadith),
  });
  const note = { title: "تدقيق · " + a.title, body: a.body, source: a.source };
  const heads = book.decisions.filter((e) => e.review?.issue === issue);
  const last = heads[0];
  const changed =
    last &&
    (last.body !== note.body ||
      last.title !== note.title ||
      last.source !== note.source);
  const status =
    heads.length !== 1 || changed
      ? open
      : last.review?.state === "reviewed"
        ? closed
        : last.revision?.outcome === actions[2]
          ? deferred
          : open;
  return { a, issue, note, heads, status, changed };
}
function Card({ item, book }: { item: ReturnType<typeof row>; book: Book }) {
  const { a, issue, note, heads, status, changed } = item;
  const [action, choose] = useState(actions[0]);
  const thread = "review:" + issue;
  return (
    <details className="audit-item">
      <summary>
        <span data-level={a.level}>{levels[a.level]}</span> {a.title}{" "}
        <b>{status}</b>
      </summary>
      <p>{a.body}</p>
      <small>{a.source}</small>
      <div className="il-row">
        <a className="link" href={"#" + encodeURIComponent(a.anchor)}>
          راجع السجل الأصلي
        </a>
        <button onClick={() => book.save(note)}>حفظ في دفتر الباحث</button>
        {heads.length > 0 && (
          <a
            href="#decisions"
            className="link"
            onClick={() => book.showHistory({ thread })}
          >
            سجل المراجعات
          </a>
        )}
      </div>
      {changed && (
        <strong>تغيّرت بيانات التنبيه منذ المراجعة. أعد فحصها.</strong>
      )}
      {heads.length > 1 && (
        <strong>قرارات متوازية. راجعها قبل توحيدها بقرار جديد.</strong>
      )}
      {heads.map((h) => (
        <p key={h.revision?.id}>
          {h.revision?.outcome} · {h.revision?.reason}
        </p>
      ))}
      <form
        onSubmit={(e) => {
          e.preventDefault();
          const form = e.currentTarget,
            data = new FormData(form);
          const reason = String(data.get("reason") || "").trim(),
            ref = String(data.get("reference") || "").trim();
          if (!reason || (action === actions[3] && !ref))
            return book.notify("أكمل التعليل وإحالة الدليل عند إضافته");
          book.save(
            revise(
              book.entries,
              {
                ...note,
                review: {
                  issue,
                  state: actions.slice(0, 2).includes(action)
                    ? "reviewed"
                    : "deferred",
                },
              },
              thread,
              action,
              ref ? reason + " · المرجع " + ref : reason,
            ),
            a.routes,
          );
          form.reset();
          choose(actions[0]);
        }}
      >
        <div className="il-row">
          <label>
            قرار المراجعة
            <select value={action} onChange={(e) => choose(e.target.value)}>
              {actions.map((x) => (
                <option key={x}>{x}</option>
              ))}
            </select>
          </label>
          <label>
            المرجع الإضافي
            <input name="reference" required={action === actions[3]} />
          </label>
        </div>
        <label>
          التعليل أو نص الدليل
          <textarea name="reason" required maxLength={3000} />
        </label>
        <button className="il-main">تسجيل القرار</button>
      </form>
    </details>
  );
}
export default function Audit({
  book,
  context,
}: {
  book: Book;
  context: Context;
}) {
  const [level, setLevel] = useState(""),
    [area, setArea] = useState(""),
    [state, setState] = useState(""),
    [query, search] = useState(""),
    [limit, more] = useState(6);
  const { alerts, full, documented, edges } = useMemo(
    () => audit(book.study, context),
    [book.study, context],
  );
  const rows = alerts.map((a) => row(a, book));
  const term = plain(query.toLowerCase());
  const visible = rows.filter(
    ({ a, status }) =>
      (!level || levels[a.level] === level) &&
      (!area || a.area === area) &&
      (!state || state === status) &&
      (!term ||
        plain([a.title, a.source, a.body].join(" ").toLowerCase()).includes(
          term,
        )),
  );
  return (
    <section id="audit" className="audit41">
      <div className="il-head">
        <h2>
          <ClipboardCheck className="inline" size={20} /> التدقيق العلمي وكشف
          التعارضات
        </h2>
        <span aria-live="polite">
          {rows.filter((r) => r.status === open).length} للمراجعة ·{" "}
          {rows.filter((r) => r.status === deferred).length} مؤجلة ·{" "}
          {rows.filter((r) => r.status === closed).length} منجزة
        </span>
      </div>
      <small>
        طرق لها سند وعزو ومتن منسوخ كامل {full} من {book.study.routes.length} ·
        صلات لها إفادة سماع موثقة {documented} من {edges} في الطرق غير المستبعدة
      </small>
      <small>
        التنبيهات أسئلة للمراجعة ضمن البيانات المفهرسة. لا يدل غيابها على صحة
        الحديث. تحفظ القرارات والأدلة المضافة في دفترك دون تعديل الأصل.
      </small>
      <div className="il-row">
        <label>
          الأولوية
          <select value={level} onChange={(e) => setLevel(e.target.value)}>
            <option value="">جميع الأولويات</option>
            {levels.map((l, i) => (
              <option key={l} value={l}>
                {l} ({rows.filter((r) => r.a.level === i).length})
              </option>
            ))}
          </select>
        </label>
        <label>
          المجال
          <select value={area} onChange={(e) => setArea(e.target.value)}>
            <option value="">جميع المجالات</option>
            {Array.from(new Set(alerts.map((a) => a.area))).map((x) => (
              <option key={x}>{x}</option>
            ))}
          </select>
        </label>
        <label>
          الحالة
          <select value={state} onChange={(e) => setState(e.target.value)}>
            <option value="">جميع الحالات</option>
            {[open, deferred, closed].map((x) => (
              <option key={x}>{x}</option>
            ))}
          </select>
        </label>
      </div>
      <div className="il-row">
        <label>
          بحث في التنبيهات
          <input
            type="search"
            placeholder="اسم الراوي أو رمز الطريق أو نص الدليل"
            value={query}
            onChange={(e) => search(e.target.value)}
          />
        </label>
        {alerts.some((a) => a.area === "الأدلة المخالفة") && (
          <button
            onClick={() => {
              setArea("الأدلة المخالفة");
              setState("");
              setLevel("");
              search("");
            }}
          >
            عرض الأدلة المخالفة
          </button>
        )}
        <button
          onClick={() => {
            setArea("");
            setState("");
            setLevel("");
            search("");
            more(6);
          }}
        >
          مسح المرشحات
        </button>
      </div>
      <small role="status">
        {visible.length
          ? "عدد التنبيهات المطابقة " + visible.length
          : "لا توجد تنبيهات مطابقة"}
      </small>
      {visible.slice(0, limit).map((item) => (
        <Card key={item.issue} item={item} book={book} />
      ))}
      {limit < visible.length && (
        <button onClick={() => more(limit + 12)}>عرض المزيد</button>
      )}
    </section>
  );
}
