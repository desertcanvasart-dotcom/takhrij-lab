"use client";
import { useMemo, useState } from "react";
import type { Study } from "./engine";
import { cities, cityFor, plot, transmission } from "./transmission";
import { chronology, type Context } from "./research";
import type { useBook } from "./Panels";
import "./atlas.css";

type Props = {
  study: Study;
  context: Context;
  book: ReturnType<typeof useBook>;
};
type Steps = ReturnType<typeof transmission>;
const project = ([, lat, lon]: (typeof cities)[number]) => ({
  x: 300 + lon * 20,
  y: 1000 - lat * 20,
});
function MapView({
  steps,
  index,
  move,
}: {
  steps: Steps;
  index: number;
  move: (i: number) => void;
}) {
  const points = plot(steps);
  const [world, zoom] = useState(false);
  const pos = points.map((p) => project(p.city));
  const xs = pos.map((p) => p.x),
    ys = pos.map((p) => p.y);
  const lo = Math.min(...xs),
    hi = Math.max(...xs),
    top = Math.min(...ys),
    bottom = Math.max(...ys);
  const wide = world || !pos.length;
  const width = wide
    ? 2000
    : Math.min(2000, Math.max(425, (hi - lo) * 1.22, (bottom - top) * 2.65));
  const height = width * 0.45;
  const x = wide
    ? 0
    : Math.min(2000 - width, Math.max(0, (lo + hi - width) / 2));
  const y = wide
    ? 0
    : Math.min(900 - height, Math.max(0, (top + bottom - height) / 2));
  const radius = width * 0.019;
  return (
    <div>
      <div className="at-map">
        <svg
          viewBox={[x, y, width, height].join(" ")}
          role="img"
          aria-label="مواضع الرواة في الطريق المختار"
          direction="ltr"
        >
          <image href="/atlas-land.svg" width="2000" height="900" />
          {cities.map((city) => (
            <circle
              key={city[0]}
              {...{ cx: project(city).x, cy: project(city).y }}
              r={radius * 0.17}
              fill="#a29c89"
            >
              <title>{city[0]} · مرجع جغرافي</title>
            </circle>
          ))}
          {cities
            .filter(
              (c) =>
                [
                  "البصرة",
                  "قرطبة",
                  "المدينة",
                  "دمشق",
                  "القيروان",
                  "صنعاء",
                  "الإسكندرية",
                  "بخارى",
                  "بغداد",
                  "نيسابور",
                  "مكة",
                ].includes(c[0]) && !points.some((p) => p.city === c),
            )
            .map((c) => (
              <text
                key={c[0]}
                x={project(c).x}
                y={project(c).y - radius * 0.35}
                textAnchor="middle"
                fill="#696956"
                fontSize={radius * 0.95}
              >
                {c[0]}
              </text>
            ))}
          {steps.map((s, i) => {
            const last = steps[i - 1]?.location;
            if (!last || !s.location || last === s.location) return null;
            const a = project(last),
              b = project(s.location);
            return (
              <line
                key={i}
                x1={a.x}
                y1={a.y}
                x2={b.x}
                y2={b.y}
                stroke="var(--accent)"
                strokeWidth={radius / 6}
                strokeDasharray={radius * 0.45}
              />
            );
          })}
          {points.map(({ city, indices, hint }, i) => {
            const { x, y } = pos[i],
              active = indices.has(index);
            const list = [...indices];
            return (
              <g
                key={city[0]}
                transform={"translate(" + x + "," + y + ")"}
                onClick={() =>
                  move(list[(list.indexOf(index) + 1) % list.length])
                }
                style={{ cursor: "pointer" }}
              >
                <title>
                  {city[0] +
                    " · " +
                    list.map((j) => steps[j].person.name).join("، ")}
                </title>
                {active && (
                  <circle
                    r={radius * 1.43}
                    fill="none"
                    stroke="var(--ink)"
                    strokeWidth={radius * 0.11}
                  />
                )}
                <circle
                  r={radius}
                  stroke="white"
                  strokeWidth={radius * 0.11}
                  fill={hint ? "var(--warn)" : "var(--accent)"}
                />
                <text
                  y={radius * 0.34}
                  fill="white"
                  textAnchor="middle"
                  fontSize={radius * 1.12}
                >
                  {i + 1}
                </text>
              </g>
            );
          })}
        </svg>
        {points.length > 0 && (
          <button onClick={() => zoom(!world)}>
            {world ? "تقريب المواضع" : "عرض كامل"}
          </button>
        )}
      </div>
      <div className="at-cities">
        {points.map(({ city, indices, hint }, i) => (
          <button
            key={city[0]}
            aria-pressed={indices.has(index)}
            onClick={() => {
              const list = [...indices];
              move(list[(list.indexOf(index) + 1) % list.length]);
            }}
          >
            {i + 1} · {city[0]} {hint ? "(نسبة)" : ""} · {indices.size}
          </button>
        ))}
      </div>
      {!points.length && (
        <small>
          لم تتوفر مواضع قابلة للرسم في هذا الاختيار. النقاط الرمادية مدن مرجعية
          فقط.
        </small>
      )}
      <small>
        الأخضر موضع مسجّل، والعنبري نسبة محتملة. الخط المنقّط يربط موضعَي سماع
        متتاليين لهما مصدر، ولا يحدّد مسار رحلة. الإحداثيات تقريبية لمدن حديثة.
      </small>
      <small dir="ltr">
        Natural Earth ·{" "}
        <a className="link" href="/atlas-credits.txt">
          GeoNames / cities.json · CC BY 4.0
        </a>
      </small>
    </div>
  );
}
function AddPlace({
  person,
  book,
}: {
  person: Steps[number]["person"];
  book: Props["book"];
}) {
  const [place, locate] = useState(""),
    [kind, type] = useState("رحلة"),
    [period, date] = useState(""),
    [source, cite] = useState("");
  return (
    <details>
      <summary>إضافة موضع إلى دفتر الباحث</summary>
      <div className="il-row">
        <label>
          نوع الصلة
          <select value={kind} onChange={(e) => type(e.target.value)}>
            {["رحلة", "سكن", "مولد", "وفاة"].map((k) => (
              <option key={k}>{k}</option>
            ))}
          </select>
        </label>
        <label>
          البلد
          <input
            list="at-cities"
            value={place}
            onChange={(e) => locate(e.target.value)}
          />
        </label>
      </div>
      <datalist id="at-cities">
        {cities.map(([name]) => (
          <option key={name} value={name} />
        ))}
      </datalist>
      {place && !cityFor(place) && (
        <small>سيُحفظ الموضع نصيًا لعدم توفر إحداثياته.</small>
      )}
      <label>
        الفترة كما وردت
        <input value={period} onChange={(e) => date(e.target.value)} />
      </label>
      <label>
        المصدر والموضع
        <input value={source} onChange={(e) => cite(e.target.value)} />
      </label>
      <button
        className="il-main"
        disabled={!source.trim() || !place.trim()}
        onClick={() => {
          book.save({
            title: "موضع الراوي · " + person.name + " #" + person.id,
            body: [kind, place.trim(), period].filter(Boolean).join(" · "),
            source: source.trim(),
            site: { person: person.id, place: place.trim(), kind, period },
          });
          locate("");
          cite("");
          date("");
        }}
      >
        حفظ الموضع في الدفتر
      </button>
      <small role="status">{book.message}</small>
    </details>
  );
}
export default function Atlas({ study, context, book }: Props) {
  const available = study.routes;
  const [id, choose] = useState(0),
    [index, move] = useState(0),
    [hints, toggle] = useState(true);
  const catalog = useMemo(
    () =>
      available.map((r) => {
        const timeline = transmission(r, context, book.entries, hints);
        const locations = plot(timeline).length;
        return {
          r,
          timeline,
          locations,
          links: timeline.filter((s) => s.records.length).length,
        };
      }),
    [available, context, book.entries, hints],
  );
  const currentRoute = catalog.find((c) => c.r.id === id) ?? catalog[0];
  const route = currentRoute?.r;
  if (!route)
    return (
      <section id="atlas">لا توجد طرق متاحة للتتبّع في هذا المدار.</section>
    );
  const steps = currentRoute.timeline;
  const current = steps[index] ?? steps[0];
  const dates = steps
    .flatMap((s) => [s.life.start, s.life.end])
    .filter((n): n is number => n != null);
  const low = Math.min(...dates) - 5,
    high = Math.max(...dates) + 5;
  const percent = (n: number) => (100 * (n - low)) / (high - low);
  const works = [...(route.works ?? [])].sort((a, b) => a.death - b.death);
  const dated = steps.flatMap((s, i) =>
    s.records.filter((r) => r.year).map((r) => ({ i, record: r })),
  );
  const peers = current
    ? available.filter((r) => r.chain.some((p) => p.id === current.person.id))
    : [];
  const jump = (id: number) => {
    choose(id);
    move(0);
  };
  return (
    <section id="atlas" className="at">
      <div className="il-head">
        <h2>خريطة انتقال الرواية زمانيًا ومكانيًا</h2>
        <a className="link" href={"#" + route.code}>
          أصل الطريق · {route.code}
        </a>
      </div>
      <div className="il-row">
        <label>
          طريق الرواية
          <select
            value={route.id}
            onChange={(e) => jump(Number(e.target.value))}
          >
            {catalog.map(({ r, locations, links }) => (
              <option key={r.id} value={r.id}>
                {r.code} · {r.excluded ? "لا يُستشهد به" : r.status} ·{" "}
                {locations} مواضع · {links} صلات مسجّلة ·{" "}
                {r.sources[0] || r.kind}
              </option>
            ))}
          </select>
        </label>
        <label>
          <input
            type="checkbox"
            checked={hints}
            onChange={(e) => toggle(e.target.checked)}
          />
          إظهار النِّسب الجغرافية المحتملة
        </label>
      </div>
      {route.excluded && (
        <p className="il-diff">
          هذا الطريق موسوم «لا يُستشهد به». يُعرض هنا للتتبّع فقط.
        </p>
      )}
      <details className="at-coverage">
        <summary>
          التغطية في المدار · {catalog.filter((c) => c.locations).length} من{" "}
          {catalog.length} طريقًا بمواضع قابلة للرسم
        </summary>
        <div className="il-scroll">
          {catalog.map((c) => (
            <button
              key={c.r.id}
              aria-pressed={route === c.r}
              onClick={() => jump(c.r.id)}
            >
              {c.r.code} ·{" "}
              {plot(c.timeline)
                .map((p) => p.city[0])
                .join("، ") || "لا مواضع"}{" "}
              · {c.links} صلات مسجّلة
            </button>
          ))}
        </div>
      </details>
      <div className="at-metrics">
        <span>
          الرواة <b>{steps.length}</b>
        </span>
        <span>
          رواة بتاريخ{" "}
          <b>
            {
              steps.filter((s) => s.life.start != null || s.life.end != null)
                .length
            }
          </b>
        </span>
        <span>
          مواضع على الخريطة <b>{plot(steps).length}</b>
        </span>
        <span>
          صلات بسماع ثابت في السجل{" "}
          <b>
            {
              steps.filter((s) => s.records.some((r) => r.heard === "ثبت"))
                .length
            }
          </b>
        </span>
      </div>
      {current ? (
        <>
          <div className="at-layout">
            <MapView key={route.id} steps={steps} index={index} move={move} />
            <article>
              <div className="il-row">
                <button disabled={index === 0} onClick={() => move(index - 1)}>
                  السابق
                </button>
                <b>
                  {index + 1} من {steps.length}
                </b>
                <button
                  disabled={index >= steps.length - 1}
                  onClick={() => move(index + 1)}
                >
                  التالي
                </button>
              </div>
              <h3>
                <a
                  className="link"
                  href={
                    current.person.rid
                      ? "/rawi/" + current.person.rid
                      : "/narrator/" + current.person.id
                  }
                >
                  {current.person.name}
                </a>
              </h3>
              <b>{current.life.label}</b>
              <small>{current.life.source}</small>
              {current.places.map((s, i) => (
                <div key={i}>
                  <span className={s.hint ? "il-diff" : ""}>
                    {s.kind} · {s.place} {s.period}{" "}
                    {s.personal && " · دفتر الباحث"}
                  </span>
                  <small>
                    {s.source || "لا إحالة"}{" "}
                    {!cityFor(s.place) && " · خارج دليل المدن"}
                  </small>
                </div>
              ))}
              {!current.places.length && (
                <small>لا موضع مسجّل في هذا العرض.</small>
              )}
              <AddPlace
                key={current.person.id}
                person={current.person}
                book={book}
              />
              {current.teacher && (
                <div className="at-edge">
                  <b>عن {current.teacher.name}</b>
                  <small>
                    {chronology(
                      context.profiles[current.person.id],
                      context.profiles[current.teacher.id],
                    )}
                  </small>
                  {current.records.map((r, i) => (
                    <div key={i}>
                      {!r.timing && (
                        <p>
                          المعاصرة · {r.contemporary || "غير مسجّلة"} | اللقاء ·{" "}
                          {r.meeting || "غير مسجّل"} | السماع ·{" "}
                          {r.heard || "غير مسجّل"}
                        </p>
                      )}
                      <small>
                        {[r.text, r.partial, r.disputed]
                          .filter(Boolean)
                          .join(" · ")}
                      </small>
                    </div>
                  ))}
                  {!current.records.length && (
                    <small>
                      لا سجلّ خاص بهذه الصلة. لا يكفي التعاصر أو اشتراك البلد
                      لإثبات اللقاء.
                    </small>
                  )}
                </div>
              )}
              <details>
                <summary>طرق الراوي في المدار · {peers.length}</summary>
                {peers.map((r) => (
                  <button
                    key={r.id}
                    disabled={r === route}
                    onClick={() => {
                      choose(r.id);
                      move(
                        [...r.chain]
                          .reverse()
                          .findIndex((p) => p.id === current.person.id),
                      );
                    }}
                  >
                    {r.code}
                  </button>
                ))}
              </details>
            </article>
          </div>
          <div>
            <h3>تتابع الرواة على الخط الزمني</h3>
            <small>
              من طرف السند الأعلى إلى مَن نقل عنه. السنوات هجرية. النقطة لسنة
              منفردة والشريط للنطاق المتاح، ولا يحدّدان سنة التحمّل.
            </small>
          </div>
          {dates.length > 0 && (
            <div className="at-scale" dir="ltr">
              <span>{low}</span>
              <span>{high}</span>
            </div>
          )}
          <div className="at-chain">
            {steps.map((s, i) => {
              const { start, end, label, estimated } = s.life;
              return (
                <button
                  key={i}
                  aria-pressed={i === index}
                  onClick={() => move(i)}
                >
                  <span>
                    {i + 1} · {s.person.name}
                    <small>{label}</small>
                  </span>
                  <span className="at-rail" dir="ltr">
                    {(start != null || end != null) && (
                      <span
                        className={estimated ? "at-estimate" : ""}
                        style={{
                          left: percent(start ?? end!) + "%",
                          width:
                            (start != null && end != null
                              ? Math.max(0, percent(end) - percent(start))
                              : 0) + "%",
                        }}
                      />
                    )}
                  </span>
                </button>
              );
            })}
          </div>
        </>
      ) : (
        <p>لا يتوفر سند مرتّب لهذا الطريق. راجع المصادر أدناه.</p>
      )}
      {dated.length > 0 && (
        <details open>
          <summary>تواريخ السماع كما وردت في المصادر · {dated.length}</summary>
          {dated.map(({ i, record: r }, j) => (
            <button key={j} onClick={() => move(i)}>
              {r.year} · {steps[i].person.name} عن {steps[i].teacher?.name}{" "}
              {r.place} {r.disputed && " · مختلف فيه"}
            </button>
          ))}
        </details>
      )}
      <details>
        <summary>المصادر مرتّبة حسب وفاة المؤلف · {works.length}</summary>
        <small>
          وفاة المؤلف قرينة فهرسية وليست تاريخ تدوين الحديث أو سماعه.
        </small>
        {works.map((w, i) => (
          <div key={i}>
            ت {w.death} هـ · {w.source}
          </div>
        ))}
        {!works.length && <small>لا تتوفر تواريخ للمؤلفين.</small>}
      </details>
    </section>
  );
}
