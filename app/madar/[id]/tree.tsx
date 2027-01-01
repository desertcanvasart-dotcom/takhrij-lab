"use client";
import WideView from "./WideView";
// شجرة الطرق: الأسانيد مدموجة من الصحابي (يمينًا) إلى المصنفين (يسارًا)، تلتقي عند المدار.
// SVG خالص بلا مكتبات. الضغط على راوٍ يُبرز الطرق المارّة به ويفتح ترجمته في اللوحة الجانبية.
import { useEffect, useRef, useState } from "react";
import type { Link } from "@/lib/queries";
import type { Brief } from "@/lib/rijal";
import { gradeClass } from "@/lib/grade";
import { GradeLegend } from "../../rawi-panel";

type Route = { id: number; slug: string; status: string | null; usable?: string | null };
type Source = { route_id: number; author: string | null; work: string | null; hadith_no: string | null; cited_as: string | null; superseded?: boolean };

type Node = {
  key: string; narrator: number; name: string; depth: number;
  children: Map<number, Node>; routes: Set<number>; leaf?: { label: string; slugs: string[] }[];
  y?: number;
};

const COL = 146, ROW = 40, PAD = 18, LEAF_W = 270, BOX_H = 33;

function shortName(s: string) {
  const t = s.replace(/\s*\(.*?\)\s*/g, " ").trim();
  return t.length > 20 ? t.slice(0, 19) + "…" : t;
}

function sourceLabel(s: Source) {
  const who = (s.author || s.work || s.cited_as || "").split("،")[0].replace(/^الإمام\s+/, "");
  return [who, s.hadith_no].filter(Boolean).join(" ");
}

export default function RouteTree({ routes, links, sources, madarId, briefs }: {
  routes: Route[]; links: Link[]; sources: Source[]; madarId: number | null; briefs: Record<number, Brief>;
}) {
  const [investigate, toggle] = useState(false);
  const [chosen, choose] = useState<string | null>(null);
  const [sel, selectNarrator] = useState<number | null>(null);
  const [trace, setTrace] = useState<{ids:number[];phrase:string;view:string}|null>(null);
  function setSel(id:number|null){setTrace(null);selectNarrator(id)}
  useEffect(()=>{
    const receive=(e:Event)=>{
      selectNarrator(null);setHideWeak(false);setTrace((e as CustomEvent).detail)
    }
    window.addEventListener("matn:trace",receive)
    return ()=>window.removeEventListener("matn:trace",receive)
  },[]);
  const [hideWeak, setHideWeak] = useState(false);
  const weakCount = routes.filter((r) => r.usable === "لا يُستشهد به").length;
  if (hideWeak) routes = routes.filter((r) => r.usable !== "لا يُستشهد به");
  const svgRef = useRef<SVGSVGElement>(null);
  return draw();

  function draw() {
  const status = new Map(routes.map((r) => [r.id, r.status]));
  const slug = new Map(routes.map((r) => [r.id, r.slug]));
  const srcBy = new Map<number, Source[]>();
  for (const s of sources) if (!s.superseded) srcBy.set(s.route_id, [...(srcBy.get(s.route_id) ?? []), s]);

  // بناء الشجرة: كل إسناد من الأعلى إلى الأدنى، والحلقات المشتركة تُدمج
  const roots = new Map<number, Node>();
  let maxDepth = 0;
  for (const r of routes) {
    const chain = links.filter((l) => l.route_id === r.id && l.location_id === null && !l.display_name.includes("النبي"))
      .sort((a, b) => b.position - a.position);
    if (!chain.length) continue;
    let level = roots, parentKey = "", node: Node | undefined;
    chain.forEach((l, d) => {
      node = level.get(l.narrator_id);
      if (!node) {
        node = { key: parentKey + "/" + l.narrator_id, narrator: l.narrator_id, name: l.display_name, depth: d, children: new Map(), routes: new Set() };
        level.set(l.narrator_id, node);
      }
      node.routes.add(r.id);
      parentKey = node.key; level = node.children;
      maxDepth = Math.max(maxDepth, d);
    });
    const label = [...new Set((srcBy.get(r.id) ?? []).map(sourceLabel).filter(Boolean))].join(" · ") || "مصدر غير محدد";
    node!.leaf = [...(node!.leaf ?? []), { label, slugs: [r.slug] }];
  }

  // التخطيط: الأوراق صفوف، والعقدة الداخلية في وسط أبنائها
  let row = 0;
  const all: Node[] = [];
  const place = (n: Node) => {
    all.push(n);
    const kids = [...n.children.values()].sort((a, b) => b.routes.size - a.routes.size);
    const ys: number[] = [];
    for (const k of kids) ys.push(place(k));
    for (const _ of n.leaf ?? []) ys.push(PAD + (row++) * ROW + ROW / 2);
    n.y = ys.reduce((a, b) => a + b, 0) / ys.length;
    return n.y;
  };
  [...roots.values()].sort((a, b) => b.routes.size - a.routes.size).forEach(place);

  const width = PAD * 2 + (maxDepth + 1) * COL + LEAF_W;
  const height = PAD * 2 + row * ROW;
  const x = (d: number) => width - PAD - COL / 2 - d * COL;          // يمين إلى يسار
  const edgeColor = (rs: Set<number>) => {
    const st = new Set([...rs].map((id) => status.get(id)));
    if (st.size === 1 && st.has("موقوف")) return "var(--warn)";
    if (st.size === 1 && st.has("مرفوع")) return "var(--accent)";
    return "#9aa1a9";
  };
  const boxW = (name: string, madar: boolean) => Math.min(COL - 14, Math.max(60, shortName(name).length * 7.2 + 16)) + (madar ? 6 : 0);

  // الطرق المارّة بالراوي المحدد
  const lit = new Set<number>(trace?.ids);
  if (sel !== null) for (const n of all) if (n.narrator === sel) n.routes.forEach((r) => lit.add(r));
  const on = (rs: Set<number>) => (!trace && sel === null) || [...rs].some((r) => lit.has(r));
  const total = routes.filter((r) => all.some((n) => n.routes.has(r.id))).length;
  const selName = sel !== null ? all.find((n) => n.narrator === sel)?.name : null;
  const madarName = madarId !== null ? all.find((n) => n.narrator === madarId)?.name : null;
  const madarCount = madarId !== null ? new Set(all.filter((n) => n.narrator === madarId).flatMap((n) => [...n.routes])).size : 0;

  const edges: React.ReactNode[] = [];
  const nodes: React.ReactNode[] = [];
  for (const n of all) {
    const isMadar = n.narrator === madarId;
    const w = boxW(n.name, isMadar);
    const nx = x(n.depth), ny = n.y!;
    for (const k of n.children.values()) {
      const kx = x(k.depth), kw = boxW(k.name, k.narrator === madarId);
      const x1 = nx - w / 2, x2 = kx + kw / 2, mx = (x1 + x2) / 2;
      edges.push(<path key={n.key + ">" + k.key} d={`M${x1},${ny} C${mx},${ny} ${mx},${k.y} ${x2},${k.y}`}
        fill="none" stroke={edgeColor(k.routes)} strokeWidth={1.2 + Math.log2(k.routes.size) * 1.1}
        strokeOpacity={on(k.routes) ? (sel !== null ? 0.95 : 0.75) : 0.1} style={{ transition: "stroke-opacity .2s" }} />);
    }
    const b = briefs[n.narrator];
    const gc = gradeClass(b?.grade);
    const picked = sel === n.narrator;
    const sub = [b?.death ? `ت ${b.death}` : null, b?.grade ? b.grade.split(" ").slice(0, 2).join(" ") : null].filter(Boolean).join(" · ");
    const activate = () => { const nv = picked ? null : n.narrator; setSel(nv); if (nv !== null && b?.rid) window.dispatchEvent(new CustomEvent("rawi:open", { detail: b.rid })); };
    nodes.push(
      <g key={n.key} tabIndex={0} role="button" aria-pressed={picked} aria-label={n.name+" · "+n.routes.size+" طرق"}
        onKeyDown={e=>{if(e.key==="Enter"||e.key===" "){e.preventDefault();activate()}}}
        className={`g-${gc}`} style={{ cursor: "pointer", opacity: on(n.routes) ? 1 : 0.25, transition: "opacity .2s" }}
        onClick={activate}>
        <title>{`${n.name} — ${n.routes.size} طريقًا${b?.grade ? " — " + b.grade : ""}`}</title>
        <rect x={nx - w / 2} y={ny - BOX_H / 2} width={w} height={BOX_H} rx={8}
          fill={isMadar ? "var(--accent)" : "#fff"} stroke={picked ? "#e8b04a" : isMadar ? "var(--accent)" : "var(--g)"} strokeWidth={picked ? 3 : 1.4} />
        <text x={nx} y={ny + (sub ? -1 : 4.5)} textAnchor="middle" fontSize={12} fontWeight={isMadar ? 700 : 600}
          fill={isMadar ? "#fff" : "var(--ink)"} direction="rtl">{shortName(n.name)}</text>
        {sub && <text x={nx} y={ny + 12} textAnchor="middle" fontSize={9.5} fill={isMadar ? "#dfeeea" : "var(--g)"} direction="rtl">{sub}</text>}
        {n.routes.size > 1 && (
          <text x={nx + w / 2 - 2} y={ny - BOX_H / 2 - 3} textAnchor="end" fontSize={10} fill="var(--muted)">{n.routes.size}</text>
        )}
      </g>,
    );
  }

  // الأوراق: المصادر، كل ورقة في صفها، موصولة بآخر راوٍ في إسنادها
  const leaves: React.ReactNode[] = [];
  let r2 = 0;
  const walk = (n: Node) => {
    const kids = [...n.children.values()].sort((a, b) => b.routes.size - a.routes.size);
    kids.forEach(walk);
    for (const lf of n.leaf ?? []) {
      const ly = PAD + (r2++) * ROW + ROW / 2;
      const nx = x(n.depth) - boxW(n.name, n.narrator === madarId) / 2;
      const lx = x(maxDepth) - COL / 2 - 8;
      const rid = lf.slugs.map((s) => [...slug.entries()].find(([, v]) => v === s)?.[0])[0];
      const st = [status.get(rid!)];
      const weak = routes.find((x) => x.id === rid)?.usable === "لا يُستشهد به";
      const color = weak ? "#b9b4a8" : st[0] === "موقوف" ? "var(--warn)" : st[0] === "مرفوع" ? "var(--accent)" : "#9aa1a9";
      leaves.push(
        <g key={n.key + "#" + lf.slugs.join()} style={{ opacity: on(new Set([...n.routes].filter((id) => lf.slugs.includes(slug.get(id)!)))) ? 1 : 0.2 }}>
          <path d={`M${nx},${n.y} C${(nx + lx) / 2},${n.y} ${(nx + lx) / 2},${ly} ${lx},${ly}`} fill="none" stroke={color} strokeWidth={1} strokeOpacity={0.5} strokeDasharray="3 3" />
          <a href={`#${lf.slugs[0]}`} aria-label={lf.slugs.join("، ")+" · "+lf.label} onClick={e => {
            if (!investigate) return;
            e.preventDefault();
            if (weak) return;
            const code = lf.slugs[0];
            if (!chosen || chosen === code) { choose(chosen ? null : code); return; }
            window.dispatchEvent(new CustomEvent("ilal:compare", { detail: [chosen, code] }));
            choose(null); toggle(false);
          }}>
            <title>{`${lf.slugs.join("، ")}: ${lf.label}`}</title>
            <circle cx={lx} cy={ly} r={chosen === lf.slugs[0] ? 7 : 3.5} fill={color} />
            <text x={lx - 8} y={ly + 4} textAnchor="start" direction="rtl" fontSize={11.5} fontWeight={600} fill="var(--ink)">
              {(weak ? "⊘ " : "") + (lf.label.length > 30 ? lf.label.slice(0, 29) + "…" : lf.label)}
            </text>
          </a>
        </g>,
      );
    }
  };
  [...roots.values()].sort((a, b) => b.routes.size - a.routes.size).forEach(walk);

  const saveSvg = () => {
    const el = svgRef.current; if (!el) return;
    const blob = new Blob([new XMLSerializer().serializeToString(el)], { type: "image/svg+xml" });
    const a = document.createElement("a"); a.href = URL.createObjectURL(blob); a.download = "شجرة-الطرق.svg"; a.click();
  };

  return (
    <div className="card p-0" style={{ background: "#fffdf8" }}>
      <div className="flex flex-wrap items-center gap-2 px-4 py-2 border-b border-[var(--line)] text-sm">
        {madarId !== null && <button onClick={() => setSel(sel === madarId ? null : madarId)} className={`chip ${sel === madarId ? "chip-accent" : ""} hover:border-[var(--accent)]`}>أين تجتمع الطرق؟</button>}
        {sel !== null && <button onClick={() => setSel(null)} className="chip hover:border-[var(--accent)]">إلغاء التحديد</button>}
        {weakCount > 0 && <label className="chip cursor-pointer"><input type="checkbox" checked={hideWeak} onChange={(e) => setHideWeak(e.target.checked)} className="me-1" />أخفِ ما لا يُستشهد به ({weakCount})</label>}
        <button aria-pressed={investigate} onClick={() => { toggle(!investigate); choose(null); }}
          className={`chip ${investigate ? "chip-accent" : ""}`}>{investigate ? "إلغاء المقارنة" : "تحقيق طريقين"}</button>
        {investigate && <small role="status">{chosen ? `ثُبّت ${chosen}، اختر مصدرًا آخر` : "اختر مصدرين من أطراف الشجرة، باستثناء ما لا يُستشهد به"}</small>}
        <button onClick={saveSvg} className="chip hover:border-[var(--accent)]">احفظ صورة</button>
        <span className="text-[var(--muted)]">
          {trace ? <>{trace.view} · «{trace.phrase}» · {routes.filter(r=>lit.has(r.id)).length} طرق مطابقة <a className="link" href="#matn">العودة إلى المتون</a> <button className="chip" onClick={()=>setTrace(null)}>إلغاء التتبّع</button></> : sel === null ? <>{total} طريقًا · اضغط على راوٍ لتبرز طرقه وتفتح ترجمته</>
            : sel === madarId ? <>تجتمع <b className="text-[var(--accent)]">{madarCount}</b> من {total} طريقًا عند <b>{madarName}</b></>
            : <>يمرّ بـ<b>{selName}</b> <b className="text-[var(--accent)]">{lit.size}</b> من {total} طريقًا</>}
        </span>
      </div>
      <WideView tree>
      <svg ref={svgRef} xmlns="http://www.w3.org/2000/svg" width={width} height={height} viewBox={`0 0 ${width} ${height}`} style={{ display: "block", minWidth: width }}
        fontFamily="Thmanyah Serif Display, IBM Plex Sans Arabic, sans-serif">
        {edges}
        {leaves}
        {nodes}
      </svg>
      </WideView>
      <div className="flex flex-wrap gap-4 items-center text-xs text-[var(--muted)] px-4 py-2 border-t border-[var(--line)]">
        <span className="inline-flex items-center gap-1"><span className="inline-block w-6 h-[3px] rounded" style={{ background: "var(--accent)" }} />مرفوع</span>
        <span className="inline-flex items-center gap-1"><span className="inline-block w-6 h-[3px] rounded" style={{ background: "var(--warn)" }} />موقوف</span>
        <span className="inline-flex items-center gap-1"><span className="inline-block w-6 h-[3px] rounded" style={{ background: "#9aa1a9" }} />فرع فيه الوجهان</span>
        <span className="inline-flex items-center gap-1"><span className="inline-block w-4 h-3 rounded" style={{ background: "var(--accent)" }} />المدار</span>
        <span>سُمك الخط بعدد الطرق · الرقم فوق الراوي عدد طرقه · من الصحابي يمينًا إلى المصادر يسارًا · الضغط على مصدر ينقلك إلى طريقه</span>
      </div>
      <div className="px-4 py-2 border-t border-[var(--line)]"><GradeLegend /></div>
    </div>
  );
  }
}
