export type Scope = {
  hadith: number;
  madar: number;
  hadithTitle: string;
  people: { id: number; name: string }[];
  routes: { id: number; code: string; excluded: boolean }[];
};
export type Session = {
  narrator: number | null;
  reference: number | null;
  picks: number[];
  pair: number[];
  issue: string;
  question: string;
};
export const emptySession: Session = {
  narrator: null,
  reference: null,
  picks: [],
  pair: [],
  issue: "",
  question: "",
};
export function sessionKey(scope: Scope) {
  return "takhrij:session:52:" + scope.hadith + ":" + scope.madar;
}
export function validateSession(
  raw: Partial<Session> | null,
  scope: Scope,
): Session {
  const routes = new Set(
    scope.routes.filter((r) => !r.excluded).map((r) => r.id),
  );
  const list = (v: unknown) =>
    Array.isArray(v)
      ? [...new Set<number>(v.filter((i) => routes.has(i)))].slice(0, 2)
      : [];
  const pair = list(raw?.pair);
  return {
    narrator: scope.people.find((p) => p.id === raw?.narrator)?.id ?? null,
    reference: scope.routes.find((r) => r.id === raw?.reference)?.id ?? null,
    picks: list(raw?.picks),
    pair: pair.length === 2 ? pair : [],
    issue: typeof raw?.issue === "string" ? raw.issue : "",
    question:
      typeof raw?.question === "string" ? raw.question.slice(0, 300) : "",
  };
}
export function rememberStudy(change: Partial<Session>) {
  window.dispatchEvent(new CustomEvent("study:update", { detail: change }));
}
export function onRestore(f: (s: Session) => void) {
  const fn = (e: Event) => f((e as CustomEvent<Session>).detail);
  window.addEventListener("study:restore", fn);
  return () => window.removeEventListener("study:restore", fn);
}

// Keep both viewers in step without firing navigation or filtering events.
export function onNarrator(change: (id: number | null) => void) {
  const sync = (event: Event) => {
    const session = (event as CustomEvent<Partial<Session>>).detail;
    if (session.narrator !== undefined) change(session.narrator);
  };
  window.addEventListener("study:update", sync);
  return () => window.removeEventListener("study:update", sync);
}
