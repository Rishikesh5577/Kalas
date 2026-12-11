import { useMemo, useState } from 'react';
import { EmptyState, PageHeader, StatCard, StatusBadge } from '../core/ui';
import type { KalasApiClient } from '../core/api';
import { formatMoneyMinor } from '../core/permissions';
import type {
  ApprovalRequestDto,
  BranchDto,
  DiningTableDto,
  ExpenseDto,
  IngredientDto,
  OrderDto,
  PaymentDto,
} from '../core/contracts';

type RangeKey = 'TODAY' | '7D' | '30D' | 'ALL';

function inDateRange(isoDate: string | undefined, range: RangeKey): boolean {
  if (range === 'ALL' || !isoDate) return true;
  const ts = new Date(isoDate).getTime();
  if (Number.isNaN(ts)) return true;
  const now = new Date();
  if (range === 'TODAY') {
    const start = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
    return ts >= start;
  }
  const days = range === '7D' ? 7 : 30;
  return ts >= Date.now() - days * 24 * 60 * 60 * 1000;
}

const CHANNEL_LABELS: { key: OrderDto['orderType']; label: string; color: string }[] = [
  { key: 'DINE_IN', label: 'Dine In', color: '#d92b2b' },
  { key: 'DELIVERY', label: 'Delivery', color: '#2563eb' },
  { key: 'TAKEAWAY', label: 'Takeaway / Pick Up', color: '#059669' },
  { key: 'ONLINE_PICKUP', label: 'Online Ordering', color: '#d97706' },
];

export function DashboardPage({
  api,
  dashboard,
  finance,
  orders,
  payments,
  expenses,
  tables,
  branchScopeAll,
  approvals,
  branches,
  ingredients,
  dataLoading,
  loadError,
  onReload,
  pushToast,
}: {
  api: KalasApiClient;
  dashboard: Record<string, unknown> | null;
  finance: Record<string, unknown> | null;
  orders: OrderDto[];
  payments: PaymentDto[];
  expenses: ExpenseDto[];
  tables: DiningTableDto[];
  branchScopeAll: boolean;
  approvals: ApprovalRequestDto[];
  branches: BranchDto[];
  ingredients: IngredientDto[];
  dataLoading: boolean;
  loadError: string | null;
  onReload: () => Promise<void>;
  pushToast: (msg: string, kind?: 'info' | 'success' | 'error') => void;
}) {
  const [dateRange, setDateRange] = useState<RangeKey>('ALL');

  const scopedOrders = useMemo(
    () => orders.filter((o) => inDateRange(o.createdAt, dateRange)),
    [dateRange, orders]
  );
  const validOrders = useMemo(
    () => scopedOrders.filter((o) => o.status !== 'CANCELLED' && o.status !== 'DRAFT'),
    [scopedOrders]
  );
  const cancelledOrders = useMemo(
    () => scopedOrders.filter((o) => o.status === 'CANCELLED'),
    [scopedOrders]
  );
  const scopedPayments = useMemo(
    () => payments.filter((p) => p.status === 'CAPTURED' && inDateRange(p.capturedAt, dateRange)),
    [dateRange, payments]
  );
  const scopedExpenses = useMemo(
    () => expenses.filter((ex) => inDateRange(ex.incurredAt, dateRange)),
    [dateRange, expenses]
  );

  const metrics = useMemo(() => {
    const gross =
      dateRange === 'ALL' && dashboard
        ? Number(dashboard.grossSalesMinor ?? 0)
        : validOrders.reduce((sum, o) => sum + (o.totals?.subtotalMinor ?? 0), 0);
    const discounts =
      dateRange === 'ALL' && finance
        ? Number(finance.discountsMinor ?? 0)
        : validOrders.reduce((sum, o) => sum + (o.totals?.discountMinor ?? 0), 0);
    const net =
      dateRange === 'ALL' && dashboard
        ? Number(dashboard.netSalesMinor ?? Math.max(0, gross - discounts))
        : Math.max(0, gross - discounts);
    const tax =
      dateRange === 'ALL' && dashboard
        ? Number(dashboard.taxCollectedMinor ?? 0)
        : validOrders.reduce((sum, o) => sum + (o.totals?.taxMinor ?? 0), 0);
    const collected =
      dateRange === 'ALL' && finance
        ? Number(finance.collectedPaymentsMinor ?? 0)
        : scopedPayments.reduce((sum, p) => sum + p.amountMinor, 0);
    const expenseTotal =
      dateRange === 'ALL' && finance
        ? Number(finance.recordedExpensesMinor ?? 0)
        : scopedExpenses.reduce((sum, ex) => sum + ex.amountMinor, 0);
    const cancelledValue = cancelledOrders.reduce((sum, o) => sum + (o.totals?.totalMinor ?? 0), 0);

    return { gross, discounts, net, tax, collected, expenseTotal, cancelledValue };
  }, [cancelledOrders, dashboard, dateRange, finance, scopedExpenses, scopedPayments, validOrders]);

  const channelBreakdown = useMemo(() => {
    const totalSales = Math.max(1, validOrders.reduce((s, o) => s + (o.totals?.totalMinor ?? 0), 0));
    return CHANNEL_LABELS.map((ch) => {
      const chOrders = validOrders.filter((o) => o.orderType === ch.key);
      const amountMinor = chOrders.reduce((s, o) => s + (o.totals?.totalMinor ?? 0), 0);
      return {
        ...ch,
        count: chOrders.length,
        amountMinor,
        percent: Math.round((amountMinor / totalSales) * 100),
      };
    });
  }, [validOrders]);

  const paymentBreakdown = useMemo(() => {
    const map = new Map<string, { method: string; count: number; amountMinor: number }>();
    for (const p of scopedPayments) {
      const existing = map.get(p.method) ?? { method: p.method, count: 0, amountMinor: 0 };
      existing.count += 1;
      existing.amountMinor += p.amountMinor;
      map.set(p.method, existing);
    }
    const list = Array.from(map.values()).sort((a, b) => b.amountMinor - a.amountMinor);
    const total = Math.max(1, list.reduce((s, r) => s + r.amountMinor, 0));
    return list.map((r) => ({ ...r, percent: Math.round((r.amountMinor / total) * 100) }));
  }, [scopedPayments]);

  const occupiedTables = dashboard
    ? Number(dashboard.occupiedTables ?? 0)
    : tables.filter((t) => t.status !== 'AVAILABLE').length;
  const totalTables = dashboard ? Number(dashboard.totalTables ?? tables.length) : tables.length;
  const activeOrdersCount = dashboard
    ? Number(dashboard.activeOrders ?? 0)
    : orders.filter((o) => !['PAID', 'CANCELLED', 'DRAFT'].includes(o.status)).length;
  const kitchenBacklog = dashboard ? Number(dashboard.kitchenBacklog ?? 0) : 0;
  const branchCount = dashboard ? Number(dashboard.branchCount ?? branches.length) : branches.length;
  const pendingApprovals = approvals.filter((a) => a.status === 'PENDING');
  const lowStockItems = ingredients.filter((i) => i.lowStock);

  if (dataLoading && !dashboard && orders.length === 0) {
    return (
      <>
        <PageHeader title="Business Dashboard" subtitle="Loading outlet analytics and financial metrics..." />
        <div className="k-card">Fetching live sales, orders, tables, and outlet metrics...</div>
      </>
    );
  }

  return (
    <>
      <PageHeader
        title="Business Dashboard"
        subtitle={
          branchScopeAll
            ? 'Consolidated outlet statistics across all authorized branches'
            : 'Branch-scoped sales, order channels, taxes, payments, and live floor metrics'
        }
        actions={
          <div className="k-row">
            {(['TODAY', '7D', '30D', 'ALL'] as RangeKey[]).map((key) => (
              <button
                key={key}
                type="button"
                className={`k-btn k-btn-sm ${dateRange === key ? 'k-btn-primary' : ''}`}
                onClick={() => setDateRange(key)}
              >
                {key === 'TODAY' ? 'Today' : key === '7D' ? '7 Days' : key === '30D' ? '30 Days' : 'All Time'}
              </button>
            ))}
            <button type="button" className="k-btn k-btn-sm" onClick={() => void onReload()}>
              {dataLoading ? 'Refreshing...' : 'Refresh'}
            </button>
          </div>
        }
      />

      {loadError && !dashboard && orders.length === 0 && (
        <EmptyState
          title="Unable to load live dashboard metrics"
          description={loadError}
          action={
            <button type="button" className="k-btn k-btn-primary" onClick={() => void onReload()}>
              Retry Loading
            </button>
          }
        />
      )}

      {/* Top PetPooja-Style Sales & Operations KPI Grid */}
      <div className="k-grid k-grid-4" style={{ marginBottom: 18 }}>
        <StatCard
          label="Total Sales (Gross)"
          value={formatMoneyMinor(metrics.gross)}
          hint={`${validOrders.length} billed/active orders`}
        />
        <StatCard
          label="Net Sales"
          value={formatMoneyMinor(metrics.net)}
          tone="success"
          hint={`Collected: ${formatMoneyMinor(metrics.collected)}`}
        />
        <StatCard
          label="Taxes Collected"
          value={formatMoneyMinor(metrics.tax)}
          tone="info"
          hint={`Discounts given: ${formatMoneyMinor(metrics.discounts)}`}
        />
        <StatCard
          label="Expenses & Leakage"
          value={formatMoneyMinor(metrics.expenseTotal)}
          tone={metrics.expenseTotal > 0 ? 'warning' : 'neutral'}
          hint={`${cancelledOrders.length} cancelled (${formatMoneyMinor(metrics.cancelledValue)})`}
        />
        <StatCard
          label="Active Orders"
          value={activeOrdersCount}
          tone={activeOrdersCount > 0 ? 'warning' : 'neutral'}
          hint={`${kitchenBacklog} kitchen tickets queued`}
        />
        <StatCard
          label="Table Occupancy"
          value={`${occupiedTables} / ${totalTables}`}
          hint="Live floor table utilization"
        />
        <StatCard label="Authorized Outlets" value={branchCount} />
        <StatCard
          label="Low-Stock Alerts"
          value={lowStockItems.length}
          tone={lowStockItems.length > 0 ? 'danger' : 'success'}
          hint={lowStockItems.length > 0 ? 'Needs restock or PO approval' : 'Inventory healthy'}
        />
      </div>

      {/* Order Statistics & Payment Type Breakdown */}
      <div className="k-grid k-grid-2" style={{ marginBottom: 18 }}>
        <div className="k-card">
          <div className="k-between" style={{ marginBottom: 12 }}>
            <h3 className="k-card-title" style={{ margin: 0 }}>Order Statistics (Channel Split)</h3>
            <span className="k-muted">{validOrders.length} orders</span>
          </div>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
            {channelBreakdown.map((ch) => (
              <div key={ch.key}>
                <div className="k-between" style={{ fontSize: 13, marginBottom: 4 }}>
                  <span><strong>{ch.label}</strong> ({ch.count})</span>
                  <span>{formatMoneyMinor(ch.amountMinor)} · {ch.percent}%</span>
                </div>
                <div style={{ height: 8, background: 'var(--surface-muted)', borderRadius: 999, overflow: 'hidden' }}>
                  <div style={{ width: `${ch.percent}%`, height: '100%', background: ch.color, borderRadius: 999 }} />
                </div>
              </div>
            ))}
          </div>
        </div>

        <div className="k-card">
          <div className="k-between" style={{ marginBottom: 12 }}>
            <h3 className="k-card-title" style={{ margin: 0 }}>Payment Bifurcation</h3>
            <span className="k-muted">{formatMoneyMinor(metrics.collected)} settled</span>
          </div>
          {paymentBreakdown.length === 0 ? (
            <div className="k-muted">No captured payments in the selected date window.</div>
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
              {paymentBreakdown.map((pm) => (
                <div key={pm.method}>
                  <div className="k-between" style={{ fontSize: 13, marginBottom: 4 }}>
                    <span><strong>{pm.method}</strong> ({pm.count} txns)</span>
                    <span>{formatMoneyMinor(pm.amountMinor)} · {pm.percent}%</span>
                  </div>
                  <div style={{ height: 8, background: 'var(--surface-muted)', borderRadius: 999, overflow: 'hidden' }}>
                    <div style={{ width: `${pm.percent}%`, height: '100%', background: '#0f766e', borderRadius: 999 }} />
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Pending Approvals + Low Stock Alerts */}
      <div className="k-grid k-grid-2" style={{ marginBottom: 18 }}>
        <div className="k-card">
          <h3 className="k-card-title">Pending Owner / High-Value Approvals ({pendingApprovals.length})</h3>
          {pendingApprovals.length === 0 ? (
            <div className="k-muted">No pending approvals.</div>
          ) : (
            pendingApprovals.map((ap) => (
              <div key={ap.id} style={{ padding: 10, borderBottom: '1px solid var(--border)' }} className="k-between">
                <div>
                  <strong>{ap.targetLabel}</strong>
                  <div className="k-muted">{ap.reason} · By {ap.requestedByName}</div>
                </div>
                <div className="k-row">
                  <button type="button" className="k-btn k-btn-sm k-btn-success" onClick={async () => {
                    await api.post(`/api/v1/approvals/${ap.id}/decision`, { approve: true, note: 'Approved by Owner' });
                    pushToast('Approved', 'success');
                    await onReload();
                  }}>Approve</button>
                  <button type="button" className="k-btn k-btn-sm k-btn-danger" onClick={async () => {
                    await api.post(`/api/v1/approvals/${ap.id}/decision`, { approve: false, note: 'Declined by Owner' });
                    pushToast('Rejected', 'info');
                    await onReload();
                  }}>Reject</button>
                </div>
              </div>
            ))
          )}
        </div>

        <div className="k-card">
          <h3 className="k-card-title">Outlet Roster</h3>
          <div className="k-table-wrap">
            <table className="k-table">
              <thead><tr><th>Branch</th><th>Code</th><th>Online</th><th>Status</th></tr></thead>
              <tbody>
                {branches.map((b) => (
                  <tr key={b.id}>
                    <td><strong>{b.name}</strong><div className="k-muted">{b.address}</div></td>
                    <td className="k-mono">{b.code}</td>
                    <td><StatusBadge status={b.onlineOrderingEnabled ? 'ACTIVE' : 'PAUSED'} /></td>
                    <td><StatusBadge status={b.status} /></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </div>

      {/* Recent Orders Feed */}
      <div className="k-card">
        <div className="k-between" style={{ marginBottom: 12 }}>
          <h3 className="k-card-title" style={{ margin: 0 }}>Recent Outlet Orders</h3>
          <span className="k-muted">Latest {Math.min(6, scopedOrders.length)} orders</span>
        </div>
        <div className="k-table-wrap">
          <table className="k-table">
            <thead><tr><th>Order #</th><th>Channel</th><th>Table / Guest</th><th>Items</th><th>Total</th><th>Status</th></tr></thead>
            <tbody>
              {scopedOrders.slice(0, 6).map((o) => (
                <tr key={o.id}>
                  <td className="k-mono"><strong>{o.orderNumber}</strong></td>
                  <td>{o.orderType}</td>
                  <td>{o.tableNumber ? `Table ${o.tableNumber}` : o.customerName ?? '-'}</td>
                  <td>{o.items.length}</td>
                  <td>{formatMoneyMinor(o.totals.totalMinor, o.totals.currency)}</td>
                  <td><StatusBadge status={o.status} /></td>
                </tr>
              ))}
              {scopedOrders.length === 0 && (
                <tr><td colSpan={6} className="k-muted">No orders recorded in this window.</td></tr>
              )}
            </tbody>
          </table>
        </div>
      </div>
    </>
  );
}
