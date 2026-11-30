import { TextLink } from '@/components/ui/ui';
export default function NotFound() {
  return (
    <main className="stack" style={{ maxWidth: '35rem', margin: '2rem auto', padding: '1.5rem' }}>
      <h1>No encontramos esta página</h1>
      <p>Revisa la dirección o regresa a tus facturas.</p>
      <TextLink href="/facturas">Volver a mis facturas</TextLink>
    </main>
  );
}
