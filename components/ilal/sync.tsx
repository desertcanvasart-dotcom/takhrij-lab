"use client";
import { useEffect, useRef, useState } from "react";
import { mergeNotes, readBook, type Entry } from "./research";

const device = "takhrij:research-key";
const researcherKey = "takhrij:researcher";
// بلا رمز شخصي يُحفظ الدفتر في الدفتر المشترك للمشروع في قاعدة البيانات
export const PROJECT = "project";
const stored = () => localStorage.getItem(device) || "";
const current = () => stored() || PROJECT;
export const researcher = () => { try { return localStorage.getItem(researcherKey) || ""; } catch { return ""; } };
const prefix = "takhrij:madar:";
type Book = { entries: Entry[]; base: Entry[]; revision: number };
const equal = (a: Entry[], b: Entry[]) =>
  JSON.stringify(a) === JSON.stringify(b);
function load(key: string): Book {
  const raw = localStorage.getItem(key);
  if (!raw) return { entries: [], base: [], revision: 0 };
  const { base, revision } = JSON.parse(raw);
  return {
    entries: readBook(raw, key),
    base: base ? readBook(JSON.stringify({ key, entries: base }), key) : [],
    revision: revision ?? 0,
  };
}
function store(key: string, b: Book) {
  localStorage.setItem(key, JSON.stringify({ key, ...b }));
}
async function request(code: string, id: number, write?: Book) {
  const response = await fetch("/api/notebook", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      ...(code
        ? { "X-Notebook-Key": code }
        : { "X-Notebook-Action": "create" }),
      ...(researcher() ? { "X-Researcher": encodeURIComponent(researcher()) } : {}),
    },
    body: JSON.stringify({
      id,
      revision: write?.revision,
      entries: write?.entries,
    }),
    signal: AbortSignal.timeout(15000),
    redirect: "error",
  });
  if (response.status === 401) throw Error("تحقّق من الرمز وتسجيل الدخول.");
  if (response.status === 413)
    throw Error("حجم الدفتر يتجاوز ٤ ميغابايت. نزّل نسخة احتياطية.");
  if (!response.ok && response.status !== 409) throw Error();
  return response.json();
}
function keys() {
  return Object.keys(localStorage).filter((k) =>
    /^takhrij:madar:[1-9]\d*$/.test(k),
  );
}
async function reconcile(key: string, code: string, change: () => void) {
  const id = Number(key.slice(prefix.length));
  for (let attempt = 0; attempt < 6; attempt++) {
    if (current() !== code) return;
    const sent = load(key),
      dirty = !equal(sent.entries, sent.base);
    const result = await request(code, id, dirty ? sent : undefined);
    if (current() !== code) return;
    const now = load(key);
    if (!Number.isSafeInteger(result.revision)) throw Error();
    if (result.revision < now.revision) continue;
    const remote = readBook(
      JSON.stringify({ key, entries: result.entries }),
      key,
    );
    // Re-read after network I/O so edits typed during a save also survive.
    const acknowledged =
      dirty &&
      result.revision === sent.revision + 1 &&
      equal(remote, sent.entries);
    const entries = mergeNotes(
      acknowledged ? sent.entries : now.base,
      now.entries,
      remote,
    );
    if (
      result.revision !== now.revision ||
      !equal(entries, now.entries)
    ) {
      store(key, { base: remote, revision: result.revision, entries });
      change();
    }
    if (equal(entries, remote)) return;
  }
  throw Error();
}
export function useSync(id: number) {
  const key = prefix + id;
  const [entries, set] = useState<Entry[]>([]),
    [message, notify] = useState(""),
    [code, link] = useState(""),
    [status, statusText] = useState(""),
    [busy, working] = useState(false);
  const unsaved = useRef(false);
  const refresh = useRef(() => {});
  useEffect(() => {
    let stopped = false,
      running = false,
      again = false;
    function reload() {
      if (unsaved.current) return;
      try {
        set(load(key).entries);
        link(current());
      } catch {
        notify("تعذّر فتح الدفتر المحلي. احتفظ بنسخة احتياطية.");
      }
    }
    async function sync() {
      if (stopped || unsaved.current) return;
      if (running) {
        again = true;
        return;
      }
      running = true;
      try {
        const token = current();
        working(true);
        statusText("جارٍ المزامنة…");
        const pending = keys().filter((k) => {
          if (k === key) return false;
          try {
            const b = load(k);
            return !equal(b.entries, b.base);
          } catch {
            return true;
          }
        });
        let failed = 0;
        for (const k of [key, ...pending]) {
          if (stopped) return;
          try {
            await reconcile(k, token, () => {
              if (!stopped && k === key) reload();
            });
          } catch (e) {
            if (k === key) throw e;
            failed++;
          }
        }
        if (!stopped)
          statusText(
            failed
              ? "بقيت دفاتر لم تتم مزامنتها. أعد المحاولة."
              : "تمت المزامنة",
          );
      } catch (e) {
        if (!stopped)
          statusText(
            e instanceof Error && e.message.match(/^[\u0600-\u06ff]/)
              ? e.message
              : "تعذّرت المزامنة. ستُعاد المحاولة تلقائيًا.",
          );
      } finally {
        running = false;
        if (!stopped) {
          working(false);
          if (again) {
            again = false;
            void sync();
          }
        }
      }
    }
    const other = (e: StorageEvent) => {
      if (e.key === key || e.key === device || !e.key) reload();
      if (e.key === device) void sync();
    };
    refresh.current = () => void sync();
    reload();
    void sync();
    window.addEventListener("storage", other);
    window.addEventListener("focus", sync);
    window.addEventListener("online", sync);
    const timer = setInterval(() => {
      if (!document.hidden) void sync();
    }, 60000);
    return () => {
      stopped = true;
      clearInterval(timer);
      window.removeEventListener("storage", other);
      window.removeEventListener("focus", sync);
      window.removeEventListener("online", sync);
    };
  }, [key]);
  function commit(items: Entry[]) {
    try {
      if (current() !== code) throw Error();
      const b = load(key);
      b.entries = mergeNotes(entries, items, b.entries);
      store(key, b);
      unsaved.current = false;
      set(b.entries);
      notify(code === PROJECT ? "حُفظ، ويُرفع إلى قاعدة بيانات المشروع" : "حُفظ الدفتر");
      refresh.current();
    } catch {
      unsaved.current = true;
      statusText("لم يكتمل الحفظ");
      set(items);
      notify("تعذّر الحفظ المحلي. نزّل نسخة قبل مغادرة الصفحة.");
    }
  }
  async function connect(input: string) {
    working(true);
    try {
      const result = await request(input, id);
      const token = input || result.code;
      if (!/^[a-f0-9]{64}$/.test(token) || stored())
        throw Error();
      localStorage.setItem(device, token);
      link(token);
      notify("");
      refresh.current();
    } catch {
      working(false);
      statusText("تعذّر الربط. تحقّق من الرمز والاتصال.");
    }
  }
  function forget() {
    try {
      if (unsaved.current)
        return statusText("نزّل نسخة احتياطية قبل فصل الجهاز.");
      const all = keys();
      if (
        all.some((k) => {
          const b = load(k);
          return !equal(b.base, b.entries);
        })
      )
        return statusText("زامن التغييرات أولًا.");
      if (
        !confirm(
          "هل احتفظت بالرمز؟ سيُحذف الرمز ونسخ الدفاتر المحلية من هذا المتصفح فقط.",
        )
      )
        return;
      localStorage.removeItem(device);
      all.forEach((k) => localStorage.removeItem(k));
      link(PROJECT);
      set([]);
      statusText("");
      notify("");
    } catch {
      statusText("تعذّر فصل الجهاز.");
    }
  }
  return {
    entries,
    message,
    notify,
    commit,
    code,
    busy,
    status,
    connect,
    forget,
    refresh: () => refresh.current(),
  };
}
export function SyncControls({
  book: b,
}: {
  book: ReturnType<typeof useSync>;
}) {
  const [input, type] = useState(""),
    [visible, show] = useState(false),
    [copyLabel, label] = useState("نسخ الرمز");
  const [name, setName] = useState(researcher());
  const nameField = (
    <label className="il-row">
      <span>اسم الباحث</span>
      <input value={name} placeholder="يُسجَّل مع كل ملاحظة وقرار" onChange={(e) => setName(e.target.value)}
        onBlur={() => { try { localStorage.setItem(researcherKey, name.trim()); } catch {} }} />
    </label>
  );
  if (b.code === PROJECT)
    return (
      <div className="il-sync">
        <div className="il-row">
          <b>محفوظ في قاعدة بيانات المشروع</b>
          <small role="status">{b.status}</small>
        </div>
        <small>الدفتر مشترك بين من يدخل التطبيق، ويظهر على كل جهاز. كل ملاحظة وقرار يُسجَّل باسم كاتبه ووقته.</small>
        {nameField}
        <div className="il-row">
          <button disabled={b.busy} onClick={b.refresh}>مزامنة الآن</button>
        </div>
      </div>
    );
  return (
    <div className="il-sync">
      <div className="il-row">
        <b>{b.code ? "دفتر شخصي برمز" : "محفوظ على هذا الجهاز"}</b>
        <small role="status">{b.status}</small>
      </div>
      {b.code ? (
        <>
          <div className="il-row">
            <button disabled={b.busy} onClick={b.refresh}>
              مزامنة الآن
            </button>
            <button
              aria-expanded={visible}
              onClick={() => {
                label("نسخ الرمز");
                show(!visible);
              }}
            >
              {visible ? "إخفاء الرمز" : "عرض رمز الربط"}
            </button>
            <button
              disabled={b.busy}
              onClick={() => {
                show(false);
                type("");
                b.forget();
              }}
            >
              فصل الجهاز
            </button>
          </div>
          {visible && (
            <>
              <label>
                احتفظ بالرمز في مكان آمن. من يملكه يستطيع قراءة دفاترك وتعديلها،
                ولا يمكن استعادته عند فقده.
                <input
                  aria-label="رمز الربط"
                  dir="ltr"
                  readOnly
                  value={b.code}
                  onFocus={(e) => e.target.select()}
                />
              </label>
              <button
                onClick={async () => {
                  try {
                    await navigator.clipboard.writeText(b.code);
                    label("تم النسخ");
                  } catch {
                    label("حدّد الرمز وانسخه يدويًا");
                  }
                }}
              >
                {copyLabel}
              </button>
            </>
          )}
        </>
      ) : (
        <>
          <small>
            لديك رمز؟ الصقه واختر «ربط الجهاز». تُدمج دفاتر جميع المدارات على هذا
            المتصفح مع قاعدة البيانات. استخدم جهازًا شخصيًا فقط.
          </small>
          <div className="il-row">
            <button
              className="il-main"
              disabled={b.busy || !!input}
              onClick={() => {
                show(true);
                void b.connect("");
              }}
            >
              تفعيل المزامنة
            </button>
            <input
              type="password"
              autoComplete="off"
              aria-label="رمز المزامنة"
              placeholder="رمز من جهاز آخر"
              value={input}
              onChange={(e) => type(e.target.value.trim())}
            />
            <button
              disabled={b.busy || !/^[a-f0-9]{64}$/.test(input)}
              onClick={() => {
                show(false);
                void b.connect(input);
                type("");
              }}
            >
              ربط الجهاز
            </button>
          </div>
        </>
      )}
    </div>
  );
}

// Report previews are read-only. Merge unsent local changes without writing a book.
export async function reportEntries(id: number) {
  const key = prefix + id;
  const local = load(key);
  const code = current();
  try {
    const remote = await request(code, id);
    if (current() !== code) throw Error();
    const latest = load(key);
    const rows = readBook(
      JSON.stringify({ key, entries: remote.entries }),
      key,
    );
    return {
      entries: mergeNotes(latest.base, latest.entries, rows),
      offline: false,
    };
  } catch {
    if (current() !== code) throw Error();
    return { entries: local.entries, offline: true };
  }
}
