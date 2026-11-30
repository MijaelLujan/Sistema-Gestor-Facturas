'use client';
import { Button, Notice, TextLink } from '@/components/ui/ui';
export default function ErrorPage({ reset }: { reset: () => void }) {
  return (
    <main style={{ maxWidth: '35rem', margin: '2rem auto', padding: '1.5rem' }} className="stack">
      <h1>No pudimos abrir esta pantalla</h1>
      <Notice tone="error">
        Ocurrió un problema al cargar. Intenta de nuevo; tus reportes enviados siguen guardados.
      </Notice>
      <Button onClick={reset}>Reintentar</Button>
      <TextLink href="/facturas">Volver a mis facturas</TextLink>
    </main>
  );
}
