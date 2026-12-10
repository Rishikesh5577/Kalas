import { PageHeader, StatusBadge } from '../core/ui';
import type { KalasApiClient } from '../core/api';
import type { DiningTableDto, StaffMemberDto } from '../core/contracts';

export function TablesFloorPage({
  api,
  tables,
  waiters,
  onReload,
  pushToast,
}: {
  api: KalasApiClient;
  tables: DiningTableDto[];
  waiters: StaffMemberDto[];
  onReload: () => Promise<void>;
  pushToast: (msg: string, kind?: 'info' | 'success' | 'error') => void;
}) {
  return (
    <>
      <PageHeader title="Tables & Waiter Assignment" subtitle="Assign floor tables to waiters and monitor occupancy." />
      <div className="k-grid k-grid-3">
        {tables.map((t) => (
          <div key={t.id} className="k-card">
            <div className="k-between">
              <strong>Table {t.tableNumber} ({t.capacity} seats)</strong>
              <StatusBadge status={t.status} />
            </div>
            <div className="k-muted" style={{ margin: '6px 0' }}>{t.sectionName}</div>
            <div className="k-field">
              <label className="k-label">Assigned Waiter</label>
              <select
                className="k-select"
                value={t.assignedWaiterId ?? ''}
                onChange={async (e) => {
                  const waiter = waiters.find((w) => w.userId === e.target.value);
                  await api.post(`/api/v1/tables/${t.id}/assign`, {
                    waiterId: waiter?.userId ?? '',
                    waiterName: waiter?.fullName ?? 'Unassigned',
                  });
                  pushToast(`Assigned ${t.tableNumber}`, 'success');
                  await onReload();
                }}
              >
                <option value="">Unassigned</option>
                {waiters.map((w) => <option key={w.userId} value={w.userId}>{w.fullName}</option>)}
              </select>
            </div>
            <div className="k-row" style={{ gap: 6, marginTop: 8 }}>
              <button
                type="button"
                className="k-btn k-btn-sm"
                disabled={t.status === 'AVAILABLE'}
                onClick={async () => {
                  await api.post(`/api/v1/tables/${t.id}/assign`, { status: 'AVAILABLE' });
                  pushToast(`Table ${t.tableNumber} marked Available`, 'success');
                  await onReload();
                }}
              >
                Available
              </button>
              <button
                type="button"
                className="k-btn k-btn-sm"
                disabled={t.status === 'RESERVED' || t.status === 'OCCUPIED'}
                onClick={async () => {
                  await api.post(`/api/v1/tables/${t.id}/assign`, { status: 'RESERVED' });
                  pushToast(`Table ${t.tableNumber} marked Reserved`, 'success');
                  await onReload();
                }}
              >
                Reserved
              </button>
            </div>
          </div>
        ))}
      </div>
    </>
  );
}
