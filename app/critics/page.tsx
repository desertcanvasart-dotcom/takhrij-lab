import { BookOpen } from "lucide-react";
import { PageTitle } from "../ui";
import { criticRecords } from "@/lib/queries";
import type { Statement } from "@/lib/criticMethods";
import { Methods } from "@/components/ilal/Methods";
import "@/components/ilal/ilal.css";
export const dynamic = "force-dynamic";
export default async function CriticsPage() {
  const rows = (await criticRecords()) as unknown as Statement[];
  return (
    <>
      <PageTitle
        icon={BookOpen}
        tone="rose"
        title="تحليل مناهج النقاد واستقراء أحكامهم"
        sub="تتبّع ألفاظ كل ناقد في جميع الأحاديث المسجّلة، وقارن نصوصه وإحالاتها. يمكنك حفظ استنتاجك من صفحة المدار."
      />
      <section dir="rtl" className="ilal28">
        <Methods rows={rows} />
      </section>
    </>
  );
}
