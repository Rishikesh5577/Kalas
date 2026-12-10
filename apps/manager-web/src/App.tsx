import { useCallback, useEffect, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  ClipboardList,
  Clock,
  Flame,
  Grid,
  LayoutDashboard,
  MessageSquareWarning,
  Package,
  ScrollText,
  ShoppingCart,
  Users,
} from 'lucide-react';
import {
  AppShell,
  LoginView,
  PageHeader,
  StatCard,
  StatusBadge,
  useAuth,
  useRealtimeBranch,
  useToast,
} from './core/ui';
import { formatElapsedSeconds, formatMoneyMinor } from './core/permissions';
import type {
  ApprovalRequestDto,
  AuditLogDto,
  CashShiftDto,
  DiningTableDto,
  FeedbackDto,
  IngredientDto,
  KitchenTicketDto,
  OrderDto,
  PurchaseOrderDto,
  StaffMemberDto,
  SupplierDto,
} from './core/contracts';

const NAV = [
  { id: 'dashboard', label: 'Operations Dashboard', icon: <LayoutDashboard size={16} /> },
  { id: 'orders', label: 'Live Orders', icon: <ClipboardList size={16} /> },
  { id: 'tables', label: 'Tables & Floor', icon: <Grid size={16} /> },
  { id: 'staff', label: 'Staff & Shifts', icon: <Users size={16} /> },
  { id: 'kitchen', label: 'Kitchen Status', icon: <Flame size={16} /> },
  { id: 'inventory', label: 'Inventory', icon: <Package size={16} /> },
  { id: 'stock-requests', label: 'Stock Adjustments', icon: <AlertTriangle size={16} /> },
  { id: 'purchases', label: 'Purchase Requests', icon: <ShoppingCart size={16} /> },
  { id: 'approvals', label: 'Discounts & Approvals', icon: <CheckCircle2 size={16} /> },
  { id: 'issues', label: 'Customer Issues', icon: <MessageSquareWarning size={16} /> },
  { id: 'shifts', label: 'Shift Reports', icon: <Clock size={16} /> },
  { id: 'activity', label: 'Activity Log', icon: <ScrollText size={16} /> },
];

export default function App() {
  const { api, user, loading, activeBranchId, accessToken } = useAuth();
  const { pushToast } = useToast();
  const [section, setSection] = useState('dashboard');

  const [dashboard, setDashboard] = useState<Record<string, unknown> | null>(null);
  const [orders, setOrders] = useState<OrderDto[]>([]);
  const [tables, setTables] = useState<DiningTableDto[]>([]);
  const [staff, setStaff] = useState<StaffMemberDto[]>([]);
  const [tickets, setTickets] = useState<KitchenTicketDto[]>([]);
  const [ingredients, setIngredients] = useState<IngredientDto[]>([]);
  const [suppliers, setSuppliers] = useState<SupplierDto[]>([]);
  const [pos, setPos] = useState<PurchaseOrderDto[]>([]);
  const [approvals, setApprovals] = useState<ApprovalRequestDto[]>([]);
  const [feedbacks, setFeedbacks] = useState<FeedbackDto[]>([]);
  const [shifts, setShifts] = useState<CashShiftDto[]>([]);
  const [audits, setAudits] = useState<AuditLogDto[]>([]);

  const [wastageForm, setWastageForm] = useState({ ingredientId: '', deltaQuantity: -1, reason: 'Spoilage / Prep wastage' });
  const [poForm, setPoForm] = useState({ supplierId: '', ingredientId: '', quantity: 10 });
  const [resolutionNotes, setResolutionNotes] = useState<Record<string, string>>({});

  const loadData = useCallback(async () => {
    if (!user || !activeBranchId) return;
    try {
      const [dash, ords, tbls, stf, kts, ings, sups, porders, apps, fbs, shs, auds] = await Promise.all([
        api.get<Record<string, unknown>>(`/api/v1/manager/dashboard?branchId=${activeBranchId}`),
        api.get<OrderDto[]>(`/api/v1/orders/live?branchId=${activeBranchId}`),
        api.get<DiningTableDto[]>(`/api/v1/tables?branchId=${activeBranchId}`),
        api.get<StaffMemberDto[]>(`/api/v1/staff?branchId=${activeBranchId}`),
        api.get<KitchenTicketDto[]>(`/api/v1/kitchen/tickets?branchId=${activeBranchId}`),
        api.get<IngredientDto[]>(`/api/v1/inventory/summary?branchId=${activeBranchId}`),
        api.get<SupplierDto[]>('/api/v1/suppliers'),
        api.get<PurchaseOrderDto[]>(`/api/v1/purchases?branchId=${activeBranchId}`),
        api.get<ApprovalRequestDto[]>(`/api/v1/approvals?branchId=${activeBranchId}`),
        api.get<FeedbackDto[]>(`/api/v1/feedback?branchId=${activeBranchId}`),
        api.get<CashShiftDto[]>(`/api/v1/cash-shifts?branchId=${activeBranchId}`),
        api.get<AuditLogDto[]>(`/api/v1/business/audit-logs?branchId=${activeBranchId}`),
      ]);
      setDashboard(dash);
      setOrders(ords);
      setTables(tbls);
      setStaff(stf);
      setTickets(kts);
      setIngredients(ings);
      setSuppliers(sups);
      setPos(porders);
      setApprovals(apps);
      setFeedbacks(fbs);
      setShifts(shs);
      setAudits(auds);
      if (!wastageForm.ingredientId && ings.length > 0) setWastageForm((p) => ({ ...p, ingredientId: ings[0].id }));
      if (!poForm.supplierId && sups.length > 0) setPoForm((p) => ({ ...p, supplierId: sups[0].id }));
      if (!poForm.ingredientId && ings.length > 0) setPoForm((p) => ({ ...p, ingredientId: ings[0].id }));
    } catch (err) {
      pushToast(err instanceof Error ? err.message : 'Unable to load manager data', 'error');
    }
  }, [activeBranchId, api, pushToast, user]);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  const { connected } = useRealtimeBranch({
    accessToken,
    branchId: activeBranchId || null,
    topics: ['orders', 'kitchen'],
    onEvent: () => void loadData(),
  });

  if (loading) return <div style={{ padding: 40 }}>Loading Manager Console...</div>;
  if (!user) {
    return (
      <LoginView
        panelTitle="Kalas Hotel Manager"
        panelDescription="Day-to-Day Branch Operations (/manager)"
        demoAccounts={[
          { label: 'Indiranagar Branch Manager', email: 'manager@saffron.io', password: 'Password123!' },
        ]}
      />
    );
  }

  const waiters = staff.filter((s) => s.role === 'WAITER');

  return (
    <AppShell
      brandTitle="Kalas Branch Ops"
      brandSubtitle="Hotel Manager (/manager)"
      navItems={NAV.map((n) => ({
        ...n,
        badge: n.id === 'approvals' ? approvals.filter((a) => a.status === 'PENDING').length : undefined,
      }))}
      activeSection={section}
      onSelectSection={setSection}
      wsConnected={connected}
    >
      {section === 'dashboard' && dashboard && (
        <>
          <PageHeader title="Operations Dashboard" subtitle="Live floor, kitchen workload, stock alerts, and pending approvals." />
          <div className="k-grid k-grid-4" style={{ marginBottom: 20 }}>
            <StatCard label="Active Orders" value={Number(dashboard.activeOrders ?? 0)} tone="info" />
            <StatCard label="Tables Occupied" value={`${Number(dashboard.occupiedTables ?? 0)} / ${Number(dashboard.totalTables ?? 0)}`} />
            <StatCard label="Kitchen Backlog" value={Number(dashboard.kitchenBacklog ?? 0)} tone="warning" />
            <StatCard label="Pending Approvals" value={approvals.filter((a) => a.status === 'PENDING').length} tone="danger" />
          </div>
          <div className="k-grid k-grid-2">
            <div className="k-card">
              <h3 className="k-card-title">Low-Stock Alerts</h3>
              {ingredients.filter((i) => i.lowStock).map((ing) => (
                <div key={ing.id} className="k-between" style={{ padding: '8px 0', borderBottom: '1px solid var(--border)' }}>
                  <span><strong>{ing.name}</strong> ({ing.currentQuantity} {ing.unit})</span>
                  <StatusBadge status="PAST_DUE" />
                </div>
              ))}
              {ingredients.every((i) => !i.lowStock) && <div className="k-muted">All ingredients above reorder threshold.</div>}
            </div>
            <div className="k-card">
              <h3 className="k-card-title">Open Customer Issues</h3>
              {feedbacks.filter((f) => f.status === 'OPEN').map((f) => (
                <div key={f.id} style={{ padding: '8px 0', borderBottom: '1px solid var(--border)' }}>
                  <strong>{f.customerName}</strong> ({f.rating}/5)
                  <div className="k-muted">{f.comment}</div>
                </div>
              ))}
              {feedbacks.every((f) => f.status !== 'OPEN') && <div className="k-muted">No open customer issues.</div>}
            </div>
          </div>
        </>
      )}

      {section === 'orders' && (
        <>
          <PageHeader title="Live Branch Orders" subtitle="Monitor service progression and handle overrides." />
          <div className="k-table-wrap">
            <table className="k-table">
              <thead><tr><th>Order #</th><th>Table / Type</th><th>Items</th><th>Total</th><th>Status</th><th>Action</th></tr></thead>
              <tbody>
                {orders.map((o) => (
                  <tr key={o.id}>
                    <td className="k-mono"><strong>{o.orderNumber}</strong></td>
                    <td>{o.tableNumber ? `Table ${o.tableNumber}` : o.orderType}</td>
                    <td>{o.items.map((i) => `${i.quantity}x ${i.nameSnapshot}`).join(', ')}</td>
                    <td>{formatMoneyMinor(o.totals.totalMinor, o.totals.currency)}</td>
                    <td><StatusBadge status={o.status} /></td>
                    <td>
                      <div className="k-row">
                        {o.status === 'READY' && (
                          <button type="button" className="k-btn k-btn-sm k-btn-success" onClick={async () => {
                            await api.patch(`/api/v1/orders/${o.id}/status`, { status: 'SERVED', reason: 'Manager marked served' });
                            await loadData();
                          }}>Mark Served</button>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </>
      )}

      {section === 'tables' && (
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
                      await loadData();
                    }}
                  >
                    <option value="">Unassigned</option>
                    {waiters.map((w) => <option key={w.userId} value={w.userId}>{w.fullName}</option>)}
                  </select>
                </div>
              </div>
            ))}
          </div>
        </>
      )}

      {section === 'staff' && (
        <>
          <PageHeader title="Staff Attendance & Shifts" subtitle="Manage branch shift availability." />
          <div className="k-table-wrap">
            <table className="k-table">
              <thead><tr><th>Staff Member</th><th>Role</th><th>On Duty</th><th>Status</th></tr></thead>
              <tbody>
                {staff.map((s) => (
                  <tr key={s.id}>
                    <td><strong>{s.fullName}</strong><div className="k-muted">{s.email}</div></td>
                    <td>{s.role}</td>
                    <td><StatusBadge status={s.onDuty ? 'OPEN' : 'CLOSED'} /></td>
                    <td><StatusBadge status={s.status} /></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </>
      )}

      {section === 'kitchen' && (
        <>
          <PageHeader title="Kitchen Station Workload" subtitle="Live preparation queue and elapsed ticket timings." />
          <div className="k-grid k-grid-3">
            {tickets.map((kt) => {
              const elapsed = formatElapsedSeconds(kt.createdAt);
              const delayed = elapsed.seconds > kt.targetPrepMinutes * 60 && kt.status !== 'COMPLETED';
              return (
                <div key={kt.id} className="k-card" style={delayed ? { borderColor: 'var(--danger)' } : undefined}>
                  <div className="k-between">
                    <strong className="k-mono">{kt.ticketNumber} Â· {kt.station}</strong>
                    <StatusBadge status={delayed ? 'PAST_DUE' : kt.status} />
                  </div>
                  <div className="k-muted" style={{ marginTop: 4 }}>Order {kt.orderNumber} Â· Elapsed {elapsed.label} (target {kt.targetPrepMinutes}m)</div>
                  <ul style={{ margin: '8px 0 0', paddingLeft: 16 }}>
                    {kt.items.map((it) => <li key={it.lineId}>{it.quantity}x {it.name} â€” {it.status}</li>)}
                  </ul>
                </div>
              );
            })}
          </div>
        </>
      )}

      {section === 'inventory' && (
        <>
          <PageHeader title="Branch Inventory" subtitle="Current stock levels and reorder status." />
          <div className="k-table-wrap">
            <table className="k-table">
              <thead><tr><th>Ingredient</th><th>Quantity</th><th>Threshold</th><th>Status</th></tr></thead>
              <tbody>
                {ingredients.map((i) => (
                  <tr key={i.id}>
                    <td><strong>{i.name}</strong></td>
                    <td>{i.currentQuantity.toFixed(2)} {i.unit}</td>
                    <td>{i.reorderThreshold} {i.unit}</td>
                    <td><StatusBadge status={i.lowStock ? 'PAST_DUE' : 'AVAILABLE'} /></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </>
      )}

      {section === 'stock-requests' && (
        <>
          <PageHeader title="Stock Adjustments & Wastage" subtitle="Every adjustment records a mandatory reason and audit entry." />
          <form
            className="k-card"
            style={{ maxWidth: 520 }}
            onSubmit={async (e) => {
              e.preventDefault();
              await api.post(`/api/v1/inventory/adjustments?branchId=${activeBranchId}`, {
                ...wastageForm,
                movementType: wastageForm.deltaQuantity < 0 ? 'WASTAGE' : 'ADJUSTMENT',
              });
              pushToast('Stock movement logged', 'success');
              await loadData();
            }}
          >
            <div className="k-field">
              <label className="k-label">Ingredient</label>
              <select className="k-select" value={wastageForm.ingredientId} onChange={(e) => setWastageForm({ ...wastageForm, ingredientId: e.target.value })}>
                {ingredients.map((i) => <option key={i.id} value={i.id}>{i.name} ({i.currentQuantity} {i.unit})</option>)}
              </select>
            </div>
            <div className="k-field"><label className="k-label">Delta Quantity (negative for wastage)</label><input className="k-input" type="number" step="0.1" value={wastageForm.deltaQuantity} onChange={(e) => setWastageForm({ ...wastageForm, deltaQuantity: Number(e.target.value) })} /></div>
            <div className="k-field"><label className="k-label">Reason</label><input className="k-input" required value={wastageForm.reason} onChange={(e) => setWastageForm({ ...wastageForm, reason: e.target.value })} /></div>
            <button type="submit" className="k-btn k-btn-primary">Submit Adjustment</button>
          </form>
        </>
      )}

      {section === 'purchases' && (
        <>
          <PageHeader title="Purchase Requests" subtitle="Raise branch purchase requests for owner approval." />
          <div className="k-grid k-grid-2">
            <form
              className="k-card"
              onSubmit={async (e) => {
                e.preventDefault();
                const ing = ingredients.find((i) => i.id === poForm.ingredientId);
                if (!ing) return;
                await api.post(`/api/v1/purchases/requests?branchId=${activeBranchId}`, {
                  supplierId: poForm.supplierId,
                  items: [{ ingredientId: ing.id, ingredientName: ing.name, quantity: poForm.quantity, unit: ing.unit, unitCostMinor: ing.unitCostMinor }],
                });
                pushToast('Purchase request submitted', 'success');
                await loadData();
              }}
            >
              <h3 className="k-card-title">New Purchase Request</h3>
              <div className="k-field">
                <label className="k-label">Supplier</label>
                <select className="k-select" value={poForm.supplierId} onChange={(e) => setPoForm({ ...poForm, supplierId: e.target.value })}>
                  {suppliers.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
                </select>
              </div>
              <div className="k-field">
                <label className="k-label">Ingredient</label>
                <select className="k-select" value={poForm.ingredientId} onChange={(e) => setPoForm({ ...poForm, ingredientId: e.target.value })}>
                  {ingredients.map((i) => <option key={i.id} value={i.id}>{i.name}</option>)}
                </select>
              </div>
              <div className="k-field"><label className="k-label">Quantity</label><input className="k-input" type="number" min={1} value={poForm.quantity} onChange={(e) => setPoForm({ ...poForm, quantity: Number(e.target.value) })} /></div>
              <button type="submit" className="k-btn k-btn-primary">Submit Request</button>
            </form>
            <div className="k-card">
              <h3 className="k-card-title">Recent Purchase Requests</h3>
              {pos.map((po) => (
                <div key={po.id} className="k-between" style={{ padding: '8px 0', borderBottom: '1px solid var(--border)' }}>
                  <div><strong className="k-mono">{po.poNumber}</strong> Â· {po.supplierName}</div>
                  <StatusBadge status={po.status} />
                </div>
              ))}
            </div>
          </div>
        </>
      )}

      {section === 'approvals' && (
        <>
          <PageHeader title="Discounts, Voids & Refund Approvals" subtitle="Server rejects approvals exceeding owner-configured manager thresholds." />
          <div className="k-table-wrap">
            <table className="k-table">
              <thead><tr><th>Type</th><th>Target</th><th>Amount</th><th>Reason</th><th>Requested By</th><th>Status</th><th>Decision</th></tr></thead>
              <tbody>
                {approvals.map((ap) => (
                  <tr key={ap.id}>
                    <td><span className="k-badge k-badge-info">{ap.type}</span></td>
                    <td>{ap.targetLabel}</td>
                    <td>{formatMoneyMinor(ap.amountMinor)}</td>
                    <td>{ap.reason}</td>
                    <td>{ap.requestedByName}</td>
                    <td><StatusBadge status={ap.status} /></td>
                    <td>
                      {ap.status === 'PENDING' && (
                        <div className="k-row">
                          <button type="button" className="k-btn k-btn-sm k-btn-success" onClick={async () => {
                            try {
                              await api.post(`/api/v1/approvals/${ap.id}/decision`, { approve: true, note: 'Approved by Manager' });
                              pushToast('Approved', 'success');
                              await loadData();
                            } catch (err) {
                              pushToast(err instanceof Error ? err.message : 'Threshold exceeded', 'error');
                            }
                          }}>Approve</button>
                          <button type="button" className="k-btn k-btn-sm k-btn-danger" onClick={async () => {
                            await api.post(`/api/v1/approvals/${ap.id}/decision`, { approve: false, note: 'Rejected by Manager' });
                            await loadData();
                          }}>Reject</button>
                        </div>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </>
      )}

      {section === 'issues' && (
        <>
          <PageHeader title="Customer Complaints & Feedback" subtitle="Resolve customer issues and document outcomes." />
          <div className="k-grid k-grid-2">
            {feedbacks.map((fb) => (
              <div key={fb.id} className="k-card">
                <div className="k-between">
                  <strong>{fb.customerName} Â· {fb.rating}/5 â˜…</strong>
                  <StatusBadge status={fb.status} />
                </div>
                <p style={{ margin: '8px 0' }}>{fb.comment}</p>
                {fb.status === 'OPEN' ? (
                  <div className="k-row">
                    <input
                      className="k-input"
                      style={{ flex: 1 }}
                      placeholder="Resolution outcome..."
                      value={resolutionNotes[fb.id] ?? ''}
                      onChange={(e) => setResolutionNotes({ ...resolutionNotes, [fb.id]: e.target.value })}
                    />
                    <button type="button" className="k-btn k-btn-primary k-btn-sm" onClick={async () => {
                      await api.post(`/api/v1/feedback/${fb.id}/resolve`, { resolutionNote: resolutionNotes[fb.id] || 'Resolved with guest' });
                      pushToast('Issue resolved', 'success');
                      await loadData();
                    }}>Resolve</button>
                  </div>
                ) : (
                  <div className="k-muted">Outcome: {fb.resolutionNote}</div>
                )}
              </div>
            ))}
          </div>
        </>
      )}

      {section === 'shifts' && (
        <>
          <PageHeader title="Cash Shift Reconciliation Reports" subtitle="Closed shifts cannot be silently altered after finalization." />
          <div className="k-table-wrap">
            <table className="k-table">
              <thead><tr><th>Cashier</th><th>Opening Float</th><th>Cash Sales</th><th>Expected</th><th>Counted</th><th>Variance</th><th>Status</th></tr></thead>
              <tbody>
                {shifts.map((sh) => (
                  <tr key={sh.id}>
                    <td><strong>{sh.cashierName}</strong></td>
                    <td>{formatMoneyMinor(sh.openingFloatMinor, sh.currency)}</td>
                    <td>{formatMoneyMinor(sh.cashSalesMinor, sh.currency)}</td>
                    <td>{formatMoneyMinor(sh.expectedCashMinor, sh.currency)}</td>
                    <td>{sh.countedCashMinor !== undefined ? formatMoneyMinor(sh.countedCashMinor, sh.currency) : '-'}</td>
                    <td>{sh.varianceMinor !== undefined ? formatMoneyMinor(sh.varianceMinor, sh.currency) : '-'}</td>
                    <td><StatusBadge status={sh.status} /></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </>
      )}

      {section === 'activity' && (
        <>
          <PageHeader title="Branch Activity & Override Log" subtitle="Auditable history of order status updates, table assignments, and approvals." />
          <div className="k-table-wrap">
            <table className="k-table">
              <thead><tr><th>Time</th><th>Action</th><th>Actor</th><th>Reason</th></tr></thead>
              <tbody>
                {audits.map((a) => (
                  <tr key={a.id}>
                    <td className="k-muted">{new Date(a.createdAt).toLocaleString()}</td>
                    <td><strong>{a.action}</strong></td>
                    <td>{a.actorEmail}</td>
                    <td>{a.reason ?? '-'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </>
      )}
    </AppShell>
  );
}

