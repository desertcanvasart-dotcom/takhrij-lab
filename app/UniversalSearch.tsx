"use client";
import { useEffect, useRef, useState } from "react";
import { Search, X } from "lucide-react";
import { spaces, destination } from "./spaces";
import { readBook, currentDecisions } from "@/components/ilal/research";
import { normalizeSearch, type Hit } from "@/lib/searchText";

function notes(q: string) {
  const hits: Hit[] = [];
  let incomplete = false;
  for (const key of Object.keys(localStorage)) {
    if (!/^takhrij:madar:[1-9]\d*$/.test(key)) continue;
    try {
      const id = key.split(":").pop();
      currentDecisions(readBook(localStorage.getItem(key)!, key)).forEach(
        (e, i) => {
          if (
            normalizeSearch([e.title, e.body, e.source].join(" ")).includes(q)
          )
            hits.push({
              kind: "دفتر · مدار " + id,
              label: e.title,
              body: e.body.slice(0, 240),
              href: "/madar/" + id + "#note-" + i,
            });
        },
      );
    } catch {
      incomplete = true;
    }
  }
  return { hits, incomplete };
}

export default function UniversalSearch() {
  const dialog = useRef<HTMLDialogElement>(null),
    input = useRef<HTMLInputElement>(null);
  const [scope, choose] = useState(""),
    [q, type] = useState(""),
    [madar, study] = useState(0),
    [hadith, subject] = useState(0);
  const [items, show] = useState<Hit[]>([]),
    [index, select] = useState(0),
    [status, tell] = useState("");
  function open() {
    const current = document.querySelector<HTMLElement>(".research52")?.dataset;
    study(Number(current?.study) || 0);
    subject(Number(current?.hadith) || 0);
    choose(current ? "current" : "all");
    type("");
    show([]);
    select(0);
    dialog.current?.showModal();
    input.current?.focus();
  }
  useEffect(() => {
    function key(e: KeyboardEvent) {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        if (dialog.current?.open) dialog.current.close();
        else open();
      }
    }
    window.addEventListener("keydown", key);
    window.addEventListener("search:open", open);
    return () => {
      window.removeEventListener("keydown", key);
      window.removeEventListener("search:open", open);
    };
  }, []);
  useEffect(() => {
    if (!scope) return;
    const term = normalizeSearch(q);
    const tools = spaces
      .flatMap((s) => [
        ...s.tools.map(([id, label]) => ({
          kind: "أداة",
          label,
          body: s.label,
          href: madar ? "#" + id : "/?space=" + s.id + "&tool=" + id,
        })),
        ...s.links.map(([link, label]) => ({
          kind: "صفحة",
          label,
          body: s.label,
          href: destination(link, hadith),
        })),
      ])
      .filter(
        (t) => t.href && normalizeSearch(t.label + " " + t.body).includes(term),
      );
    select(0);
    tell("");
    if (scope === "notes") {
      try {
        const { hits, incomplete } = notes(term);
        show(hits);
        if (incomplete) tell("تعذّرت قراءة بعض الدفاتر على هذا الجهاز.");
      } catch {
        show([]);
        tell("تعذّر الوصول إلى التخزين المحلي.");
      }
      return;
    }
    if (!term || scope === "tools") {
      show(tools);
      return;
    }
    show([]);
    tell("جارٍ البحث…");
    const request = new AbortController();
    const timer = setTimeout(async () => {
      try {
        const response = await fetch("/api/search", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            q,
            madar: scope === "current" ? madar : null,
          }),
          signal: request.signal,
        });
        if (!response.ok) throw Error();
        const hits = await response.json();
        if (!request.signal.aborted) {
          show([...hits, ...tools]);
          tell("");
        }
      } catch {
        if (!request.signal.aborted) {
          show(tools);
          tell("تعذّر البحث في قاعدة البيانات. حاول مجددًا.");
        }
      }
    }, 250);
    return () => {
      clearTimeout(timer);
      request.abort();
    };
  }, [q, scope, madar, hadith]);
  function move(next: number) {
    select(next);
    document
      .getElementById("hit52-" + next)
      ?.scrollIntoView({ block: "nearest" });
  }
  return (
    <>
      <button
        className="chip chip-accent open52"
        type="button"
        title="البحث الشامل (Ctrl / ⌘ K)"
        aria-label="البحث الشامل"
        aria-keyshortcuts="Control+k Meta+k"
        onClick={open}
      >
        <Search size={17} />
        <span>بحث شامل</span>
      </button>
      <dialog
        className="search52"
        ref={dialog}
        aria-label="البحث الشامل"
        onClose={() => {
          choose("");
          type("");
          show([]);
        }}
      >
        <div className="search52-head">
          <strong>البحث الشامل</strong>
          <kbd dir="ltr">Ctrl / ⌘ K</kbd>
          <button
            aria-label="إغلاق البحث"
            onClick={() => dialog.current?.close()}
          >
            <X size={20} />
          </button>
        </div>
        <div className="search52-choices">
          {[
            ["current", "هذا المدار"],
            ["all", "جميع الأحاديث"],
            ["notes", "دفاتري على الجهاز"],
            ["tools", "الأدوات"],
          ].map(([id, name]) =>
            id === "current" && !madar ? null : (
              <button
                key={id}
                aria-pressed={scope === id}
                className="chip"
                onClick={() => {
                  choose(id);
                  if (scope === "notes" || id === "notes") type("");
                  input.current?.focus();
                }}
              >
                {name}
              </button>
            ),
          )}
        </div>
        <input
          type="text"
          ref={input}
          maxLength={120}
          value={q}
          aria-label="عبارة البحث"
          placeholder={
            scope === "notes"
              ? "ابحث في ملاحظاتك دون إرسالها للخادم"
              : scope === "tools"
                ? "اكتب اسم الأداة"
                : "حديث، راوٍ، رمز طريق، مصدر، متن، قول ناقد أو قرار…"
          }
          onChange={(e) => type(e.target.value)}
          onKeyDown={(e) => {
            if (!items.length || e.nativeEvent.isComposing) return;
            if (e.key === "ArrowDown" || e.key === "ArrowUp") {
              e.preventDefault();
              move(
                (index + (e.key === "ArrowDown" ? 1 : -1) + items.length) %
                  items.length,
              );
            }
            if (e.key === "Enter") {
              e.preventDefault();
              document.getElementById("hit52-" + index)?.click();
            }
          }}
        />
        <p role="status">
          {status ||
            (!items.length
              ? "لا توجد نتائج. جرّب عبارة أقصر أو غيّر نطاق البحث."
              : scope === "notes"
                ? "نتائج محلية فقط"
                : q && scope !== "tools"
                  ? "أقرب النتائج · حتى ٨ لكل فئة"
                  : "اختر أداة أو اكتب للبحث")}
        </p>
        <div className="search52-hits">
          {items.map((h, i) => {
            const local = madar && h.href.startsWith("/madar/" + madar + "#");
            const other = h.href.match(/^\/madar\/(\d+)#/);
            return (
              <a
                key={i}
                id={"hit52-" + i}
                href={local ? h.href.slice(h.href.indexOf("#")) : h.href}
                data-current={i === index}
                onFocus={() => select(i)}
                onClick={() => dialog.current?.close()}
              >
                <small>
                  {h.kind}
                  {!local && other && !h.kind.startsWith("دفتر")
                    ? " · مدار " + other[1]
                    : ""}
                </small>{" "}
                <bdi>{h.label}</bdi>
                <span>{h.body}</span>
              </a>
            );
          })}
        </div>
      </dialog>
    </>
  );
}
