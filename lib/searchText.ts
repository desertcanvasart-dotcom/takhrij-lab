export type Hit = { kind: string; label: string; body: string; href: string };
export const marks = "ـًٌٍَُِّْٰٕٓٔ";
export function normalizeSearch(s: string) {
  return s
    .toLowerCase()
    .replace(/[٠-٩]/g, (n) => String(n.charCodeAt(0) - 1632))
    .replace(new RegExp("[" + marks + "]", "g"), "")
    .replace(/[أإآٱ]/g, "ا")
    .replace(/ى/g, "ي")
    .replace(/ة/g, "ه")
    .replace(/ؤ/g, "و")
    .replace(/ئ/g, "ي")
    .replace(/\s+/g, " ")
    .trim();
}
