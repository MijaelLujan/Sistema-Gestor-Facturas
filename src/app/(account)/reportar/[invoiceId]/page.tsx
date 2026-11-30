import { ReportView } from '@/features/reports/report-view';
import { safeReturn } from '@/shared/lib/navigation';
export default async function Report({
  params,
  searchParams,
}: {
  params: Promise<{ invoiceId: string }>;
  searchParams: Promise<{ from?: string; report?: string }>;
}) {
  const search = await searchParams;
  return (
    <ReportView
      id={(await params).invoiceId}
      from={safeReturn(search.from, '/historial')}
      reportId={search.report}
    />
  );
}
