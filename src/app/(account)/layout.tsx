import { cookies, headers } from 'next/headers';
import { redirect } from 'next/navigation';
import { getSession } from '@/server/services/auth';
import { safeReturn } from '@/shared/lib/navigation';
import { AppShell } from '@/components/layout/app-shell';
export const dynamic = 'force-dynamic';
export default async function AccountLayout({ children }: { children: React.ReactNode }) {
  const session = await getSession((await cookies()).get('codesoft_session')?.value);
  if (!session)
    redirect(
      `/acceso?next=${encodeURIComponent(safeReturn((await headers()).get('x-codesoft-path')))}`,
    );
  const { id, phone, serviceNumber } = session.account;
  return <AppShell account={{ id, phone, serviceNumber }}>{children}</AppShell>;
}
