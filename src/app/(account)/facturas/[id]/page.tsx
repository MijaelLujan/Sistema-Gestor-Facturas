import { DetailView } from '@/features/invoices/invoice-views';
import { safeReturn } from '@/shared/lib/navigation';
export default async function Detail({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ from?: string }>;
}) {
  return <DetailView id={(await params).id} from={safeReturn((await searchParams).from)} />;
}
