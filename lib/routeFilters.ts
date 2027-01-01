export type FRoute = {
  slug: string;
  status: string | null;
  hasText: boolean;
  usable: string | null;
  nids: number[];
  ph: Record<number, string[]>;
};

export type RouteFilter = {
  st: string[];
  text: "all" | "yes" | "no";
  nar: number | "";
  mode: "in" | "out";
  sig: string;
  hideWeak: boolean;
};
export function matchesRoute(
  r: FRoute,
  { st, text, nar, mode, sig, hideWeak }: RouteFilter,
) {
  if (st.length && !st.includes(r.status ?? "—")) return false;
  if (text === "yes" && !r.hasText) return false;
  if (text === "no" && r.hasText) return false;
  if (hideWeak && r.usable === "لا يُستشهد به") return false;
  if (nar !== "") {
    const has = r.nids.includes(nar);
    if (mode === "in" ? !has : has) return false;
  }
  if (sig) {
    const pool =
      nar !== "" && mode === "in"
        ? (r.ph[nar] ?? [])
        : Object.values(r.ph).flat();
    if (!pool.includes(sig)) return false;
  }
  return true;
}
