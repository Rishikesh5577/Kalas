import { useCallback, useEffect, useState } from 'react';
import {
  Building,
  ClipboardList,
  Download,
  FileBarChart,
  Grid,
  HeartHandshake,
  IndianRupee,
  LayoutDashboard,
  Package,
  Plug,
  Receipt,
  ScrollText,
  Settings,
  Truck,
  Users,
  UtensilsCrossed,
} from 'lucide-react';
import {
  AppShell,
  LoginView,
  Modal,
  PageHeader,
  StatCard,
  StatusBadge,
  useAuth,
  useRealtimeBranch,
  useToast,
} from './core/ui';
import { formatMoneyMinor } from './core/permissions';
import { MenuManagementSection } from './MenuManagementSection';
import type {
  ApprovalRequestDto,
  AuditLogDto,
  CustomerProfileDto,
  DiningTableDto,
  ExpenseDto,
  FloorSectionDto,
  HotelSettingsDto,
  IngredientDto,
  InvoiceDto,
  MenuCategoryDto,
  MenuItemDto,
  OrderDto,
  PaymentDto,
  PurchaseOrderDto,
  StaffMemberDto,
  SupplierDto,
  SyncStatusDto,
} from './core/contracts';

const NAV = [
  { id: 'dashboard', label: 'Dashboard', icon: <LayoutDashboard size={16} /> },
  { id: 'billing', label: 'Orders & Billing', icon: <Receipt size={16} /> },
  { id: 'tables', label: 'Tables & Floors', icon: <Grid size={16} /> },
  { id: 'menu', label: 'Menu Management', icon: <UtensilsCrossed size={16} /> },
  { id: 'inventory', label: 'Inventory', icon: <Package size={16} /> },
  { id: 'customers', label: 'CRM & Loyalty', icon: <HeartHandshake size={16} /> },
  { id: 'finance', label: 'Accounting', icon: <IndianRupee size={16} /> },
  { id: 'reports', label: 'Reports', icon: <FileBarChart size={16} /> },
  { id: 'settings', label: 'Configuration', icon: <Settings size={16} /> },
  { id: 'staff', label: 'User Management', icon: <Users size={16} /> },
  { id: 'suppliers', label: 'Suppliers & PO', icon: <Truck size={16} /> },
  { id: 'branches', label: 'Outlets / Branches', icon: <Building size={16} /> },
  { id: 'orders', label: 'Live Order Feed', icon: <ClipboardList size={16} /> },
  { id: 'integrations', label: 'Marketplace & Sync', icon: <Plug size={16} /> },
  { id: 'audit', label: 'Audit Logs', icon: <ScrollText size={16} /> },
];

export default function App() {
  const { api, user, loading, branches, activeBranchId, accessToken, refreshProfile } = useAuth();
  const { pushToast } = useToast();
  const [section, setSection] = useState('dashboard');
  const [branchScopeAll, setBranchScopeAll] = useState(false);

  const [dashboard, setDashboard] = useState<Record<string, unknown> | null>(null);
  const [settings, setSettings] = useState<HotelSettingsDto | null>(null);
  const [staff, setStaff] = useState<StaffMemberDto[]>([]);
  const [categories, setCategories] = useState<MenuCategoryDto[]>([]);
  const [menuItems, setMenuItems] = useState<MenuItemDto[]>([]);
  const [sections, setSections] = useState<FloorSectionDto[]>([]);
  const [tables, setTables] = useState<DiningTableDto[]>([]);
  const [orders, setOrders] = useState<OrderDto[]>([]);
  const [invoices, setInvoices] = useState<InvoiceDto[]>([]);
  const [payments, setPayments] = useState<PaymentDto[]>([]);
  const [approvals, setApprovals] = useState<ApprovalRequestDto[]>([]);
  const [ingredients, setIngredients] = useState<IngredientDto[]>([]);
  const [suppliers, setSuppliers] = useState<SupplierDto[]>([]);
  const [pos, setPos] = useState<PurchaseOrderDto[]>([]);
  const [expenses, setExpenses] = useState<ExpenseDto[]>([]);
  const [finance, setFinance] = useState<Record<string, unknown> | null>(null);
  const [customers, setCustomers] = useState<CustomerProfileDto[]>([]);
  const [auditLogs, setAuditLogs] = useState<AuditLogDto[]>([]);
  const [syncStatus, setSyncStatus] = useState<SyncStatusDto | null>(null);

  // Forms / modals
  const [branchModal, setBranchModal] = useState(false);
  const [newBranch, setNewBranch] = useState({ code: '', name: '', address: '', phone: '', taxRateBps: 500, serviceChargeBps: 500 });
  const [staffModal, setStaffModal] = useState(false);
  const [newStaff, setNewStaff] = useState<{
    fullName: string;
    email: string;
    phone: string;
    role: string;
    password: string;
    branchIds: string[];
    maxDiscountPercent: number;
    maxRefundMinor: number;
  }>({ fullName: '', email: '', phone: '', role: 'CASHIER', password: '', branchIds: [], maxDiscountPercent: 10, maxRefundMinor: 0 });
  const [newSectionName, setNewSectionName] = useState('');
  const [newTable, setNewTable] = useState({ sectionId: '', tableNumber: '', capacity: 4 });
  const [newIngredient, setNewIngredient] = useState({ name: '', unit: 'kg', currentQuantity: 10, reorderThreshold: 3, unitCostMinor: 15000 });
  const [newExpense, setNewExpense] = useState({ category: 'SUPPLIES', description: '', amountMinor: 250000 });

  const bQuery = activeBranchId && !branchScopeAll ? `?branchId=${encodeURIComponent(activeBranchId)}` : '';

  const loadData = useCallback(async () => {
    if (!user || !activeBranchId) return;
    try {
      const [dash, sett, stf, cats, items, secs, tbls, ords, invs, pays, apps, ings, sups, porders, exps, fin, custs, audits, sync] = await Promise.all([
        api.get<Record<string, unknown>>(`/api/v1/business/dashboard${bQuery}`),
        api.get<HotelSettingsDto>('/api/v1/business/settings'),
        api.get<StaffMemberDto[]>(`/api/v1/staff${bQuery}`),
        api.get<MenuCategoryDto[]>('/api/v1/menu/categories'),
        api.get<MenuItemDto[]>('/api/v1/menu/items'),
        api.get<FloorSectionDto[]>(`/api/v1/tables/sections?branchId=${activeBranchId}`),
        api.get<DiningTableDto[]>(`/api/v1/tables?branchId=${activeBranchId}`),
        api.get<OrderDto[]>(`/api/v1/orders?branchId=${activeBranchId}`),
        api.get<InvoiceDto[]>(`/api/v1/bills?branchId=${activeBranchId}`),
        api.get<PaymentDto[]>(`/api/v1/payments?branchId=${activeBranchId}`),
        api.get<ApprovalRequestDto[]>(`/api/v1/approvals?branchId=${activeBranchId}`),
        api.get<IngredientDto[]>(`/api/v1/inventory/summary?branchId=${activeBranchId}`),
        api.get<SupplierDto[]>('/api/v1/suppliers'),
        api.get<PurchaseOrderDto[]>(`/api/v1/purchases?branchId=${activeBranchId}`),
        api.get<ExpenseDto[]>(`/api/v1/expenses?branchId=${activeBranchId}`),
        api.get<Record<string, unknown>>(`/api/v1/finance/summary${bQuery}`),
        api.get<CustomerProfileDto[]>('/api/v1/customers'),
        api.get<AuditLogDto[]>(`/api/v1/business/audit-logs${bQuery}`),
        api.get<SyncStatusDto>('/api/v1/sync/status'),
      ]);
      setDashboard(dash);
      setSettings(sett);
      setStaff(stf);
      setCategories(cats);
      setMenuItems(items);
      setSections(secs);
      setTables(tbls);
      setOrders(ords);
      setInvoices(invs);
      setPayments(pays);
      setApprovals(apps);
      setIngredients(ings);
      setSuppliers(sups);
      setPos(porders);
      setExpenses(exps);
      setFinance(fin);
      setCustomers(custs);
      setAuditLogs(audits);
      setSyncStatus(sync);
      if (!newTable.sectionId && secs.length > 0) setNewTable((p) => ({ ...p, sectionId: secs[0].id }));
    } catch (err) {
      pushToast(err instanceof Error ? err.message : 'Failed to load owner workspace', 'error');
    }
  }, [activeBranchId, api, bQuery, pushToast, user]);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  const { connected } = useRealtimeBranch({
    accessToken,
    branchId: activeBranchId || null,
    topics: ['orders'],
    onEvent: () => void loadData(),
  });

  if (loading) return <div style={{ padding: 40 }}>Loading Owner Console...</div>;
  if (!user) {
    return (
      <LoginView
        panelTitle="Kalas Hotel Admin"
        panelDescription="Business Owner Management Console (/owner)"
        demoAccounts={[
          { label: 'Saffron Heritage Owner', email: 'owner@saffron.io', password: 'Password123!' },
          { label: 'Coastal Spice Owner (Tenant 2)', email: 'owner@coastal.io', password: 'Password123!' },
        ]}
      />
    );
  }

  const exportCsv = () => {
    const headers = ['OrderNumber,Type,Status,SubtotalMinor,DiscountMinor,TaxMinor,TotalMinor,CreatedAt'];
    const rows = orders.map((o) =>
      [o.orderNumber, o.orderType, o.status, o.totals.subtotalMinor, o.totals.discountMinor, o.totals.taxMinor, o.totals.totalMinor, o.createdAt].join(',')
    );
    const blob = new Blob([headers.concat(rows).join('\n')], { type: 'text/csv' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `kalas-sales-${activeBranchId}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <AppShell
      brandTitle={settings?.businessName ?? 'Kalas Business'}
      brandSubtitle="Hotel Admin (/owner)"
      navItems={NAV.map((n) => ({
        ...n,
        badge: n.id === 'billing' ? approvals.filter((a) => a.status === 'PENDING').length : undefined,
      }))}
      activeSection={section}
      onSelectSection={setSection}
      wsConnected={connected}
      topbarExtra={
        <label className="k-row" style={{ fontSize: 12.5, cursor: 'pointer' }}>
          <input type="checkbox" checked={branchScopeAll} onChange={(e) => setBranchScopeAll(e.target.checked)} />
          All Branches
        </label>
      }
    >
      {section === 'dashboard' && dashboard && (
        <>
          <PageHeader
            title="Business Dashboard"
            subtitle={branchScopeAll ? 'Consolidated view across all authorized branches' : 'Branch-scoped operational & financial overview'}
            actions={<button type="button" className="k-btn k-btn-primary" onClick={() => void loadData()}>Refresh</button>}
          />
          <div className="k-grid k-grid-4" style={{ marginBottom: 20 }}>
            <StatCard label="Gross Sales" value={formatMoneyMinor(Number(dashboard.grossSalesMinor ?? 0))} />
            <StatCard label="Net Sales" value={formatMoneyMinor(Number(dashboard.netSalesMinor ?? 0))} tone="success" />
            <StatCard label="Tax Collected" value={formatMoneyMinor(Number(dashboard.taxCollectedMinor ?? 0))} tone="info" />
            <StatCard label="Active Orders" value={Number(dashboard.activeOrders ?? 0)} tone="warning" hint={`${Number(dashboard.cancelledOrders ?? 0)} cancelled`} />
            <StatCard label="Table Occupancy" value={`${Number(dashboard.occupiedTables ?? 0)} / ${Number(dashboard.totalTables ?? 0)}`} />
            <StatCard label="Kitchen Backlog" value={Number(dashboard.kitchenBacklog ?? 0)} />
            <StatCard label="Authorized Branches" value={Number(dashboard.branchCount ?? 0)} />
            <StatCard label="Low-Stock Alerts" value={ingredients.filter((i) => i.lowStock).length} tone={ingredients.some((i) => i.lowStock) ? 'danger' : 'success'} />
          </div>

          <div className="k-grid k-grid-2">
            <div className="k-card">
              <h3 className="k-card-title">Pending Owner / High-Value Approvals</h3>
              {approvals.filter((a) => a.status === 'PENDING').length === 0 ? (
                <div className="k-muted">No pending approvals.</div>
              ) : (
                approvals.filter((a) => a.status === 'PENDING').map((ap) => (
                  <div key={ap.id} style={{ padding: 10, borderBottom: '1px solid var(--border)' }} className="k-between">
                    <div>
                      <strong>{ap.targetLabel}</strong>
                      <div className="k-muted">{ap.reason} Â· By {ap.requestedByName}</div>
                    </div>
                    <div className="k-row">
                      <button type="button" className="k-btn k-btn-sm k-btn-success" onClick={async () => {
                        await api.post(`/api/v1/approvals/${ap.id}/decision`, { approve: true, note: 'Approved by Owner' });
                        pushToast('Approved', 'success');
                        await loadData();
                      }}>Approve</button>
                      <button type="button" className="k-btn k-btn-sm k-btn-danger" onClick={async () => {
                        await api.post(`/api/v1/approvals/${ap.id}/decision`, { approve: false, note: 'Declined by Owner' });
                        pushToast('Rejected', 'info');
                        await loadData();
                      }}>Reject</button>
                    </div>
                  </div>
                ))
              )}
            </div>

            <div className="k-card">
              <h3 className="k-card-title">Branch Roster</h3>
              <div className="k-table-wrap">
                <table className="k-table">
                  <thead><tr><th>Branch</th><th>Code</th><th>Hours</th><th>Status</th></tr></thead>
                  <tbody>
                    {branches.map((b) => (
                      <tr key={b.id}>
                        <td><strong>{b.name}</strong><div className="k-muted">{b.address}</div></td>
                        <td className="k-mono">{b.code}</td>
                        <td>{b.businessHours}</td>
                        <td><StatusBadge status={b.status} /></td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        </>
      )}

      {section === 'branches' && (
        <>
          <PageHeader
            title="Branches"
            subtitle="Configure physical locations, tax/service rules, kitchen stations, and ordering channels."
            actions={<button type="button" className="k-btn k-btn-primary" onClick={() => setBranchModal(true)}>+ Add Branch</button>}
          />
          <div className="k-grid k-grid-2">
            {branches.map((b) => (
              <div key={b.id} className="k-card">
                <div className="k-between">
                  <div>
                    <h3 style={{ margin: 0 }}>{b.name} ({b.code})</h3>
                    <div className="k-muted">{b.address} Â· {b.phone}</div>
                  </div>
                  <StatusBadge status={b.status} />
                </div>
                <div style={{ marginTop: 12, fontSize: 13 }}>
                  Tax: {(b.taxRateBps / 100).toFixed(2)}% Â· Service Charge: {(b.serviceChargeBps / 100).toFixed(2)}% Â· Hours: {b.businessHours}
                </div>
                <div className="k-row" style={{ marginTop: 10 }}>
                  {b.kitchenStations.map((st) => <span key={st} className="k-badge k-badge-neutral">{st}</span>)}
                </div>
                <div className="k-row" style={{ marginTop: 12 }}>
                  <button type="button" className="k-btn k-btn-sm" onClick={async () => {
                    await api.patch(`/api/v1/branches/${b.id}`, { ...b, onlineOrderingEnabled: !b.onlineOrderingEnabled });
                    await refreshProfile();
                    await loadData();
                  }}>
                    Online Ordering: {b.onlineOrderingEnabled ? 'ON' : 'OFF'}
                  </button>
                  <button type="button" className="k-btn k-btn-sm" onClick={async () => {
                    await api.patch(`/api/v1/branches/${b.id}`, { ...b, status: b.status === 'OPEN' ? 'PAUSED' : 'OPEN' });
                    await refreshProfile();
                    await loadData();
                  }}>
                    Toggle Open/Paused
                  </button>
                </div>
              </div>
            ))}
          </div>
        </>
      )}

      {section === 'staff' && (
        <>
          <PageHeader
            title="Employees & Roles"
            subtitle="Invite team members, assign branch scopes, set discount/refund limits, or deactivate access."
            actions={
              <button
                type="button"
                className="k-btn k-btn-primary"
                onClick={() => {
                  setNewStaff({
                    fullName: '',
                    email: '',
                    phone: '',
                    role: 'CASHIER',
                    password: '',
                    branchIds: activeBranchId ? [activeBranchId] : [],
                    maxDiscountPercent: 10,
                    maxRefundMinor: 0,
                  });
                  setStaffModal(true);
                }}
              >
                + Invite Employee
              </button>
            }
          />
          <div className="k-table-wrap">
            <table className="k-table">
              <thead><tr><th>Name</th><th>Role</th><th>Branches</th><th>Max Discount</th><th>On Duty</th><th>Status</th><th>Action</th></tr></thead>
              <tbody>
                {staff.map((s) => (
                  <tr key={s.id}>
                    <td><strong>{s.fullName}</strong><div className="k-muted">{s.email}{s.phone ? ` · ${s.phone}` : ''}</div></td>
                    <td><span className="k-badge k-badge-info">{s.role}</span></td>
                    <td>
                      {s.branchIds && s.branchIds.length > 0
                        ? s.branchIds.map((bid) => branches.find((b) => b.id === bid)?.code ?? bid).join(', ')
                        : 'All'}
                    </td>
                    <td>{s.maxDiscountPercent}%</td>
                    <td>{s.onDuty ? 'Yes' : 'No'}</td>
                    <td><StatusBadge status={s.status} /></td>
                    <td>
                      <button type="button" className="k-btn k-btn-sm" onClick={async () => {
                        await api.patch(`/api/v1/staff/${s.id}`, { status: s.status === 'ACTIVE' ? 'DEACTIVATED' : 'ACTIVE' });
                        pushToast('Updated staff access', 'success');
                        await loadData();
                      }}>
                        {s.status === 'ACTIVE' ? 'Deactivate & Revoke' : 'Reactivate'}
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </>
      )}

      {section === 'menu' && (
        <MenuManagementSection
          api={api}
          categories={categories}
          menuItems={menuItems}
          onReload={loadData}
        />
      )}

      {section === 'tables' && (
        <>
          <PageHeader title="Tables & Floor Plans" subtitle="Manage dining sections and table capacities for the selected branch." />
          <div className="k-grid k-grid-2" style={{ marginBottom: 16 }}>
            <form className="k-card" onSubmit={async (e) => {
              e.preventDefault();
              await api.post(`/api/v1/tables?branchId=${activeBranchId}`, newTable);
              pushToast('Table added', 'success');
              setNewTable({ ...newTable, tableNumber: '' });
              await loadData();
            }}>
              <h3 className="k-card-title">Add Dining Table</h3>
              <div className="k-row">
                <select className="k-select" style={{ flex: 1 }} value={newTable.sectionId} onChange={(e) => setNewTable({ ...newTable, sectionId: e.target.value })}>
                  {sections.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
                </select>
                <input className="k-input" style={{ width: 110 }} placeholder="Table #" required value={newTable.tableNumber} onChange={(e) => setNewTable({ ...newTable, tableNumber: e.target.value })} />
                <input className="k-input" style={{ width: 90 }} type="number" min={1} value={newTable.capacity} onChange={(e) => setNewTable({ ...newTable, capacity: Number(e.target.value) })} />
                <button type="submit" className="k-btn k-btn-primary">Add Table</button>
              </div>
            </form>
            <form className="k-card" onSubmit={async (e) => {
              e.preventDefault();
              if (!newSectionName.trim()) return;
              await api.post(`/api/v1/tables/sections?branchId=${activeBranchId}`, { name: newSectionName.trim() });
              setNewSectionName('');
              pushToast('Floor section added', 'success');
              await loadData();
            }}>
              <h3 className="k-card-title">Floor Sections ({sections.length})</h3>
              <div className="k-row" style={{ marginBottom: 10 }}>
                <input className="k-input" style={{ flex: 1 }} placeholder="e.g. Ground Floor, Basement, Party Hall" value={newSectionName} onChange={(e) => setNewSectionName(e.target.value)} />
                <button type="submit" className="k-btn">+ Add Floor</button>
              </div>
              <div className="k-row">{sections.map((s) => <span key={s.id} className="k-badge k-badge-info">{s.name}</span>)}</div>
            </form>
          </div>
          <div className="k-grid k-grid-4">
            {tables.map((t) => (
              <div key={t.id} className="k-card">
                <div className="k-between"><strong>Table {t.tableNumber}</strong><StatusBadge status={t.status} /></div>
                <div className="k-muted" style={{ marginTop: 6 }}>{t.sectionName} · {t.capacity} seats</div>
                <div className="k-muted" style={{ marginTop: 4 }}>Waiter: {t.assignedWaiterName ?? 'Unassigned'}</div>
              </div>
            ))}
          </div>
        </>
      )}

      {section === 'orders' && (
        <>
          <PageHeader title="Orders Explorer" subtitle="Immutable item snapshots and channel breakdown." />
          <div className="k-table-wrap">
            <table className="k-table">
              <thead><tr><th>Order #</th><th>Type</th><th>Table / Guest</th><th>Items</th><th>Total</th><th>Status</th><th>Created</th></tr></thead>
              <tbody>
                {orders.map((o) => (
                  <tr key={o.id}>
                    <td className="k-mono"><strong>{o.orderNumber}</strong></td>
                    <td>{o.orderType}</td>
                    <td>{o.tableNumber ?? o.customerName ?? '-'}</td>
                    <td>{o.items.length}</td>
                    <td>{formatMoneyMinor(o.totals.totalMinor, o.totals.currency)}</td>
                    <td><StatusBadge status={o.status} /></td>
                    <td className="k-muted">{new Date(o.createdAt).toLocaleString()}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </>
      )}

      {section === 'billing' && (
        <>
          <PageHeader title="POS, Invoices & Approvals" subtitle="Immutable bills, captured payments, and threshold approval queue." />
          <div className="k-grid k-grid-2">
            <div className="k-card">
              <h3 className="k-card-title">Issued Invoices ({invoices.length})</h3>
              <div className="k-table-wrap">
                <table className="k-table">
                  <thead><tr><th>Invoice</th><th>Order</th><th>Total</th><th>Reprints</th><th>Status</th></tr></thead>
                  <tbody>
                    {invoices.map((i) => (
                      <tr key={i.id}>
                        <td className="k-mono">{i.invoiceNumber}</td>
                        <td className="k-mono">{i.orderNumber}</td>
                        <td>{formatMoneyMinor(i.totalMinor, i.currency)}</td>
                        <td>{i.reprintCount}</td>
                        <td><StatusBadge status={i.status} /></td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
            <div className="k-card">
              <h3 className="k-card-title">Payments Ledger ({payments.length})</h3>
              <div className="k-table-wrap">
                <table className="k-table">
                  <thead><tr><th>Ref</th><th>Method</th><th>Amount</th><th>Status</th></tr></thead>
                  <tbody>
                    {payments.map((p) => (
                      <tr key={p.id}>
                        <td className="k-mono">{p.providerReference}</td>
                        <td>{p.method}</td>
                        <td>{formatMoneyMinor(p.amountMinor, p.currency)}</td>
                        <td><StatusBadge status={p.status} /></td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        </>
      )}

      {section === 'inventory' && (
        <>
          <PageHeader title="Inventory & Recipes" subtitle="Auto-deducted on order confirmation; manual wastage/adjustments audited." />
          <form className="k-card" style={{ marginBottom: 16 }} onSubmit={async (e) => {
            e.preventDefault();
            await api.post(`/api/v1/inventory/ingredients?branchId=${activeBranchId}`, newIngredient);
            pushToast('Ingredient added', 'success');
            setNewIngredient({ ...newIngredient, name: '' });
            await loadData();
          }}>
            <h3 className="k-card-title">Add Ingredient</h3>
            <div className="k-row">
              <input className="k-input" style={{ flex: 2 }} placeholder="Ingredient name" required value={newIngredient.name} onChange={(e) => setNewIngredient({ ...newIngredient, name: e.target.value })} />
              <input className="k-input" style={{ width: 90 }} placeholder="kg" value={newIngredient.unit} onChange={(e) => setNewIngredient({ ...newIngredient, unit: e.target.value })} />
              <input className="k-input" style={{ width: 100 }} type="number" step="0.1" value={newIngredient.currentQuantity} onChange={(e) => setNewIngredient({ ...newIngredient, currentQuantity: Number(e.target.value) })} />
              <input className="k-input" style={{ width: 100 }} type="number" step="0.1" value={newIngredient.reorderThreshold} onChange={(e) => setNewIngredient({ ...newIngredient, reorderThreshold: Number(e.target.value) })} />
              <button type="submit" className="k-btn k-btn-primary">Add</button>
            </div>
          </form>
          <div className="k-table-wrap">
            <table className="k-table">
              <thead><tr><th>Ingredient</th><th>Stock</th><th>Reorder Threshold</th><th>Unit Cost</th><th>Alert</th><th>Quick Adjust</th></tr></thead>
              <tbody>
                {ingredients.map((ing) => (
                  <tr key={ing.id}>
                    <td><strong>{ing.name}</strong></td>
                    <td>{ing.currentQuantity.toFixed(2)} {ing.unit}</td>
                    <td>{ing.reorderThreshold} {ing.unit}</td>
                    <td>{formatMoneyMinor(ing.unitCostMinor, ing.currency)}</td>
                    <td><StatusBadge status={ing.lowStock ? 'PAST_DUE' : 'AVAILABLE'} /></td>
                    <td>
                      <button type="button" className="k-btn k-btn-sm" onClick={async () => {
                        await api.post(`/api/v1/inventory/adjustments?branchId=${activeBranchId}`, {
                          ingredientId: ing.id, movementType: 'ADJUSTMENT', deltaQuantity: 5, reason: 'Owner stock top-up',
                        });
                        await loadData();
                      }}>+5 {ing.unit}</button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </>
      )}

      {section === 'suppliers' && (
        <>
          <PageHeader title="Suppliers & Purchase Orders" subtitle="Approve purchase orders and record goods receipt directly into inventory." />
          <div className="k-grid k-grid-2">
            <div className="k-card">
              <h3 className="k-card-title">Purchase Orders</h3>
              {pos.map((po) => (
                <div key={po.id} style={{ padding: '10px 0', borderBottom: '1px solid var(--border)' }} className="k-between">
                  <div>
                    <strong className="k-mono">{po.poNumber}</strong> Â· {po.supplierName}
                    <div className="k-muted">{formatMoneyMinor(po.totalCostMinor, po.currency)}</div>
                  </div>
                  <div className="k-row">
                    <StatusBadge status={po.status} />
                    {po.status === 'REQUESTED' && (
                      <button type="button" className="k-btn k-btn-sm k-btn-primary" onClick={async () => {
                        await api.post(`/api/v1/purchases/${po.id}/approve`);
                        await loadData();
                      }}>Approve</button>
                    )}
                    {po.status === 'APPROVED' && (
                      <button type="button" className="k-btn k-btn-sm k-btn-success" onClick={async () => {
                        await api.post(`/api/v1/purchases/${po.id}/receive`);
                        pushToast('Goods received into stock', 'success');
                        await loadData();
                      }}>Receive Goods</button>
                    )}
                  </div>
                </div>
              ))}
            </div>
            <div className="k-card">
              <h3 className="k-card-title">Approved Suppliers</h3>
              {suppliers.map((s) => (
                <div key={s.id} style={{ padding: '10px 0', borderBottom: '1px solid var(--border)' }}>
                  <strong>{s.name}</strong>
                  <div className="k-muted">{s.contactName} Â· {s.phone} Â· {s.email}</div>
                </div>
              ))}
            </div>
          </div>
        </>
      )}

      {section === 'finance' && finance && (
        <>
          <PageHeader title="Expenses & Financial Reconciliation" subtitle={String(finance.operatingContributionNote ?? '')} />
          <div className="k-grid k-grid-4" style={{ marginBottom: 16 }}>
            <StatCard label="Gross Sales" value={formatMoneyMinor(Number(finance.grossSalesMinor ?? 0))} />
            <StatCard label="Discounts" value={formatMoneyMinor(Number(finance.discountsMinor ?? 0))} tone="warning" />
            <StatCard label="Collected Payments" value={formatMoneyMinor(Number(finance.collectedPaymentsMinor ?? 0))} tone="success" />
            <StatCard label="Recorded Expenses" value={formatMoneyMinor(Number(finance.recordedExpensesMinor ?? 0))} tone="danger" />
          </div>
          <div className="k-grid k-grid-2">
            <form className="k-card" onSubmit={async (e) => {
              e.preventDefault();
              await api.post(`/api/v1/expenses?branchId=${activeBranchId}`, newExpense);
              pushToast('Expense recorded', 'success');
              setNewExpense({ ...newExpense, description: '' });
              await loadData();
            }}>
              <h3 className="k-card-title">Record Branch Expense</h3>
              <div className="k-field"><label className="k-label">Category</label><input className="k-input" value={newExpense.category} onChange={(e) => setNewExpense({ ...newExpense, category: e.target.value })} /></div>
              <div className="k-field"><label className="k-label">Description</label><input className="k-input" required value={newExpense.description} onChange={(e) => setNewExpense({ ...newExpense, description: e.target.value })} /></div>
              <div className="k-field"><label className="k-label">Amount (minor units / paise)</label><input className="k-input" type="number" value={newExpense.amountMinor} onChange={(e) => setNewExpense({ ...newExpense, amountMinor: Number(e.target.value) })} /></div>
              <button type="submit" className="k-btn k-btn-primary">Save Expense</button>
            </form>
            <div className="k-card">
              <h3 className="k-card-title">Recent Expenses</h3>
              {expenses.map((ex) => (
                <div key={ex.id} style={{ padding: '8px 0', borderBottom: '1px solid var(--border)' }} className="k-between">
                  <div><strong>{ex.description}</strong><div className="k-muted">{ex.category}</div></div>
                  <strong>{formatMoneyMinor(ex.amountMinor, ex.currency)}</strong>
                </div>
              ))}
            </div>
          </div>
        </>
      )}

      {section === 'customers' && (
        <>
          <PageHeader title="Customers & Loyalty CRM" subtitle="Consent preferences and loyalty tiers are respected." />
          <div className="k-table-wrap">
            <table className="k-table">
              <thead><tr><th>Customer</th><th>Tier</th><th>Loyalty Points</th><th>Orders</th><th>Lifetime Spend</th><th>Marketing Consent</th></tr></thead>
              <tbody>
                {customers.map((c) => (
                  <tr key={c.id}>
                    <td><strong>{c.fullName}</strong><div className="k-muted">{c.email}</div></td>
                    <td><span className="k-badge k-badge-info">{c.tier}</span></td>
                    <td>{c.loyaltyPoints} pts</td>
                    <td>{c.totalOrders}</td>
                    <td>{formatMoneyMinor(c.totalSpentMinor)}</td>
                    <td><StatusBadge status={c.marketingOptIn ? 'ACTIVE' : 'PENDING'} /></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </>
      )}

      {section === 'reports' && (
        <>
          <PageHeader
            title="Exportable Sales & Tax Reports"
            subtitle="Download audited branch order & tax datasets."
            actions={
              <button type="button" className="k-btn k-btn-primary" onClick={exportCsv}>
                <Download size={15} /> Export Sales CSV
              </button>
            }
          />
          <div className="k-card">
            <div className="k-muted">Total orders included in export: <strong>{orders.length}</strong></div>
          </div>
        </>
      )}

      {section === 'integrations' && (
        <>
          <PageHeader title="Integrations & Edge Sync" subtitle="OpenAPI contract endpoints and local branch edge synchronization health." />
          {syncStatus && (
            <div className="k-grid k-grid-4">
              <StatCard label="Node Mode" value={syncStatus.nodeMode} />
              <StatCard label="Cloud Link" value={syncStatus.edgeConnectedToCloud ? 'CONNECTED' : 'DEGRADED'} tone="success" />
              <StatCard label="Pending Sync" value={syncStatus.pendingEventsCount} />
              <StatCard label="Cursor Position" value={syncStatus.cursorPosition} />
            </div>
          )}
        </>
      )}

      {section === 'settings' && settings && (
        <>
          <PageHeader title="Business & Tax Settings" subtitle="Changes to tax, invoice numbering, and approval thresholds are audited." />
          <form
            className="k-card"
            style={{ maxWidth: 680 }}
            onSubmit={async (e) => {
              e.preventDefault();
              const updated = await api.patch<HotelSettingsDto>('/api/v1/business/settings', settings);
              setSettings(updated);
              pushToast('Business settings saved & audited', 'success');
            }}
          >
            <div className="k-grid k-grid-2">
              <div className="k-field"><label className="k-label">Business Name</label><input className="k-input" value={settings.businessName} onChange={(e) => setSettings({ ...settings, businessName: e.target.value })} /></div>
              <div className="k-field"><label className="k-label">Tax ID / GSTIN</label><input className="k-input" value={settings.taxId} onChange={(e) => setSettings({ ...settings, taxId: e.target.value })} /></div>
              <div className="k-field"><label className="k-label">Default Tax (bps)</label><input className="k-input" type="number" value={settings.defaultTaxRateBps} onChange={(e) => setSettings({ ...settings, defaultTaxRateBps: Number(e.target.value) })} /></div>
              <div className="k-field"><label className="k-label">Invoice Prefix</label><input className="k-input" value={settings.invoicePrefix} onChange={(e) => setSettings({ ...settings, invoicePrefix: e.target.value })} /></div>
              <div className="k-field"><label className="k-label">Max Manager Discount %</label><input className="k-input" type="number" value={settings.maxManagerDiscountPercent} onChange={(e) => setSettings({ ...settings, maxManagerDiscountPercent: Number(e.target.value) })} /></div>
              <div className="k-field"><label className="k-label">Max Manager Refund (minor)</label><input className="k-input" type="number" value={settings.maxManagerRefundMinor} onChange={(e) => setSettings({ ...settings, maxManagerRefundMinor: Number(e.target.value) })} /></div>
            </div>
            <button type="submit" className="k-btn k-btn-primary">Save Settings</button>
          </form>
        </>
      )}

      {section === 'audit' && (
        <>
          <PageHeader title="Audit & Activity Trail" subtitle="Every sensitive setting, table, staff, and financial change." />
          <div className="k-table-wrap">
            <table className="k-table">
              <thead><tr><th>Timestamp</th><th>Action</th><th>Actor</th><th>Reason</th></tr></thead>
              <tbody>
                {auditLogs.map((a) => (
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

      <Modal open={branchModal} title="Add Branch" onClose={() => setBranchModal(false)}>
        <form onSubmit={async (e) => {
          e.preventDefault();
          await api.post('/api/v1/branches', newBranch);
          pushToast('Branch created', 'success');
          setBranchModal(false);
          await refreshProfile();
          await loadData();
        }}>
          <div className="k-field"><label className="k-label">Branch Code</label><input className="k-input" required value={newBranch.code} onChange={(e) => setNewBranch({ ...newBranch, code: e.target.value })} /></div>
          <div className="k-field"><label className="k-label">Name</label><input className="k-input" required value={newBranch.name} onChange={(e) => setNewBranch({ ...newBranch, name: e.target.value })} /></div>
          <div className="k-field"><label className="k-label">Address</label><input className="k-input" required value={newBranch.address} onChange={(e) => setNewBranch({ ...newBranch, address: e.target.value })} /></div>
          <div className="k-field"><label className="k-label">Phone</label><input className="k-input" value={newBranch.phone} onChange={(e) => setNewBranch({ ...newBranch, phone: e.target.value })} /></div>
          <button type="submit" className="k-btn k-btn-primary">Create Branch</button>
        </form>
      </Modal>

      <Modal open={staffModal} title="Create Hotel Employee / Cashier / Manager" onClose={() => setStaffModal(false)}>
        <form onSubmit={async (e) => {
          e.preventDefault();
          const targetBranches = newStaff.branchIds.length > 0
            ? newStaff.branchIds
            : (activeBranchId ? [activeBranchId] : []);
          await api.post('/api/v1/staff/invitations', {
            ...newStaff,
            branchIds: targetBranches,
          });
          pushToast(
            newStaff.password.trim()
              ? `${newStaff.role} created with your custom password`
              : `${newStaff.role} created (default password: Password123!)`,
            'success'
          );
          setStaffModal(false);
          await loadData();
        }}>
          <div className="k-grid k-grid-2">
            <div className="k-field"><label className="k-label">Full Name</label><input className="k-input" required value={newStaff.fullName} onChange={(e) => setNewStaff({ ...newStaff, fullName: e.target.value })} /></div>
            <div className="k-field"><label className="k-label">Phone</label><input className="k-input" placeholder="+91..." value={newStaff.phone} onChange={(e) => setNewStaff({ ...newStaff, phone: e.target.value })} /></div>
          </div>
          <div className="k-grid k-grid-2">
            <div className="k-field"><label className="k-label">Login Email</label><input className="k-input" type="email" required value={newStaff.email} onChange={(e) => setNewStaff({ ...newStaff, email: e.target.value })} /></div>
            <div className="k-field"><label className="k-label">Password (min 6 chars)</label><input className="k-input" type="password" minLength={6} placeholder="Blank = Password123!" value={newStaff.password} onChange={(e) => setNewStaff({ ...newStaff, password: e.target.value })} /></div>
          </div>
          <div className="k-grid k-grid-2">
            <div className="k-field">
              <label className="k-label">Role</label>
              <select className="k-select" value={newStaff.role} onChange={(e) => setNewStaff({ ...newStaff, role: e.target.value })}>
                <option value="CASHIER">CASHIER (POS Terminal)</option>
                <option value="HOTEL_MANAGER">HOTEL_MANAGER (Operations)</option>
                <option value="WAITER">WAITER (Table Ordering)</option>
                <option value="KITCHEN_STAFF">KITCHEN_STAFF (KDS)</option>
              </select>
            </div>
            <div className="k-field"><label className="k-label">Max Discount %</label><input className="k-input" type="number" min={0} max={100} value={newStaff.maxDiscountPercent} onChange={(e) => setNewStaff({ ...newStaff, maxDiscountPercent: Number(e.target.value) })} /></div>
          </div>
          <div className="k-field">
            <label className="k-label">Allowed Branches (Scoped strictly to {settings?.businessName ?? 'this hotel'})</label>
            <div className="k-row" style={{ gap: 12 }}>
              {branches.map((b) => {
                const checked = newStaff.branchIds.includes(b.id);
                return (
                  <label key={b.id} className="k-row" style={{ fontSize: 13, cursor: 'pointer', gap: 6 }}>
                    <input
                      type="checkbox"
                      checked={checked}
                      onChange={(e) => {
                        const next = e.target.checked
                          ? [...newStaff.branchIds, b.id]
                          : newStaff.branchIds.filter((id) => id !== b.id);
                        setNewStaff({ ...newStaff, branchIds: next });
                      }}
                    />
                    {b.name} ({b.code})
                  </label>
                );
              })}
            </div>
          </div>
          <button type="submit" className="k-btn k-btn-primary">Create Employee Account</button>
        </form>
      </Modal>
    </AppShell>
  );
}

