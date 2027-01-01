"use client";
import { useState, useEffect } from "react";
import { kinds } from "./dependencies";
import { norm } from "@/lib/arabic";
import type { Study } from "./engine";
import type { useBook } from "./Panels";
import {
  currentDecisions,
  threadOf,
  versionId,
  revise,
  type Entry,
} from "./research";

type Book = ReturnType<typeof useBook>;
type Snapshot = {
  id: string;
  at: string;
  entry: Entry;
  outcome: string;
  reason: string;
  record?: number;
  current?: boolean;
};
function date(at: string) {
  return at && Number.isFinite(Date.parse(at))
    ? new Date(at).toISOString().slice(0, 19).replace("T", " ") + " UTC"
    : "تاريخ غير مسجل";
}
function label(v: Snapshot) {
  return [
    v.current ? "حالية" : "",
    v.record ? "حكم رقم " + v.record : "",
    v.outcome,
    date(v.at),
  ]
    .filter(Boolean)
    .join(" · ");
}
function fields(v: Snapshot) {
  return {
    الموضوع: v.entry.title,
    النتيجة: v.outcome,
    "نص القرار": v.entry.body,
    التعليل: v.reason,
    التوثيق: v.entry.source,
  };
}
function Card({
  v,
  other,
  list,
}: {
  v: Snapshot;
  other?: Snapshot;
  list: Snapshot[];
}) {
  const from = list.find((x) => x.id === v.entry.revision?.restored);
  return (
    <article>
      <small>
        {v.record ? "حكم مسجّل في التطبيق" : "دفتر الباحث"} · {date(v.at)}
      </small>
      {v.entry.revision?.watch && (
        <small>
          {
            {
              saved: "بدأت المتابعة",
              baseline: "تسجيل أساس المقارنة",
              checking: "فتح التحقيق",
              confirmed: "إعادة الاعتماد",
              changed: "مراجعة القرار",
            }[v.entry.revision.watch.stage]
          }
        </small>
      )}
      {from && <small>استعادة من {label(from)}</small>}
      {Object.entries(fields(v)).map(([key, value]) => (
        <div
          key={key}
          className={
            other &&
            value !== fields(other)[key as keyof ReturnType<typeof fields>]
              ? "changed"
              : ""
          }
        >
          <b>{key}</b>
          <div className="whitespace-pre-wrap">{value || "غير مسجل"}</div>
        </div>
      ))}
    </article>
  );
}

function Timeline({
  list,
  book,
  select,
}: {
  list: Snapshot[];
  book: Book;
  select: (t: string) => void;
}) {
  const [a, setA] = useState(""),
    [b, setB] = useState(""),
    [writing, write] = useState(!list.length);
  const first = list.find((x) => x.id === a) ?? list[0];
  const rest = list.filter((x) => x !== first);
  const second = rest.find((x) => x.id === b) ?? rest[0];
  const heads = list.filter((x) => x.current);
  const thread = first?.record
    ? "record:" + first.record
    : first
      ? threadOf(first.entry)
      : "";
  const locked = /^(balance|review):/.test(thread);
  const restore =
    first && !first.record && (!first.current || heads.length > 1);
  const existing =
    first?.record && book.entries.some((e) => threadOf(e) === thread);
  function picker(
    v: Snapshot,
    items: Snapshot[],
    title: string,
    change: (id: string) => void,
  ) {
    return (
      <label>
        {title}
        <select
          value={v.id}
          onChange={(e) => {
            change(e.target.value);
            write(false);
          }}
        >
          {items.map((x) => (
            <option key={x.id} value={x.id}>
              {list.length - list.indexOf(x)} · {label(x)}
            </option>
          ))}
        </select>
      </label>
    );
  }
  return (
    <>
      {heads.length > 1 && (
        <p role="alert">
          توجد مراجعات متوازية. قارن النسخ الحالية قبل اعتماد إحداها. سيبقى كل
          ما سبق في السجل.
        </p>
      )}
      {first && (
        <>
          <div className="il-row">
            {picker(first, list, "النسخة المختارة", setA)}
            {second && picker(second, rest, "قارن مع", setB)}
          </div>
          {second && <small>الحقول المظللة مختلفة بين النسختين.</small>}
          <div className={second ? "il-pair" : ""}>
            <Card v={first} other={second} list={list} />
            {second && <Card v={second} other={first} list={list} />}
          </div>
          {!writing && (
            <div>
              {existing ? (
                <button onClick={() => select(thread)}>
                  عرض مراجعتي لهذا الحكم
                </button>
              ) : restore || !locked ? (
                <button onClick={() => write(true)}>
                  {first.record
                    ? "مراجعة في دفتري"
                    : restore
                      ? "اعتماد هذه النسخة"
                      : "مراجعة جديدة"}
                </button>
              ) : (
                <a
                  className="link"
                  href={
                    thread.startsWith("review:")
                      ? first?.entry.title.startsWith("تدقيق · ") ? "#audit" : "#investigation"
                      : "#investigate-pair"
                  }
                >
                  العودة إلى أداة التحقيق لتسجيل مراجعة
                </a>
              )}
            </div>
          )}
        </>
      )}
      {writing && (
        <form
          key={first?.id}
          onSubmit={(e) => {
            e.preventDefault();
            const data = new FormData(e.currentTarget);
            const val = (k: string) => String(data.get(k) ?? "").trim();
            const entry = restore
              ? first.entry
              : {
                  title: val("title"),
                  body: val("body"),
                  source: val("source"),
                };
            const outcome = restore ? first.outcome : val("outcome");
            const reason = val("reason");
            if (
              ![entry.title, entry.body, entry.source, outcome, reason].every(
                (x) => x.trim(),
              )
            )
              return book.notify("أكمل حقول القرار والتوثيق والتعليل");
            const t = thread || "personal:" + crypto.randomUUID();
            book.save(
              revise(
                book.entries,
                entry,
                t,
                outcome,
                reason,
                restore ? first.id : "",
              ),
              restore ? undefined : val("route") ? [Number(val("route"))] : [],
              restore ? undefined : val("link"),
              restore ? undefined : val("pin"),
            );
            write(false);
            setA("");
            setB("");
            select(t);
          }}
        >
          <h3>{restore ? "اعتماد نسخة محفوظة" : "قرار في دفتر الباحث"}</h3>
          {!restore && (
            <>
              <div className="il-row">
                <label>
                  موضوع القرار
                  <input
                    required
                    name="title"
                    defaultValue={first?.entry.title}
                  />
                </label>
                <label>
                  النتيجة
                  <input
                    required
                    name="outcome"
                    defaultValue={first?.outcome}
                  />
                </label>
              </div>
              <div className="il-row">
                <label>
                  نطاق متابعة الأدلة
                  <select
                    name="route"
                    defaultValue={
                      first?.entry.revision?.watch?.routes[0] ??
                      book.study.judgments?.find(
                        (j) => j.id === first?.record && j.target === "طريق",
                      )?.subject ??
                      ""
                    }
                  >
                    <option value="">المدار كاملًا</option>
                    {book.study.routes.map((r) => (
                      <option key={r.id} value={r.id}>
                        {r.code}
                      </option>
                    ))}
                  </select>
                </label>
                <label>
                  قرار أستند إليه
                  <select
                    name="link"
                    defaultValue={first?.entry.revision?.watch?.link ?? ""}
                  >
                    <option value="">بلا ارتباط</option>
                    {[
                      ...new Map(
                        book.decisions.map((e) => [threadOf(e), e]),
                      ).entries(),
                    ]
                      .filter(([k]) => k !== thread)
                      .map(([k, e]) => (
                        <option value={k} key={k}>
                          {e.title}
                        </option>
                      ))}
                  </select>
                </label>
              </div>
              <label>
                دليل أعتمد عليه مباشرة
                <select
                  name="pin"
                  defaultValue={first?.entry.revision?.watch?.pin ?? ""}
                >
                  <option value="">بلا تحديد إضافي</option>
                  {book.items.map(({ fact: [k, , title] }) => (
                    <option key={k} value={k}>
                      {kinds[k.split(":")[0]]} · {title}
                    </option>
                  ))}
                </select>
              </label>
              <label>
                نص القرار
                <textarea
                  required
                  name="body"
                  rows={3}
                  defaultValue={first?.entry.body}
                />
              </label>
              <label>
                المصدر والإحالة
                <textarea
                  required
                  name="source"
                  defaultValue={first?.entry.source}
                />
              </label>
            </>
          )}
          <label>
            التعليل وسبب المراجعة
            <textarea required name="reason" />
          </label>
          <small>
            يُحفظ القرار في دفترك كنسخة إضافية ولا يُحذف من السجل أو يغيّر حكم
            التطبيق.
          </small>
          <button className="il-main">حفظ نسخة القرار</button>
          {first && (
            <button type="button" onClick={() => write(false)}>
              إلغاء
            </button>
          )}
        </form>
      )}
      <small role="status">{book.message}</small>
    </>
  );
}

export default function History({ study, book }: { study: Study; book: Book }) {
  const [query, search] = useState(""),
    [scope, filter] = useState(""),
    [selected, pick] = useState("");
  function select(t: string) {
    search("");
    filter("");
    pick(t);
  }
  useEffect(() => {
    if (book.focusHistory.thread) select(book.focusHistory.thread);
  }, [book.focusHistory]);
  const groups = new Map<string, Snapshot[]>();
  function append(key: string, v: Snapshot) {
    const list = groups.get(key) ?? [];
    list.push(v);
    groups.set(key, list);
  }
  const active = new Set(currentDecisions(book.entries));
  for (const entry of [...book.entries].reverse()) {
    const key = threadOf(entry);
    if (!key) continue;
    const r = entry.revision;
    append(key, {
      entry,
      current: active.has(entry),
      id: versionId(entry),
      at: r?.at ?? "",
      outcome:
        r?.outcome ??
        (entry.review
          ? entry.review.state === "reviewed"
            ? "تمت المراجعة"
            : "مؤجلة"
          : "قرار سابق"),
      reason: r?.reason ?? "",
    });
  }
  for (const j of study.judgments ?? []) {
    const target =
      j.target +
      " " +
      (j.target === "طريق"
        ? (study.routes.find((x) => x.id === j.subject)?.code ?? j.subject)
        : j.subject);
    const snapshot = {
      id: "db:" + j.id,
      record: j.id,
      at: j.at,
      outcome: j.outcome,
      reason: j.reason,
      entry: {
        title: target,
        body: j.body,
        source: ["حكم رقم " + j.id, j.author, date(j.at)]
          .filter(Boolean)
          .join(" · "),
      },
    };
    append("db:" + target, snapshot);
    if (groups.has("record:" + j.id)) append("record:" + j.id, snapshot);
  }
  useEffect(()=>{
    function reveal(e:Event){
      const match=[...groups].find(([key,versions])=>key.startsWith("db:")&&versions.some(v=>v.record===(e as CustomEvent).detail));
      if(match)select(match[0]);
    }
    window.addEventListener("study:decision",reveal);
    return ()=>window.removeEventListener("study:decision",reveal);
  });
  const options = [...groups].filter(
    ([k, list]) =>
      (scope === "conflict"
        ? list.filter((x) => x.current).length > 1
        : !scope || k.startsWith("db:") === (scope === "db")) &&
      (!query ||
        list.some((x) =>
          norm(Object.values(fields(x)).join(" ")).includes(norm(query)),
        )),
  );
  for (const [, list] of options)
    list.sort(
      (a, b) =>
        Number(!!b.current) - Number(!!a.current) ||
        Number(!!a.record) - Number(!!b.record) ||
        b.at.localeCompare(a.at),
    );
  const choice = options.find(([k]) => k === selected) ?? options[0];
  const creating = selected === "new";
  return (
    <section id="decisions">
      <div className="il-head">
        <h3>سجل القرارات العلمية وتاريخ المراجعات</h3>
        <button onClick={() => select("new")}>قرار جديد</button>
      </div>
      <small>
        أحكام التطبيق للقراءة فقط. ترتبط مراجعاتك بهذا المدار وتُزامن مع الأجهزة
        المرتبطة بدفترك.
      </small>
      <div className="il-row">
        <label>
          بحث في جميع النسخ
          <input
            type="search"
            value={query}
            onChange={(e) => {
              search(e.target.value);
              pick("");
            }}
          />
        </label>
        <label>
          نطاق البحث
          <select
            value={scope}
            onChange={(e) => {
              filter(e.target.value);
              pick("");
            }}
          >
            <option value="">الكل</option>
            <option value="db">أحكام التطبيق</option>
            <option value="mine">دفتر الباحث</option>
            <option value="conflict">مراجعات متوازية</option>
          </select>
        </label>
      </div>
      {options.length > 0 && (
        <label>
          الموضوع ({options.length})
          <select
            value={creating ? "new" : choice[0]}
            onChange={(e) => pick(e.target.value)}
          >
            {creating && <option value="new">قرار جديد</option>}
            {options.map(([key, list]) => (
              <option key={key} value={key}>
                {key.startsWith("db:") ? "التطبيق" : "دفتري"} ·{" "}
                {list[0].entry.title} ({list.length})
              </option>
            ))}
          </select>
        </label>
      )}
      {creating || choice ? (
        <Timeline
          key={
            creating
              ? "new"
              : choice[0] +
                choice[1]
                  .filter((x) => x.current)
                  .map((x) => x.id)
                  .join()
          }
          list={creating ? [] : choice[1]}
          book={book}
          select={select}
        />
      ) : (
        <p>لا توجد قرارات مطابقة.</p>
      )}
    </section>
  );
}
