import { VerifyForm } from '@/features/auth/auth-forms';
import { safeReturn } from '@/shared/lib/navigation';
export default async function Verify({
  searchParams,
}: {
  searchParams: Promise<{ next?: string }>;
}) {
  return <VerifyForm next={safeReturn((await searchParams).next)} />;
}
