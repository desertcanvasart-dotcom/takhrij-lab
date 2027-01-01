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
  const report = await loadReport(id, Number((await searchParams).route));
  if (!report) notFound();
  return <Report report={report} key={report.id} />;
}
