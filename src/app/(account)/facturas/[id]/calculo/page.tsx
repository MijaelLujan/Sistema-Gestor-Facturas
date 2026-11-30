import { CalculationView } from '@/features/invoices/invoice-views';
import { safeReturn } from '@/shared/lib/navigation';
export default async function Calculation({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ from?: string }>;
}) {
  return <CalculationView id={(await params).id} from={safeReturn((await searchParams).from)} />;
}
