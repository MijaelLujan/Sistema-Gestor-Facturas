import { AuthShell } from '@/components/layout/app-shell';
export default function AuthLayout({ children }: { children: React.ReactNode }) {
  return <AuthShell>{children}</AuthShell>;
}
