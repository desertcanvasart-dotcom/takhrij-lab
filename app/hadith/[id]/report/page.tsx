import { notFound } from "next/navigation";
import { loadReport } from "@/lib/reportData";
import Report from "@/components/report/Report";
export const dynamic = "force-dynamic";
export default async function ReportPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ route?: string }>;
}) {
  const id = Number((await params).id);
  const requested = Number((await searchParams).route);
  const report = await loadReport(id, requested);
  if (!report) notFound();
  return (
    <Report
      requested={
        Number.isSafeInteger(requested) && requested > 0 ? requested : undefined
      }
      report={report}
      key={report.id}
    />
  );
}
