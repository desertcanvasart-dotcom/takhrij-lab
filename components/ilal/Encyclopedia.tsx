"use client";
import { useEffect, useMemo, useState } from "react";
import {
  attributed,
  identity,
  directory,
  plain,
  dossier,
  terminology,
  peerContexts,
  indexContexts,
  updates,
  comparisonKey,
  cite,
  subject,
  type ContextLink,
  type Statement,
  type Connection,
  type Baseline,
} from "@/lib/criticMethods";
import { Methods, QuoteCard, transcript } from "./Methods";
import { download } from "./Panels";
import { versionId } from "./research";
type Props = {
  rows: Statement[];
  links: ContextLink[];
  studies: { id: number; title: string }[];
  hadith?: number;
  initial: string;
};
type Checkpoint = { at: string; records: Baseline };
type Index = Map<number, Connection[]>;
function Follow({
  all,
  index,
  critic,
  show,
}: {
  all: Statement[];
  index: Index;
  critic: string;
  show: (ids: number[]) => void;
}) {
  const key = "takhrij:critic43:" + critic;
  const [baseline, set] = useState<Checkpoint>(),
    [error, warn] = useState("");
  const records = useMemo(
    () =>
      Object.fromEntries(
        all.map((r) => [
          r.id,
          versionId({
            title: critic,
            body: JSON.stringify(r),
            source: JSON.stringify(index.get(r.id)),
          }),
        ]),
      ),
    [all, index, critic],
  );
  useEffect(() => {
    try {
      const value = localStorage.getItem(key);
      if (!value) return;
      const v = JSON.parse(value);
      if (
        !v?.records ||
        typeof v.records !== "object" ||
        !Number.isFinite(Date.parse(v.at)) ||
        !Object.keys(v.records).every((x) => /^\d+$/.test(x))
      )
        throw Error();
      set(v);
    } catch {
      warn("تعذر قراءة نقطة المتابعة على هذا الجهاز.");
    }
  }, [key]);
  const changes = baseline && updates(baseline.records, records);
  function save() {
    try {
      const next = { at: new Date().toISOString(), records };
      localStorage.setItem(key, JSON.stringify(next));
      set(next);
      warn("");
    } catch {
      warn("تعذر حفظ المتابعة في هذا المتصفح.");
    }
  }
  return (
    <div className="ec-watch">
      <div className="il-head">
        <b>متابعة الملف عبر جميع الأحاديث</b>
        <button onClick={save}>
          {baseline ? "تحديث نقطة المتابعة" : "بدء المتابعة"}
        </button>
      </div>
      <small>
        تُحفظ نقطة المقارنة في هذا المتصفح فقط. افتح الصفحة مجددًا لقراءة أحدث
        بيانات التطبيق.
      </small>
      {error && <p role="alert">{error}</p>}
      {changes && baseline && (
        <div role="status">
          منذ {new Date(baseline.at).toLocaleDateString("ar-EG")} ·{" "}
          {changes.added.length} جديدة · {changes.changed.length} معدّلة ·{" "}
          {changes.missing.length} خرجت من الملف
          {!!changes.missing.length && (
            <small>
              أرقام النقول التي لم تعد في الملف · {changes.missing.join("، ")}
            </small>
          )}
          {!!(changes.added.length + changes.changed.length) && (
            <button
              onClick={() =>
                show([...changes.added, ...changes.changed].map(Number))
              }
            >
              قراءة الجديد والمعدّل
            </button>
          )}
        </div>
      )}
    </div>
  );
}
export default function Encyclopedia({
  rows,
  links,
  studies,
  hadith,
  initial,
}: Props) {
  const index = useMemo(() => indexContexts(rows, links), [rows, links]);
  const pool = useMemo(
    () =>
      hadith
        ? rows.filter((r) => index.get(r.id)?.some((c) => c.hadith === hadith))
        : rows,
    [hadith, rows, index],
  );
  const critics = useMemo(() => directory(pool.filter(attributed)), [pool]);
  const [query, search] = useState(""),
    [key, select] = useState(initial);
  const list = critics.filter(
    (c) =>
      plain(c.name).includes(plain(query)) ||
      pool.some(
        (r) => identity(r) === c.key && plain(r.critic).includes(plain(query)),
      ),
  );
  const active = list.find((c) => c.key === key) ?? list[0];
  const url = (k: string) =>
    "/critics?critic=" +
    encodeURIComponent(k) +
    (hadith ? "&hadith=" + hadith : "");
  return (
    <>
      <div className="il-head">
        <h2>دليل النقاد · {critics.length}</h2>
        <small>
          {pool.filter(attributed).length} نقلًا منسوبًا ·{" "}
          {pool.filter((r) => !attributed(r)).length} خارج الاستقراء
        </small>
      </div>
      <div className="il-row">
        <label>
          ابحث باسم الناقد
          <input
            type="search"
            value={query}
            onChange={(e) => search(e.target.value)}
          />
        </label>
        <label>
          ملف الناقد
          <select
            disabled={!active}
            value={active?.key ?? ""}
            onChange={(e) => select(e.target.value)}
          >
            {list.map((c) => (
              <option key={c.key} value={c.key}>
                {c.name} · {c.count}
              </option>
            ))}
          </select>
        </label>
      </div>
      {initial && !critics.some((c) => c.key === initial) && (
        <small>الملف المطلوب غير متاح في هذا النطاق. اختر من الدليل.</small>
      )}
      {active ? (
        <Profile
          key={active.key}
          name={active.name}
          critic={active.key}
          rows={pool}
          index={index}
          all={rows}
          studies={studies}
          hadith={hadith}
          url={url}
        />
      ) : (
        <p>لا يوجد ملف مطابق في النطاق الحالي.</p>
      )}
      <details id="analysis">
        <summary>
          تحليل النقول والمقارنة التفصيلية · يشمل ملاحظات الباحث والنسبة غير
          المحرّرة
        </summary>
        <Methods key={active?.key} rows={pool} initial={active?.key} />
      </details>
    </>
  );
}
function Profile({
  name,
  critic,
  rows,
  index,
  all,
  studies,
  hadith,
  url,
}: {
  name: string;
  critic: string;
  rows: Statement[];
  index: Index;
  all: Statement[];
  studies: Props["studies"];
  hadith?: number;
  url: (s: string) => string;
}) {
  const mine = useMemo(
    () => rows.filter((r) => identity(r) === critic),
    [rows, critic],
  );
  const corpus = useMemo(
    () => all.filter((r) => identity(r) === critic),
    [all, critic],
  );
  const profile = useMemo(() => dossier(mine, index), [mine, index]);
  const lexicon = useMemo(() => terminology(mine), [mine]);
  const peers = useMemo(() => peerContexts(mine, rows), [mine, rows]);
  const [filter, choose] = useState<{ title: string; ids: number[] } | null>(
      null,
    ),
    [limit, more] = useState(6),
    [text, find] = useState("");
  const current = filter ? mine.filter((r) => filter.ids.includes(r.id)) : mine;
  const matched = current.filter((r) =>
    plain(
      [r.body, subject(r), cite(r), r.reason, r.teacher_name].join(" "),
    ).includes(plain(text)),
  );
  function reveal(title: string, ids: number[]) {
    choose({ title, ids });
    more(6);
    find("");
    document
      .getElementById("critic-evidence")
      ?.scrollIntoView({ block: "start" });
  }
  const title = filter?.title || "جميع نقول الملف";
  const excluded = mine.filter((r) => !index.get(r.id)?.length);
  const byStudy = studies.filter(
    (h) => (!hadith || hadith === h.id) && profile.contexts.has(h.id),
  );
  const direct = mine.filter((r) => index.get(r.id)?.some((c) => c.direct));
  const indirect = mine.filter((r) => index.get(r.id)?.some((c) => !c.direct));
  return (
    <div className="ec43">
      <div className="ec-head">
        <div className="il-head">
          <h2>{name}</h2>
          <a className="link" href={url(critic)}>
            رابط الملف ↗
          </a>
        </div>
        {critic.startsWith("name:") && (
          <small>
            التجميع مؤقت بحسب تطابق الاسم المسجّل دون معرّف موحّد. قد يشتبه أكثر من
            شخص.
          </small>
        )}
        <div className="ec-stats">
          {[
            [mine.length, "نقلًا"],
            [profile.distinct, "نصًا بعد جمع المتطابق في السياق نفسه"],
            [byStudy.length, "حديثًا مرتبطًا"],
            [mine.filter((s) => s.location).length, "إحالة إلى موضع"],
          ].map(([n, l]) => (
            <div key={l}>
              <b>{n}</b>
              {l}
            </div>
          ))}
        </div>
        <small>
          تصف الأعداد العيّنة الحالية. لا يكفي تكرار العبارة لإثبات مذهب الناقد
          أو استقلال طرق النقل.
        </small>
      </div>
      <div className="ec-columns">
        <div>
          <h3>مسائل المنهج في النصوص</h3>
          <small>
            مطابقة لفظية تشمل النفي والحكاية. قد يقع القول تحت أكثر من مسألة.
          </small>
          {profile.groups.map((g) => (
            <button
              key={g.title}
              onClick={() =>
                reveal(
                  g.title,
                  g.hits.map((h) => h.row.id),
                )
              }
            >
              {g.title} · {g.hits.length}
            </button>
          ))}
          {!profile.groups.length && (
            <p>لا توجد عبارات مطابقة للفهرس اللفظي.</p>
          )}
        </div>
        <div>
          <h3>الكتب ووسائط النقل</h3>
          <div className="ec-scroll">
            {profile.sources.map(([label, records]) => (
              <button
                key={label}
                onClick={() =>
                  reveal(
                    label,
                    records.map((r) => r.id),
                  )
                }
              >
                {label} · {records.length}
              </button>
            ))}
          </div>
        </div>
      </div>
      {!!lexicon.length && (
        <details>
          <summary>معجم الناقد · {lexicon.length} عبارات</summary>
          <small>
            اختر العبارة لقراءة شواهدها. يبيّن عمود القيد وجود شيخ محدد أو أداة
            استثناء في النص. راجع السياق لمعرفة متعلق القيد. تُعدّ المواضع الموثّقة
            بمعرّفاتها دون تكرار.
          </small>
          <div className="ec-scroll">
            <table>
              <thead>
                <tr>
                  <th>العبارة</th>
                  <th>النقول</th>
                  <th>الموضوعات المعيّنة</th>
                  <th>مواضع المصادر</th>
                  <th>قيد محتمل</th>
                </tr>
              </thead>
              <tbody>
                {lexicon.map((x) => (
                  <tr key={x.term}>
                    <th>
                      <button
                        onClick={() =>
                          reveal(
                            "شواهد «" + x.term + "»",
                            x.hits.map((r) => r.id),
                          )
                        }
                      >
                        {x.term}
                      </button>
                    </th>
                    <td>{x.hits.length}</td>
                    <td>{x.subjects}</td>
                    <td>{x.locations}</td>
                    <td>
                      {x.qualified.length ? (
                        <button
                          onClick={() =>
                            reveal(
                              "قيد محتمل مع «" + x.term + "»",
                              x.qualified.map((r) => r.id),
                            )
                          }
                        >
                          {x.qualified.length}
                        </button>
                      ) : (
                        0
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </details>
      )}
      <details open>
        <summary>صلة النقول بالأحاديث</summary>
        <small>
          قول الناقد في راوٍ أو صلة قد يرتبط بعدة أحاديث. يُحصى مرة واحدة في
          الملف، ولا يُنسب إلى الناقد حكم على الحديث بمجرد وجود الراوي.
        </small>
        <button
          onClick={() =>
            reveal(
              "أقوال في الحديث ومخارجه وطرقه وألفاظه",
              direct.map((r) => r.id),
            )
          }
        >
          مباشرة · {direct.length}
        </button>
        <button
          onClick={() =>
            reveal(
              "أقوال في الرواة والصلات",
              indirect.map((r) => r.id),
            )
          }
        >
          عن الرواة والصلات · {indirect.length}
        </button>
        {!!excluded.length && (
          <button
            onClick={() =>
              reveal(
                "لم يُحدّد حديث مرتبط",
                excluded.map((r) => r.id),
              )
            }
          >
            دون ارتباط محدد · {excluded.length}
          </button>
        )}
        <div className="ec-scroll">
          {byStudy.map((h) => {
            const group = profile.contexts.get(h.id)!;
            return (
              <div key={h.id} className="il-row">
                <a className="link" href={"/hadith/" + h.id}>
                  {h.title} ↗
                </a>
                <button
                  onClick={() =>
                    reveal(h.title, [...group.direct, ...group.indirect])
                  }
                >
                  مباشرة {group.direct.size} · رواة وصلات {group.indirect.size}
                </button>
              </div>
            );
          })}
        </div>
      </details>
      <details>
        <summary>من تناول المسألة نفسها؟ · {peers.length}</summary>
        <small>
          تشترط المقارنة اتحاد نوع الحكم وموضوعه وقيود الشيخ وسبب الحكم المرمّز.
          التشابه اللفظي وحده لا يدل على الاتفاق.
        </small>
        {peers.map((p) => (
          <details key={p.key}>
            <summary>
              {p.name} · {p.subjects} سياقات مشتركة
            </summary>
            <a className="link" href={url(p.key)}>
              ملف الناقد ↗
            </a>
            {Array.from(new Set(p.mine.map(comparisonKey))).map((k) => (
              <div className="ec-columns" key={k}>
                {[p.mine, p.other].map((side, i) => (
                  <div key={i}>
                    {side
                      .filter((r) => comparisonKey(r) === k)
                      .map((r) => (
                        <QuoteCard key={r.id} s={r} />
                      ))}
                  </div>
                ))}
              </div>
            ))}
          </details>
        ))}
        {!peers.length && <p>لا تتوفر مقارنة متطابقة القيود في هذا النطاق.</p>}
      </details>
      {hadith ? (
        <a
          className="link"
          href={"/critics?critic=" + encodeURIComponent(critic)}
        >
          فتح الملف التراكمي ومتابعته عبر الأحاديث ←
        </a>
      ) : (
        <Follow
          critic={critic}
          all={corpus}
          index={index}
          show={(ids) => reveal("الجديد والمعدّل", ids)}
        />
      )}
      <section id="critic-evidence">
        <div className="il-head">
          <h3>
            {title} · {matched.length}
          </h3>
          <button
            onClick={() => {
              choose(null);
              find("");
              more(6);
            }}
          >
            إظهار الكل
          </button>
        </div>
        <label>
          بحث في الشواهد والإحالات
          <input
            type="search"
            value={text}
            onChange={(e) => {
              find(e.target.value);
              more(6);
            }}
          />
        </label>
        <button
          disabled={!matched.length}
          onClick={() =>
            download(
              "critic-" + mine[0].id + ".txt",
              [
                "مختبر التخريج · الموسوعة التراكمية",
                name,
                hadith
                  ? studies.find((h) => h.id === hadith)?.title
                  : "جميع الأحاديث",
                title,
                "عينة نصية لا تثبت وحدها مذهب الناقد.",
                ...matched.map(transcript),
              ].join("\n\n"),
            )
          }
        >
          تصدير النقول المطابقة بإحالاتها
        </button>
        {matched.slice(0, limit).map((r) => {
          const contexts = (index.get(r.id) || []).filter(
            (c) => !hadith || c.hadith === hadith,
          );
          const words = profile.groups.flatMap(
            (g) => g.hits.find((h) => h.row.id === r.id)?.words || [],
          );
          return (
            <div className="ec-quote" key={r.id}>
              <QuoteCard s={r} />
              {!!words.length && (
                <small>ألفاظ الفهرس · {[...new Set(words)].join("، ")}</small>
              )}
              {contexts.map((c) => (
                <a
                  key={c.hadith + "/" + c.cluster}
                  className="link me-3"
                  href={
                    c.cluster
                      ? "/madar/" +
                        c.cluster +
                        "?critic=" +
                        encodeURIComponent(critic) +
                        "#methods"
                      : "/hadith/" + c.hadith
                  }
                >
                  {c.direct ? "حديث" : "صلة بالرواة في حديث"} {c.hadith}
                  {c.cluster ? " · مدار " + c.cluster : ""} ↗
                </a>
              ))}
            </div>
          );
        })}
        {!matched.length && <p>لا توجد نقول مطابقة.</p>}
        {matched.length > limit && (
          <button onClick={() => more(limit + 12)}>المزيد من النقول</button>
        )}
      </section>
    </div>
  );
}
