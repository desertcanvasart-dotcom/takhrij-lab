"use client";
import { useEffect, useMemo, useRef, useState } from "react";
import {
  usage,
  markers,
  related,
  byline,
  cite,
  comparisonKey,
  contains,
  directory,
  identity,
  plain,
  profile,
  scope,
  subject,
  type Statement,
} from "@/lib/criticMethods";
import { download, type useBook } from "./Panels";
import { revise } from "./research";

type Book = ReturnType<typeof useBook>;
export function transcript(s: Statement) {
  return [
    byline(s),
    subject(s),
    scope(s),
    s.hadith_title,
    "«" + s.body + "»",
    s.reason,
    cite(s),
  ]
    .filter(Boolean)
    .join("\n");
}
export function QuoteCard({ s }: { s: Statement }) {
  const url =
    s.kind === "راو" && s.subject
      ? "/narrator/" + s.subject
      : s.cluster
        ? "/madar/" +
          s.cluster +
          (s.kind === "طريق" && s.label
            ? "#" + encodeURIComponent(s.label)
            : "#critics")
        : s.hadith
          ? "/hadith/" + s.hadith
          : null;
  return (
    <article>
      <div className="il-head">
        <b className="text-[var(--rose)]">{s.critic}</b>
        {url ? (
          <a className="link" href={url}>
            {subject(s)} ↗
          </a>
        ) : (
          <span>{subject(s)}</span>
        )}
      </div>
      {s.hadith_title && <small>{s.hadith_title}</small>}
      {scope(s) && <small>{scope(s)}</small>}
      <p className="nass">«{s.body}»</p>
      {s.reason && <p>التعليل المسجّل · {s.reason}</p>}
      <small>{cite(s)}</small>
      {s.explained != null && (
        <small>{s.explained ? "مفسّر في السجل" : "غير مفسّر في السجل"}</small>
      )}
    </article>
  );
}
function Metrics({
  rows,
  title,
  select,
  term,
}: {
  rows: Statement[];
  title: string;
  select: (v: string) => void;
  term: string;
}) {
  const p = useMemo(() => profile(rows), [rows]);
  const word = term || p.terms[0]?.word;
  const sample = word ? usage(rows, word) : null;
  return (
    <article>
      <div className="il-head">
        <b>{title}</b>
        <span>
          {p.count} نقلًا · {p.subjects} موضوعًا معيّنًا
        </span>
      </div>
      <div className="cm-metrics">
        {[
          ["إحالة إلى موضع", p.citations],
          ["واسطة مذكورة", p.via],
          ["تعليل مسجّل", p.reasons],
          ["تقييد بشيخ", p.scoped],
        ].map(([label, n]) => (
          <div key={label}>
            <strong>{n}</strong>
            <small>{label}</small>
          </div>
        ))}
      </div>
      <small>
        ضمن هذه العيّنة · {p.comparisons.length} مواضع متكررة، منها{" "}
        {p.comparisons.filter((x) => x.same).length} متطابقة اللفظ.
      </small>
      {p.kinds.map((x) => (
        <div className="cm-bar" key={x.kind}>
          <span>{x.kind}</span>
          <progress value={x.count} max={p.count} aria-label={x.kind} />
          <b>{x.count}</b>
        </div>
      ))}
      <div className="il-groups">
        {p.terms.map((x) => (
          <button
            key={x.word}
            aria-pressed={term === x.word}
            className={term === x.word ? "il-main" : ""}
            onClick={() => select(term === x.word ? "" : x.word)}
          >
            {x.word} · {x.count}
          </button>
        ))}
      </div>
      {sample && sample.count > 0 && (
        <div className="cm-usage">
          <b>سياق استعمال «{word}»</b>
          <p>
            ورد اللفظ في {sample.count} من {p.count} نقلًا، منها{" "}
            {sample.narrators} في الرواة. بعد جمع النصوص المتطابقة في الموضوع
            والقيد نفسه يبقى {sample.distinct}.
          </p>
          {sample.qualified.length > 0 ? (
            <details>
              <summary>
                نصوص فيها عبارات تقييد أو استدراك محتملة (
                {sample.qualified.length})
              </summary>
              <small>
                اشتراك العبارتين في نص واحد لا يعني أن القيد يعود إلى اللفظ
                المختار. راجع سياق كل نقل.
              </small>
              <div className="il-scroll">
                {sample.qualified.map((s) => (
                  <div key={s.id}>
                    <b>
                      {subject(s)} ·{" "}
                      {markers.filter((m) => contains(s.body, m)).join("، ")}
                    </b>
                    <p>«{s.body}»</p>
                    <small>{cite(s)}</small>
                  </div>
                ))}
              </div>
            </details>
          ) : (
            <small>
              لم تُرصد إحدى صيغ التقييد المختارة مع اللفظ. قد يتضمن النص قيدًا
              بصيغة أخرى.
            </small>
          )}
        </div>
      )}
      {!p.count && <small>لا توجد أقوال ضمن هذا النطاق.</small>}
    </article>
  );
}
function Review({ rows, book }: { rows: Statement[]; book: Book }) {
  const [reason, write] = useState(""),
    [saved, mark] = useState("");
  const watched = rows.find((r) =>
    book.items.some((i) => i.fact[0] === "critic:" + r.id),
  );
  function save() {
    const key = "personal:" + crypto.randomUUID();
    const entry = revise(
      book.entries,
      {
        title:
          "استقراء · " +
          [...new Set(rows.map(byline))].join(" و ") +
          " · " +
          subject(rows[0]),
        body:
          rows.map(transcript).join("\n\n") +
          "\n\nاستنتاج الباحث · " +
          reason.trim(),
        source: rows.map(cite).join("\n"),
      },
      key,
      "استنتاج الباحث",
      reason,
    );
    book.save(
      entry,
      [],
      undefined,
      watched ? "critic:" + watched.id : undefined,
    );
    mark(key);
  }
  return (
    <div>
      <label>
        استنتاج الباحث من النصوص المعروضة
        <textarea
          rows={2}
          disabled={!!saved}
          value={reason}
          onChange={(e) => write(e.target.value)}
        />
      </label>
      <small>
        تُحفظ النصوص وإحالاتها في دفتر هذا المدار.{" "}
        {watched
          ? "يرتبط التنبيه المباشر بالقول رقم " + watched.id
          : "لا يوجد ارتباط مباشر بأدلة هذا المدار."}
      </small>
      {saved ? (
        <a
          href="#decisions"
          className="link"
          onClick={() => book.showHistory({ thread: saved })}
        >
          عرض الاستنتاج في السجل
        </a>
      ) : (
        <button className="il-main" disabled={!reason.trim()} onClick={save}>
          حفظ الاستنتاج وإحالاته
        </button>
      )}
      <small role="status">{book.message}</small>
    </div>
  );
}
export function Methods({
  rows,
  book,
  initial = "",
}: {
  rows: Statement[];
  book?: Book;
  initial?: string;
}) {
  const [local, narrow] = useState(!!book);
  const pool = useMemo(
    () => (local && book ? rows.filter((s) => related(s, book.study)) : rows),
    [rows, local, book?.study],
  );
  const options = useMemo(() => directory(pool), [pool]);
  const [primary, pick] = useState(initial),
    [second, compare] = useState(""),
    [query, search] = useState(""),
    [kind, type] = useState(""),
    [term, focus] = useState(""),
    [target, choose] = useState(""),
    [mode, setMode] = useState("all"),
    [id, setId] = useState(0),
    [other, setOther] = useState(0);
  const first = options.find((x) => x.key === primary) ?? options[0];
  const official = first && !["research", "unknown"].includes(first.key);
  const peer = official
    ? options.find((x) => x.key === second && x.key !== first.key)
    : undefined;
  function reset() {
    search("");
    type("");
    focus("");
    choose("");
    setMode("all");
    setId(0);
    setOther(0);
  }
  if (!first)
    return (
      <div>
        <p>لا توجد نقول مرتبطة بهذا النطاق.</p>
        {local && (
          <button onClick={() => narrow(false)}>استعراض جميع النقول</button>
        )}
      </div>
    );
  const selected = pool.filter(
    (s) => identity(s) === first.key || identity(s) === peer?.key,
  );
  const targets = [
    ...new Map(
      selected
        .filter((s) => s.subject != null && (!kind || s.kind === kind))
        .map((s) => [s.kind + "-" + s.subject, subject(s)]),
    ).entries(),
  ];
  const data = selected.filter(
    (s) =>
      (!kind || kind === s.kind) &&
      (!target || target === s.kind + "-" + s.subject) &&
      (!query ||
        plain(
          [
            s.body,
            s.critic,
            s.reason,
            subject(s),
            scope(s),
            cite(s),
            s.hadith_title,
          ].join(" "),
        ).includes(plain(query))),
  );
  const buckets = profile(data).comparisons.filter(
    (x) => !peer || new Set(x.group.map(identity)).size === 2,
  );
  const same = buckets.filter((x) => x.same).length;
  const allowed = new Set(
    buckets
      .filter((x) => mode === "repeat" || x.same === (mode === "same"))
      .flatMap((x) => x.group),
  );
  const listed = data.filter(
    (s) =>
      (!term || contains(s.body, term)) && (mode === "all" || allowed.has(s)),
  );
  const current = listed.find((s) => s.id === id) ?? listed[0];
  const partners =
    current && official && comparisonKey(current)
      ? data.filter(
          (s) =>
            s.id !== current.id &&
            comparisonKey(s) === comparisonKey(current) &&
            (!peer || identity(s) !== identity(current)),
        )
      : [];
  const pair = partners.find((s) => s.id === other) ?? partners[0];
  const shown = current ? [current, ...(pair ? [pair] : [])] : [];
  function option(s: Statement) {
    return (
      <option key={s.id} value={s.id}>
        {s.id} · {s.critic} · {subject(s)} · {s.body.slice(0, 62)}
      </option>
    );
  }
  function exportList() {
    download(
      "critics-" + (book?.study.id ?? "all") + ".txt",
      [
        "مختبر تخريج الحديث · النقول المطابقة",
        local ? "مدار " + book?.study.id : "جميع السجلات",
        "عدد النقول " + listed.length,
        "التكرار اللفظي وحده لا يثبت مذهبًا للناقد.",
        ...listed.map(transcript),
      ].join("\n\n"),
    );
  }
  return (
    <div className="cm">
      <div className="il-head">
        <h3>استقراء أقوال النقاد</h3>
        <span>{pool.length} سجلًا في النطاق</span>
        {book && (
          <label>
            <input
              type="checkbox"
              checked={local}
              onChange={(e) => {
                narrow(e.target.checked);
                reset();
                pick("");
                compare("");
              }}
            />
            هذا المدار فقط
          </label>
        )}
      </div>
      <div className="il-row">
        <label>
          الناقد أو فئة النقول
          <select
            value={first.key}
            onChange={(e) => {
              pick(e.target.value);
              compare("");
              reset();
            }}
          >
            {options.map((x) => (
              <option key={x.key} value={x.key}>
                {x.name} ({x.count})
              </option>
            ))}
          </select>
        </label>
        {official && (
          <label>
            المقارنة مع
            <select
              value={peer?.key ?? ""}
              onChange={(e) => {
                compare(e.target.value);
                reset();
              }}
            >
              <option value="">أقوال الناقد نفسه</option>
              {options
                .filter(
                  (x) =>
                    x !== first && !["research", "unknown"].includes(x.key),
                )
                .map((x) => (
                  <option key={x.key} value={x.key}>
                    {x.name}
                  </option>
                ))}
            </select>
          </label>
        )}
      </div>
      {!official ? (
        <p className="il-hint">
          هذه السجلات للعرض فقط، وتُستبعد من استقراء مناهج النقاد.
        </p>
      ) : (
        (first.key.startsWith("name:") || peer?.key.startsWith("name:")) && (
          <small>
            بعض الأسماء بلا معرّف. جُمعت بحسب تطابق الاسم المسجّل، وقد يشترك فيه
            أكثر من شخص.
          </small>
        )
      )}
      <div className="il-row">
        <label>
          مجال القول
          <select
            value={kind}
            onChange={(e) => {
              type(e.target.value);
              choose("");
              focus("");
              setMode("all");
            }}
          >
            <option value="">كل المجالات</option>
            {[...new Set(selected.map((s) => s.kind))].map((x) => (
              <option key={x}>{x}</option>
            ))}
          </select>
        </label>
        <label>
          الراوي أو موضوع الحكم
          <select
            value={target}
            onChange={(e) => {
              choose(e.target.value);
              focus("");
              setMode("all");
            }}
          >
            <option value="">جميع الموضوعات</option>
            {targets.map(([k, label]) => (
              <option key={k} value={k}>
                {label}
              </option>
            ))}
          </select>
        </label>
        <label>
          النص أو المصدر أو الشيخ
          <input
            type="search"
            value={query}
            onChange={(e) => {
              search(e.target.value);
              focus("");
              setMode("all");
            }}
          />
        </label>
      </div>
      {official && (
        <>
          <small>
            تلخّص البطاقات كامل العيّنة المحددة أعلاه. اختيار اللفظ أو نوع
            المقارنة يرشّح قائمة النقول أسفلها فقط. الأعداد للسجلات وقد تتكرر
            النقول وتتداخل فئات التوثيق. اختر لفظًا لرؤية سياقه، فقد يرد منفيًا أو
            منقولًا عن غير الناقد.
          </small>
          <div className={peer ? "il-pair" : ""}>
            {[first, ...(peer ? [peer] : [])].map((x) => (
              <Metrics
                key={x.key}
                title={x.name}
                rows={data.filter((s) => identity(s) === x.key)}
                select={focus}
                term={term}
              />
            ))}
          </div>
          <div className="il-row">
            <label>
              المقارنة في الموضوع والقيد نفسيهما
              <select
                value={mode}
                onChange={(e) => {
                  setMode(e.target.value);
                  focus("");
                }}
              >
                <option value="all">كل النقول</option>
                <option value="repeat">
                  مواضع قابلة للمقارنة ({buckets.length})
                </option>
                <option value="same">تطابق لفظي ({same})</option>
                <option value="different">
                  اختلاف لفظي ({buckets.length - same})
                </option>
              </select>
            </label>
            <button onClick={reset}>مسح المرشّحات</button>
          </div>
          <small>
            تتطلب المقارنة وحدة نوع الهدف ومعرّفه وقيد الشيخ والراوي الذي بُني
            عليه الحكم ونوع الحكم المسجّل. غياب القيد من السجل لا يثبت الإطلاق.
            اختلاف العبارة لا يكفي لإثبات التناقض.
          </small>
        </>
      )}
      <div className="il-head">
        <b>
          النقول المطابقة · {listed.length}
          {term ? " · " + term : ""}
        </b>
        <button disabled={!listed.length} onClick={exportList}>
          تنزيل النقول وإحالاتها
        </button>
      </div>
      {current ? (
        <>
          <div className="il-row">
            <label>
              النقل المختار
              <select
                value={current.id}
                onChange={(e) => {
                  setId(Number(e.target.value));
                  setOther(0);
                }}
              >
                {listed.map(option)}
              </select>
            </label>
            {pair && (
              <label>
                نقل للمقارنة في السياق نفسه
                <select
                  value={pair.id}
                  onChange={(e) => setOther(Number(e.target.value))}
                >
                  {partners.map(option)}
                </select>
              </label>
            )}
          </div>
          {pair && (
            <small>
              {plain(current.body) === plain(pair.body)
                ? "اللفظ متطابق بعد حذف التشكيل والترقيم. راجع استقلال المصدرين."
                : "اللفظ مختلف. افحص جهة الحكم وواسطة النقل."}
            </small>
          )}
          <div className={pair ? "il-pair" : ""}>
            {shown.map((s) => (
              <QuoteCard key={s.id} s={s} />
            ))}
          </div>
          {book && official && (
            <Review
              book={book}
              key={shown.map((x) => x.id).join("-")}
              rows={shown}
            />
          )}
        </>
      ) : (
        <p>لا توجد نقول تطابق هذه المرشّحات.</p>
      )}
    </div>
  );
}
export default function StudyMethods({ book }: { book: Book }) {
  const panel = useRef<HTMLDetailsElement>(null);
  useEffect(() => {
    function open() {
      if (location.hash === "#methods" && panel.current)
        panel.current.open = true;
    }
    open();
    window.addEventListener("hashchange", open);
    return () => window.removeEventListener("hashchange", open);
  }, []);
  const [rows, set] = useState<Statement[]>(),
    [status, msg] = useState("");
  async function load() {
    msg("جارٍ تحميل النقول…");
    try {
      const response = await fetch("/api/critics", { cache: "no-store" });
      if (!response.ok) throw Error();
      const data = await response.json();
      if (!Array.isArray(data)) throw Error();
      set(data);
      msg("");
    } catch {
      msg("تعذّر تحميل النقول.");
    }
  }
  return (
    <details
      ref={panel}
      id="methods"
      className="il-review"
      onToggle={(e) => {
        if (e.currentTarget.open && !rows && !status) void load();
      }}
    >
      <summary>تحليل مناهج النقاد واستقراء أحكامهم</summary>
      {rows ? (
        <>
          <a className="link" href={"/critics?hadith=" + book.study.hadith}>
            الموسوعة التراكمية لهذا الحديث ←
          </a>
          <Methods
            rows={rows}
            book={book}
            initial={
              new URLSearchParams(window.location.search).get("critic") || ""
            }
          />
        </>
      ) : (
        <small role="status">
          {status}
          {status.startsWith("تعذّر") && (
            <button onClick={load}>إعادة المحاولة</button>
          )}
        </small>
      )}
    </details>
  );
}
