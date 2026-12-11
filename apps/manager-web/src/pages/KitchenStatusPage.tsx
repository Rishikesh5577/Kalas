import { useMemo, useState } from 'react';
import { CheckCircle2, Flame, RotateCcw } from 'lucide-react';
import { EmptyState, PageHeader, StatCard, StatusBadge } from '../core/ui';
import type { KalasApiClient } from '../core/api';
import { formatElapsedSeconds } from '../core/permissions';
import type { KitchenTicketDto } from '../core/contracts';

export function KitchenStatusPage({
  api,
  tickets,
  onReload,
  pushToast,
}: {
  api: KalasApiClient;
  tickets: KitchenTicketDto[];
  onReload: () => Promise<void>;
  pushToast: (msg: string, kind?: 'info' | 'success' | 'error') => void;
}) {
  const [stationFilter, setStationFilter] = useState('ALL');
  const [statusFilter, setStatusFilter] = useState<'ACTIVE' | 'DELAYED' | 'READY' | 'ALL'>('ACTIVE');
  const [busyId, setBusyId] = useState<string | null>(null);

  const stations = useMemo(() => {
    const set = new Set<string>();
    for (const kt of tickets) if (kt.station) set.add(kt.station);
    return ['ALL', ...Array.from(set)];
  }, [tickets]);

  const delayedCount = useMemo(
    () =>
      tickets.filter(
        (kt) => kt.status !== 'COMPLETED' && kt.status !== 'READY' && formatElapsedSeconds(kt.createdAt).seconds > kt.targetPrepMinutes * 60
      ).length,
    [tickets]
  );

  const filtered = useMemo(() => {
    return tickets.filter((kt) => {
      if (stationFilter !== 'ALL' && kt.station !== stationFilter) return false;
      const elapsed = formatElapsedSeconds(kt.createdAt);
      const isDelayed = kt.status !== 'COMPLETED' && kt.status !== 'READY' && elapsed.seconds > kt.targetPrepMinutes * 60;
      if (statusFilter === 'ACTIVE' && kt.status === 'COMPLETED') return false;
      if (statusFilter === 'DELAYED' && !isDelayed) return false;
      if (statusFilter === 'READY' && kt.status !== 'READY') return false;
      return true;
    });
  }, [tickets, stationFilter, statusFilter]);

  const runAction = async (ticketId: string, path: 'start' | 'complete' | 'recall', label: string) => {
    setBusyId(ticketId);
    try {
      await api.post(`/api/v1/kitchen/tickets/${ticketId}/${path}`);
      pushToast(label, 'success');
      await onReload();
    } catch (err) {
      pushToast(err instanceof Error ? err.message : 'Kitchen action failed', 'error');
    } finally {
      setBusyId(null);
    }
  };

  return (
    <>
      <PageHeader title="Kitchen Station Workload" subtitle="Monitor live KOT tickets, expedite delayed orders, and track prep SLAs by station." />

      <div className="k-grid k-grid-4" style={{ marginBottom: 16 }}>
        <StatCard label="Pending / Waiting" value={tickets.filter((t) => t.status === 'PENDING').length} tone="warning" />
        <StatCard label="Cooking Now" value={tickets.filter((t) => t.status === 'IN_PROGRESS').length} tone="info" />
        <StatCard label="Delayed SLA" value={delayedCount} tone={delayedCount > 0 ? 'danger' : 'success'} />
        <StatCard label="Ready at Pass" value={tickets.filter((t) => t.status === 'READY').length} tone="success" />
      </div>

      <div className="k-card" style={{ marginBottom: 16 }}>
        <div className="k-between" style={{ gap: 12 }}>
          <div className="k-row" style={{ gap: 6 }}>
            {stations.map((st) => (
              <button
                key={st}
                type="button"
                className={`k-btn k-btn-sm ${stationFilter === st ? 'k-btn-primary' : ''}`}
                onClick={() => setStationFilter(st)}
              >
                {st === 'ALL' ? 'All Stations' : st.replace(/_/g, ' ')}
              </button>
            ))}
          </div>
          <div className="k-row" style={{ gap: 6 }}>
            {([
              { id: 'ACTIVE', label: 'Active Queue' },
              { id: 'DELAYED', label: `Delayed (${delayedCount})` },
              { id: 'READY', label: 'Ready' },
              { id: 'ALL', label: `All (${tickets.length})` },
            ] as const).map((opt) => (
              <button
                key={opt.id}
                type="button"
                className={`k-btn k-btn-sm ${statusFilter === opt.id ? 'k-btn-primary' : ''}`}
                onClick={() => setStatusFilter(opt.id)}
              >
                {opt.label}
              </button>
            ))}
          </div>
        </div>
      </div>

      {filtered.length === 0 ? (
        <EmptyState title="No kitchen tickets matching filter" description="Live KOT tickets appear here when orders are confirmed." />
      ) : (
        <div className="k-grid k-grid-3">
          {filtered.map((kt) => {
            const elapsed = formatElapsedSeconds(kt.createdAt);
            const delayed = elapsed.seconds > kt.targetPrepMinutes * 60 && kt.status !== 'COMPLETED' && kt.status !== 'READY';
            return (
              <div key={kt.id} className="k-card" style={delayed ? { borderColor: 'var(--danger)', borderWidth: 2 } : undefined}>
                <div className="k-between">
                  <strong className="k-mono">{kt.ticketNumber} · {kt.station}</strong>
                  <StatusBadge status={delayed ? 'PAST_DUE' : kt.status} />
                </div>
                <div className="k-muted" style={{ marginTop: 6 }}>
                  Order <strong>{kt.orderNumber}</strong> {kt.tableNumber ? `· Table ${kt.tableNumber}` : ''} · Elapsed {elapsed.label} (SLA {kt.targetPrepMinutes}m)
                </div>
                <ul style={{ margin: '10px 0 12px', paddingLeft: 18, fontSize: 13 }}>
                  {kt.items.map((it) => (
                    <li key={it.lineId} style={{ marginBottom: 4 }}>
                      <strong>{it.quantity}× {it.name}</strong> {it.variantName ? `(${it.variantName})` : ''} —{' '}
                      <span className="k-muted">{it.status}</span>
                    </li>
                  ))}
                </ul>
                <div className="k-row" style={{ gap: 6 }}>
                  {kt.status === 'PENDING' && (
                    <button
                      type="button"
                      className="k-btn k-btn-sm k-btn-primary"
                      disabled={busyId === kt.id}
                      onClick={() => void runAction(kt.id, 'start', `Started ${kt.ticketNumber}`)}
                    >
                      <Flame size={13} /> Start Prep
                    </button>
                  )}
                  {(kt.status === 'PENDING' || kt.status === 'IN_PROGRESS' || kt.status === 'READY') && (
                    <button
                      type="button"
                      className="k-btn k-btn-sm k-btn-success"
                      disabled={busyId === kt.id}
                      onClick={() => void runAction(kt.id, 'complete', `Completed ${kt.ticketNumber}`)}
                    >
                      <CheckCircle2 size={13} /> Mark Complete
                    </button>
                  )}
                  {kt.status === 'COMPLETED' && (
                    <button
                      type="button"
                      className="k-btn k-btn-sm"
                      disabled={busyId === kt.id}
                      onClick={() => void runAction(kt.id, 'recall', `Recalled ${kt.ticketNumber}`)}
                    >
                      <RotateCcw size={13} /> Recall
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </>
  );
}
