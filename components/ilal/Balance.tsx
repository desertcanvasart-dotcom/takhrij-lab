"use client";
import { useMemo, useState } from "react";
import {
  assess,
  locate,
  variants,
  type Route,
  type Study,
  type Finding,
} from "./engine";
import {
  balance,
  balanceThread,
  revise,
  type Entry,
  decisionGaps,
  type Context,
  type Direction,
  type BalanceItem,
  type Assessment,
} from "./research";
import { download, type Save } from "./Panels";
import { diff } from "@/lib/diff";

type Props = {
  study: Study;
  context: Context;
  a: Route;
  b: Route;
  finding?: Finding;
  witnesses: number[];
  entries: Entry[];
  record: Save;
  message: string;
};
const checks = [
  ["verified", "راجعت الأصول وهوية الرواة"],
  ["incompatible", "تعذّر الجمع بعد فحص السياق"],
  ["equal", "تكافأت الأوجه وتعذّر الترجيح"],
] as const;
const manualKinds = [
  "الاختصاص بالشيخ والملازمة",
  "الرواية من الكتاب أو الحفظ",
  "المتابعات واستقلال المخارج",
  "توقيت السماع",
  "قرينة أخرى",
];
const token = (item: BalanceItem) => JSON.stringify(item);
export default function Balance({
  study,
  context,
  a,
  b,
  finding,
  witnesses,
  entries,
  record,
  message,
}: Props) {
  const model = useMemo(
    () => balance(study, context, a, b, finding),
    [study, context, a, b, finding],
  );
  const [assessments, assign] = useState<Record<string, Assessment>>({});
  const [custom, append] = useState<BalanceItem[]>([]);
  const [category, filter] = useState("");
  const [kind, selectKind] = useState(manualKinds[0]),
    [body, writeBody] = useState(""),
    [citation, cite] = useState("");
  const [decision, choose] = useState("توقف"),
    [strong, prefer] = useState<"first" | "second" | "">("");
  const [note, write] = useState(""),
    [answer, respond] = useState(""),
    [source, reference] = useState("");
  const [c, set] = useState({
    verified: false,
    equal: false,
    incompatible: false,
    grade: "",
  });
  const start = (r: Route, i: number) =>
    Math.max(0, r.matns?.findIndex((w) => w.id === witnesses[i]) ?? 0);
  const [left, pickLeft] = useState(() => start(a, 0)),
    [right, pickRight] = useState(() => start(b, 1));
  const x = a.matns?.[left],
    y = b.matns?.[right];
  const comparison = useMemo(
    () => (x && y ? diff(x.text, y.text) : null),
    [x, y],
  );
  const title = finding?.title || "مقارنة حرّة";
  const directions = {
    first: "يؤيّد " + a.code,
    second: "يؤيّد " + b.code,
    both: "مشترك",
    reserve: "محلّ تحفّظ",
  };
  const items = [...custom, ...model.items];
  const chosen = items
    .filter((e) => assessments[token(e)])
    .map((item) => ({ item, ...assessments[token(item)] }));
  const selected =
    category === "selected"
      ? chosen.map((x) => x.item)
      : category
        ? items.filter((e) => e.category === category)
        : items;
  const gaps = decisionGaps({
    decision,
    strong,
    equal: c.equal,
    incompatible: c.incompatible,
    verified: c.verified,
    comparable: model.comparable,
    source,
    note,
    answer,
    chosen,
  });
  const policy = context.policies.find((p) => p.key === "shadh_munkar")?.value;
  const clue =
    strong &&
    c.grade &&
    c.verified &&
    c.incompatible &&
    !c.equal &&
    policy !== "متغايران"
      ? "راجع اصطلاح الشاذ والمنكر · " + (policy || "لم يُعتمد اصطلاح")
      : assess({ ...c, stronger: !!strong });
  const winner = strong === "first" ? a : strong === "second" ? b : null;
  function rate(item: BalanceItem, direction: Direction | "", reason: string) {
    const key = token(item),
      next = { ...assessments };
    if (direction) next[key] = { direction, reason };
    else delete next[key];
    assign(next);
  }
  function add() {
    const item = {
      category: "إضافات الباحث",
      scope: "إضافة يدوية",
      title: kind,
      body: body.trim(),
      source: citation.trim(),
    };
    if (!custom.some((m) => token(m) === token(item)))
      append([item, ...custom]);
    filter(item.category);
    writeBody("");
    cite("");
  }
  const summary = model.sides.map(
    ({ route: r, group, members, signatures, missing, gaps }) =>
      [
        r.code + " · " + (group?.label || r.status),
        r.kind,
        r.chain.map((p) => p.name).join(" عن "),
        r.wording && "صياغة الطريق · " + r.wording,
        "طرق الوجه في النطاق · " + members.map((r) => r.code).join("، "),
        "تسلسلات مميزة · " + signatures.size + " · غير مصنّفة · " + missing,
        gaps.join("، "),
        r.sources.join("، "),
      ]
        .filter(Boolean)
        .join("\n"),
  );
  function save(toBook: boolean) {
    if (gaps.length) return;
    const report = [
      "مختبر التخريج · ميزان الترجيح بين الروايات",
      study.title,
      "المدار " + study.id + " · " + title,
      ...summary,
      locate(a, b),
      "تسلسلات مشتركة بين الجانبين · " + model.shared.length,
      ...model.branches.map(
        ({ teacher, groups }) =>
          "التلاميذ عن " +
          teacher.name +
          " في النطاق المختار\n" +
          groups
            .map(
              (g, i) =>
                [a, b][i].code +
                " · " +
                [...g.values()]
                  .map((p) => p.name + " (" + p.codes.join("، ") + ")")
                  .join("، "),
            )
            .join("\n"),
      ),
      x &&
        y &&
        "شواهد المقابلة · " +
          a.code +
          " #" +
          x.id +
          " · " +
          x.source +
          " / " +
          b.code +
          " #" +
          y.id +
          " · " +
          y.source,
      ...study.points.map((p) => {
        const l = variants(p, a),
          r = variants(p, b);
        return l !== r
          ? [p.title, l || "غير محرّر", r || "غير محرّر"].join(" · ")
          : "";
      }),
      ...chosen.map(({ item: e, direction, reason }) =>
        [
          e.category,
          e.title,
          "النطاق · " + e.scope,
          e.body,
          e.source || source,
          "تقدير الباحث · " + directions[direction],
          reason,
        ].join("\n"),
      ),
      ...checks.filter(([key]) => c[key]).map(([, label]) => label),
      policy && "الاصطلاح · " + policy,
      c.grade && "حال المخالف · " + c.grade,
      "تنبيه للفحص · " + clue,
      "قرار الباحث · " + decision + (winner ? " · " + winner.code : ""),
      answer && "مناقشة المخالف · " + answer,
      note,
      source,
      window.location.href.split("#")[0],
    ]
      .filter(Boolean)
      .join("\n\n");
    if (toBook) {
      const entry = {
        title: "ميزان الترجيح · " + title + " · " + a.code + " / " + b.code,
        body: report,
        source: [
          ...new Set(
            [
              ...a.sources,
              ...b.sources,
              ...chosen.map((c) => c.item.source),
              source,
            ].filter(Boolean),
          ),
        ].join("\n"),
      };
      record(
        revise(
          entries,
          entry,
          balanceThread(entry.title),
          decision + (winner ? " · " + winner.code : ""),
          note,
        ),
        [a.id, b.id],
      );
    } else
      download(
        "balance-" + study.id + "-" + a.id + "-" + b.id + ".txt",
        report,
      );
  }
  return (
    <section className="wz" id="balance">
      <div className="il-head">
        <h2>ميزان الترجيح المتقدم بين الروايات</h2>
        <a className="link" href="#investigate-pair">
          تغيير الطريقين ↑
        </a>
      </div>
      <div className="il-pair">
        {model.sides.map(
          ({ route: r, members, signatures, missing, gaps, group }) => (
            <article key={r.id}>
              <h3>
                <bdi>{r.code}</bdi> · {group?.label || r.status || "غير مصنّف"}
              </h3>
              <div className="wz-stats">
                {[
                  [members.length, group ? "طرق الوجه" : "طريق محدد"],
                  [signatures.size, "تسلسل مميّز"],
                  [r.matns?.length ?? 0, "شواهد الطريق"],
                ].map(([n, t]) => (
                  <div key={t}>
                    <b>{n}</b>
                    <small>{t}</small>
                  </div>
                ))}
              </div>
              <details>
                <summary>فحص تكرار الأسانيد</summary>
                {[...signatures].map(([ids, codes]) => (
                  <p key={ids}>
                    {codes.join("، ")}{" "}
                    {model.shared.includes(ids) && (
                      <span className="il-diff">مشترك بين الجانبين</span>
                    )}
                  </p>
                ))}
                {missing > 0 && (
                  <small>أسانيد ناقصة أو متكرّرة المعرّفات · {missing}</small>
                )}
              </details>
              {gaps.length > 0 && <small>{gaps.join(" · ")}</small>}
            </article>
          ),
        )}
      </div>
      <small>
        تُجمع الطرق بحسب تطابق ترتيب معرّفات الرواة في النطاق المختار. اختلاف
        التسلسل لا يثبت استقلال المخرج. تخصّ القرائن أدناه الطريقين المحدّدين مع
        تمييز السياق العام.
      </small>
      {model.branches.length > 0 && (
        <details>
          <summary>
            المتابعات عن الشيوخ المشتركين · {model.branches.length}
          </summary>
          <small>
            كل تلميذ يُحسب مرة لكل جانب عن الشيخ نفسه. ظهور التلميذ على الجانبين
            يستدعي فحص الاختلاف عليه.
          </small>
          {model.branches.map(({ teacher, groups, common }) => (
            <div key={teacher.id}>
              <h3>عن {teacher.name}</h3>
              <div className="il-pair">
                {groups.map((g, i) => (
                  <article key={i}>
                    <b>
                      {[a, b][i].code} · عدد التلاميذ {g.size}
                    </b>
                    {[...g.entries()].map(([id, p]) => (
                      <div key={id}>
                        {p.name}{" "}
                        {common.includes(id) && (
                          <span className="il-diff">مشترك</span>
                        )}
                        <small>{p.codes.join("، ")}</small>
                      </div>
                    ))}
                  </article>
                ))}
              </div>
            </div>
          ))}
        </details>
      )}
      {!model.comparable && (
        <p className="il-diff">
          لا يظهر وجهان مختلفان في هذا الموضع. غيّر الطريقين قبل الترجيح.
        </p>
      )}
      {x && y && (
        <details className="wz-text">
          <summary>
            مقابلة متون الشواهد ·{" "}
            {comparison
              ? comparison.changes.length + " من مواضع الفرق"
              : "تعذّرت المحاذاة"}
          </summary>
          <div className="il-pair">
            {[a, b].map((r, i) => (
              <label key={r.id}>
                شاهد {r.code}
                <select
                  value={i ? right : left}
                  onChange={(e) => (i ? pickRight : pickLeft)(+e.target.value)}
                >
                  {r.matns?.map((w, j) => (
                    <option key={w.id} value={j}>
                      {w.id} · {w.source}
                    </option>
                  ))}
                </select>
                <p className="nass">{i ? y.text : x.text}</p>
              </label>
            ))}
          </div>
          {comparison && (
            <div className="il-scroll">
              {comparison.changes.map((d, j) => (
                <div className="il-line" key={j}>
                  <span>{d.left || "—"}</span>
                  <span>{d.right || "—"}</span>
                </div>
              ))}
            </div>
          )}
          <small>
            تشمل الفروق الضبط والرسم. حدّد دلالة الشاهد في قسم المتون لإدراجه في
            القرار.
          </small>
          <button onClick={() => filter("المتون")}>عرض قرائن المتن</button>
        </details>
      )}
      <h3>دلالة القرائن</h3>
      <small>
        النطاق يبيّن موضع ورود القرينة. حدّد أنت ما تؤيّده وعلّل اختيارك. لا يُرجَّح
        وجه بمجموع الأعداد.
      </small>
      <div className="il-row">
        <label>
          نوع القرينة
          <select value={category} onChange={(e) => filter(e.target.value)}>
            <option value="">كل القرائن ({items.length})</option>
            <option value="selected">المختارة ({chosen.length})</option>
            {[...new Set(items.map((i) => i.category))].map((k) => (
              <option key={k}>{k}</option>
            ))}
          </select>
        </label>
        <button onClick={() => filter("selected")}>
          مراجعة المختار · {chosen.length}
        </button>
      </div>
      <div className="wz-items" key={category}>
        {selected.map((e) => {
          const key = token(e),
            value = assessments[key];
          return (
            <article key={key}>
              <div className="il-row">
                <b>{e.title || e.category}</b>
                <small>
                  {e.category} · {e.scope}
                </small>
              </div>
              <p>{e.body}</p>
              <small>{e.source || "تحتاج إلى إحالة"}</small>
              <select
                aria-label={"دلالة القرينة · " + e.title + " · " + e.scope}
                value={value?.direction || ""}
                onChange={(t) =>
                  rate(e, t.target.value as Direction | "", value?.reason ?? "")
                }
              >
                <option value="">لم تُعتمد</option>
                {Object.entries(directions).map(([k, label]) => (
                  <option key={k} value={k}>
                    {label}
                  </option>
                ))}
              </select>
              {value && (
                <label>
                  وجه الاستدلال
                  <textarea
                    rows={2}
                    value={value.reason}
                    onChange={(t) => rate(e, value.direction, t.target.value)}
                  />
                </label>
              )}
            </article>
          );
        })}
        {!selected.length && (
          <small>
            لا توجد قرائن في هذا الاختيار. يمكنك إضافة قرينة موثّقة أدناه.
          </small>
        )}
      </div>
      <details>
        <summary>إضافة قرينة من مرجع آخر</summary>
        <label>
          المبحث
          <select value={kind} onChange={(e) => selectKind(e.target.value)}>
            {manualKinds.map((k) => (
              <option key={k}>{k}</option>
            ))}
          </select>
        </label>
        <label>
          نص القرينة
          <textarea value={body} onChange={(e) => writeBody(e.target.value)} />
        </label>
        <label>
          المرجع والموضع
          <input value={citation} onChange={(e) => cite(e.target.value)} />
        </label>
        <button disabled={!body.trim() || !citation.trim()} onClick={add}>
          إضافة للموازنة
        </button>
      </details>
      <div className="wz-record">
        <h3>خلاصة الموازنة</h3>
        {Object.entries(directions).map(([k, label]) => {
          const list = chosen.filter((c) => c.direction === k);
          return (
            <div key={k}>
              <b>{label}</b> ·{" "}
              {list.length
                ? list
                    .map(
                      (c) =>
                        c.item.title + " — " + (c.reason || "أكمل التعليل"),
                    )
                    .join(" ؛ ")
                : "لم يُحدّد"}
            </div>
          );
        })}
      </div>
      <div className="il-row">
        {checks.map(([key, text]) => (
          <label key={key}>
            <input
              type="checkbox"
              checked={c[key]}
              onChange={(e) => set({ ...c, [key]: e.target.checked })}
            />
            {text}
          </label>
        ))}
      </div>
      <div className="il-row">
        <label>
          قرار الباحث
          <select
            value={decision}
            onChange={(e) => {
              choose(e.target.value);
              prefer("");
              set({ ...c, grade: "" });
            }}
          >
            {["توقف", "جمع", "ترجيح", "مزيد من البحث"].map((d) => (
              <option key={d}>{d}</option>
            ))}
          </select>
        </label>
        {decision === "ترجيح" && (
          <>
            <label>
              الطريق الراجح
              <select
                value={strong}
                onChange={(e) => {
                  prefer(e.target.value as typeof strong);
                  set({ ...c, grade: "" });
                }}
              >
                <option value="">لم يتعيّن</option>
                <option value="first">{a.code}</option>
                <option value="second">{b.code}</option>
              </select>
            </label>
            <label>
              حال المخالف
              <select
                disabled={!strong}
                value={c.grade}
                onChange={(e) => set({ ...c, grade: e.target.value })}
              >
                <option value="">غير محرّر</option>
                <option>مقبول</option>
                <option>ضعيف</option>
              </select>
            </label>
          </>
        )}
      </div>
      <p className="il-hint">{clue}</p>
      <label>
        مستند إضافي أو إحالة ناقصة
        <input value={source} onChange={(e) => reference(e.target.value)} />
      </label>
      <label>
        مناقشة الوجه المخالف وإمكان الجمع
        <textarea
          rows={2}
          value={answer}
          onChange={(e) => respond(e.target.value)}
        />
      </label>
      <label>
        تعليل القرار وسبب تغييره إن وُجد
        <textarea
          rows={3}
          value={note}
          onChange={(e) => write(e.target.value)}
        />
      </label>
      <small role="status">{gaps.join(" · ")}</small>
      <div className="il-row">
        <button
          className="il-main"
          disabled={!!gaps.length}
          onClick={() => save(true)}
        >
          حفظ الموازنة في دفتر الباحث
        </button>
        <button disabled={!!gaps.length} onClick={() => save(false)}>
          تنزيل البحث بإحالاته
        </button>
      </div>
      <small>{message}</small>
      <small>
        احفظ قبل تغيير المقارنة. يُحفظ رأي الباحث في الدفتر دون تعديل حكم الحديث
        في قاعدة المصادر.
      </small>
    </section>
  );
}
