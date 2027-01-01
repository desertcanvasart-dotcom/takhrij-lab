"use client";
import { useState } from "react";
import { BookOpenCheck } from "lucide-react";
import { plan, topics, type Result, type Topic } from "@/lib/assistant";
import type { useBook } from "./Panels";
import "./ilal.css";
type Props = {
  book?: ReturnType<typeof useBook>;
  hadith?: number;
  label?: string;
};
type Exchange = { question: string; result: Result };
export default function Assistant({ book, hadith, label }: Props) {
  const study = book?.study;
  const [question, setQuestion] = useState("");
  const [mode, setMode] = useState<Topic>("auto");
  const [busy, setBusy] = useState(false);
  const [saved, setSaved] = useState(false);
  const [error, setError] = useState("");
  const [item, show] = useState<Exchange>();
  const [history, remember] = useState<Exchange[]>([]);
  const result = item?.result;
  const requested =
    item && result?.topic === "support" ? plan(item.question).codes : [];
  const candidates = study?.routes.filter(
    (r) =>
      requested.includes(r.code.toLowerCase()) &&
      !r.excluded &&
      r.chain.length >= 2 &&
      (r.matns?.length || r.wording.trim()),
  );
  const code = study?.routes.find((r) =>
    r.matns?.some((t) => t.text && !t.omitted),
  )?.code;
  const prompts = [
    "ما أقوال النقاد؟",
    "ما أدلة الرفع والوقف؟",
    "ما نواقص التوثيق؟",
    "ما أحكام الباحثين؟",
    ...(code
      ? ["ما متابعات " + code + "؟", "هل تفرد " + code + "؟"]
      : ["ما أدلة السماع؟"]),
  ];
  const scope = study
    ? "المدار " + study.id + " وما يتفرع عنه"
    : label || "جميع الأحاديث";
  async function ask(q: string, topic: Topic) {
    if (!q.trim() || busy) return;
    setQuestion(q);
    setMode(topic);
    setBusy(true);
    show(undefined);
    setError("");
    setSaved(false);
    try {
      const res = await fetch("/api/assistant", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          question: q,
          mode: topic,
          hadith: study?.hadith ?? hadith,
          cluster: study?.id,
        }),
      });
      if (!res.ok) throw Error();
      const entry = { question: q, result: (await res.json()) as Result };
      show(entry);
      remember((old) =>
        [entry, ...old.filter((o) => o.question !== q)].slice(0, 5),
      );
    } catch {
      setError("تعذّر تحميل الأدلة. تحقّق من الاتصال ثم أعد المحاولة.");
    } finally {
      setBusy(false);
    }
  }
  function save() {
    if (!book || !item || !result) return;
    book.save({
      title: "سؤال بحثي · " + item.question,
      body: [
        scope,
        ...result.statements.map(
          (s) => s.text + " [" + s.refs.join("، ") + "]",
        ),
        ...result.limits,
      ].join("\n"),
      source: result.sources
        .map((f, i) => "[" + (i + 1) + "] " + f.source + " " + f.href)
        .join("\n"),
    });
    setSaved(true);
  }
  return (
    <section id="assistant" className="ai40" aria-label="المساعد البحثي">
      <div className="il-head">
        <h2>
          <BookOpenCheck className="inline" size={20} /> المساعد البحثي{" "}
          <small>٤٫٠ · مقيّد بالمصادر والأدلة</small>
        </h2>
        {study && (
          <a
            className="link"
            href={
              study.hadith ? "/assistant?hadith=" + study.hadith : "/assistant"
            }
          >
            توسيع نطاق البحث
          </a>
        )}
      </div>
      <form
        onSubmit={(e) => {
          e.preventDefault();
          ask(question, mode);
        }}
      >
        <label htmlFor="ai-question">سؤالك في نطاق {scope}</label>
        <textarea
          id="ai-question"
          maxLength={400}
          rows={2}
          value={question}
          disabled={busy}
          onChange={(e) => setQuestion(e.target.value)}
          placeholder="اكتب اسم الناقد أو الراوي، أو قارن بين طريقين بذكر رمزيهما…"
        />
        <div className="il-row">
          <label>
            نوع الدليل
            <select
              disabled={busy}
              value={mode}
              onChange={(e) => setMode(e.target.value as Topic)}
            >
              {Object.entries(topics).map(([k, t]) => (
                <option key={k} value={k}>
                  {t}
                </option>
              ))}
            </select>
          </label>
          <button className="il-main" disabled={busy || !question.trim()}>
            ابحث في الأدلة
          </button>
        </div>
      </form>
      <small>
        يستخرج النصوص من السجلات المفهرسة ويقارنها. لا يُصدر حكمًا جديدًا. اذكر رمز
        طريق واحد للمتابعات أو التفرد.
      </small>
      <div>
        {prompts.map((q) => (
          <button key={q} disabled={busy} onClick={() => ask(q, "auto")}>
            {q}
          </button>
        ))}
      </div>
      <div role="status">
        {busy
          ? "جارٍ فحص السجلات…"
          : error ||
            (result
              ? result.sources.length +
                " من " +
                result.matched +
                " · " +
                (result.topic === "auto" ? "بحث عام" : topics[result.topic])
              : "")}
      </div>
      {item && result && (
        <article key={item.question}>
          <h3>{item.question}</h3>
          {result.statements.map((s, i) => (
            <p key={i}>
              {s.text}{" "}
              {s.refs.map((n) => (
                <a
                  key={n}
                  href={"#proof-" + n}
                  className="link"
                  onClick={() => {
                    const d = document.getElementById("proof-" + n);
                    if (d instanceof HTMLDetailsElement) d.open = true;
                  }}
                >
                  {" "}
                  [{n}]{" "}
                </a>
              ))}
            </p>
          ))}
          <aside>
            {result.limits.map((l) => (
              <p key={l}>{l}</p>
            ))}
          </aside>
          {result.topic === "support" && !result.matched && (
            <aside>
              <p>
                غياب النتائج المطابقة لا ينفي وجود طرق تحتاج إلى تحرير. افحص
                المرشحات في أداة المتابعات والشواهد.
              </p>
              {candidates?.length
                ? candidates.map((r) => (
                    <a
                      className="link"
                      key={r.id}
                      href="#support"
                      onClick={() =>
                        window.dispatchEvent(
                          new CustomEvent("support:select", { detail: r.id }),
                        )
                      }
                    >
                      فحص الطريق <bdi>{r.code}</bdi> في المتابعات والشواهد{" "}
                    </a>
                  ))
                : study && (
                    <a className="link" href="#support">
                      فتح المتابعات والشواهد
                    </a>
                  )}
            </aside>
          )}
          {!!result.sources.length && (
            <>
              <h3>النصوص والإحالات</h3>
              {result.sources.map((f, i) => (
                <details key={f.key} id={"proof-" + (i + 1)}>
                  <summary>
                    [{i + 1}]{" "}
                    {[f.author, f.view, f.title].filter(Boolean).join(" · ")}
                  </summary>
                  <blockquote>{f.body}</blockquote>
                  <small>{f.source}</small>
                  <a
                    className="link"
                    href={f.href}
                    target="_blank"
                    rel="noopener"
                  >
                    فتح السجل ↗
                  </a>
                </details>
              ))}
              {book && (
                <button onClick={save} disabled={saved}>
                  {saved
                    ? "أُضيف إلى الدفتر"
                    : "حفظ الإجابة بمراجعها في دفتر الباحث"}
                </button>
              )}
            </>
          )}
        </article>
      )}
      {history.length > 1 && (
        <details>
          <summary>أسئلة الجلسة الأخيرة</summary>
          {history.map((o) => (
            <button
              disabled={busy}
              key={o.question}
              onClick={() => {
                show(o);
                setQuestion(o.question);
                setMode(o.result.topic);
                setSaved(false);
                setError("");
              }}
            >
              {o.question}
            </button>
          ))}
        </details>
      )}
    </section>
  );
}
