import Link from 'next/link';
import type { InvoiceDto } from '@/shared/contracts';
import { period, money, civilDate } from '@/shared/lib/format';
import { withReturn } from '@/shared/lib/navigation';
import { Badge, Icon } from './ui';
import styles from './invoice.module.css';
export function InvoiceCard({ invoice, from }: { invoice: InvoiceDto; from: string }) {
  return (
    <Link className={styles.card} href={withReturn(`/facturas/${invoice.id}`, from)}>
      <div className={styles.top}>
        <h2>{period(invoice)}</h2>
        <Badge kind={invoice.paymentStatus} />
      </div>
      <p className="small muted">
        {invoice.volumeM3} m³ · Vence {civilDate(invoice.dueDate)}
      </p>
      <div className={styles.bottom}>
        <strong>{money(invoice.totalMinor)}</strong>
        <Icon name="chevron" size={20} />
      </div>
    </Link>
  );
}
