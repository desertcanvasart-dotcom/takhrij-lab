// تحليلات تُحسب من الأسانيد نفسها ولا تحكم: الاختلاف على الرواة دون المدار، والمختلطون، والمدلسون وصيغهم.
import type { Link as L } from "@/lib/queries";
import type { Brief } from "@/lib/rijal";
import { gradeClass } from "@/lib/grade";
import { statusChip } from "../../ui";

type R = { id: number; slug: string; status: string | null; usable: string | null };
type Src = { route_id: number; location_id: number; author: string | null; work: string | null; hadith_no: string | null; superseded?: boolean };

function Name({ id, name, briefs }: { id: number; name: string; briefs: Record<number, Brief> }) {
  const b = briefs[id];
  if (!b?.rid) return <span className={`rawi g-${gradeClass(b?.grade)}`}>{name}</span>;
  return <a href={`/rawi/${b.rid}`} data-rawi={b.rid} className={`rawi g-${gradeClass(b.grade)}`}>{name}</a>;
}
const meta = (b?: Brief) => [b?.death ? `ت ${b.death}` : null, b?.tabaqa ? `ط ${b.tabaqa.replace(/^ال/, "")}` : null, b?.nisba].filter(Boolean).join(" · ");
const slugLinks = (xs: string[]) => xs.map((s) => <a key={s} href={`#${s}`} className="link ms-1.5">{s}</a>);

export function chainsOf(routes: R[], byRoute: Map<number, L[]>) {
  return routes.map((r) => ({ r, chain: [...(byRoute.get(r.id) || [])].sort((a, b) => a.position - b.position) })).filter((x) => x.chain.length);
}

/** الرواة دون المدار الذين اختُلف عليهم: راوٍ تمرّ به ثلاثة طرق فأكثر، وعنه راويان فأكثر */
export function SubMadars({ chains, madarId, briefs }: { chains: ReturnType<typeof chainsOf>; madarId: number | null; briefs: Record<number, Brief> }) {
  type E = { id: number; name: string; depth: number; routes: R[]; students: Map<number, { name: string; routes: R[] }> };
  const m = new Map<number, E>();
  for (const { r, chain } of chains) {
    const mi = chain.findIndex((l) => l.narrator_id === madarId);
    if (mi < 0) continue;
    for (let i = 1; i < mi; i++) {
      const x = chain[i], st = chain[i - 1];
      const e: E = m.get(x.narrator_id) ?? { id: x.narrator_id, name: x.display_name, depth: mi - i, routes: [], students: new Map() };
      if (!e.routes.includes(r)) e.routes.push(r);
      const s = e.students.get(st.narrator_id) ?? { name: st.display_name, routes: [] as R[] };
      s.routes.push(r); e.students.set(st.narrator_id, s);
      e.depth = Math.min(e.depth, mi - i);
      m.set(x.narrator_id, e);
    }
  }
  const list = [...m.values()].filter((e) => e.routes.length >= 3 && e.students.size >= 2).sort((a, b) => a.depth - b.depth || b.routes.length - a.routes.length);
  if (!list.length) return <p className="text-sm text-[var(--muted)]">لا يوجد راوٍ دون المدار تمرّ به ثلاثة طرق فأكثر من أكثر من وجه.</p>;
  return (
    <div className="grid gap-3 md:grid-cols-2">
      {list.map((e) => {
        const sts = new Set(e.routes.map((r) => r.status));
        return (
          <div key={e.id} className="card !p-3">
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-sm text-[var(--muted)]">الاختلاف على</span>
              <b><Name id={e.id} name={e.name} briefs={briefs} /></b>
              <span className="chip">{e.routes.length} طرق</span>
              {sts.size > 1 && <span className="chip chip-rose">اختُلف عليه رفعًا ووقفًا</span>}
              <span className="text-xs text-[var(--muted)] ms-auto">{e.depth === 1 ? "عن المدار مباشرة" : `على بُعد ${e.depth} من المدار`}</span>
            </div>
            <div className="tbl-wrap" tabIndex={0} role="region" aria-label="تفاصيل الرواة والطرق"><table className="tbl mt-2 text-sm"><tbody>
              {[...e.students.entries()].sort((a, b) => b[1].routes.length - a[1].routes.length).map(([sid, s]) => (
                <tr key={sid}>
                  <td className="w-44"><Name id={sid} name={s.name} briefs={briefs} /><div className="text-xs text-[var(--muted)]">{meta(briefs[sid])}</div></td>
                  <td className="w-24">{[...new Set(s.routes.map((r) => r.status))].map((x) => <span key={x} className={statusChip(x) + " ms-1"}>{x}</span>)}</td>
                  <td>{slugLinks(s.routes.map((r) => r.slug))}</td>
                </tr>
              ))}
            </tbody></table></div>
          </div>
        );
      })}
    </div>
  );
}

const TASRIH = /سمع|حدث|ثنا|(?:^|\s)نا(?:\s|$)|اخبر|أخبر|أنبأ|انبا/;
const ANANA = /(?:^|\s)(?:عن|أن|ان)(?:\s|$)/;

/** المختلطون والمدلسون في أسانيد هذا المدار، بعبارة التقريب، مع من روى عنهم وبأي صيغة */
export function NarratorAlerts({ chains, links, sources, briefs, manual }: {
  chains: ReturnType<typeof chainsOf>; links: L[]; sources: Src[]; briefs: Record<number, Brief>;
  manual: { narrator_id: number; student_id: number; timing: string; source: string }[];
}) {
  const ids = new Set(chains.flatMap((c) => c.chain.map((l) => l.narrator_id)));
  const ikh = [...ids].filter((id) => briefs[id]?.flags?.some((f) => /اختلط|اختلاط|تغي/.test(f)));
  const tad = [...ids].filter((id) => briefs[id]?.flags?.some((f) => /دلس|تدليس/.test(f)));
  const nameOf = new Map(links.map((l) => [l.narrator_id, l.display_name]));
  const srcLabel = (s: Src) => [String(s.author ?? s.work ?? "").split("،")[0], s.hadith_no].filter(Boolean).join(" ");
  if (!ikh.length && !tad.length) return <p className="text-sm text-[var(--muted)]">لم يوصف أحد من رواة هذه الأسانيد في التقريب بالاختلاط أو التدليس.</p>;
  return (
    <div className="grid grid-cols-1 gap-4 narrator-alerts">
      {ikh.map((id) => {
        const rows = new Map<number, { name: string; routes: R[]; phrases: Set<string> }>();
        for (const { r, chain } of chains) {
          const i = chain.findIndex((l) => l.narrator_id === id);
          if (i <= 0) continue;
          const st = chain[i - 1];
          const row = rows.get(st.narrator_id) ?? { name: st.display_name, routes: [], phrases: new Set<string>() };
          row.routes.push(r);
          for (const l of links) if (l.route_id === r.id && l.location_id !== null && l.narrator_id === st.narrator_id && l.phrase_from_above) row.phrases.add(l.phrase_from_above);
          rows.set(st.narrator_id, row);
        }
        if (!rows.size) return null;
        return (
          <div key={"i" + id} className="card card-stripe" style={{ ["--stripe" as string]: "var(--warn)" }}>
            <div className="flex flex-wrap gap-2 items-baseline">
              <span className="chip chip-warn">اختلاط أو تغير</span>
              <b><Name id={id} name={nameOf.get(id) ?? ""} briefs={briefs} /></b>
              <span className="text-xs text-[var(--muted)]">{meta(briefs[id])}</span>
            </div>
            <p className="text-sm mt-1">التقريب: «{briefs[id].flags!.filter((f) => /اختلط|اختلاط|تغي/.test(f)).join("، ")}»</p>
            <div className="tbl-wrap" tabIndex={0} role="region" aria-label="تفاصيل الرواة والطرق"><table className="tbl mt-2 text-sm">
              <thead><tr><th>الراوي عنه</th><th>وفاته وطبقته وبلده</th><th>صيغته</th><th>الوجه</th><th>قبل الاختلاط أو بعده</th><th>الطرق</th></tr></thead>
              <tbody>
                {[...rows.entries()].map(([sid, row]) => {
                  const mm = manual.find((x) => x.narrator_id === id && x.student_id === sid);
                  return (
                    <tr key={sid}>
                      <td><Name id={sid} name={row.name} briefs={briefs} /></td>
                      <td className="text-xs">{meta(briefs[sid]) || "—"}</td>
                      <td className="text-xs">{[...row.phrases].join("، ") || "—"}</td>
                      <td>{[...new Set(row.routes.map((r) => r.status))].map((x) => <span key={x} className={statusChip(x) + " ms-1"}>{x}</span>)}</td>
                      <td className="text-xs">{mm ? <span title={mm.source}>{mm.timing}</span> : <span className="text-[var(--muted)]">للباحث</span>}</td>
                      <td>{slugLinks(row.routes.map((r) => r.slug))}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table></div>
          </div>
        );
      })}
      {tad.map((id) => {
        const rows: { slug: string; src: string; phrase: string; kind: string }[] = [];
        for (const { r } of chains) for (const s of sources.filter((x) => x.route_id === r.id && !x.superseded)) {
          const l = links.find((x) => x.route_id === r.id && x.location_id === s.location_id && x.narrator_id === id);
          if (!l) continue;
          const ph = (l.phrase_from_above ?? "").replace(/\s*\((?:مرفوع|موقوف)\)/, "");
          rows.push({ slug: r.slug, src: srcLabel(s), phrase: ph || "—", kind: TASRIH.test(ph) ? "صرّح بالسماع" : ANANA.test(ph) ? "عنعن" : ph ? "محتمل" : "غير مقطّع" });
        }
        const told = rows.filter((x) => x.kind === "صرّح بالسماع").length;
        return (
          <div key={"t" + id} className="card card-stripe" style={{ ["--stripe" as string]: "var(--rose)" }}>
            <div className="flex flex-wrap gap-2 items-baseline">
              <span className="chip chip-rose">تدليس</span>
              <b><Name id={id} name={nameOf.get(id) ?? ""} briefs={briefs} /></b>
              <span className="text-xs text-[var(--muted)]">{meta(briefs[id])}</span>
              {rows.length > 0 && <span className="chip ms-auto">صرّح بالسماع في {told} من {rows.length} موضعًا</span>}
            </div>
            <p className="text-sm mt-1">التقريب: «{briefs[id].flags!.filter((f) => /دلس|تدليس/.test(f)).join("، ")}»</p>
            {rows.length > 0 ? (
              <div className="tbl-wrap" tabIndex={0} role="region" aria-label="تفاصيل الرواة والطرق"><table className="tbl mt-2 text-sm">
                <thead><tr><th>الطريق</th><th>المصدر</th><th>صيغته عن شيخه</th><th></th></tr></thead>
                <tbody>{rows.map((x, i) => (
                  <tr key={i}><td className="w-16"><a href={`#${x.slug}`} className="link">{x.slug}</a></td><td>{x.src}</td><td>{x.phrase}</td>
                    <td><span className={x.kind === "صرّح بالسماع" ? "chip chip-accent" : x.kind === "عنعن" ? "chip chip-rose" : "chip"}>{x.kind}</span></td></tr>
                ))}</tbody>
              </table></div>
            ) : <p className="text-xs text-[var(--muted)]">لا توجد أسانيد مقطّعة من المصادر لهذا الراوي بعد.</p>}
          </div>
        );
      })}
    </div>
  );
}
