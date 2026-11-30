import type { Metadata } from 'next';
import '@/shared/styles/globals.css';
export const metadata: Metadata = {
  title: { default: 'Mi cuenta · Agua potable', template: '%s · Mi cuenta' },
  description: 'Consulta tus facturas de agua, comprende tu consumo y solicita una revisión.',
  robots: { index: false, follow: false },
};
export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="es-BO">
      <body>{children}</body>
    </html>
  );
}
