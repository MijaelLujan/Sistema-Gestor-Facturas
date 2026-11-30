import { AccessForm } from '@/features/auth/auth-forms';
import { safeReturn } from '@/shared/lib/navigation';
export default async function Access({
  searchParams,
}: {
  searchParams: Promise<{ next?: string }>;
}) {
  return <AccessForm next={safeReturn((await searchParams).next)} />;
}
