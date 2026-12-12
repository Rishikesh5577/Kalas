import { PageHeader, StatusBadge } from '../core/ui';
import type { KalasApiClient } from '../core/api';
import { formatElapsedSeconds } from '../core/permissions';
import type { KitchenTicketDto } from '../core/contracts';

export interface KitchenStationDto {
  id: string;
  code: string;
  name: string;
  targetPrepMinutes: number;
  active: boolean;
}

export function isTicketDelayed(kt: KitchenTicketDto, nowMs: number): boolean {
  if (kt.status === 'COMPLETED' || kt.status === 'READY' || kt.status === 'CANCELLED') return false;
  return formatElapsedSeconds(kt.createdAt, nowMs).seconds > kt.targetPrepMinutes * 60;
}

export function KitchenTicketBoard({
  title,
  tickets,
  stations,
  selectedStation,
  onSelectStation,
  nowMs,
  api,
  onReload,
  pushToast,
}: {
  title: string;
  tickets: KitchenTicketDto[];
  stations: KitchenStationDto[];
  selectedStation: string;
  onSelectStation: (stationCode: string) => void;
  nowMs: number;
  api: KalasApiClient;
  onReload: () => Promise<void>;
  pushToast: (msg: string, kind?: 'info' | 'success' | 'error') => void;
}) {
  return (
    <>
      <PageHeader
        title={title}
        subtitle="High-visibility touch cards. Tap items when plated or bump the whole ticket."
        actions={
          <div className="k-row">
            <button
              type="button"
              className={`k-btn k-btn-sm ${selectedStation === 'ALL' ? 'k-btn-primary' : ''}`}
              onClick={() => onSelectStation('ALL')}
            >
              ALL
            </button>
            {stations.map((s) => (
              <button
                key={s.id}
                type="button"
                className={`k-btn k-btn-sm ${selectedStation === s.code ? 'k-btn-primary' : ''}`}
                onClick={() => onSelectStation(s.code)}
              >
                {s.code}
              </button>
            ))}
          </div>
        }
      />

      <div className="k-grid k-grid-3">
        {tickets.map((kt) => {
          const elapsed = formatElapsedSeconds(kt.createdAt, nowMs);
          const delayed = isTicketDelayed(kt, nowMs);
          return (
            <div
              key={kt.id}
              className="k-card"
              style={{
                background: '#0f172a',
                color: '#f8fafc',
                border: delayed ? '3px solid #ef4444' : kt.status === 'READY' ? '3px solid #10b981' : '1px solid #334155',
              }}
            >
              <div className="k-between" style={{ borderBottom: '1px solid #1e293b', paddingBottom: 10 }}>
                <div>
                  <div style={{ fontSize: 18, fontWeight: 800 }}>
                    {kt.ticketNumber} {kt.tableNumber ? `· T-${kt.tableNumber}` : `· ${kt.orderType}`}
                  </div>
                  <div style={{ fontSize: 12.5, color: '#94a3b8' }}>
                    Order {kt.orderNumber} (rev {kt.revision}) · {kt.station}
                  </div>
                </div>
                <div style={{ textAlign: 'right' }}>
                  <div style={{ fontSize: 20, fontWeight: 800, color: delayed ? '#f87171' : '#38bdf8' }}>
                    {elapsed.label}
                  </div>
                  <StatusBadge status={kt.status} />
                </div>
              </div>

              <div style={{ margin: '12px 0', display: 'flex', flexDirection: 'column', gap: 8 }}>
                {kt.items.map((item) => (
                  <div
                    key={item.lineId}
                    style={{
                      padding: 10,
                      borderRadius: 8,
                      background: item.status === 'READY' ? '#064e3b' : '#1e293b',
                      display: 'flex',
                      justifyContent: 'space-between',
                      alignItems: 'center',
                      gap: 10,
                    }}
                  >
                    <div>
                      <div style={{ fontSize: 16, fontWeight: 700 }}>
                        {item.quantity}× {item.name}
                      </div>
                      {item.variantName && <div style={{ fontSize: 12.5, color: '#cbd5e1' }}>{item.variantName}</div>}
                      {item.modifiers.length > 0 && <div style={{ fontSize: 12.5, color: '#fbbf24' }}>+ {item.modifiers.join(', ')}</div>}
                      {item.notes && <div style={{ fontSize: 12.5, color: '#fda4af' }}>Note: {item.notes}</div>}
                    </div>
                    {kt.status !== 'COMPLETED' && item.status !== 'READY' && (
                      <button
                        type="button"
                        className="k-btn k-btn-success"
                        style={{ minHeight: 40, minWidth: 86 }}
                        onClick={async () => {
                          await api.post(`/api/v1/kitchen/items/${kt.id}/${item.lineId}/ready`);
                          await onReload();
                        }}
                      >
                        Ready
                      </button>
                    )}
                  </div>
                ))}
              </div>

              <div className="k-row" style={{ marginTop: 10 }}>
                {kt.status === 'PENDING' && (
                  <button
                    type="button"
                    className="k-btn k-btn-primary"
                    style={{ flex: 1, minHeight: 44, fontSize: 15 }}
                    onClick={async () => {
                      await api.post(`/api/v1/kitchen/tickets/${kt.id}/start`);
                      await onReload();
                    }}
                  >
                    Start Prep
                  </button>
                )}
                {kt.status !== 'COMPLETED' && (
                  <button
                    type="button"
                    className="k-btn k-btn-success"
                    style={{ flex: 1, minHeight: 44, fontSize: 15 }}
                    onClick={async () => {
                      await api.post(`/api/v1/kitchen/tickets/${kt.id}/complete`);
                      pushToast(`Bumped ${kt.ticketNumber}`, 'success');
                      await onReload();
                    }}
                  >
                    Bump / Complete
                  </button>
                )}
                {kt.status === 'COMPLETED' && (
                  <button
                    type="button"
                    className="k-btn"
                    style={{ flex: 1, minHeight: 44 }}
                    onClick={async () => {
                      await api.post(`/api/v1/kitchen/tickets/${kt.id}/recall`);
                      pushToast(`Recalled ${kt.ticketNumber}`, 'info');
                      await onReload();
                    }}
                  >
                    Recall Ticket
                  </button>
                )}
              </div>
            </div>
          );
        })}
        {tickets.length === 0 && (
          <div className="k-card" style={{ gridColumn: '1 / -1', textAlign: 'center', padding: 36 }}>
            No kitchen tickets in this view.
          </div>
        )}
      </div>
    </>
  );
}
