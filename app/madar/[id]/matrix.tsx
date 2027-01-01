"use client";
import {onNarrator, onRestore, rememberStudy} from "@/lib/studySession";
import WideView from "./WideView";
// مصفوفة الأسانيد: كل طريق صف، والرواة مصفوفون في أعمدة من الصحابي نزولًا، يلتقون عند عمود المدار.
// ما خالف أكثر الطرق في عموده يُلوَّن، والمكرر من الصف السابق يُخفَّف.
import { useEffect, useMemo, useState } from "react";

export type Cell = { nid: number; name: string; phrase: string | null; rid: number | null; gc: string } | null;
export type MRow = { id:number; slug: string; status: string | null; usable: string | null; source: string; cells: Cell[] };

export default function Matrix({ rows, cols }: { rows: MRow[]; cols: string[] }) {
  const [selected,select]=useState<number|null>(null);
  const [picked, pick] = useState<string[]>([]);
  const [onlyDiff, setOnlyDiff] = useState(false);
  const [hideRep, setHideRep] = useState(true);
  const [phr, setPhr] = useState(false);

  const [only, setOnly] = useState<Set<string> | null>(null);
  const [loaded,ready]=useState(false);
  useEffect(()=>onNarrator(id=>{select(id);if(id!==null)setOnlyDiff(false)}),[]);
  useEffect(()=>onRestore(s=>{
    select(s.narrator);
    pick(s.picks.flatMap(id=>rows.filter(r=>r.id===id).map(r=>r.slug)));
    ready(true);
  }),[rows]);
  useEffect(()=>{
    if(loaded)rememberStudy({picks:picked.flatMap(code=>rows.filter(r=>r.slug===code).map(r=>r.id))});
  },[loaded,picked,rows]);
  useEffect(() => {
    const f = (e: Event) => {
      const visible = new Set((e as CustomEvent<string[]>).detail);
      setOnly(visible);
      pick(old=>old.filter(code=>visible.has(code)));
    };
    window.addEventListener("routes:filter", f);
    return () => window.removeEventListener("routes:filter", f);
  }, []);

  const shown = useMemo(() => {
    const rs = rows.filter((r) => (!only || only.has(r.slug)));
    // ترتيب يجمع المتشابه: بالأسماء من الصحابي نزولًا
    return [...rs].sort((a, b) => {
      for (let i = 0; i < cols.length; i++) {
        const x = a.cells[i]?.name ?? "", y = b.cells[i]?.name ?? "";
        if (x !== y) return x.localeCompare(y, "ar");
      }
      return 0;
    });
  }, [rows, only, cols.length]);

  const people=useMemo(()=>{
    const names=new Map<number,{id:number;name:string;count:number}>();
    for(const row of shown){
      const seen=new Set<number>();
      for(const cell of row.cells)if(cell&&!seen.has(cell.nid)){
        seen.add(cell.nid);
        const person=names.get(cell.nid)??{id:cell.nid,name:cell.name,count:0};
        person.count++; names.set(cell.nid,person);
      }
    }
    return [...names.values()].sort((a,b)=>b.count-a.count);
  },[shown]);
  const active=people.some(p=>p.id===selected)?selected:null;
  // الأكثر في كل عمود
  const major = cols.map((_, i) => {
    const c = new Map<number, number>();
    for (const r of shown) if (r.cells[i]) c.set(r.cells[i]!.nid, (c.get(r.cells[i]!.nid) ?? 0) + 1);
    const top = [...c.entries()].sort((a, b) => b[1] - a[1])[0];
    const filled = [...c.values()].reduce((x, y) => x + y, 0);
    // لا يُلوَّن المخالف إلا إذا كان في العمود أكثرية واضحة (أكثر من النصف)
    return { nid: top?.[0], uniform: c.size <= 1, clear: !!top && top[1] * 2 > filled };
  });
  const visible = cols.map((_, i) => !onlyDiff || !major[i].uniform);

  const btn = (on: boolean, label: string, f: () => void) => (
    <button aria-pressed={on} onClick={f} className={`chip ${on ? "chip-accent" : ""} hover:border-[var(--accent)]`}>{on ? "✓ " : ""}{label}</button>
  );
  return (
    <div className="card !p-0">
      <WideView people={people} selected={active} onSelect={id=>{select(id); rememberStudy({narrator:id}); if(id!==null)setOnlyDiff(false)}} actions={<>
      <div className="flex flex-wrap gap-2 items-center px-4 py-2 border-b border-[var(--line)] text-sm">
        {btn(onlyDiff, "مواضع الاختلاف فقط", () => {select(null);rememberStudy({narrator:null});setOnlyDiff(!onlyDiff)})}
        {btn(hideRep, "خفّف المكرر", () => setHideRep(!hideRep))}
        <button className="chip chip-accent disabled:opacity-50" disabled={picked.length !== 2}
          onClick={() => window.dispatchEvent(new CustomEvent("ilal:compare", { detail: picked }))}>
          حقّق طريقين {picked.length ? picked.join(" / ") : "من المصفوفة"}
        </button>
        {picked.length > 0 && <button className="chip" onClick={() => pick([])}>مسح الاختيار</button>}
        {btn(phr, "صيغ الأداء", () => setPhr(!phr))}
        <span className="ms-auto text-xs text-[var(--muted)]">{shown.length} طريقًا · <span className="inline-block w-3 h-3 align-middle rounded" style={{ background: "#fdecea" }} /> يخالف أكثر الطرق في عموده (حيث للعمود أكثرية)</span>
      </div>
      {onlyDiff && shown.length>0 && !visible.some(Boolean) && <p role="status">لا اختلاف بين أسماء الرواة في الأعمدة المشتركة للطرق المعروضة.</p>}
      </>}>
        <table className="mx">
          <thead><tr>
            <th>الطريق</th>
            {cols.map((c, i) => visible[i] && <th key={i}>{c}</th>)}
            <th>المصدر</th>
          </tr></thead>
          <tbody>
            {shown.map((r, ri) => {
              const prev = shown[ri - 1];
              let same = !!prev;
              const newGroup = !prev || prev.cells[1]?.nid !== r.cells[1]?.nid || prev.cells[2]?.nid !== r.cells[2]?.nid;
              return (
                <tr data-picked={picked.includes(r.slug)} data-path={active!==null&&r.cells.some(c=>c?.nid===active)} key={r.slug} className={newGroup && ri > 0 ? "grp" : ""} style={r.usable === "لا يُستشهد به" ? { opacity: .5 } : undefined}>
                  <td><input type="checkbox" className="me-1" aria-label={`تحديد ${r.slug} للتحقيق`}
                    disabled={r.usable === "لا يُستشهد به" || (picked.length === 2 && !picked.includes(r.slug))}
                    checked={picked.includes(r.slug)} onChange={e => pick(e.target.checked ? [...picked,r.slug] : picked.filter(s => s !== r.slug))} />
                    <a href={`#${r.slug}`} className="link text-sm">{r.slug}</a> <span className={`chip !text-[0.7rem] ${r.status === "موقوف" ? "chip-warn" : r.status === "مرفوع" ? "chip-accent" : ""}`}>{r.status}</span></td>
                  {cols.map((_, i) => {
                    const c = r.cells[i];
                    same = same && !!c && prev!.cells[i]?.nid === c.nid;
                    if (!visible[i]) return null;
                    const odd = !!c && !major[i].uniform && major[i].clear && c.nid !== major[i].nid;
                    return (
                      <td data-person={c?.nid} data-match={active!==null&&c?.nid===active} key={i} className={`${odd ? "odd" : ""} ${hideRep && same ? "rep" : ""}`}>
                        {c ? <>
                          {c.rid ? <a href={`/rawi/${c.rid}`} data-rawi={c.rid} className={`rawi g-${c.gc}`}>{c.name}</a> : <span className={`rawi g-${c.gc}`}>{c.name}</span>}
                          {phr && c.phrase && <span className="ph">{c.phrase}</span>}
                        </> : <span className="text-[var(--line)]">—</span>}
                      </td>
                    );
                  })}
                  <td className="text-sm text-[var(--muted)]">{r.source}</td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </WideView>
    </div>
  );
}
