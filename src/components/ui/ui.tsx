'use client';
import {
  useEffect,
  useId,
  useRef,
  type ButtonHTMLAttributes,
  type InputHTMLAttributes,
  type ReactNode,
} from 'react';
import Link from 'next/link';
import styles from './ui.module.css';
export function Icon({
  name,
  size = 22,
}: {
  name:
    | 'drop'
    | 'invoice'
    | 'chart'
    | 'search'
    | 'back'
    | 'check'
    | 'alert'
    | 'close'
    | 'chevron'
    | 'filter'
    | 'logout'
    | 'info';
  size?: number;
}) {
  const paths = {
    drop: 'M12 2C10 5 5 10 5 15a7 7 0 0 0 14 0c0-5-5-10-7-13Zm-3 14a3 3 0 0 0 3 3',
    invoice: 'M6 3h12v18l-3-2-3 2-3-2-3 2V3Zm3 5h6m-6 4h6m-6 4h4',
    chart: 'M4 20h16M7 16v-5m5 5V4m5 12V8',
    search: 'm20 20-5-5M17 10a7 7 0 1 1-14 0 7 7 0 0 1 14 0',
    back: 'm14 5-7 7 7 7',
    check: 'm5 12 4 4L19 6',
    alert: 'm12 3 10 18H2L12 3Zm0 6v4m0 3v1',
    close: 'm6 6 12 12M6 18 18 6',
    chevron: 'm9 5 7 7-7 7',
    filter: 'M3 6h18M6 12h12m-9 6h6',
    logout: 'M10 4H4v16h6m4-12 4 4-4 4m-6-4h10',
    info: 'M12 8h.01M12 11v6M22 12a10 10 0 1 1-20 0 10 10 0 0 1 20 0',
  };
  return (
    <svg
      aria-hidden="true"
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <path d={paths[name]} />
    </svg>
  );
}
export function Button({
  variant = 'primary',
  busy = false,
  children,
  ...props
}: ButtonHTMLAttributes<HTMLButtonElement> & {
  variant?: 'primary' | 'secondary' | 'ghost' | 'danger';
  busy?: boolean;
}) {
  return (
    <button
      {...props}
      disabled={props.disabled || busy}
      aria-busy={busy || undefined}
      className={`${styles.button} ${styles[variant]} ${props.className ?? ''}`}
    >
      {busy && <span className={styles.spinner} aria-hidden="true" />}
      {children}
    </button>
  );
}
export function ActionLink({
  href,
  children,
  secondary = false,
}: {
  href: string;
  children: ReactNode;
  secondary?: boolean;
}) {
  return (
    <Link
      href={href}
      className={`${styles.button} ${secondary ? styles.secondary : styles.primary}`}
    >
      {children}
    </Link>
  );
}
export function TextLink({ href, children }: { href: string; children: ReactNode }) {
  return (
    <Link href={href} className={styles.textlink}>
      {children}
    </Link>
  );
}
export function Field({
  label,
  help,
  error,
  prefix,
  ...props
}: InputHTMLAttributes<HTMLInputElement> & {
  label: string;
  help?: string;
  error?: string;
  prefix?: string;
}) {
  const generated = useId();
  const id = props.id ?? generated;
  return (
    <div className={styles.field}>
      <label htmlFor={id}>{label}</label>
      <div className={`${styles.control} ${error ? styles.invalid : ''}`}>
        {prefix && <span className={styles.prefix}>{prefix}</span>}
        <input {...props} id={id} aria-invalid={Boolean(error)} aria-describedby={`${id}-help`} />
      </div>
      <p id={`${id}-help`} className={error ? styles.fieldError : styles.help}>
        {error ? `⚠ ${error}` : help}
      </p>
    </div>
  );
}
export function Notice({
  children,
  title,
  tone = 'info',
  focus = false,
}: {
  children: ReactNode;
  title?: string;
  tone?: 'info' | 'error' | 'success' | 'warning';
  focus?: boolean;
}) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (focus) ref.current?.focus();
  }, [focus]);
  return (
    <div
      ref={ref}
      tabIndex={focus ? -1 : undefined}
      className={`${styles.notice} ${styles[tone]}`}
      role={tone === 'error' ? 'alert' : 'status'}
    >
      <Icon
        name={
          tone === 'success' ? 'check' : tone === 'error' || tone === 'warning' ? 'alert' : 'info'
        }
      />
      <div>
        {title && <strong>{title}</strong>}
        <div>{children}</div>
      </div>
    </div>
  );
}
export function Badge({ kind }: { kind: 'pending' | 'paid' | 'atypical' }) {
  return (
    <span className={`${styles.badge} ${kind === 'paid' ? styles.success : styles.warning}`}>
      <Icon size={14} name={kind === 'paid' ? 'check' : 'alert'} />
      {kind === 'paid' ? 'Pagada' : kind === 'pending' ? 'Pendiente' : 'Atípico'}
    </span>
  );
}
export function Loading({ label = 'Cargando datos…' }: { label?: string }) {
  return (
    <div className={styles.loading} role="status">
      <span className={styles.spinner} />
      <p>{label}</p>
      <div className={styles.skeleton} />
      <div className={styles.skeleton} />
    </div>
  );
}
export function Empty({
  title,
  children,
  action,
}: {
  title: string;
  children: ReactNode;
  action?: ReactNode;
}) {
  return (
    <div className={styles.empty}>
      <span className={styles.emptyIcon}>
        <Icon name="invoice" size={32} />
      </span>
      <h2>{title}</h2>
      <p>{children}</p>
      {action}
    </div>
  );
}
export function ErrorState({ message, retry }: { message: string; retry: () => void }) {
  return (
    <div className="stack">
      <Notice tone="error" title="No pudimos cargar los datos">
        {message}
      </Notice>
      <Button variant="secondary" onClick={retry}>
        Reintentar
      </Button>
    </div>
  );
}
export function Modal({
  title,
  children,
  onClose,
  sheet = false,
}: {
  title: string;
  children: ReactNode;
  onClose: () => void;
  sheet?: boolean;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  const titleId = useId();
  useEffect(() => {
    const node = ref.current;
    const previous = document.activeElement;
    node?.showModal();
    return () => {
      node?.close();
      if (previous instanceof HTMLElement) previous.focus();
    };
  }, []);
  return (
    <dialog
      ref={ref}
      aria-labelledby={titleId}
      className={`${styles.dialog} ${sheet ? styles.sheet : ''}`}
      onCancel={(event) => {
        event.preventDefault();
        onClose();
      }}
    >
      <div className="between">
        <h2 id={titleId}>{title}</h2>
        <button autoFocus className={styles.iconButton} onClick={onClose} aria-label="Cerrar">
          <Icon name="close" />
        </button>
      </div>
      <div className="stack">{children}</div>
    </dialog>
  );
}
export function Tooltip({ children, label }: { children: ReactNode; label: string }) {
  const id = useId();
  return (
    <span className={styles.tooltip}>
      <button className={styles.iconButton} type="button" aria-label={label} aria-describedby={id}>
        <Icon name="info" size={18} />
      </button>
      <span role="tooltip" id={id}>
        {children}
      </span>
    </span>
  );
}
