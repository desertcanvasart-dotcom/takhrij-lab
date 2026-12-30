// تصنيف ألفاظ التقريب إلى فئات لونية — للعرض فقط، لا حكم على الحديث
import { norm } from "./arabic";

export type GradeClass = "sahabi" | "thiqa" | "saduq" | "maqbul" | "majhul" | "daif" | "matruk" | "none";

export const GRADE_LEGEND: [GradeClass, string][] = [
  ["sahabi", "الصحابة"], ["thiqa", "ثقة وما فوقها"], ["saduq", "صدوق ونحوه"], ["maqbul", "مقبول"],
  ["majhul", "مجهول أو مستور"], ["daif", "ضعيف أو لين"], ["matruk", "متروك أو متهم"], ["none", "غير مصنف"],
];

export function gradeClass(g: string | null | undefined): GradeClass {
  if (!g) return "none";
  const t = norm(g);
  if (/صحابي|له صحبه|له رؤيه/.test(t)) return "sahabi";
  if (/كذاب|متهم|وضاع|يضع|متروك|ساقط|هالك/.test(t)) return "matruk";
  if (/^(ضعيف|لين|منكر|واه)|ضعيف|لين الحديث|^لين/.test(t) && !/^صدوق|^ثقه/.test(t)) return "daif";
  if (/^مجهول|^مستور|لا يعرف/.test(t)) return "majhul";
  if (/^مقبول/.test(t)) return "maqbul";
  if (/^(ثقه|امام|حافظ|حجه|ثبت)|امير المومنين/.test(t)) return "thiqa";
  if (/^(صدوق|لا باس|ليس به باس)/.test(t)) return "saduq";
  return "none";
}

// «مات سنة خمس وعشرين ومائة» -> 125 ؛ «سنة خمس وقيل ست وتسعين» -> 95
const UNITS: Record<string, number> = { احدي: 1, احد: 1, اثنتين: 2, اثنين: 2, ثنتين: 2, ثلاث: 3, اربع: 4, خمس: 5, ست: 6, سبع: 7, ثمان: 8, ثماني: 8, تسع: 9, عشر: 10, عشره: 10 };
const TENS: Record<string, number> = { عشرين: 20, ثلاثين: 30, اربعين: 40, خمسين: 50, ستين: 60, سبعين: 70, ثمانين: 80, تسعين: 90 };
const HUND: Record<string, number> = { مايه: 100, مائه: 100, مايتين: 200, مائتين: 200, ثلاثمايه: 300, ثلاثمائه: 300 };

function parseAlt(words: string[]): { u: number; t: number; h: number } {
  let u = 0, t = 0, h = 0;
  for (let i = 0; i < words.length; i++) {
    const w = words[i].replace(/^و/, "");
    const w0 = words[i];
    if (HUND[w0] !== undefined || HUND[w] !== undefined) { h = HUND[w0] ?? HUND[w]; continue; }
    if (TENS[w0] !== undefined || TENS[w] !== undefined) { t = TENS[w0] ?? TENS[w]; continue; }
    const uv = UNITS[w0] ?? UNITS[w];
    if (uv !== undefined) {
      const nxt = words[i + 1];
      if (nxt && (nxt === "مايه" || nxt === "مائه")) { h = uv * 100; i++; continue; }
      if (uv === 10 && u) { u += 10; continue; }        // ثلاث عشره
      u = uv; continue;
    }
    break;
  }
  return { u, t, h };
}

const TAB: Record<string, number> = { الاولي: 1, الثانيه: 2, الثالثه: 3, الرابعه: 4, الخامسه: 5, السادسه: 6, السابعه: 7, الثامنه: 8, التاسعه: 9, العاشره: 10, "الحاديه عشره": 11, "الثانيه عشره": 12 };
export function tabaqaNo(t: string | null | undefined): number | null {
  if (!t) return null;
  const n = norm(t);
  if (TAB[n]) return TAB[n];
  for (const k of Object.keys(TAB).sort((a, b) => b.length - a.length)) if (n.includes(k)) return TAB[k];
  return null;
}

/** لفظ الحكم والطبقة من عبارة التقريب حين لم يلتقطهما التقطيع */
export function gradeFromText(text: string | null | undefined): string | null {
  if (!text) return null;
  const t = norm(text);
  const m = t.match(/(?:^| )((?:صحابي|له صحبه|ثقه|امام|حافظ|صدوق|لا باس به|مقبول|مجهول|مستور|ضعيف|لين|متروك|كذاب|متهم)[^]*?)(?= من (?:رووس |كبار |صغار |اوساط )?(?:الطبقه )?(?:الاولي|الثانيه|الثالثه|الرابعه|الخامسه|السادسه|السابعه|الثامنه|التاسعه|العاشره|الحاديه)|$)/);
  return m ? m[1].split(" ").slice(0, 8).join(" ") : null;
}
export function tabaqaFromText(text: string | null | undefined): string | null {
  if (!text) return null;
  const m = norm(text).match(/(الثانيه عشره|الحاديه عشره|الاولي|الثانيه|الثالثه|الرابعه|الخامسه|السادسه|السابعه|الثامنه|التاسعه|العاشره)/);
  return m ? m[1] : null;
}

/** سنة الوفاة من عبارة التقريب. ابن حجر يحذف المئة غالبًا ويعتمد على الطبقة:
 *  الأولى والثانية قبل المئة، والثالثة إلى الثامنة بعد المئة، والتاسعة فما بعد بعد المئتين. */
export function deathYear(text: string | null | undefined, tabaqa?: string | null): number | null {
  if (!text) return null;
  const t = norm(text);
  const m = t.match(/مات (?:\S+ ){0,3}?سنه ((?:\S+ ?){1,12})/);
  if (!m) return null;
  const dig = m[1].match(/^([0-9٠-٩]{2,3})(?: |$)/);
  if (dig) return Number(dig[1].replace(/[٠-٩]/g, (c) => String(c.charCodeAt(0) - 0x660)));
  const alts = m[1].split(/ (?:وقيل|او|ويقال) /).map((s) => s.split(" "));
  const parsed = alts.map(parseAlt);
  const first = parsed[0];
  if (!first.u && !first.t && !first.h) return null;
  // الأولى قد تكون ناقصة: «خمس وقيل ست وتسعين»
  const last = parsed[parsed.length - 1];
  const t2 = first.t || (first.h ? 0 : last.t);
  const h2 = first.h || last.h;
  let y = first.u + t2 + h2;
  if (!h2) {
    const tb = tabaqaNo(tabaqa);
    if (tb && tb >= 3 && tb <= 8 && !(tb <= 4 && y >= 60)) y += 100;
    else if (tb && tb >= 9 && !(tb === 9 && y >= 80)) y += 200;
    else if (tb && tb >= 9) y += 100;
  }
  return y > 0 && y < 400 ? y : null;
}
