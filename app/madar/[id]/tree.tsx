// شجرة الطرق: الأسانيد مدموجة من الصحابي (يمينًا) إلى المصنفين (يسارًا)، تلتقي عند المدار.
// تُرسم على الخادم SVG خالصًا، بلا مكتبات.
import type { Link } from "@/lib/queries";

type Route = { id: number; slug: string; status: string | null };
type Source = { route_id: number; author: string | null; work: string | null; hadith_no: string | null; cited_as: string | null; superseded?: boolean };

type Node = {
  key: string; narrator: number; name: string; depth: number;
  children: Map<number, Node>; routes: Set<number>; leaf?: { label: string; slugs: string[] }[];
  y?: number;
};

const COL = 142, ROW = 30, PAD = 16, LEAF_W = 230, BOX_H = 22;

function shortName(s: string) {
  const t = s.replace(/\s*\(.*?\)\s*/g, " ").trim();
  return t.length > 20 ? t.slice(0, 19) + "…" : t;
}

function sourceLabel(s: Source) {
  const who = (s.author || s.work || s.cited_as || "").split("،")[0].replace(/^الإمام\s+/, "");
  return [who, s.hadith_no].filter(Boolean).join(" ");
}

export default function RouteTree({ routes, links, sources, madarId }: {
  routes: Route[]; links: Link[]; sources: Source[]; madarId: number | null;
}) {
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
        fill="none" stroke={edgeColor(k.routes)} strokeWidth={1.2 + Math.log2(k.routes.size) * 1.1} strokeOpacity={0.75} />);
    }
    nodes.push(
      <a key={n.key} href={`/narrator/${n.narrator}`}>
        <title>{`${n.name} — ${n.routes.size} طريقًا`}</title>
        <rect x={nx - w / 2} y={ny - BOX_H / 2} width={w} height={BOX_H} rx={7}
          fill={isMadar ? "var(--accent)" : "#fff"} stroke={isMadar ? "var(--accent)" : "var(--line)"} />
        <text x={nx} y={ny + 4.5} textAnchor="middle" fontSize={12} fontWeight={isMadar ? 700 : 500}
          fill={isMadar ? "#fff" : "var(--ink)"} direction="rtl">{shortName(n.name)}</text>
        {n.routes.size > 1 && (
          <text x={nx + w / 2 - 2} y={ny - BOX_H / 2 - 3} textAnchor="end" fontSize={10} fill="var(--muted)">{n.routes.size}</text>
        )}
      </a>,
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
      const st = lf.slugs.map((s) => [...slug.entries()].find(([, v]) => v === s)?.[0]).map((id) => status.get(id!));
      const color = st[0] === "موقوف" ? "var(--warn)" : st[0] === "مرفوع" ? "var(--accent)" : "#9aa1a9";
      leaves.push(
        <g key={n.key + "#" + lf.slugs.join()}>
          <path d={`M${nx},${n.y} C${(nx + lx) / 2},${n.y} ${(nx + lx) / 2},${ly} ${lx},${ly}`} fill="none" stroke={color} strokeWidth={1} strokeOpacity={0.5} strokeDasharray="3 3" />
          <a href={`#${lf.slugs[0]}`}>
            <title>{`${lf.slugs.join("، ")}: ${lf.label}`}</title>
            <circle cx={lx} cy={ly} r={3.5} fill={color} />
            <text x={lx - 8} y={ly + 4} textAnchor="start" direction="rtl" fontSize={11.5} fontWeight={600} fill="var(--ink)">
              {lf.label.length > 30 ? lf.label.slice(0, 29) + "…" : lf.label}
            </text>
          </a>
        </g>,
      );
    }
  };
  [...roots.values()].sort((a, b) => b.routes.size - a.routes.size).forEach(walk);

  return (
    <div className="card p-0 overflow-x-auto" style={{ background: "#fffdf8" }}>
      <svg width={width} height={height} viewBox={`0 0 ${width} ${height}`} style={{ display: "block", minWidth: width }}
        fontFamily="Thmanyah Serif Display, IBM Plex Sans Arabic, sans-serif">
        {edges}
        {leaves}
        {nodes}
      </svg>
      <div className="flex flex-wrap gap-4 items-center text-xs text-[var(--muted)] px-4 py-2 border-t border-[var(--line)]">
        <span className="inline-flex items-center gap-1"><span className="inline-block w-6 h-[3px] rounded" style={{ background: "var(--accent)" }} />مرفوع</span>
        <span className="inline-flex items-center gap-1"><span className="inline-block w-6 h-[3px] rounded" style={{ background: "var(--warn)" }} />موقوف</span>
        <span className="inline-flex items-center gap-1"><span className="inline-block w-6 h-[3px] rounded" style={{ background: "#9aa1a9" }} />فرع فيه الوجهان</span>
        <span className="inline-flex items-center gap-1"><span className="inline-block w-4 h-3 rounded" style={{ background: "var(--accent)" }} />المدار</span>
        <span>سُمك الخط بعدد الطرق · الرقم فوق الراوي عدد طرقه · من الصحابي يمينًا إلى المصادر يسارًا · الضغط على راوٍ يفتح ترجمته، وعلى مصدر ينقلك إلى طريقه</span>
      </div>
    </div>
  );
}
