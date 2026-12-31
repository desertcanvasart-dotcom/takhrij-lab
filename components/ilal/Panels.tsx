"use client";
import { useEffect, useMemo, useState } from "react";
import { norm } from "@/lib/arabic";
import {
  chronology,
  contrast,
  edges,
  evidenceLabel,
  geography,
  readBook,
  relevant,
  type Context,
  type Entry,
} from "./research";
import type { Study, Route, Person } from "./engine";

export function download(name: string, text: string) {
  const url = URL.createObjectURL(
    new Blob([text], {
      type: name.endsWith(".json")
        ? "application/json"
        : "text/plain;charset=utf-8",
    }),
  );
  const link = document.createElement("a");
  link.href = url;
  link.download = name;
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 2000);
}
export type Save = (entry: Entry) => void;
export function useBook(study: Study) {
  const key = "takhrij:madar:" + study.id;
  const [entries, set] = useState<Entry[]>([]),
    [message, notify] = useState("");
  const [raw, snapshot] = useState<string | null>(null);
  useEffect(() => {
    try {
      const v = localStorage.getItem(key);
      set(v ? readBook(v, key) : []);
      snapshot(v);
    } catch {
      notify("تعذّر فتح الدفتر المحلي. نزّل نسخة قبل مغادرة الصفحة.");
    }
  }, [key]);
  const pack = (items: Entry[]) =>
    JSON.stringify({ key, entries: items }, null, 2);
  function commit(items: Entry[]) {
    set(items);
    try {
      if (localStorage.getItem(key) !== raw) {
        notify(
          "تغيّر الدفتر في نافذة أخرى. نزّل نسخة من هنا ثم أعد التحميل والاستيراد.",
        );
        return;
      }
      const v = pack(items);
      localStorage.setItem(key, v);
      snapshot(v);
      notify("حُفظ الدفتر على هذا الجهاز");
    } catch {
      notify("الحفظ المحلي غير متاح. نزّل نسخة قبل إغلاق الصفحة.");
    }
  }
  function save(entry: Entry) {
    if (
      entries.some(
        (x) =>
          x.title === entry.title &&
          x.body === entry.body &&
          x.source === entry.source,
      )
    )
      return notify("سبق حفظ هذه الملاحظة");
    commit([...entries, entry]);
  }
  async function restore(file?: File) {
    if (!file) return;
    try {
      const merged = new Map(entries.map((e) => [JSON.stringify(e), e]));
      for (const e of readBook(await file.text(), key))
        merged.set(JSON.stringify(e), e);
      commit([...merged.values()]);
    } catch {
      notify("تحقق من ملف الدفتر ورقم المدار. لم تُستبدل الملاحظات.");
    }
  }
  return {
    entries,
    message,
    save,
    commit,
    restore,
    backup: () => download("madar-" + study.id + ".json", pack(entries)),
  };
}
type Props = {
  study: Study;
  context: Context;
  book: ReturnType<typeof useBook>;
  pair: Route[];
};

export function Notebook({ book, study, pair }: Props) {
  const [note, write] = useState(""),
    [edit, setEdit] = useState(-1);
  const references = pair
    .map((r) => r.code + " · " + r.sources.join("، "))
    .join("\n");
  const refs = [...new Set(book.entries.map((e) => e.source))];
  function report() {
    return [
      study.title,
      window.location.href.split("#")[0],
      ...book.entries.map(
        (e) => e.title + " [" + (refs.indexOf(e.source) + 1) + "]\n" + e.body,
      ),
      "المراجع",
      ...refs.map((s, i) => "[" + (i + 1) + "] " + s),
    ].join("\n\n");
  }
  return (
    <details id="ilal-notes" className="il-review">
      <summary>دفتر الباحث · {book.entries.length}</summary>
      <small>
        يحفظ هذا المتصفح ملاحظات هذا المدار فقط. نزّل نسخة لنقلها إلى جهاز آخر.
      </small>
      <label>
        ملاحظة مع إحالات الطرق
        <textarea
          rows={3}
          value={note}
          onChange={(e) => write(e.target.value)}
        />
      </label>
      <button
        className="il-main"
        disabled={!note.trim()}
        onClick={() => {
          if (edit < 0)
            book.save({
              title: "ملاحظة الباحث",
              body: note.trim(),
              source: references || study.title,
            });
          else
            book.commit(
              book.entries.map((e, i) =>
                i === edit ? { ...e, body: note.trim() } : e,
              ),
            );
          setEdit(-1);
          write("");
        }}
      >
        {edit < 0 ? "إضافة إلى الدفتر" : "حفظ التعديل"}
      </button>
      {edit >= 0 && (
        <button
          onClick={() => {
            write("");
            setEdit(-1);
          }}
        >
          إلغاء
        </button>
      )}
      <div className="il-row">
        <button onClick={book.backup}>نسخة احتياطية</button>
        <button
          disabled={!book.entries.length}
          onClick={() => download("research-" + study.id + ".txt", report())}
        >
          تنزيل البحث بالمراجع
        </button>
        <label>
          دمج نسخة محفوظة
          <input
            type="file"
            accept=".json"
            onChange={(e) => {
              void book.restore(e.target.files?.[0]);
              e.target.value = "";
            }}
          />
        </label>
      </div>
      {book.entries.map((entry, i) => (
        <article key={i}>
          <b>
            {entry.title} [{refs.indexOf(entry.source) + 1}]
          </b>
          <div className="whitespace-pre-wrap">{entry.body}</div>
          <small>{entry.source}</small>
          <div>
            <button
              onClick={() => {
                write(entry.body);
                setEdit(i);
              }}
            >
              تحرير
            </button>
            <button
              disabled={edit >= 0}
              onClick={() => {
                if (confirm("حذف هذه الملاحظة من دفتر الجهاز؟"))
                  book.commit(book.entries.filter((_, n) => n !== i));
              }}
            >
              حذف
            </button>
          </div>
        </article>
      ))}
    </details>
  );
}

function bio(p: Person, context: Context) {
  const b = context.profiles[p.id];
  const span = (a: number | null, b: number | null) =>
    a === b ? (a ?? "؟") : (a ?? "؟") + "–" + (b ?? "؟");
  return [
    p.name,
    "#" + p.id,
    p.grade,
    p.flags?.join("، "),
    b?.aliases.join("، "),
    b
      ? "مولد " +
        span(b.born, b.latestBirth) +
        " · وفاة " +
        span(b.earliestDeath, b.died)
      : "",
    p.death ? "تقدير الفهرس " + p.death : "",
    p.nisba ? "نسبة " + p.nisba : "",
    b?.places
      .map((x) =>
        [x.kind, x.place, x.period, x.source].filter(Boolean).join(" "),
      )
      .join("، "),
    b?.source,
  ]
    .filter(Boolean)
    .join(" · ");
}
export function Connections({ study, context, book, pair }: Props) {
  const [search, query] = useState(""),
    [edge, choose] = useState("");
  const links = useMemo(() => edges(study.routes), [study]);
  const clean = (v: string) =>
    norm(v)
      .replace(/(^| )ابن /g, "$1بن ")
      .replace(/^اب[ايو] /, "ابو ");
  const matches = links.filter((x) =>
    [x.a, x.b].some((p) =>
      [p.name, ...(context.profiles[p.id]?.aliases ?? [])].some((n) =>
        clean(n).includes(clean(search)),
      ),
    ),
  );
  const value = (e: (typeof links)[number]) => e.a.id + "-" + e.b.id;
  const link =
    matches.find((e) => value(e) === edge) ??
    matches.find((e) =>
      e.codes.some((code) => pair.some((r) => r.code === code)),
    ) ??
    matches[0];
  const a = context.profiles[link?.a.id],
    b = context.profiles[link?.b.id];
  const label = link ? link.a.name + " عن " + link.b.name : "";
  const hearing = link
    ? context.hearing
        .filter((h) => h.student === link.a.id && h.teacher === link.b.id)
        .map((h) => h.text)
    : [];
  const text = link
    ? [
        bio(link.a, context),
        bio(link.b, context),
        chronology(a, b),
        geography(a, b),
        ...hearing,
        "اشتراك البلد أو المعاصرة وحدهما لا يثبتان السماع.",
      ].join("\n")
    : "";
  return (
    <details className="il-review">
      <summary>تحقيق الرواة والاتصال · {links.length} صلة</summary>
      <div className="il-row">
        <label>
          اسم أو كنية
          <input
            value={search}
            onChange={(e) => {
              query(e.target.value);
              choose("");
            }}
          />
        </label>
        <label>
          الراوي وشيخه
          <select
            value={link ? value(link) : ""}
            onChange={(e) => choose(e.target.value)}
          >
            {matches.map((x) => (
              <option key={value(x)} value={value(x)}>
                {x.a.name} #{x.a.id} عن {x.b.name} #{x.b.id}
              </option>
            ))}
          </select>
        </label>
      </div>
      {link ? (
        <>
          <div className="whitespace-pre-wrap">{text}</div>
          <small>{link.codes.join(" · ")}</small>
          <div>
            {[link.a, link.b].map((p, i) => (
              <a
                key={i}
                className="link me-4"
                href={p.rid ? "/rawi/" + p.rid : "/narrator/" + p.id}
              >
                {p.name}
              </a>
            ))}
            <button
              onClick={() =>
                book.save({
                  title: label,
                  body: text,
                  source: link.codes
                    .map(
                      (code) =>
                        code +
                        " · " +
                        study.routes
                          .find((r) => r.code === code)
                          ?.sources.join("، "),
                    )
                    .join("\n"),
                })
              }
            >
              توثيق الصلة
            </button>
          </div>
        </>
      ) : (
        <p>لا صلة مطابقة في الأسانيد الموحّدة.</p>
      )}
    </details>
  );
}

function OpinionForm({ pair, book }: Props) {
  const [code, setCode] = useState(pair[0]?.code);
  const route = pair.find((r) => r.code === code);
  const [pos, move] = useState(0);
  const person = route?.chain[pos];
  const teacher = route?.chain[pos + 1];
  if (!route) return null;
  return (
    <details className="il-review">
      <summary>إضافة قول موثّق إلى دفتر هذا المدار</summary>
      <form
        className="grid gap-2"
        onSubmit={(event) => {
          event.preventDefault();
          if (!person) return;
          const form = event.currentTarget;
          const fields = new FormData(form);
          const value = (k: string) => String(fields.get(k) ?? "").trim();
          const critic = value("critic"),
            kind = value("kind"),
            body = value("body"),
            source = value("source");
          if (!critic || !body || !source) return;
          const specific = teacher && fields.has("specific");
          book.save({
            title: [
              critic,
              kind,
              person.name,
              specific ? "عن " + teacher.name : "",
              route.code,
            ]
              .filter(Boolean)
              .join(" · "),
            body,
            source,
            opinion: {
              route: route.id,
              narrator: person.id,
              teacher: specific ? teacher.id : undefined,
              critic,
              kind,
            },
          });
          form.reset();
          setCode(pair[0].code);
          move(0);
        }}
      >
        <div className="il-row">
          <label>
            الطريق
            <select
              value={code}
              onChange={(e) => {
                setCode(e.target.value);
                move(0);
              }}
            >
              {pair.map((r) => (
                <option key={r.id}>{r.code}</option>
              ))}
            </select>
          </label>
          <label>
            الراوي
            <select value={pos} onChange={(e) => move(+e.target.value)}>
              {route.chain.map((p, i) => (
                <option key={i} value={i}>
                  {p.name} · {p.id}
                </option>
              ))}
            </select>
          </label>
        </div>
        {teacher && (
          <label key={teacher.id}>
            <input type="checkbox" name="specific" />
            خاص بروايته عن {teacher.name}
          </label>
        )}
        <label>
          الناقد
          <input required name="critic" />
        </label>
        <label>
          التصنيف
          <select name="kind">
            {["تعديل", "جرح مفسّر", "جرح مجمل", "قول مركّب", "توقّف"].map((k) => (
              <option key={k}>{k}</option>
            ))}
          </select>
        </label>
        <label>
          نص القول ووجه التقييد
          <textarea name="body" required />
        </label>
        <label>
          المصدر والموضع
          <input required name="source" />
        </label>
        <button className="il-main" disabled={!person}>
          توثيق للمقارنة في هذا الطريق
        </button>
      </form>
    </details>
  );
}
export function Critics({ study, context, book, pair }: Props) {
  const [i, left] = useState(0),
    [j, right] = useState(1),
    [why, write] = useState(""),
    [method, select] = useState("توقف");
  const entries = study.evidence.filter((x) =>
    pair.some((r) => relevant(x, r)),
  );
  const a = entries[i],
    b = entries[j];
  const policy = context.policies.find((p) => p.key === "jarh_mujmal");
  return (
    <details className="il-review">
      <summary>الجرح والتعديل ومقارنة الأدلة · {entries.length}</summary>
      <small>
        تظهر أقوال الطرق المختارة والقرائن العامة للمدار. تحقّق من نطاق كل نقل.
      </small>
      <OpinionForm study={study} pair={pair} book={book} context={context} />
      {a ? (
        <>
          <div className="il-pair">
            {[a, b].map((x, n) =>
              x ? (
                <article key={n}>
                  <select
                    aria-label={n ? "الدليل الثاني" : "الدليل الأول"}
                    value={n ? j : i}
                    onChange={(e) => {
                      const k = +e.target.value;
                      if (n) {
                        if (k === i) left(j);
                        right(k);
                      } else {
                        if (k === j) right(i);
                        left(k);
                      }
                      write("");
                    }}
                  >
                    {entries.map((v, k) => (
                      <option value={k} key={k}>
                        {k + 1} · {evidenceLabel(v, study)}
                      </option>
                    ))}
                  </select>
                  <p className="nass">{x.body}</p>
                  <small>{x.source}</small>
                  <button
                    onClick={() =>
                      book.save({
                        title: evidenceLabel(x, study),
                        body: x.body,
                        source: x.source || study.title,
                      })
                    }
                  >
                    توثيق الدليل
                  </button>
                </article>
              ) : null,
            )}
          </div>
          {b && (
            <>
              <p className="il-hint">{contrast(a, b)}</p>
              {policy && (
                <small>
                  {policy.question} · {policy.value || "قيد المراجعة"} ·{" "}
                  {policy.source}
                </small>
              )}
              <label>
                مسلك الباحث
                <select value={method} onChange={(e) => select(e.target.value)}>
                  {["توقف", "جمع", "ترجيح الأول", "ترجيح الثاني", "تفصيل"].map(
                    (t) => (
                      <option key={t}>{t}</option>
                    ),
                  )}
                </select>
              </label>
              <label>
                وجه الاختيار
                <textarea
                  value={why}
                  onChange={(e) => write(e.target.value)}
                  placeholder="حرّر حال الراوي عند شيخه وزمن السماع واستقلال المصدرين"
                />
              </label>
              <button
                disabled={!why.trim()}
                onClick={() =>
                  book.save({
                    title: "الموازنة · " + method,
                    body: [a, b]
                      .map((x) => evidenceLabel(x, study) + " · " + x.body)
                      .concat(why)
                      .join("\n"),
                    source:
                      [a.source, b.source].filter(Boolean).join("\n") ||
                      study.title,
                  })
                }
              >
                حفظ الموازنة
              </button>
            </>
          )}
        </>
      ) : (
        <p>لا أدلة مسجّلة لهذا الاختيار.</p>
      )}
    </details>
  );
}
