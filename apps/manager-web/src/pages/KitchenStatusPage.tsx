import { PageHeader, StatusBadge } from '../core/ui';
import { formatElapsedSeconds } from '../core/permissions';
import type { KitchenTicketDto } from '../core/contracts';

export function KitchenStatusPage({ tickets }: { tickets: KitchenTicketDto[] }) {
  return (
    <>
      <PageHeader title="Kitchen Station Workload" subtitle="Live preparation queue and elapsed ticket timings." />
      <div className="k-grid k-grid-3">
        {tickets.map((kt) => {
          const elapsed = formatElapsedSeconds(kt.createdAt);
          const delayed = elapsed.seconds > kt.targetPrepMinutes * 60 && kt.status !== 'COMPLETED';
          return (
            <div key={kt.id} className="k-card" style={delayed ? { borderColor: 'var(--danger)' } : undefined}>
              <div className="k-between">
                <strong className="k-mono">{kt.ticketNumber} · {kt.station}</strong>
                <StatusBadge status={delayed ? 'PAST_DUE' : kt.status} />
              </div>
              <div className="k-muted" style={{ marginTop: 4 }}>Order {kt.orderNumber} · Elapsed {elapsed.label} (target {kt.targetPrepMinutes}m)</div>
              <ul style={{ margin: '8px 0 0', paddingLeft: 16 }}>
                {kt.items.map((it) => <li key={it.lineId}>{it.quantity}× {it.name} — {it.status}</li>)}
              </ul>
            </div>
          );
        })}
      </div>
    </>
  );
}
