import { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  BellRing,
  CheckCircle2,
  ChefHat,
  Clock,
  Columns3,
  ExternalLink,
  Flame,
  LayoutGrid,
  RefreshCw,
  Search,
  ShoppingBag,
  Truck,
  UtensilsCrossed,
} from 'lucide-react';
import { EmptyState, PageHeader, StatusBadge } from '../core/ui';
import { formatElapsedSeconds } from '../core/permissions';
import type { KitchenTicketDto, OrderDto, OrderType } from '../core/contracts';

type FocusFilter = 'ACTIVE_BOARD' | 'PENDING' | 'IN_PROGRESS' | 'READY' | 'DELAYED' | 'COMPLETED';
type LayoutMode = 'BOARD' | 'GRID';

function isTicketDelayed(kt: KitchenTicketDto, nowMs: number): boolean {
  if (kt.status === 'READY' || kt.status === 'COMPLETED' || kt.status === 'CANCELLED') return false;
  const elapsedSec = formatElapsedSeconds(kt.createdAt, nowMs).seconds;
  return elapsedSec > Math.max(1, kt.targetPrepMinutes) * 60;
}

function channelMeta(orderType: OrderType, tableNumber?: string | null) {
  if (orderType === 'DINE_IN') {
    return {
      label: tableNumber ? `Table ${tableNumber}` : 'Dine-In',
      icon: UtensilsCrossed,
      bg: '#fee2e2',
      color: '#b91c1c',
    };
  }
  if (orderType === 'DELIVERY') {
    return { label: 'Delivery', icon: Truck, bg: '#dbeafe', color: '#1d4ed8' };
  }
  if (orderType === 'TAKEAWAY') {
    return { label: 'Takeaway', icon: ShoppingBag, bg: '#fef3c7', color: '#92400e' };
  }
  return { label: 'Pickup', icon: BellRing, bg: '#ede9fe', color: '#5b21b6' };
}

function slipAccent(kt: KitchenTicketDto, delayed: boolean) {
  if (delayed) {
    return { headerBg: '#fef2f2', border: '#fecaca', bar: '#dc2626', pillText: '#991b1b' };
  }
  if (kt.status === 'READY') {
    return { headerBg: '#ecfdf5', border: '#a7f3d0', bar: '#059669', pillText: '#065f46' };
  }
  if (kt.status === 'IN_PROGRESS') {
    return { headerBg: '#eff6ff', border: '#bfdbfe', bar: '#2563eb', pillText: '#1e40af' };
  }
  if (kt.status === 'PENDING') {
    return { headerBg: '#fffbeb', border: '#fde68a', bar: '#d97706', pillText: '#92400e' };
  }
  return { headerBg: '#f8fafc', border: '#e2e8f0', bar: '#64748b', pillText: '#334155' };
}

function KotTicketSlip({
  kt,
  linkedOrder,
  nowMs,
  onOpenOrder,
}: {
  kt: KitchenTicketDto;
  linkedOrder?: OrderDto;
  nowMs: number;
  onOpenOrder: (order: OrderDto) => void;
}) {
  const delayed = isTicketDelayed(kt, nowMs);
  const elapsed = formatElapsedSeconds(kt.createdAt, nowMs);
  const targetSec = Math.max(60, kt.targetPrepMinutes * 60);
  const pct = kt.status === 'READY' || kt.status === 'COMPLETED' ? 100 : Math.min(100, Math.round((elapsed.seconds / targetSec) * 100));
  const overMinutes = Math.max(1, Math.ceil((elapsed.seconds - targetSec) / 60));
  const ch = channelMeta(kt.orderType, kt.tableNumber);
  const ChIcon = ch.icon;
  const theme = slipAccent(kt, delayed);

  const canOpenOrder = Boolean(linkedOrder && !['PAID', 'CANCELLED'].includes(linkedOrder.status));

  return (
    <article className={`pp-kds-slip${delayed ? ' delayed' : ''}`}>
      <div className="pp-kds-slip-head" style={{ background: theme.headerBg, borderBottomColor: theme.border }}>
        <div className="k-between" style={{ gap: 8 }}>
          <div className="k-row" style={{ gap: 6 }}>
            <strong className="k-mono" style={{ fontSize: 13.5, color: '#111827' }}>{kt.ticketNumber}</strong>
            {kt.priority && kt.priority !== 'NORMAL' && (
              <span
                className="k-badge"
                style={{
                  background: kt.priority === 'RUSH' ? '#dc2626' : '#f59e0b',
                  color: '#ffffff',
                  fontSize: 10,
                  padding: '2px 7px',
                }}
              >
                {kt.priority}
              </span>
            )}
          </div>
          <span
            className="k-badge k-mono"
            style={{
              background: delayed ? '#dc2626' : '#ffffff',
              color: delayed ? '#ffffff' : theme.pillText,
              border: delayed ? 'none' : `1px solid ${theme.border}`,
              fontSize: 11,
            }}
          >
            <Clock size={11} />
            {kt.status === 'READY' ? 'READY' : kt.status === 'COMPLETED' ? 'DONE' : elapsed.label}
            {delayed ? ` (+${overMinutes}m)` : ''}
          </span>
        </div>

        <div className="k-between" style={{ marginTop: 8, gap: 8 }}>
          <div className="k-row" style={{ gap: 6 }}>
            <span className="k-badge" style={{ background: ch.bg, color: ch.color, fontSize: 11 }}>
              <ChIcon size={11} /> {ch.label}
            </span>
            <span className="k-badge k-badge-neutral" style={{ fontSize: 11, background: '#ffffff', border: '1px solid #e5e7eb' }}>
              <ChefHat size={11} /> {kt.station.replace(/_/g, ' ')}
            </span>
          </div>
          <span className="k-mono" style={{ fontSize: 11.5, color: '#4b5563', fontWeight: 700 }}>
            #{kt.orderNumber}
          </span>
        </div>

        {linkedOrder?.customerName && (
          <div style={{ marginTop: 6, fontSize: 11.5, color: '#475569', display: 'flex', justifyContent: 'space-between', gap: 6 }}>
            <span>Guest: <strong>{linkedOrder.customerName}</strong></span>
            {linkedOrder.customerPhone && <span className="k-mono">{linkedOrder.customerPhone}</span>}
          </div>
        )}
      </div>

      <div className="pp-kds-progress" title={`Elapsed ${elapsed.label} / ${kt.targetPrepMinutes}m SLA`}>
        <div
          style={{
            height: '100%',
            width: `${pct}%`,
            background: theme.bar,
            transition: 'width 0.3s ease',
          }}
        />
      </div>

      <div className="pp-kds-items">
        {kt.items.map((it) => {
          const ready = it.status === 'READY';
          const cooking = it.status === 'IN_PROGRESS';
          return (
            <div key={it.lineId} className="pp-kds-item-row">
              <div style={{ display: 'flex', alignItems: 'flex-start', gap: 8, minWidth: 0, flex: 1 }}>
                <span className="pp-kds-qty">{it.quantity}×</span>
                <div style={{ minWidth: 0, flex: 1 }}>
                  <div style={{ fontSize: 13.5, fontWeight: 700, color: '#111827', lineHeight: 1.25 }}>
                    {it.name}
                    {it.variantName && (
                      <span style={{ fontWeight: 500, color: '#6b7280', fontSize: 12 }}> · {it.variantName}</span>
                    )}
                  </div>
                  {it.modifiers && it.modifiers.length > 0 && (
                    <div style={{ display: 'flex', flexWrap: 'wrap', gap: 4, marginTop: 4 }}>
                      {it.modifiers.map((mod) => (
                        <span
                          key={mod}
                          style={{
                            fontSize: 10.5,
                            background: '#f1f5f9',
                            color: '#475569',
                            padding: '1px 6px',
                            borderRadius: 4,
                          }}
                        >
                          + {mod}
                        </span>
                      ))}
                    </div>
                  )}
                  {it.notes && (
                    <div
                      style={{
                        marginTop: 4,
                        fontSize: 11,
                        background: '#fffbeb',
                        color: '#92400e',
                        border: '1px solid #fde68a',
                        borderRadius: 4,
                        padding: '2px 7px',
                        display: 'inline-block',
                      }}
                    >
                      Note: {it.notes}
                    </div>
                  )}
                </div>
              </div>

              <span
                className="k-badge"
                style={{
                  fontSize: 10,
                  padding: '2px 7px',
                  background: ready ? '#d1fae5' : cooking ? '#dbeafe' : '#fef3c7',
                  color: ready ? '#065f46' : cooking ? '#1e40af' : '#92400e',
                  flexShrink: 0,
                }}
              >
                {ready ? 'READY' : cooking ? 'COOKING' : 'QUEUED'}
              </span>
            </div>
          );
        })}
      </div>

      <div className="pp-kds-slip-foot">
        <div className="k-row" style={{ gap: 6, fontSize: 11.5, color: '#6b7280' }}>
          <span>SLA: <strong>{kt.targetPrepMinutes}m</strong></span>
          <span>·</span>
          <StatusBadge status={delayed ? 'PAST_DUE' : kt.status} />
        </div>
        {canOpenOrder && linkedOrder && (
          <button
            type="button"
            className="pp-btn-outline"
            style={{ padding: '4px 10px', fontSize: 11.5 }}
            onClick={() => onOpenOrder(linkedOrder)}
          >
            Open Order <ExternalLink size={11} />
          </button>
        )}
      </div>
    </article>
  );
}

export function KitchenKotsPage({
  tickets,
  orders,
  kotError,
  onOpenOrder,
  onRefresh,
}: {
  tickets: KitchenTicketDto[];
  orders: OrderDto[];
  kotError?: string | null;
  onOpenOrder: (order: OrderDto) => void;
  onRefresh: () => Promise<void>;
}) {
  const [stationFilter, setStationFilter] = useState('ALL');
  const [channelFilter, setChannelFilter] = useState<'ALL' | OrderType>('ALL');
  const [focus, setFocus] = useState<FocusFilter>('ACTIVE_BOARD');
  const [layoutMode, setLayoutMode] = useState<LayoutMode>('BOARD');
  const [query, setQuery] = useState('');
  const [nowMs, setNowMs] = useState(() => Date.now());
  const [refreshing, setRefreshing] = useState(false);

  useEffect(() => {
    const id = window.setInterval(() => setNowMs(Date.now()), 10_000);
    return () => window.clearInterval(id);
  }, []);

  const orderMap = useMemo(() => {
    const map = new Map<string, OrderDto>();
    for (const o of orders) map.set(o.id, o);
    return map;
  }, [orders]);

  const stations = useMemo(() => {
    const counts = new Map<string, number>();
    for (const kt of tickets) {
      if (kt.status === 'COMPLETED' || kt.status === 'CANCELLED' || !kt.station) continue;
      counts.set(kt.station, (counts.get(kt.station) ?? 0) + 1);
    }
    const keys = Array.from(new Set([...tickets.map((t) => t.station).filter(Boolean)]));
    return [{ code: 'ALL', openCount: tickets.filter((t) => t.status !== 'COMPLETED' && t.status !== 'CANCELLED').length }, ...keys.map((code) => ({ code, openCount: counts.get(code) ?? 0 }))];
  }, [tickets]);

  const counts = useMemo(() => {
    let pending = 0;
    let cooking = 0;
    let ready = 0;
    let delayed = 0;
    let completed = 0;
    for (const kt of tickets) {
      if (kt.status === 'PENDING') pending++;
      else if (kt.status === 'IN_PROGRESS') cooking++;
      else if (kt.status === 'READY') ready++;
      else if (kt.status === 'COMPLETED') completed++;
      if (isTicketDelayed(kt, nowMs)) delayed++;
    }
    return { pending, cooking, ready, delayed, completed };
  }, [tickets, nowMs]);

  const matchingCommon = useMemo(() => {
    const q = query.trim().toLowerCase();
    return tickets.filter((kt) => {
      if (stationFilter !== 'ALL' && kt.station !== stationFilter) return false;
      if (channelFilter !== 'ALL' && kt.orderType !== channelFilter) return false;
      if (q) {
        const linked = orderMap.get(kt.orderId);
        const haystack = [
          kt.ticketNumber,
          kt.orderNumber,
          kt.tableNumber ?? '',
          kt.station,
          linked?.customerName ?? '',
          ...kt.items.map((i) => i.name),
        ]
          .join(' ')
          .toLowerCase();
        if (!haystack.includes(q)) return false;
      }
      return true;
    });
  }, [tickets, stationFilter, channelFilter, query, orderMap]);

  const filteredList = useMemo(() => {
    return matchingCommon.filter((kt) => {
      if (focus === 'COMPLETED') return kt.status === 'COMPLETED';
      if (focus === 'PENDING') return kt.status === 'PENDING';
      if (focus === 'IN_PROGRESS') return kt.status === 'IN_PROGRESS';
      if (focus === 'READY') return kt.status === 'READY';
      if (focus === 'DELAYED') return isTicketDelayed(kt, nowMs);
      return kt.status !== 'COMPLETED' && kt.status !== 'CANCELLED';
    });
  }, [matchingCommon, focus, nowMs]);

  const lanes = useMemo(() => {
    const pending: KitchenTicketDto[] = [];
    const cooking: KitchenTicketDto[] = [];
    const ready: KitchenTicketDto[] = [];
    for (const kt of matchingCommon) {
      if (kt.status === 'PENDING') pending.push(kt);
      else if (kt.status === 'IN_PROGRESS') cooking.push(kt);
      else if (kt.status === 'READY') ready.push(kt);
    }
    return { pending, cooking, ready };
  }, [matchingCommon]);

  const toggleFocus = (target: FocusFilter) => {
    setFocus((prev) => (prev === target ? 'ACTIVE_BOARD' : target));
  };

  const handleRefresh = async () => {
    setRefreshing(true);
    try {
      await onRefresh();
      setNowMs(Date.now());
    } finally {
      setRefreshing(false);
    }
  };

  const showBoard = focus === 'ACTIVE_BOARD' && layoutMode === 'BOARD';

  return (
    <div className="pp-kds-page">
      <PageHeader
        title="Live Kitchen KOT Tracker"
        subtitle="Track real-time kitchen station progress, SLA timers, and ready-to-serve dishes across Dine-In, Delivery, and Takeaway."
        actions={
          <div className="k-row" style={{ gap: 8 }}>
            <span className="k-badge k-badge-success" style={{ fontSize: 11.5 }}>
              Live KDS Feed · {counts.pending + counts.cooking + counts.ready} Open
            </span>
            {focus === 'ACTIVE_BOARD' && (
              <div className="k-row" style={{ gap: 4, background: '#f3f4f6', padding: 3, borderRadius: 6 }}>
                <button
                  type="button"
                  className={layoutMode === 'BOARD' ? 'pp-btn-red' : 'pp-btn-outline'}
                  style={{ padding: '4px 10px', fontSize: 12, border: 'none' }}
                  onClick={() => setLayoutMode('BOARD')}
                >
                  <Columns3 size={13} /> Board
                </button>
                <button
                  type="button"
                  className={layoutMode === 'GRID' ? 'pp-btn-red' : 'pp-btn-outline'}
                  style={{ padding: '4px 10px', fontSize: 12, border: 'none' }}
                  onClick={() => setLayoutMode('GRID')}
                >
                  <LayoutGrid size={13} /> Cards
                </button>
              </div>
            )}
            <button type="button" className="pp-btn-outline" disabled={refreshing} onClick={() => void handleRefresh()}>
              <RefreshCw size={14} /> {refreshing ? 'Refreshing...' : 'Refresh KOTs'}
            </button>
          </div>
        }
      />

      {kotError && (
        <div className="k-banner k-banner-warning">
          <span>
            <strong>Kitchen feed unavailable:</strong> {kotError}. Make sure the backend service is running and restarted with updated cashier permissions.
          </span>
          <button type="button" className="pp-btn-outline" style={{ padding: '4px 10px', fontSize: 12 }} onClick={() => void handleRefresh()}>
            Retry
          </button>
        </div>
      )}

      <div className="pp-kds-kpis">
        <button
          type="button"
          className={`pp-kds-kpi${focus === 'PENDING' ? ' active' : ''}`}
          style={{ borderLeftColor: '#d97706' }}
          onClick={() => toggleFocus('PENDING')}
        >
          <div>
            <div className="k-stat-label">Pending Queue</div>
            <div className="k-stat-value" style={{ color: '#d97706', fontSize: 26, marginTop: 4 }}>{counts.pending}</div>
            <div className="k-stat-hint">Awaiting station start</div>
          </div>
          <Clock size={24} color="#d97706" />
        </button>

        <button
          type="button"
          className={`pp-kds-kpi${focus === 'IN_PROGRESS' ? ' active' : ''}`}
          style={{ borderLeftColor: '#2563eb' }}
          onClick={() => toggleFocus('IN_PROGRESS')}
        >
          <div>
            <div className="k-stat-label">Cooking Now</div>
            <div className="k-stat-value" style={{ color: '#2563eb', fontSize: 26, marginTop: 4 }}>{counts.cooking}</div>
            <div className="k-stat-hint">Actively firing in kitchen</div>
          </div>
          <Flame size={24} color="#2563eb" />
        </button>

        <button
          type="button"
          className={`pp-kds-kpi${focus === 'READY' ? ' active' : ''}`}
          style={{ borderLeftColor: '#059669' }}
          onClick={() => toggleFocus('READY')}
        >
          <div>
            <div className="k-stat-label">Ready at Pass</div>
            <div className="k-stat-value" style={{ color: '#059669', fontSize: 26, marginTop: 4 }}>{counts.ready}</div>
            <div className="k-stat-hint">Serve / handover pickup</div>
          </div>
          <CheckCircle2 size={24} color="#059669" />
        </button>

        <button
          type="button"
          className={`pp-kds-kpi${focus === 'DELAYED' ? ' active' : ''}`}
          style={{ borderLeftColor: counts.delayed > 0 ? '#dc2626' : '#94a3b8' }}
          onClick={() => toggleFocus('DELAYED')}
        >
          <div>
            <div className="k-stat-label">Delayed SLA</div>
            <div className="k-stat-value" style={{ color: counts.delayed > 0 ? '#dc2626' : '#475569', fontSize: 26, marginTop: 4 }}>
              {counts.delayed}
            </div>
            <div className="k-stat-hint">Exceeded target prep time</div>
          </div>
          <AlertTriangle size={24} color={counts.delayed > 0 ? '#dc2626' : '#94a3b8'} />
        </button>
      </div>

      <div className="pp-kds-toolbar">
        <div className="k-between" style={{ gap: 10 }}>
          <div className="pp-bill-search" style={{ width: 280 }}>
            <Search size={14} color="#9ca3af" style={{ marginRight: 6 }} />
            <input
              placeholder="Search KOT #, Order #, Table, Guest, Item..."
              value={query}
              onChange={(e) => setQuery(e.target.value)}
            />
          </div>

          <div className="k-row" style={{ gap: 6 }}>
            {stations.map((st) => (
              <button
                key={st.code}
                type="button"
                className={stationFilter === st.code ? 'pp-btn-red' : 'pp-btn-outline'}
                style={{ padding: '5px 11px', fontSize: 12 }}
                onClick={() => setStationFilter(st.code)}
              >
                {st.code === 'ALL' ? 'All Stations' : st.code.replace(/_/g, ' ')} ({st.openCount})
              </button>
            ))}
          </div>

          <div className="k-row" style={{ gap: 6 }}>
            {[
              { id: 'ALL', label: 'All Types' },
              { id: 'DINE_IN', label: 'Dine-In' },
              { id: 'DELIVERY', label: 'Delivery' },
              { id: 'TAKEAWAY', label: 'Takeaway' },
              { id: 'ONLINE_PICKUP', label: 'Pickup' },
            ].map((ch) => (
              <button
                key={ch.id}
                type="button"
                className={channelFilter === ch.id ? 'pp-btn-dark' : 'pp-btn-outline'}
                style={{ padding: '5px 10px', fontSize: 11.5 }}
                onClick={() => setChannelFilter(ch.id as 'ALL' | OrderType)}
              >
                {ch.label}
              </button>
            ))}

            <button
              type="button"
              className={focus === 'COMPLETED' ? 'pp-btn-red' : 'pp-btn-outline'}
              style={{ padding: '5px 10px', fontSize: 11.5 }}
              onClick={() => toggleFocus('COMPLETED')}
            >
              Completed ({counts.completed})
            </button>
          </div>
        </div>
      </div>

      {showBoard ? (
        lanes.pending.length === 0 && lanes.cooking.length === 0 && lanes.ready.length === 0 ? (
          <EmptyState
            title="No active kitchen tickets match filters"
            description="Send a KOT from Billing / Table View, or check the Completed tab."
          />
        ) : (
          <div className="pp-kds-board">
            <section className="pp-kds-lane">
              <div className="pp-kds-lane-head">
                <span className="k-row" style={{ gap: 6, fontWeight: 700, fontSize: 13.5, color: '#92400e' }}>
                  <Clock size={15} /> Pending Queue
                </span>
                <span className="k-badge k-badge-warning">{lanes.pending.length}</span>
              </div>
              {lanes.pending.length === 0 ? (
                <div className="k-muted" style={{ textAlign: 'center', padding: '28px 10px' }}>No tickets waiting</div>
              ) : (
                lanes.pending.map((kt) => (
                  <KotTicketSlip key={kt.id} kt={kt} linkedOrder={orderMap.get(kt.orderId)} nowMs={nowMs} onOpenOrder={onOpenOrder} />
                ))
              )}
            </section>

            <section className="pp-kds-lane">
              <div className="pp-kds-lane-head">
                <span className="k-row" style={{ gap: 6, fontWeight: 700, fontSize: 13.5, color: '#1e40af' }}>
                  <Flame size={15} /> Cooking Now
                </span>
                <span className="k-badge k-badge-info">{lanes.cooking.length}</span>
              </div>
              {lanes.cooking.length === 0 ? (
                <div className="k-muted" style={{ textAlign: 'center', padding: '28px 10px' }}>Nothing currently cooking</div>
              ) : (
                lanes.cooking.map((kt) => (
                  <KotTicketSlip key={kt.id} kt={kt} linkedOrder={orderMap.get(kt.orderId)} nowMs={nowMs} onOpenOrder={onOpenOrder} />
                ))
              )}
            </section>

            <section className="pp-kds-lane">
              <div className="pp-kds-lane-head">
                <span className="k-row" style={{ gap: 6, fontWeight: 700, fontSize: 13.5, color: '#065f46' }}>
                  <CheckCircle2 size={15} /> Ready at Pass
                </span>
                <span className="k-badge k-badge-success">{lanes.ready.length}</span>
              </div>
              {lanes.ready.length === 0 ? (
                <div className="k-muted" style={{ textAlign: 'center', padding: '28px 10px' }}>No dishes waiting for pickup</div>
              ) : (
                lanes.ready.map((kt) => (
                  <KotTicketSlip key={kt.id} kt={kt} linkedOrder={orderMap.get(kt.orderId)} nowMs={nowMs} onOpenOrder={onOpenOrder} />
                ))
              )}
            </section>
          </div>
        )
      ) : filteredList.length === 0 ? (
        <EmptyState
          title="No kitchen tickets match this view"
          description="Try clearing search/station filters or switching back to the Active Board."
          action={
            <button
              type="button"
              className="pp-btn-red"
              onClick={() => {
                setFocus('ACTIVE_BOARD');
                setStationFilter('ALL');
                setChannelFilter('ALL');
                setQuery('');
              }}
            >
              Reset Filters
            </button>
          }
        />
      ) : (
        <>
          {focus !== 'ACTIVE_BOARD' && (
            <div className="k-between" style={{ marginBottom: 12 }}>
              <span className="k-muted">
                Showing <strong>{filteredList.length}</strong> tickets ({focus.replace(/_/g, ' ')})
              </span>
              <button type="button" className="pp-btn-outline" style={{ padding: '4px 10px', fontSize: 12 }} onClick={() => setFocus('ACTIVE_BOARD')}>
                Show Full 3-Column Board
              </button>
            </div>
          )}
          <div className="k-grid k-grid-3">
            {filteredList.map((kt) => (
              <KotTicketSlip key={kt.id} kt={kt} linkedOrder={orderMap.get(kt.orderId)} nowMs={nowMs} onOpenOrder={onOpenOrder} />
            ))}
          </div>
        </>
      )}
    </div>
  );
}
