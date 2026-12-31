"use client";
import { useMemo, useState } from "react";
import type { Path, Match, Reading } from "@/lib/corroboration";
import {
  analyze,
  contains,
  complete,
  layerLabels,
  suggestions,
  wording,
  type Analysis,
  type Layer,
} from "@/lib/solitary";
import { revise } from "./research";
import type { useBook } from "./Panels";
type Book = ReturnType<typeof useBook>;
const statuses = {
  candidate: "لفظ خاص بفرع واحد في النصوص المقارنة",
  shared: "ورد اللفظ عند أكثر من تلميذ",
  insufficient: "لا يوجد نص مستقل كافٍ للمقارنة",
  uncertain: "انفراد لفظي ظاهري مع نقص أو اختلاف",
};
const url = (r: Pick<Path, "cluster" | "code" | "hadith">) =>
  r.cluster
    ? "/madar/" + r.cluster + "#" + encodeURIComponent(r.code)
    : "/hadith/" + r.hadith;
const ref = (r: Path) =>
  r.code +
  " · " +
  ([...new Set(r.texts.map((x) => x.source).filter(Boolean))].join("، ") ||
    "بلا إحالة");
function Routes({ routes }: { routes: Path[] }) {
  return (
    <span>
      {routes.map((r) => (
        <a key={r.id} className="link" title={ref(r)} href={url(r)}>
          {" "}
          <bdi>{r.code}</bdi>{" "}
        </a>
      ))}
    </span>
  );
}
function Examine({
  data,
  layer,
  book,
  reading,
}: {
  data: Analysis;
  layer: Layer;
  book: Book;
  reading?: Reading;
}) {
  const [phrase, query] = useState(""),
    [hits, setHits] = useState<Match[]>(),
    [busy, wait] = useState(false),
    [error, warn] = useState(""),
    [reason, write] = useState(""),
    [saved, mark] = useState("");
  const { base } = data;
  const { student, teacher } = layer;
  const person = book.study.routes
    .find((r) => r.id === base.id)
    ?.chain.find((p) => p.id === student.id);
  const notes = (book.study.sharedCritics ?? [])
    .filter(
      (c) =>
        c.target_id === student.id &&
        (!c.scope_teacher_id || c.scope_teacher_id === teacher.id) &&
        !c.is_researcher,
    )
    .map((c) =>
      [
        c.critic,
        c.text_verbatim,
        c.scope_teacher_id ? "عن " + teacher.name : "",
        c.via,
        c.work,
        c.volume,
        c.page,
        "قول " + c.id,
      ]
        .filter(Boolean)
        .join(" · "),
    );
  const phrases = useMemo(
    () => (reading ? suggestions(layer, base, reading) : []),
    [base, layer, reading],
  );
  const report =
    reading && phrase.trim() ? wording(layer, base, reading, phrase) : null;
  const full = hits?.filter((x) => x.group === "full") ?? [];
  const partial = hits?.filter((x) => x.group === "partial") ?? [];
  const witnesses = hits?.filter((x) => x.group === "witness") ?? [];
  const exact =
    report && hits
      ? full.filter((h) => contains(h.reading.text, report.phrase))
      : null;
  const assessment = full.length
    ? "ظهرت متابعة تامة محتملة. راجعها قبل إثبات التفرد عن الشيخ."
    : partial.length
      ? "ظهرت متابعة قاصرة فوق الشيخ. لا ترفع وحدها التفرد عنه."
      : witnesses.length
        ? "ورد شاهد محتمل من صحابي آخر. لا يثبت تعدد الرواة عن هذا الشيخ."
        : "لم تظهر متابعة مصنفة في الفحص اللفظي. لا يكفي ذلك لإثبات التفرد.";
  async function check() {
    wait(true);
    warn("");
    try {
      let cursor = 0;
      const matches: Match[] = [];
      do {
        const res = await fetch(
          "/api/support/" +
            base.id +
            "?pivot=" +
            layer.pivot +
            "&text=" +
            reading!.id +
            "&after=" +
            cursor,
          { cache: "no-store" },
        );
        if (!res.ok) throw Error();
        const batch = await res.json();
        if (batch.next !== null && !(batch.next > cursor)) throw Error();
        matches.push(...batch.hits);
        cursor = batch.next;
      } while (cursor);
      setHits(matches);
    } catch {
      warn("تعذّر استكمال فحص المتابعات. أعد المحاولة.");
    } finally {
      wait(false);
    }
  }
  function save() {
    if (!reason.trim() || busy) return;
    const key = "personal:" + crypto.randomUUID();
    const rows = [...full, ...partial, ...witnesses];
    const entry = revise(
      book.entries,
      {
        title:
          "بحث التفرد · " +
          student.name +
          " عن " +
          teacher.name +
          " · " +
          base.code,
        body: [
          book.study.title + " · " + base.status,
          layerLabels[layer.kind],
          data.paths.length +
            " طريقًا · " +
            data.unique.size +
            " سندًا متميزًا · " +
            data.skipped.length +
            " خارج المقارنة · " +
            data.warnings.length +
            " للمراجعة",
          ...layer.branches.map(
            (b) =>
              b.person.name + " · " + b.paths.map((r) => r.code).join("، "),
          ),
          report &&
            "«" +
              report.phrase +
              "» · " +
              statuses[report.state] +
              " · " +
              report.missing.length +
              " بلا نص صالح",
          exact &&
            "المتابعات التامة المحتملة التي ظهر فيها اللفظ المختار · " +
              (exact.map((x) => x.path.code).join("، ") ||
                "لم يظهر في النصوص المفحوصة"),
          // Preserve each classification with the corresponding citation for later review.
          ...rows.map((h) => h.path.code + " · " + h.reason),
          hits ? assessment : "لم يُجرَ الفحص الموسّع",
          ...notes,
          "رأي الباحث · " + reason,
        ]
          .filter(Boolean)
          .join("\n"),
        source: [
          ...layer.covering.map(ref),
          reading && "نص " + reading.id + " · " + reading.source,
          ...rows.map(
            (h) =>
              h.path.title + " · " + h.path.code + " · " + h.reading.source,
          ),
        ]
          .filter(Boolean)
          .join("\n"),
      },
      key,
      "بحث التفرد",
      reason,
    );
    book.save(entry, [], undefined, "person:" + student.id);
    mark(key);
  }
  return (
    <>
      <article>
        <h3>
          {student.name} عن {teacher.name}
        </h3>
        <small>
          {layerLabels[layer.kind]} · {layer.branches.length} من التلاميذ على
          هذا الوجه
        </small>
        {layer.branches.map((b) => (
          <p key={b.person.id}>
            <b>{b.person.name}</b> · <Routes routes={b.paths} />
          </p>
        ))}
        {layer.different.length > 0 && (
          <p>
            اختلف السند فوق الشيخ · <Routes routes={layer.different} />
          </p>
        )}
        {layer.incomplete.length > 0 && (
          <p>
            بلا تلميذ مسجّل · <Routes routes={layer.incomplete} />
          </p>
        )}
        <details>
          <summary>ضبط الراوي وأقوال النقاد ({notes.length})</summary>
          <a className="link" href={"/narrator/" + student.id}>
            {student.name} ↗
          </a>
          <p>
            {person?.grade || "لا توجد مرتبة مرتبطة بالراوي"}{" "}
            {person?.flags?.join(" · ")}
          </p>
          {notes.map((s, i) => (
            <p key={i}>{s}</p>
          ))}
          <small>
            هذه نقول في الراوي أو في روايته عن الشيخ المحدد. يحتاج تنزيلها على
            الطريق إلى تحقيق.
          </small>
        </details>
      </article>
      {reading ? (
        <article>
          <h3>تفرّد اللفظ والزيادة المحتملة</h3>
          <p className="nass">{reading.text}</p>
          <small>{reading.source}</small>
          <label>
            كلمة أو عبارة من النص
            <input
              value={phrase}
              disabled={!!saved}
              onChange={(e) => query(e.target.value)}
            />
          </label>
          {phrases.length > 0 && (
            <>
              <small>ألفاظ لم تظهر في نصوص التلاميذ الآخرين المتاحة</small>
              <div className="il-groups">
                {phrases.map((p) => (
                  <button key={p} disabled={!!saved} onClick={() => query(p)}>
                    {p}
                  </button>
                ))}
              </div>
            </>
          )}
          {report ? (
            <div role="status">
              <b>{statuses[report.state]}</b>
              <p>
                {report.matches.length} نصوص فيها اللفظ · {report.others.length}{" "}
                بدونه · {report.missing.length} طرق بلا نص صالح
              </p>
              <details>
                <summary>النصوص والإحالات</summary>
                <div className="il-scroll">
                  {[...report.matches, ...report.others].map((x) => (
                    <article key={x.source.id}>
                      <b>
                        {x.route.code} ·{" "}
                        {report.matches.includes(x) ? "ورد" : "لم يرد"}
                      </b>
                      <p>{x.source.text}</p>
                      <small>{x.source.source}</small>
                    </article>
                  ))}
                </div>
              </details>
            </div>
          ) : phrase.trim() ? (
            <small>اختر عبارة متصلة من النص المعروض.</small>
          ) : null}
          <small>
            تُقارن النصوص غير المختصرة على هذا الوجه بعد حذف التشكيل والترقيم.
            غياب اللفظ لا يثبت الزيادة.
          </small>
          <div>
            <button
              className="il-main"
              disabled={busy || !!saved}
              onClick={check}
            >
              {busy ? "جارٍ البحث…" : "فحص زوال التفرد عبر الأحاديث"}
            </button>
          </div>
          {error && <p role="alert">{error}</p>}
          {hits && (
            <div role="status">
              <b>{assessment}</b>
              {exact && (
                <p>
                  ورد اللفظ المحدد في {exact.length} من {full.length} نصوص
                  مختارة للمتابعات التامة المحتملة. لا يلزم من متابعة أصل الخبر
                  متابعة الزيادة.
                </p>
              )}
              {(
                [
                  ["تامة", full],
                  ["قاصرة", partial],
                  ["شواهد", witnesses],
                ] as const
              ).map(([title, arr]) => {
                return (
                  <details key={String(title)}>
                    <summary>
                      {String(title)} · {arr.length}
                    </summary>
                    {arr.map((x) => (
                      <article key={x.path.id}>
                        <a className="link" href={url(x.path)}>
                          {x.path.code} · {x.path.title} ↗
                        </a>
                        <p>{x.reason}</p>
                        {report && (
                          <small>
                            {contains(x.reading.text, report.phrase)
                              ? "ورد اللفظ المحدد"
                              : "لم يرد في هذا النص"}
                          </small>
                        )}
                        <p>{x.reading.text}</p>
                        <small>{x.reading.source}</small>
                      </article>
                    ))}
                  </details>
                );
              })}
              <small>
                يُعرض أفضل تطابق لفظي لكل طريق. يُستبعد من عدّ المتابعات ما يحتاج
                إلى تحرير والمسارات المشتركة والمكررة.{" "}
                <a href="#support" className="link">
                  تفاصيل منهج البحث
                </a>
              </small>
            </div>
          )}
        </article>
      ) : (
        <p className="il-hint">
          لا يوجد نص منقول صالح للفحص اللفظي في هذا الطريق. تظهر النتائج
          الإسنادية وحدها.
        </p>
      )}
      <div>
        <label>
          استنتاج الباحث وتعليله
          <textarea
            disabled={!!saved}
            value={reason}
            onChange={(e) => write(e.target.value)}
          />
        </label>
        <small>
          يُحفظ ملخص الفحص وإحالاته في دفتر المدار. متابعة تغيّر الأدلة تقتصر على
          هذا المدار.
        </small>
        {saved ? (
          <a
            href="#decisions"
            className="link"
            onClick={() => book.showHistory({ thread: saved })}
          >
            عرض بحث التفرد في السجل
          </a>
        ) : (
          <button
            className="il-main"
            disabled={!reason.trim() || busy || (!!phrase.trim() && !report)}
            onClick={save}
          >
            حفظ بحث التفرد
          </button>
        )}
        <small role="status">{book.message}</small>
      </div>
    </>
  );
}
function Findings({ data, book }: { data: Analysis; book: Book }) {
  const [index, pick] = useState(0),
    [source, select] = useState(0);
  const readings = complete(data.base);
  const layer = data.layers[index];
  const reading = readings[source];
  return (
    <>
      <div className="cm-metrics">
        {[
          ["طرق في المقارنة", data.paths.length],
          ["أسانيد متميزة", data.unique.size],
          ["نهايات مسجّلة", data.ends.size],
          ["طرق مستبعدة", data.skipped.length],
        ].map(([label, n]) => (
          <div key={label}>
            <strong>{n}</strong>
            <small>{label}</small>
          </div>
        ))}
      </div>
      <article>
        <h3>الغرابة المطلقة · أصل السند</h3>
        <p>
          {data.base.status !== "مرفوع"
            ? "يُفحص الوقف هنا منفصلًا عن الرفع."
            : data.uncertain
              ? "لا يُحسم التفرد في الأصل مع وجود أسانيد أو هويات تحتاج إلى مراجعة."
              : data.unique.size === 1
                ? "سند واحد متميز في العينة. لا تكفي البيانات لإثبات التفرد."
                : data.ends.size > 1
                  ? "تعددت مخارج الحديث في السجلات المقارنة. افحص اتحاد المتن."
                  : data.origin
                    ? "اجتمعت الأسانيد على صحابي واحد وتلميذ واحد عنه. هذه قرينة على التفرد في الأصل ضمن العينة."
                    : "صحابي واحد مع تعدد الرواة عنه. لا يظهر انفراد تلميذ واحد عنه."}
        </p>
        {data.roots.map((g) => (
          <details key={g.person.id}>
            <summary>
              {g.person.name} · {g.students} من التلاميذ · {g.paths.length}{" "}
              طريقًا
            </summary>
            <Routes routes={g.paths} />
            {g.flagged > 0 && (
              <small>
                {g.flagged} طرق تحتاج إلى تحرير قبل اعتماد هذا المخرج.
              </small>
            )}
          </details>
        ))}
        <details>
          <summary>
            تغطية الأدلة والقيود ({data.warnings.length} للمراجعة)
          </summary>
          <div className="il-scroll">
            {[...data.skipped, ...data.warnings].map((x) => (
              <p key={x.route.id}>
                <Routes routes={[x.route]} /> · {x.reason}
              </p>
            ))}
            {[...data.unique.values()]
              .filter((g) => g.length > 1)
              .map((g) => (
                <p key={g[0].id}>
                  سند متكرر · <Routes routes={g} />
                </p>
              ))}
          </div>
        </details>
      </article>
      <h3>طبقات السند من جهة الصحابي</h3>
      <small>
        اختر طبقة لعرض أدلتها. يُعدّ التلاميذ بحسب معرّفاتهم في السند العام، وقد
        تشمل الأعداد طرقًا تحتاج إلى تحرير. لا يفترض التحليل أن كل الألفاظ متحدة.
      </small>
      <div className="sol-layers">
        {data.layers.map((l, i) => (
          <button
            key={l.pivot}
            aria-pressed={index === i}
            onClick={() => pick(i)}
          >
            <b>
              {i + 1} · {l.student.name} عن {l.teacher.name}
            </b>
            <span>
              {layerLabels[l.kind]} · {l.branches.length}
            </span>
          </button>
        ))}
      </div>
      {readings.length > 1 && (
        <label>
          نص المصدر
          <select
            value={source}
            onChange={(e) => select(Number(e.target.value))}
          >
            {readings.map((r, i) => (
              <option key={r.id} value={i}>
                {r.id} · {r.source}
              </option>
            ))}
          </select>
        </label>
      )}
      <Examine
        key={index + "-" + source}
        book={book}
        data={data}
        layer={layer}
        reading={reading}
      />
    </>
  );
}
export default function Solitary({ book }: { book: Book }) {
  const routes = book.study.routes.filter(
    (r) =>
      !r.excluded &&
      r.kind === "مسندة" &&
      r.chain.length >= 2 &&
      ["مرفوع", "موقوف"].includes(r.status),
  );
  const [id, choose] = useState(0),
    [rows, set] = useState<Path[]>(),
    [busy, wait] = useState(false),
    [error, warn] = useState("");
  const base =
    routes.find((r) => r.id === id) ??
    routes.find((r) => r.matns?.length && !r.naming) ??
    routes[0];
  const data = useMemo(
    () => (rows && base ? analyze(rows, base.id) : null),
    [rows, base],
  );
  async function load() {
    wait(true);
    warn("");
    set(undefined);
    try {
      let cursor = 0;
      const pool: Path[] = [];
      do {
        const res = await fetch(
          "/api/solitary/" + book.study.hadith + "?after=" + cursor,
          { cache: "no-store" },
        );
        if (!res.ok) throw Error();
        const page = await res.json();
        if (page.next !== null && !(page.next > cursor)) throw Error();
        pool.push(...page.rows);
        cursor = page.next;
      } while (cursor);
      set(pool);
    } catch {
      warn("تعذّر إكمال تحميل الطرق. أعد المحاولة.");
    } finally {
      wait(false);
    }
  }
  return (
    <section id="solitary">
      <div className="il-head">
        <h3>تحليل التفرد والغرابة المطلقة والنسبية</h3>
        <span>جميع مدارات الحديث</span>
      </div>
      <small>
        اختر طريقًا لفحص عدد التلاميذ عن كل شيخ مع ثبات السند فوقه. النتائج وصف
        للطرق المفهرسة، والتفرد وحده لا يثبت العلة.
      </small>
      {base ? (
        <div className="il-row">
          <label>
            طريق الدراسة
            <select
              value={base.id}
              onChange={(e) => choose(Number(e.target.value))}
            >
              {routes.map((r) => (
                <option key={r.id} value={r.id}>
                  {r.code} · {r.status} · {r.chain.at(-1)?.name}
                </option>
              ))}
            </select>
          </label>
          <button className="il-main" onClick={load} disabled={busy}>
            {busy ? "جارٍ الفحص…" : rows ? "تحديث التحليل" : "تحليل التفرد"}
          </button>
        </div>
      ) : (
        <p>لا يوجد طريق مسند بسلسلة قابلة للمقارنة في هذا المدار.</p>
      )}
      {error && <p role="alert">{error}</p>}
      {data ? (
        <Findings key={base.id} data={data} book={book} />
      ) : rows ? (
        <p>تعذّر ضبط سند هذا الطريق. راجع معرّفات الرواة وترتيبهم.</p>
      ) : null}
    </section>
  );
}
