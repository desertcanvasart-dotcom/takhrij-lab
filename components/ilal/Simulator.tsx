"use client";
import { useMemo, useState } from "react";
import { FlaskConical } from "lucide-react";
import type { Context } from "./research";
import type { useBook } from "./Panels";
import {
  targets,
  connections,
  simulate,
  assessment,
  initial,
  join,
  type Scenario,
  type Snapshot,
} from "./simulation";
import { scan, type Route } from "./engine";
type Props = { book: ReturnType<typeof useBook>; context: Context };
const toggle = <T,>(xs: T[], x: T) =>
  xs.includes(x) ? xs.filter((v) => v !== x) : [...xs, x];
const codes = (rs: Route[]) => rs.map((r) => r.code).join("، ") || "لا يوجد";
const source = (r: Route) => join(r.code, ...r.sources);
export default function Simulator({ book, context }: Props) {
  const study = book.study;
  const options = useMemo(() => targets(study), [study]);
  const links = useMemo(() => connections(study, context), [study, context]);
  const [key, pick] = useState(""),
    [x, set] = useState<Scenario>(initial),
    [name, rename] = useState(""),
    [query, search] = useState("");
  const [pin, hold] = useState<{
    key: string;
    label: string;
    scenario: Scenario;
  }>();
  const t = options.find((o) => o.key === key) ?? options[0];
  if (!t)
    return (
      <section id="simulation">
        <h2>المحاكاة العلمية</h2>لا توجد طرق متاحة للاختبار في هذا المدار.
      </section>
    );
  const run = (a: Scenario) => simulate(study, context, t, a);
  const base = run(initial),
    now = run(x),
    saved = pin?.key === t.key ? run(pin.scenario) : undefined;
  const rs = base.active,
    people = [
      ...new Map(rs.flatMap((r) => r.chain).map((p) => [p.id, p])).values(),
    ];
  const selected = rs.find((r) => r.id === x.replacement?.route);
  const evidence = study.evidence.filter((e) => e.key);
  const omitted = evidence.filter((e) => x.evidence.includes(e.key!));
  const changed = !!(
    x.routes.length ||
    x.links.length ||
    x.late ||
    x.evidence.length ||
    now.assumption
  );
  const verdict = study.judgments?.find((j) =>
    t.key.startsWith("route/")
      ? j.target === "طريق" && j.subject === t.ids[0]
      : j.target === "مخرج" && j.subject === study.id,
  );
  const recorded = verdict
    ? join("حكم " + verdict.id, verdict.author, verdict.outcome, verdict.body)
    : "لا يوجد حكم مسجّل لهذا النطاق";
  const metrics: [string, (a: Snapshot) => number][] = [
    ["طرق الوجه المختار", (a) => a.support.length],
    ["أسانيد متميزة مكتملة", (a) => a.signatures.size],
    ["متون كاملة", (a) => a.texts],
    ["أدلة متاحة وسياق عام", (a) => a.evidence.length],
    ...(t.other.length
      ? ([
          ["طرق الأوجه المقابلة", (a: Snapshot) => a.other.length],
          ["أسانيد مشتركة بين الجانبين", (a: Snapshot) => a.shared],
        ] as [string, (a: Snapshot) => number][])
      : []),
    ...(t.side
      ? ([
          ["قرائن صريحة مؤيدة", (a: Snapshot) => a.pro.length],
          ["قرائن صريحة مخالفة", (a: Snapshot) => a.con.length],
        ] as [string, (a: Snapshot) => number][])
      : []),
    ["مواضع اختلاف في المدار", (a) => scan(study, a.active).length],
  ];
  const results = metrics.map(([label, get]) => ({
    label,
    start: get(base),
    end: get(now),
    pin: saved ? get(saved) : undefined,
  }));
  const notes = assessment(base, now);
  if (changed && now.common.length)
    notes.push(
      "الصلات المشتركة · " +
        now.common.map((k) => links.get(k)?.name ?? k).join("، "),
    );

  const assumptions = [
    now.assumption,
    x.late ? "استبعاد ما ثبت بعد الاختلاط" : "",
    ...x.links.map((k) => "تعليق سماع " + links.get(k)?.name),
    ...omitted.map((e) => join("حجب", e.key, e.label, e.body)),
    ...now.removed.map((r) => join(r.route.code, r.reason)),
  ].filter(Boolean);
  const matches = (text: string) =>
    text.toLowerCase().includes(query.trim().toLowerCase());
  const pickRoute = (id: number) => set({ ...x, routes: toggle(x.routes, id) });
  const pickLink = (id: string) => set({ ...x, links: toggle(x.links, id) });
  const pair = (k: string) => links.get(k)?.name || k;
  const late = [...links].filter(([, l]) => l.late);
  function save() {
    book.save({
      title: join("محاكاة افتراضية", t.label, name.trim()),
      body: [
        study.title,
        "المدار " + study.id,
        recorded,
        "الفرضيات",
        ...assumptions,
        "الأصل ← المحاكاة",
        ...results.map((r) => r.label + " " + r.start + " ← " + r.end),
        "الطرق الباقية للوجه " + codes(now.support),
        ...notes,
        "هذه محاكاة وليست حكمًا علميًا جديدًا.",
      ].join("\n"),
      source: [
        ...rs.map(source),
        ...x.links.map((k) => join(pair(k), links.get(k)?.proof)),
        ...evidence.map((e) => join(e.key, e.label, e.source || "العزو ناقص")),
      ].join("\n"),
    });
  }
  return (
    <section className="sim42" id="simulation">
      <div className="il-head">
        <h2>
          <FlaskConical className="inline" size={19} /> المحاكاة العلمية واختبار
          متانة الأحكام
        </h2>
        <span>٤٫٢ · تجربة مؤقتة</span>
      </div>
      <small>
        اختبر مستند وجه محدد في هذا المدار وفروعه. تتغير نتائج المقارنة فقط. لا
        تتغير المصادر أو الأحكام المسجّلة.
      </small>
      <label>
        الوجه المراد اختباره
        <select
          value={t.key}
          onChange={(e) => {
            pick(e.target.value);
            set(initial);
            hold(undefined);
            search("");
            rename("");
          }}
        >
          {options.map((o) => (
            <option key={o.key} value={o.key}>
              {o.label} ({o.ids.length})
            </option>
          ))}
        </select>
      </label>
      <div className="sim-record">
        <strong>
          {t.key.startsWith("route/") ? "حكم الطريق" : "حكم المدار للسياق"}
        </strong>{" "}
        · {recorded}{" "}
        {verdict && (
          <a className="link" href="#decisions">
            سجل القرارات
          </a>
        )}
      </div>
      <details>
        <summary>
          ١ · اختيار الفرضيات (
          {x.routes.length +
            x.links.length +
            x.evidence.length +
            Number(x.late) +
            Number(!!now.assumption)}
          )
        </summary>
        <input
          type="search"
          aria-label="تصفية الفرضيات"
          placeholder="ابحث برمز الطريق أو الراوي أو نص القرينة"
          value={query}
          onChange={(e) => search(e.target.value)}
        />
        <details>
          <summary>استبعاد طرق · {x.routes.length}</summary>
          <div className="sim-list">
            {rs
              .filter((r) =>
                matches(join(r.code, r.status, ...r.chain.map((p) => p.name))),
              )
              .map((r) => (
                <label key={r.id}>
                  <input
                    type="checkbox"
                    checked={x.routes.includes(r.id)}
                    onChange={() => pickRoute(r.id)}
                  />
                  {join(
                    r.code,
                    r.status,
                    r.chain.map((p) => p.name).join(" ← "),
                  )}
                  <small>{source(r)}</small>
                </label>
              ))}
          </div>
        </details>
        <details>
          <summary>
            تعليق الاعتماد على سماع راوٍ من شيخ · {x.links.length}
          </summary>
          <small>
            يُستبعد مؤقتًا كل طريق يمر بالصلة المحددة بهذا الترتيب. عدم ثبوت
            السماع لا ينفيه.
          </small>
          <div className="sim-list">
            {[...links]
              .filter(([, l]) => matches(join(l.name, ...l.codes)))
              .map(([k, l]) => (
                <label key={k}>
                  <input
                    type="checkbox"
                    checked={x.links.includes(k)}
                    onChange={() => pickLink(k)}
                  />
                  {l.name} · {l.codes.length} طرق
                  <small>
                    {l.proof || "لا إفادة مسجلة"} · {l.codes.join("، ")}
                  </small>
                </label>
              ))}
          </div>
        </details>
        <details>
          <summary>تغيير تعيين راوٍ في موضع واحد</summary>
          <small>
            البدائل من رجال الدراسة للاختبار فقط. لا يثبت هذا الاختيار هوية
            الراوي أو سماعه.
          </small>
          <div className="il-row">
            <label>
              الطريق
              <select
                value={selected?.id ?? ""}
                onChange={(e) =>
                  set({
                    ...x,
                    replacement: e.target.value
                      ? { route: Number(e.target.value), index: 0, person: 0 }
                      : undefined,
                  })
                }
              >
                <option value="">دون تغيير</option>
                {rs
                  .filter((r) => r.chain.length)
                  .map((r) => (
                    <option key={r.id} value={r.id}>
                      {r.code}
                    </option>
                  ))}
              </select>
            </label>
            {selected && x.replacement && (
              <>
                <label>
                  موضع الراوي
                  <select
                    value={x.replacement.index}
                    onChange={(e) =>
                      set({
                        ...x,
                        replacement: {
                          route: selected.id,
                          index: Number(e.target.value),
                          person: 0,
                        },
                      })
                    }
                  >
                    {selected.chain.map((p, i) => (
                      <option key={i} value={i}>
                        {i + 1} · {p.name}
                      </option>
                    ))}
                  </select>
                </label>
                <label>
                  الفرضية
                  <select
                    value={x.replacement.person}
                    onChange={(e) =>
                      set({
                        ...x,
                        replacement: {
                          ...x.replacement!,
                          person: Number(e.target.value),
                        },
                      })
                    }
                  >
                    <option value={0}>تعليق التعيين واستبعاد الطريق</option>
                    {people
                      .filter((p) => !selected.chain.some((n) => n.id === p.id))
                      .map((p) => (
                        <option key={p.id} value={p.id}>
                          {p.name} · {p.id}
                        </option>
                      ))}
                  </select>
                </label>
              </>
            )}
          </div>
          {selected &&
            study.identifications
              ?.filter((i) => i.route_id === selected.id)
              .map((i) => (
                <small key={String(i.id)}>
                  {join(i.mention_text, i.candidate, i.status, i.evidence)}
                </small>
              ))}
        </details>
        <details>
          <summary>حجب قرينة أو قول ناقد · {x.evidence.length}</summary>
          <small>
            اختر الدليل المراد اختباره بنفسك. لا يُفترض أن القرائن متساوية الوزن.
          </small>
          <div className="sim-list">
            {evidence.length
              ? evidence
                  .filter((e) => matches(join(e.label, e.body, e.source)))
                  .map((e) => (
                    <label key={e.key}>
                      <input
                        type="checkbox"
                        checked={x.evidence.includes(e.key!)}
                        onChange={() =>
                          set({ ...x, evidence: toggle(x.evidence, e.key!) })
                        }
                      />
                      {e.label} · {e.body}
                      <small>{e.source || "العزو ناقص"}</small>
                    </label>
                  ))
              : "لا توجد أدلة مفهرسة للحجب."}
          </div>
        </details>
        <label>
          <input
            type="checkbox"
            disabled={!late.length}
            checked={x.late}
            onChange={() => set({ ...x, late: !x.late })}
          />{" "}
          استبعاد روايات ما بعد الاختلاط الموثّقة بلا خلاف ({late.length} صلات)
        </label>
        <small>
          تبقى الحالات المجهولة والمختلف فيها والمختلطة زمنيًا خارج هذا
          الاستبعاد.
        </small>
      </details>
      <details>
        <summary>٢ · اختبارات سريعة لنقاط الاعتماد</summary>
        <small>
          تُجرى كل تجربة سريعة من الأصل وتستبدل الفرضيات الحالية. إذا اشتركت
          الطرق في صلة واحدة فلا يلزم استقلالها.
        </small>
        {base.common.map((k) => (
          <button key={k} onClick={() => set({ ...initial, links: [k] })}>
            علّق {pair(k)}
          </button>
        ))}
        <div className="sim-list">
          {base.support.map((r) => (
            <button
              key={r.id}
              onClick={() => set({ ...initial, routes: [r.id] })}
            >
              استبعد {r.code} · يبقى {base.without.get(r.id)} من{" "}
              {base.signatures.size} أسانيد
            </button>
          ))}
        </div>
      </details>
      <div className="il-head">
        <h3>٣ · أثر الفرضيات</h3>
        <button
          disabled={!changed && !selected}
          onClick={() => {
            set(initial);
            search("");
            rename("");
          }}
        >
          استعادة الأصل
        </button>
      </div>
      {changed && (
        <div className="sim-list">
          {assumptions.map((a, i) => (
            <small key={i}>{a}</small>
          ))}
        </div>
      )}
      <div className="sim-table">
        <table>
          <thead>
            <tr>
              <th>المؤشر</th>
              <th>الأصل</th>
              {saved && <th>{pin?.label}</th>}
              <th>المحاكاة</th>
              <th>الفرق</th>
            </tr>
          </thead>
          <tbody>
            {results.map((r) => (
              <tr key={r.label}>
                <th>{r.label}</th>
                <td>{r.start}</td>
                {saved && <td>{r.pin}</td>}
                <td>{r.end}</td>
                <td dir="ltr">
                  {r.end > r.start ? "+" : ""}
                  {r.end - r.start}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <aside aria-live="polite">
        {notes.map((n) => (
          <p key={n}>{n}</p>
        ))}
      </aside>
      <small>
        يُعدّ كل تسلسل مكتمل لمعرّفات الرواة مرة واحدة. لا يثبت العدد استقلال الطرق
        أو صحة الحكم. تبقى نسبة الطريق وقراءته كما سُجّلتا عند تغيير الهوية. تُحسب
        القرائن الصريحة للرفع والوقف من المدار الحالي فقط.
      </small>
      <details>
        <summary>تفاصيل الطرق والأدلة</summary>
        <p>طرق الوجه · {codes(now.support)}</p>
        <p>طرق المقابل · {codes(now.other)}</p>
        <div className="sim-list">
          {now.support.map((r) => (
            <a
              key={r.id}
              className="link"
              href={"#" + encodeURIComponent(r.code)}
            >
              {source(r)} · {r.chain.map((p) => p.name).join(" ← ")}
            </a>
          ))}
          {now.evidence.map((e) => (
            <p key={e.key}>{join(e.label, e.body, e.source)}</p>
          ))}
        </div>
      </details>
      <div className="il-row">
        <label>
          اسم التجربة
          <input
            maxLength={90}
            value={name}
            onChange={(e) => rename(e.target.value)}
            placeholder="اختياري"
          />
        </label>
        <button
          disabled={!changed}
          onClick={() =>
            hold({ key: t.key, label: name || "المثبّتة", scenario: x })
          }
        >
          تثبيت للمقارنة
        </button>
        <button className="il-main" disabled={!changed} onClick={save}>
          حفظ المحاكاة في دفتر الباحث
        </button>
      </div>
      {pin && (
        <div>
          <button
            onClick={() => {
              set(pin.scenario);
              rename(pin.label);
            }}
          >
            استرجاع {pin.label}
          </button>
          <button onClick={() => hold(undefined)}>إلغاء التثبيت</button>
        </div>
      )}
    </section>
  );
}
