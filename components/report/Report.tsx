"use client";
import { useEffect, useState, useMemo } from "react";
import { FileText, Printer, BookOpenText } from "lucide-react";
import { reportEntries } from "../ilal/sync";
import { currentDecisions, threadOf, versionId } from "../ilal/research";
import {
  compose,
  emptyDraft,
  headings,
  order,
  readDraft,
  type Block,
  type Part,
  type StudyReport,
  type Edit,
} from "@/lib/report";
import "./report.css";
type Note = Block & { key: string; conflict: boolean };
export default function Report({
  report,
  requested,
}: {
  report: StudyReport;
  requested?: number;
}) {
  const key = "takhrij:report:39:" + report.id;
  const [draft, set] = useState(emptyDraft),
    [ready, enable] = useState(false),
    [saved, notice] = useState(""),
    [part, choose] = useState<Part>("scope"),
    [notes, load] = useState<Note[]>([]),
    [chosen, include] = useState<string[]>([]),
    [message, warn] = useState(""),
    [busy, working] = useState(false),
    [printing, printingNow] = useState(""),
    [error, fail] = useState("");
  useEffect(() => {
    try {
      const raw = localStorage.getItem(key);
      if (raw) set(readDraft(raw, report.id));
      enable(true);
    } catch {
      notice("تعذّر فتح المسودة المحلية. التعديلات في هذه الجلسة فقط.");
    }
  }, [key, report.id]);
  useEffect(() => {
    if (!ready) return;
    try {
      localStorage.setItem(key, JSON.stringify({ id: report.id, draft }));
      notice("المسودة محفوظة على هذا الجهاز");
    } catch {
      notice("تعذّر حفظ المسودة. نزّل نسخة قبل المغادرة.");
    }
  }, [draft, ready, key, report.id]);
  async function fetchNotes() {
    working(true);
    warn("");
    const result: Note[] = [];
    let errors = 0;
    for (const cluster of report.clusters) {
      try {
        const { entries, offline } = await reportEntries(cluster.id);
        if (offline) errors++;
        const current = currentDecisions(entries);
        for (const e of current) {
          const thread = threadOf(e);
          const conflict =
            !!thread && current.some((x) => x !== e && threadOf(x) === thread);
          result.push({
            key: cluster.id + "/" + versionId(e),
            label: "مدار " + cluster.id + " · " + e.title,
            body: [
              conflict ? "مراجعة متوازية لم تُحسم" : "",
              e.revision?.outcome,
              e.body,
              e.revision?.reason !== e.body ? e.revision?.reason : "",
              e.revision?.at,
            ]
              .filter(Boolean)
              .join("\n"),
            refs: [e.source],
            conflict,
          });
        }
      } catch {
        errors++;
      }
    }
    load(result);
    include((x) => x.filter((k) => result.some((n) => n.key === k)));
    warn(
      (errors
        ? "تعذّر التحقق من " + errors + " دفاتر. قد تكون بعض النتائج محلية فقط. "
        : "") +
        result.length +
        " ملاحظة وقرارًا حاليًا",
    );
    working(false);
  }
  const selected = useMemo(
    () => notes.filter((x) => chosen.includes(x.key)),
    [notes, chosen],
  );
  const publication = useMemo(
    () => compose(report, draft, selected),
    [report, draft, selected],
  );
  const edit = draft.parts[part] ?? {};
  const update = (changes: Edit) =>
    set({
      ...draft,
      parts: { ...draft.parts, [part]: { ...edit, ...changes } },
    });
  const count = (id: Part) =>
    id === "notebook" ? selected.length : report.sections[id].length;
  const canExport = !!publication.sections.length && !printing && !busy;
  async function download(format: "docx" | "pdf") {
    printingNow(format);
    fail("");
    try {
      const blob =
        format === "pdf"
          ? await (await import("./pdf")).exportPDF(publication)
          : await (await import("./word")).exportWord(publication);
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = "takhrij-" + report.id + "." + format;
      document.body.append(a);
      a.click();
      a.remove();
      setTimeout(() => URL.revokeObjectURL(url), 30000);
    } catch {
      fail("تعذّر إنشاء الملف. أعد المحاولة أو استخدم الطباعة.");
    } finally {
      printingNow("");
    }
  }
  return (
    <div className="report39" dir="rtl">
      <div className="r-tools r-controls">
        <div>
          <a className="link" href={"/hadith/" + report.id}>
            العودة إلى الحديث
          </a>
          <h1>التقرير العلمي لتخريج الحديث</h1>
          <small role="status">{saved}</small>
          <p>
            يشمل التقرير الحديث بجميع مداراته.{" "}
            {report.anchor && (
              <>
                مرجع المتابعات والتفرد{" "}
                {requested === report.anchor ? "المختار" : "التلقائي"} ·{" "}
                <bdi>
                  {report.choices.find((r) => r.id === report.anchor)?.label}
                </bdi>
              </>
            )}
          </p>
          {requested && requested !== report.anchor && (
            <p role="alert">
              الطريق المطلوب غير متاح كمرجع في هذا الحديث. راجع اختيار المرجع
              قبل التصدير.
            </p>
          )}
        </div>
        <div className="r-actions">
          <button
            className="btn"
            disabled={!canExport}
            onClick={() => download("docx")}
          >
            <FileText size={17} />
            {printing === "docx" ? "جارٍ الإعداد…" : "تنزيل Word"}
          </button>
          <button
            className="btn"
            disabled={!canExport}
            onClick={() => download("pdf")}
          >
            <FileText size={17} />
            {printing === "pdf" ? "جارٍ إعداد PDF…" : "تنزيل PDF"}
          </button>
          <button
            className="btn"
            disabled={!canExport}
            onClick={async () => {
              await document.fonts.ready;
              window.print();
            }}
          >
            <Printer size={17} />
            طباعة
          </button>
        </div>
      </div>
      <div className="r-controls r-meta">
        <span>
          {printing === "pdf"
            ? "قد يستغرق تنسيق التقرير عدة ثوانٍ. أبقِ الصفحة مفتوحة."
            : "تُنشأ ملفات التقرير على جهازك من الأقسام الظاهرة في المعاينة."}
        </span>
        {!publication.sections.some((x) => x.id === "conclusion") && (
          <button onClick={() => choose("conclusion")}>
            لم تُدرج النتيجة النهائية · اكتبها هنا
          </button>
        )}
        {error && <p role="alert">{error}</p>}
      </div>
      <div className="r-layout">
        <aside className="r-controls card">
          <h2>تحرير التقرير</h2>
          <label>
            عنوان الدراسة
            <input
              value={draft.title}
              placeholder={report.title}
              onChange={(e) => set({ ...draft, title: e.target.value })}
            />
          </label>
          <label>
            إعداد الباحث
            <input
              value={draft.author}
              onChange={(e) => set({ ...draft, author: e.target.value })}
            />
          </label>
          {report.anchor && (
            <label>
              مرجع المتابعات والتفرد
              <select
                value={report.anchor}
                onChange={(e) =>
                  window.location.assign("?route=" + e.target.value)
                }
              >
                {report.choices.map((r) => (
                  <option key={r.id} value={r.id}>
                    {r.label}
                  </option>
                ))}
              </select>
              <small>
                يُعاد تحميل التقرير عند تغيير الطريق. راجع التعليقات وأعد اختيار
                ملاحظات الدفتر.
              </small>
            </label>
          )}
          <label>
            القسم
            <select
              value={part}
              onChange={(e) => choose(e.target.value as Part)}
            >
              {order.map((k) => (
                <option key={k} value={k}>
                  {headings[k]} {draft.parts[k]?.hidden ? "· مخفي" : ""}
                </option>
              ))}
            </select>
          </label>
          <label>
            <input
              type="checkbox"
              checked={!edit.hidden}
              onChange={(e) => update({ hidden: !e.target.checked })}
            />{" "}
            إدراج القسم
          </label>
          {part === "index" && draft.parts.routes?.hidden && (
            <small>يُحذف الفهرس عند إخفاء الطرق.</small>
          )}
          <label>
            عنوان القسم
            <input
              value={edit.title ?? ""}
              placeholder={headings[part]}
              onChange={(e) => update({ title: e.target.value })}
            />
          </label>
          {count(part) > 0 && (
            <label>
              <input
                type="checkbox"
                checked={!edit.compact}
                onChange={(e) => update({ compact: !e.target.checked })}
              />{" "}
              إظهار المادة الموثّقة ({count(part)})
            </label>
          )}
          <label>
            {part === "conclusion" ? "الحكم النهائي وأدلته" : "تحليل الباحث"}
            <textarea
              rows={5}
              value={edit.text ?? ""}
              onChange={(e) => update({ text: e.target.value })}
            />
          </label>
          <label>
            إحالات التحليل · مرجع في كل سطر
            <textarea
              rows={2}
              value={edit.source ?? ""}
              onChange={(e) => update({ source: e.target.value })}
            />
          </label>
          {publication.sections.some((x) => x.id === part) ? (
            <a className="link" href={"#report-" + part}>
              معاينة القسم ↓
            </a>
          ) : (
            <small>لا تُدرج الأقسام الفارغة أو المخفية.</small>
          )}
          <hr />
          <h2>دفتر الباحث</h2>
          <small>
            اختر ما تريد نشره في هذه النسخة. تبقى اختيارات الدفتر خاصة بهذه
            الجلسة.
          </small>
          <button className="btn" disabled={busy} onClick={fetchNotes}>
            {busy
              ? "جارٍ التحميل…"
              : notes.length
                ? "تحديث الدفاتر"
                : "تحميل دفاتر المدارات"}
          </button>
          <small role="status">{message}</small>
          {notes.map((n, i) => (
            <details key={n.key + i}>
              <summary>
                {chosen.includes(n.key) ? "✓ " : ""}
                {n.label}
              </summary>
              <label>
                <input
                  type="checkbox"
                  checked={chosen.includes(n.key)}
                  onChange={(e) => {
                    include(
                      e.target.checked
                        ? [...chosen, n.key]
                        : chosen.filter((x) => x !== n.key),
                    );
                    choose("notebook");
                  }}
                />{" "}
                إدراج هذا النص
              </label>
              <p>{n.body}</p>
              <small>{n.refs.join(" · ")}</small>
            </details>
          ))}
        </aside>
        <article className="r-page">
          <header>
            <span>
              <BookOpenText size={19} /> مختبر التخريج
            </span>
            <h1>{publication.title}</h1>
            {publication.author && <p>إعداد · {publication.author}</p>}
          </header>
          <div className="r-toc">
            <h2>فهرس الموضوعات</h2>
            {publication.sections.map((s, i) => (
              <a key={s.id} href={"#report-" + s.id}>
                {i + 1}　{s.title}
              </a>
            ))}
            {!!publication.references.length && (
              <a href="#report-references">الحواشي والمراجع</a>
            )}
          </div>
          {publication.sections.map((s, i) => (
            <section key={s.id} id={"report-" + s.id}>
              <h2>
                <span>{i + 1}</span> {s.title}{" "}
                <button
                  className="r-controls"
                  onClick={() => {
                    choose(s.id);
                    document.querySelector(".r-layout aside")?.scrollIntoView();
                  }}
                >
                  تحرير
                </button>
              </h2>
              {s.blocks.map((b, k) => (
                <div key={k} className="r-block">
                  <h3>{b.label}</h3>
                  <p>
                    {b.body}{" "}
                    {b.citations
                      .split(" ")
                      .filter(Boolean)
                      .map((x) => (
                        <a
                          key={x}
                          className="r-cite"
                          href={"#ref-" + x.slice(1, -1)}
                        >
                          {x}{" "}
                        </a>
                      ))}
                  </p>
                </div>
              ))}
            </section>
          ))}
          {!!publication.references.length && (
            <section id="report-references">
              <h2>الحواشي والمراجع</h2>
              {publication.references.map((r, i) => (
                <p id={"ref-" + (i + 1)} key={i}>
                  [{i + 1}]　{r}
                </p>
              ))}
            </section>
          )}
        </article>
      </div>
    </div>
  );
}
