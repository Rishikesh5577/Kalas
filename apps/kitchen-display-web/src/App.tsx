import { useCallback, useEffect, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Clock,
  Flame,
  History,
  Layers,
  Settings,
} from 'lucide-react';
import {
  AppShell,
  LoginView,
  PageHeader,
  StatusBadge,
  useAuth,
  useRealtimeBranch,
  useToast,
} from './core/ui';
import { formatElapsedSeconds, hasAnyPermission, PERMISSIONS } from './core/permissions';
import type { KitchenTicketDto } from './core/contracts';

interface KitchenStationDto {
  id: string;
  code: string;
  name: string;
  targetPrepMinutes: number;
  active: boolean;
}

const NAV = [
  { id: 'queue', label: 'Kitchen Queue', icon: <Flame size={16} /> },
  { id: 'station', label: 'Station View', icon: <Layers size={16} /> },
  { id: 'in-progress', label: 'In Progress', icon: <Clock size={16} /> },
  { id: 'ready', label: 'Ready', icon: <CheckCircle2 size={16} /> },
  { id: 'delayed', label: 'Delayed Orders', icon: <AlertTriangle size={16} /> },
  { id: 'completed', label: 'Completed', icon: <History size={16} /> },
  { id: 'settings', label: 'Station Settings', icon: <Settings size={16} /> },
];

export default function App() {
  const { api, user, loading, activeBranchId, accessToken } = useAuth();
  const { pushToast } = useToast();
  const [section, setSection] = useState('queue');
  const [selectedStation, setSelectedStation] = useState('ALL');
  const [tickets, setTickets] = useState<KitchenTicketDto[]>([]);
  const [stations, setStations] = useState<KitchenStationDto[]>([]);
  const [nowMs, setNowMs] = useState(Date.now());

  // Live elapsed timer tick for KDS readability
  useEffect(() => {
    const id = window.setInterval(() => setNowMs(Date.now()), 1000);
    return () => window.clearInterval(id);
  }, []);

  const loadData = useCallback(async () => {
    if (!user || !activeBranchId) return;
    try {
      const [kts, sts] = await Promise.all([
        api.get<KitchenTicketDto[]>(`/api/v1/kitchen/tickets?branchId=${activeBranchId}`),
        api.get<KitchenStationDto[]>(`/api/v1/kitchen/stations?branchId=${activeBranchId}`),
      ]);
      setTickets(kts);
      setStations(sts);
    } catch {
      // keep existing state on transient error
    }
  }, [activeBranchId, api, user]);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  const { connected } = useRealtimeBranch({
    accessToken,
    branchId: activeBranchId || null,
    topics: ['kitchen', 'orders'],
    onEvent: (msg) => {
      if (msg.eventType === 'KitchenTicketCreated') {
        pushToast(`New ticket: ${String(msg.payload.ticketNumber ?? '')} (${String(msg.payload.station ?? '')})`, 'info');
      }
      void loadData();
    },
  });

  if (loading) return <div style={{ padding: 40 }}>Loading Kitchen Display...</div>;
  if (!user) {
    return (
      <LoginView
        panelTitle="Kalas Kitchen Display (KDS)"
        panelDescription="Real-Time Station Routing, Prep Timers & Bump Screen"
        demoAccounts={[
          { label: 'Kitchen Chef (Kabir Singh)', email: 'kitchen@saffron.io', password: 'Password123!' },
        ]}
      />
    );
  }

  const isDelayed = (kt: KitchenTicketDto) => {
    if (kt.status === 'COMPLETED' || kt.status === 'READY') return false;
    const elapsed = formatElapsedSeconds(kt.createdAt, nowMs);
    return elapsed.seconds > kt.targetPrepMinutes * 60;
  };

  const filteredTickets = tickets.filter((kt) => {
    if (section === 'station' && selectedStation !== 'ALL' && kt.station !== selectedStation) return false;
    if (section === 'in-progress') return kt.status === 'IN_PROGRESS';
    if (section === 'ready') return kt.status === 'READY';
    if (section === 'delayed') return isDelayed(kt);
    if (section === 'completed') return kt.status === 'COMPLETED';
    if (section === 'queue') return kt.status !== 'COMPLETED';
    return true;
  });

  const canManageStations = hasAnyPermission(user.permissions, [
    PERMISSIONS.KITCHEN_STATION_MANAGE_LIMITED,
    PERMISSIONS.KITCHEN_READ,
    PERMISSIONS.BRANCHES_MANAGE,
  ]);

  return (
    <AppShell
      brandTitle="Kalas KDS"
      brandSubtitle="Kitchen Display PWA"
      navItems={NAV.map((n) => ({
        ...n,
        badge:
          n.id === 'queue'
            ? tickets.filter((t) => t.status !== 'COMPLETED').length
            : n.id === 'delayed'
              ? tickets.filter(isDelayed).length
              : undefined,
      }))}
      activeSection={section}
      onSelectSection={setSection}
      wsConnected={connected}
      topbarExtra={
        <button type="button" className="k-btn k-btn-sm" onClick={() => void loadData()}>
          Sync Tickets
        </button>
      }
    >
      {section === 'settings' ? (
        <>
          <PageHeader title="Kitchen Station Target Settings" subtitle="Target prep times govern delayed-ticket highlights. Manager authorization required to edit." />
          <div className="k-grid k-grid-2">
            {stations.map((st) => (
              <div key={st.id} className="k-card">
                <div className="k-between">
                  <strong>{st.name}</strong>
                  <StatusBadge status={st.active ? 'ACTIVE' : 'PAUSED'} />
                </div>
                <div className="k-row" style={{ marginTop: 12 }}>
                  <label className="k-label" style={{ margin: 0 }}>Target Prep (min):</label>
                  <input
                    className="k-input"
                    style={{ width: 90 }}
                    type="number"
                    min={1}
                    disabled={!canManageStations}
                    defaultValue={st.targetPrepMinutes}
                    onBlur={async (e) => {
                      if (!canManageStations) return;
                      await api.patch(`/api/v1/kitchen/stations/${st.id}`, {
                        targetPrepMinutes: Number(e.target.value),
                        active: st.active,
                      });
                      pushToast(`Updated ${st.name} target`, 'success');
                      await loadData();
                    }}
                  />
                </div>
              </div>
            ))}
          </div>
        </>
      ) : (
        <>
          <PageHeader
            title={NAV.find((n) => n.id === section)?.label ?? 'Kitchen Display'}
            subtitle="High-visibility touch cards. Tap items when plated or bump the whole ticket."
            actions={
              <div className="k-row">
                <button type="button" className={`k-btn k-btn-sm ${selectedStation === 'ALL' ? 'k-btn-primary' : ''}`} onClick={() => { setSelectedStation('ALL'); setSection('station'); }}>
                  ALL
                </button>
                {stations.map((s) => (
                  <button key={s.id} type="button" className={`k-btn k-btn-sm ${selectedStation === s.code ? 'k-btn-primary' : ''}`} onClick={() => { setSelectedStation(s.code); setSection('station'); }}>
                    {s.code}
                  </button>
                ))}
              </div>
            }
          />

          <div className="k-grid k-grid-3">
            {filteredTickets.map((kt) => {
              const elapsed = formatElapsedSeconds(kt.createdAt, nowMs);
              const delayed = isDelayed(kt);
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
                        {kt.ticketNumber} {kt.tableNumber ? `Â· T-${kt.tableNumber}` : `Â· ${kt.orderType}`}
                      </div>
                      <div style={{ fontSize: 12.5, color: '#94a3b8' }}>
                        Order {kt.orderNumber} (rev {kt.revision}) Â· {kt.station}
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
                            {item.quantity}Ã— {item.name}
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
                              await loadData();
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
                          await loadData();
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
                          await loadData();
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
                          await loadData();
                        }}
                      >
                        Recall Ticket
                      </button>
                    )}
                  </div>
                </div>
              );
            })}
            {filteredTickets.length === 0 && (
              <div className="k-card" style={{ gridColumn: '1 / -1', textAlign: 'center', padding: 36 }}>
                No kitchen tickets in this view.
              </div>
            )}
          </div>
        </>
      )}
    </AppShell>
  );
}

