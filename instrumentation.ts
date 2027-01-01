// يُحمَّل عند تشغيل الخادم: نجهّز قاعدة الرواة وفهرس الأسانيد في الذاكرة قبل أول زائر،
// فلا ينتظر أول من يفتح صفحة مدار أو بحث عدة ثوانٍ.
export async function register() {
  if (process.env.NEXT_RUNTIME !== "nodejs" || !process.env.DATABASE_URL) return;
  setTimeout(async () => {
    try {
      const { getRijal } = await import("./lib/rijal");
      const { isnadIndex } = await import("./lib/search");
      await getRijal();
      await isnadIndex();
      console.log("warm: rijal + isnad index ready");
    } catch (e) {
      console.error("warm-up failed (the pages still work, just slower on first visit)", e);
    }
  }, 500);
}
