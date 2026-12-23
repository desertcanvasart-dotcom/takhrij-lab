// تطبيع النص العربي — مطابق لـ corpus/arabic.py حتى تتفق نتائج البحث مع ما في قاعدة البيانات
const TASHKEEL = /[\u0610-\u061A\u064B-\u065F\u0670\u06D6-\u06ED\u0640]/g;
const INVIS = /[\u200b-\u200f\u202a-\u202e\ufeff]/g;

export function norm(s: string): string {
  s = s.replace(INVIS, "").replace(TASHKEEL, "").replace(/\s+/g, " ");
  s = s.replace(/[أإآٱ]/g, "ا").replace(/ى/g, "ي").replace(/ة/g, "ه").replace(/ؤ/g, "و").replace(/ئ/g, "ي");
  s = s.replace(/صلي الله عليه (و ?علي اله )?(و ?)?سلم|ﷺ/g, " ﷺ ");
  s = s.replace(/[^\u0621-\u064A0-9٠-٩ﷺ\s]/g, " ");
  return s.replace(/\s+/g, " ").trim();
}

const PREFIX = /^(?:وب|فب|ول|فل|وال|فال|بال|كال|لل|ال|و|ف|ب|ل)(?=\S{3,})/;
export const STOP = new Set(
  "ان عن قال من في علي الي ما لا او ثم هذا هذه ذلك كان قد هو هي اذا ﷺ رسول الله النبي حديث رواه".split(" "));

export const stem = (w: string) => w.replace(PREFIX, "");

export function words(t: string): string[] {
  return t.split(" ").filter((w) => w.length > 1 && !STOP.has(w)).map(stem);
}
