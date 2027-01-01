"use client";
import { useEffect, useState, useRef } from "react";
import { Search, RotateCcw } from "lucide-react";
import {
  type Session,
  type Scope,
  emptySession,
  sessionKey,
  validateSession,
} from "@/lib/studySession";

export default function ResearchBar({
  scope,
  tool,
  onReference,
}: {
  scope: Scope;
  tool: string;
  onReference: (ref: { id: number; code: string } | null) => void;
}) {
  const [session, set] = useState(emptySession),
    [local, stored] = useState(true);
  const current = useRef(emptySession);
  const key = sessionKey(scope);
  useEffect(() => {
    function apply(input: Partial<Session>) {
      const next = validateSession(input, scope);
      current.current = next;
      set(next);
      onReference(scope.routes.find((r) => r.id === next.reference) ?? null);
      try {
        localStorage.setItem(key, JSON.stringify(next));
        stored(true);
      } catch {
        stored(false);
      }
    }
    function update(event: Event) {
      apply({ ...current.current, ...(event as CustomEvent).detail });
    }
    function reference(event: Event) {
      apply({
        ...current.current,
        reference: (event as CustomEvent).detail.id,
      });
    }
    function opened(event: Event) {
      const el = event.target;
      if (el instanceof HTMLDetailsElement && el.open && el.dataset.routeId)
        apply({ ...current.current, reference: Number(el.dataset.routeId) });
    }
    function restore() {
      let raw = null;
      try {
        raw = JSON.parse(localStorage.getItem(key) || "null");
      } catch {}
      apply(raw ?? emptySession);
      window.dispatchEvent(
        new CustomEvent("study:restore", { detail: current.current }),
      );
    }
    window.addEventListener("study:update", update);
    window.addEventListener("study:reference", reference);
    document.addEventListener("toggle", opened, true);
    window.addEventListener("study:init", restore);
    return () => {
      window.removeEventListener("study:init", restore);
      window.removeEventListener("study:update", update);
      window.removeEventListener("study:reference", reference);
      document.removeEventListener("toggle", opened, true);
    };
  }, [key, scope, onReference]);
  const person = scope.people.find((p) => p.id === session.narrator);
  const route = (id: number | null) => scope.routes.find((r) => r.id === id);
  const ref = route(session.reference);
  const codes = (ids: number[]) => ids.map((id) => route(id)?.code).join(" / ");
  const selected =
    person ||
    ref ||
    session.picks.length ||
    session.pair.length ||
    session.issue;
  function clear() {
    window.dispatchEvent(new Event("routes:reset"));
    window.dispatchEvent(
      new CustomEvent("study:update", { detail: emptySession }),
    );
    window.dispatchEvent(
      new CustomEvent("study:restore", { detail: emptySession }),
    );
  }
  return (
    <section
      className="research52"
      aria-label="سياق البحث"
      data-study={scope.madar}
      data-hadith={scope.hadith}
      data-tool={tool}
    >
      <div className="research52-line">
        <a href={"/hadith/" + scope.hadith} title={scope.hadithTitle}>
          {scope.hadithTitle}
        </a>
        <a href="#overview">مدار {scope.madar}</a>
        <button
          className="chip chip-accent"
          onClick={() => window.dispatchEvent(new Event("search:open"))}
        >
          <Search size={15} />
          بحث شامل
        </button>
      </div>
      {selected ? (
        <div className="research52-pins">
          {person && (
            <a
              href="#tree"
              onClick={() =>
                window.dispatchEvent(
                  new CustomEvent("tree:narrator", { detail: person.id }),
                )
              }
            >
              الراوي · {person.name}
            </a>
          )}
          {ref && (
            <a href={"#" + ref.code}>
              المرجع · <bdi>{ref.code}</bdi>
            </a>
          )}
          {session.picks.length > 0 && (
            <a href="#matrix">
              التحديد · <bdi>{codes(session.picks)}</bdi>
            </a>
          )}
          {session.pair.length > 0 && (
            <a
              href="#investigate-pair"
              onClick={() =>
                window.dispatchEvent(
                  new CustomEvent("ilal:compare", {
                    detail: session.pair.map((i) => route(i)?.code),
                  }),
                )
              }
            >
              المقارنة · <bdi>{codes(session.pair)}</bdi>
            </a>
          )}
          {session.issue && (
            <a
              href="#investigation"
              onClick={() =>
                window.dispatchEvent(
                  new CustomEvent("study:issue", { detail: session.issue }),
                )
              }
            >
              المسألة · {session.question}
            </a>
          )}
          <button
            title="مسح التحديدات فقط دون حذف الأبحاث أو الملاحظات"
            onClick={clear}
          >
            <RotateCcw size={13} />
            مسح السياق
          </button>
        </div>
      ) : null}
      {!local && <small role="status">تعذّر حفظ السياق على هذا الجهاز.</small>}
    </section>
  );
}
