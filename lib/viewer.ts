export const zoomLevels = [
  0.25, 0.4, 0.5, 0.65, 0.8, 1, 1.25, 1.5, 1.75, 2, 2.5, 3,
];
export function zoomStep(scale: number, dir: number) {
  return dir > 0
    ? (zoomLevels.find((n) => n > scale + 0.001) ?? 3)
    : ([...zoomLevels].reverse().find((n) => n < scale - 0.001) ?? scale);
}
export function viewport(start: number, size: number, total: number) {
  const fraction = total > 0 ? Math.min(1, size / total) : 1;
  return {
    fraction,
    offset: total > 0 ? Math.max(0, Math.min(1 - fraction, start / total)) : 0,
  };
}
export function toggleBranch(old: Set<string>, key: string) {
  const next = new Set(old);
  if (next.has(key)) next.delete(key);
  else next.add(key);
  return next;
}
