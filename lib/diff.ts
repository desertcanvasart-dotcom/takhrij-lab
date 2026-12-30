// مقارنة نصين كلمةً كلمة: المشترك في ترتيبه، والمشترك في غير موضعه، وما انفرد به كل نص.
import { norm } from "./arabic";

export type Tok = { t: string; k: "same" | "moved" | "only" | "space" };

const key = (w: string) => norm(w).replace(/^(?:و|ف)(?=\S{3,})/, "").replace(/^ال(?=\S{3,})/, "");

function tokens(s: string) {
  return s.split(/(\s+)/).filter((x) => x.length);
}

export function diff(a: string, b: string): [Tok[], Tok[]] {
  const ta = tokens(a), tb = tokens(b);
  const wa = ta.map((x, i) => [x, i] as const).filter(([x]) => /\S/.test(x) && key(x));
  const wb = tb.map((x, i) => [x, i] as const).filter(([x]) => /\S/.test(x) && key(x));
  const ka = wa.map(([x]) => key(x)), kb = wb.map(([x]) => key(x));
  const n = ka.length, m = kb.length;
  // LCS
  const L = Array.from({ length: n + 1 }, () => new Uint16Array(m + 1));
  for (let i = n - 1; i >= 0; i--) for (let j = m - 1; j >= 0; j--)
    L[i][j] = ka[i] === kb[j] ? L[i + 1][j + 1] + 1 : Math.max(L[i + 1][j], L[i][j + 1]);
  const sa = new Set<number>(), sb = new Set<number>();
  for (let i = 0, j = 0; i < n && j < m;) {
    if (ka[i] === kb[j]) { sa.add(i); sb.add(j); i++; j++; }
    else if (L[i + 1][j] >= L[i][j + 1]) i++; else j++;
  }
  const restA = new Set(ka.filter((_, i) => !sa.has(i))), restB = new Set(kb.filter((_, j) => !sb.has(j)));
  const mark = (toks: string[], ws: readonly (readonly [string, number])[], ks: string[], same: Set<number>, other: Set<string>) => {
    const kind = new Map<number, Tok["k"]>();
    ws.forEach(([, idx], w) => kind.set(idx, same.has(w) ? "same" : other.has(ks[w]) ? "moved" : "only"));
    return toks.map((t, i) => ({ t, k: kind.get(i) ?? (/\S/.test(t) ? "same" : "space") } as Tok));
  };
  return [mark(ta, wa, ka, sa, restB), mark(tb, wb, kb, sb, restA)];
}

export function similarity(a: Tok[], b: Tok[]) {
  const w = (x: Tok[]) => x.filter((t) => t.k !== "space");
  const s = w(a).filter((t) => t.k === "same").length;
  return Math.round((200 * s) / Math.max(1, w(a).length + w(b).length));
}
