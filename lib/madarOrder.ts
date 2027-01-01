// ترتيب الطرق بمصادرها: الصحيحان أولًا، ثم بوفاة المصنف، ومن روى من طريق مصنف قبله يأتي بعده مباشرة
type R = { id: number; slug: unknown };
type S = { route_id: number; superseded?: unknown; sort_group?: number | null; via_death?: number | null; author_death?: number | null };
export function orderRoutes<T>(routes: readonly T[], sources: readonly unknown[]): T[] {
  const firstSrc = new Map<number, S>();
  for (const s of sources as S[]) if (!s.superseded && !firstSrc.has(s.route_id)) firstSrc.set(s.route_id, s);
  const key = (id: number) => { const s = firstSrc.get(id); return s ? [s.sort_group ?? 2, s.via_death ?? s.author_death ?? 9999, s.author_death ?? 9999] : [3, 9999, 9999]; };
  return [...(routes as unknown as R[])].sort((a, b) => {
    const ka = key(a.id), kb = key(b.id);
    for (let i = 0; i < 3; i++) if (ka[i] !== kb[i]) return ka[i] - kb[i];
    return String(a.slug).localeCompare(String(b.slug));
  }) as unknown as T[];
}
