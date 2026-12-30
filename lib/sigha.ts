// تصنيف صيغ الأداء — مشترك بين الخادم والمتصفح
export const SIGHA = ["سمعت", "حدثنا", "أخبرنا", "أنبأنا", "عن", "أن", "قال"] as const;
export function sighaOf(p: string | null): string[] {
  if (!p) return [];
  const o: string[] = [];
  if (/سمع/.test(p)) o.push("سمعت");
  if (/حدث|ثنا|(?:^|\s)نا(?:\s|:|$)/.test(p)) o.push("حدثنا");
  if (/[اأ]خبر/.test(p)) o.push("أخبرنا");
  if (/[اأ]نب[اأ]/.test(p)) o.push("أنبأنا");
  if (/(?:^|\s)عن(?:\s|$)/.test(p)) o.push("عن");
  if (/(?:^|\s)[اأ]ن(?:\s|$)|أن النبي|أن رسول/.test(p)) o.push("أن");
  if (/قال/.test(p) && !o.length) o.push("قال");
  return o;
}

