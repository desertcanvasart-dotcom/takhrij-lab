// تقطيع الإسناد إلى رواة بصيغ الأداء — مطابق لـ corpus/arabic.py (chain_and_matn)
// يُحسب عند العرض بدل تخزينه، توفيرًا لنحو 90 ميغابايت في قاعدة البيانات.
export type ChainLink = { phrase: string | null; name: string };

const ADA = ["حدثنا", "حدثني", "اخبرنا", "اخبرني", "انبانا", "انباني", "ثنا", "نا", "انا", "سمعت", "سمع",
  "عن", "ان", "قال", "قالا", "قالوا", "يقول", "حدثه", "اخبره"].sort((a, b) => b.length - a.length);
const ADA_RE = new RegExp("(?<!\\S)(و?(?:" + ADA.join("|") + "))(?!\\S)", "g");
const TAHWIL = new Set(["واخبرنا", "وحدثنا", "وحدثني", "واخبرني", "وانبانا"]);
const TRAIL_VERB = /\s+(?:يحدث|يقول|يذكر|يخبر|قال|حدثه)$/;
const STOP = new Set(["", "ح", "قال", "ان", "عن", "يعني", "وهو", "هو", "رجل", "قالا", "جميعا", "كلاهما"]);
const TAIL_PROPHET = /(?:عن|ان|سمعت|قال)\s+(?:النبي|رسول الله)(?!\S)\s*ﷺ?.*$/;
const MATN_HEAD = /^(?:ان|عن|قال|سمعت|رايت)?\s*(?:النبي|رسول الله)(?!\S)/;

export function chainOf(isnad: string | null, matn: string | null): ChainLink[] {
  let isn = isnad ?? "";
  let prophet = false;
  const tail = isn.match(TAIL_PROPHET);
  if (tail && tail.index !== undefined && matn !== null) {
    // نسخ الشاملة المعلَّمة: «عن النبي ﷺ قال» في آخر الإسناد
    isn = isn.slice(0, tail.index); prophet = true;
  } else if (matn && MATN_HEAD.test(matn)) prophet = true;
  const parts = isn.split(ADA_RE);
  const out: ChainLink[] = [];
  let phrase: string | null = null;
  parts.forEach((p, i) => {
    if (i % 2 === 1) {
      phrase = p;
      if (TAHWIL.has(p) && out.length) { out.push({ phrase: "ح", name: "ح" }); phrase = p.slice(1); }
      return;
    }
    let name = p.trim().replace(/(?<!\S)يعني(?!\S)/g, " ").trim().replace(TRAIL_VERB, "").trim().replace(/^كما\s*/, "");
    if (!name || STOP.has(name) || name.length < 2) return;
    if (name === "ح") { out.push({ phrase: "ح", name: "ح" }); return; }
    const joint = name.split(/\s+و(?=\S+\s+بن\s)/);
    if (joint.length > 1 && joint.every((j) => (" " + j + " ").includes(" بن "))) name = joint.join(" / ");
    out.push({ phrase, name });
  });
  if (prophet) out.push({ phrase: "—", name: "ﷺ" });
  return out;
}
