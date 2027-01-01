// يظهر فورًا عند الانتقال بين الصفحات حتى تصل البيانات
export default function Loading() {
  return (
    <div className="page-loading" role="status" aria-live="polite">
      <div className="pl-bar" />
      <div className="pl-line w60" /><div className="pl-line w40" />
      <div className="pl-card" /><div className="pl-card short" />
      <span className="sr-only">جارٍ التحميل…</span>
    </div>
  );
}
