'use client';
import { createContext, useContext, useState, type ReactNode } from 'react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { z } from 'zod';
import type { AccountDto } from '@/shared/contracts';
import { post } from '@/shared/lib/http';
import { Button, Icon, Modal, Notice } from '@/components/ui/ui';
import styles from './shell.module.css';
const AccountContext = createContext<AccountDto | null>(null);
export function useAccount() {
  const value = useContext(AccountContext);
  if (!value) throw new Error('Account provider missing');
  return value;
}
export function Brand() {
  return (
    <span className={styles.brand}>
      <Icon name="drop" size={29} />
      <span>
        Mi cuenta<span className={styles.brandSubtitle}>Agua potable</span>
      </span>
    </span>
  );
}
export function AuthShell({ children }: { children: ReactNode }) {
  return (
    <div className={`${styles.shell} ${styles.authShell}`}>
      <a className="skip-link" href="#main">
        Ir al contenido
      </a>
      <header className={styles.header}>
        <Brand />
        <span className="small muted">Acceso seguro</span>
      </header>
      <div className={styles.authLayout}>
        <aside className={styles.authIntro} aria-label="Consulta de tu servicio de agua">
          <span className={styles.eyebrow}>TU SERVICIO DE AGUA</span>
          <p className={styles.introTitle}>
            Tu consumo,
            <br />
            más claro que nunca.
          </p>
          <p className={styles.introCopy}>
            Toda la información de tu cuenta en un mismo lugar. Consulta tus facturas, comprende
            cada lectura y solicita una revisión cuando la necesites.
          </p>
          <ul className={styles.features}>
            <li>
              <Icon name="invoice" />
              <div>
                <strong>Consulta tus facturas</strong>
                <p>Encuentra el periodo y reconoce lo que tienes pendiente.</p>
              </div>
            </li>
            <li>
              <Icon name="chart" />
              <div>
                <strong>Entiende tu consumo</strong>
                <p>Compara los meses y revisa cómo se calcula el importe.</p>
              </div>
            </li>
            <li>
              <Icon name="check" />
              <div>
                <strong>Solicita una revisión</strong>
                <p>Describe el problema y recibe una confirmación de tu reporte.</p>
              </div>
            </li>
          </ul>
          <p className={styles.introFooter}>Información clara para tomar mejores decisiones.</p>
        </aside>
        <main id="main" className={`${styles.main} ${styles.authMain}`}>
          {children}
        </main>
      </div>
    </div>
  );
}
const logoutSchema = z.object({ loggedOut: z.boolean() });
export function AppShell({ account, children }: { account: AccountDto; children: ReactNode }) {
  const path = usePathname();
  const router = useRouter();
  const [confirm, setConfirm] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const showNav = ['/facturas', '/buscar', '/historial'].includes(path);
  const view =
    path === '/facturas'
      ? 'invoices'
      : path === '/buscar'
        ? 'search'
        : path === '/historial'
          ? 'history'
          : path.endsWith('/calculo')
            ? 'calculation'
            : path.startsWith('/reportar/')
              ? 'report'
              : 'detail';
  async function leave() {
    setBusy(true);
    setError('');
    try {
      await post('auth/logout', logoutSchema, {});
      router.replace('/acceso');
      router.refresh();
    } catch {
      setError('No pudimos cerrar la sesión. Intenta de nuevo.');
      setBusy(false);
    }
  }
  return (
    <AccountContext value={account}>
      <div className={styles.shell}>
        <a className="skip-link" href="#main">
          Ir al contenido
        </a>
        <header className={styles.header}>
          <Link href="/facturas" className={styles.brandLink} aria-label="Mi cuenta, ir a facturas">
            <Brand />
          </Link>
          <button
            aria-label="Cerrar sesión"
            className={styles.logout}
            onClick={() => setConfirm(true)}
          >
            <Icon name="logout" />
          </button>
        </header>
        <main
          id="main"
          data-view={view}
          className={`${styles.main} ${showNav ? styles.withNav : ''}`}
        >
          {children}
        </main>
        <nav
          className={`${styles.nav} ${!showNav ? styles.contextualNav : ''}`}
          aria-label="Navegación principal"
        >
          <span className={styles.navCaption}>MI CUENTA</span>
          {(
            [
              { href: '/facturas', name: 'Facturas', icon: 'invoice' },
              { href: '/historial', name: 'Historial', icon: 'chart' },
              { href: '/buscar', name: 'Buscar', icon: 'search' },
            ] as const
          ).map((item) => (
            <Link
              key={item.href}
              href={item.href}
              aria-current={
                path === item.href ||
                (item.href === '/facturas' && path.startsWith('/facturas/')) ||
                (item.href === '/historial' && path.startsWith('/reportar/'))
                  ? 'page'
                  : undefined
              }
            >
              <span>
                <Icon name={item.icon} />
              </span>
              {item.name}
            </Link>
          ))}
        </nav>
        {confirm && (
          <Modal
            title="¿Cerrar tu sesión?"
            onClose={() => {
              if (!busy) setConfirm(false);
            }}
          >
            <p className="muted">
              Podrás volver a ingresar con tu celular y un código. Tus reportes enviados seguirán
              guardados.
            </p>
            {error && <Notice tone="error">{error}</Notice>}
            <Button variant="secondary" disabled={busy} onClick={() => setConfirm(false)}>
              Seguir consultando
            </Button>
            <Button busy={busy} onClick={leave}>
              {busy ? 'Cerrando sesión…' : 'Cerrar sesión'}
            </Button>
          </Modal>
        )}
      </div>
    </AccountContext>
  );
}
export function Heading({
  title,
  description,
  back,
  backLabel = 'Volver',
}: {
  title: string;
  description?: string;
  back?: string;
  backLabel?: string;
}) {
  return (
    <div className={styles.heading}>
      {back && (
        <Link className={styles.back} href={back}>
          <Icon name="back" size={20} />
          {backLabel}
        </Link>
      )}
      <h1>{title}</h1>
      {description && <p className="description">{description}</p>}
    </div>
  );
}
