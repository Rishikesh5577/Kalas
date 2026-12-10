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
import { AppShell, LoginView, useAuth, usePanelRoute, useRealtimeBranch, useToast } from './core/ui';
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
import { DashboardPage } from './pages/DashboardPage';
import { LiveOrdersPage } from './pages/LiveOrdersPage';
import { TablesFloorPage } from './pages/TablesFloorPage';
import { StaffShiftsPage } from './pages/StaffShiftsPage';
import { KitchenStatusPage } from './pages/KitchenStatusPage';
import { InventoryPage } from './pages/InventoryPage';
import { StockRequestsPage } from './pages/StockRequestsPage';
import { PurchaseRequestsPage } from './pages/PurchaseRequestsPage';
import { ApprovalsPage } from './pages/ApprovalsPage';
import { CustomerIssuesPage } from './pages/CustomerIssuesPage';
import { ShiftReportsPage } from './pages/ShiftReportsPage';
import { ActivityLogPage } from './pages/ActivityLogPage';

const ROUTES = [
  'dashboard',
  'orders',
  'tables',
  'staff',
  'kitchen',
  'inventory',
  'stock-requests',
  'purchases',
  'approvals',
  'issues',
  'shifts',
  'activity',
] as const;

type ManagerRoute = (typeof ROUTES)[number];

const NAV: { id: ManagerRoute; label: string; icon: React.ReactNode }[] = [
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
  const [section, setSection] = usePanelRoute(ROUTES, 'dashboard');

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
      onSelectSection={(id) => setSection(id as ManagerRoute)}
      wsConnected={connected}
    >
      {section === 'dashboard' && (
        <DashboardPage dashboard={dashboard} approvals={approvals} ingredients={ingredients} feedbacks={feedbacks} />
      )}
      {section === 'orders' && <LiveOrdersPage api={api} orders={orders} onReload={loadData} />}
      {section === 'tables' && (
        <TablesFloorPage api={api} tables={tables} waiters={waiters} onReload={loadData} pushToast={pushToast} />
      )}
      {section === 'staff' && <StaffShiftsPage api={api} staff={staff} onReload={loadData} pushToast={pushToast} />}
      {section === 'kitchen' && <KitchenStatusPage tickets={tickets} />}
      {section === 'inventory' && <InventoryPage ingredients={ingredients} />}
      {section === 'stock-requests' && (
        <StockRequestsPage api={api} activeBranchId={activeBranchId} ingredients={ingredients} onReload={loadData} pushToast={pushToast} />
      )}
      {section === 'purchases' && (
        <PurchaseRequestsPage
          api={api}
          activeBranchId={activeBranchId}
          suppliers={suppliers}
          ingredients={ingredients}
          pos={pos}
          onReload={loadData}
          pushToast={pushToast}
        />
      )}
      {section === 'approvals' && (
        <ApprovalsPage api={api} approvals={approvals} onReload={loadData} pushToast={pushToast} />
      )}
      {section === 'issues' && (
        <CustomerIssuesPage api={api} feedbacks={feedbacks} onReload={loadData} pushToast={pushToast} />
      )}
      {section === 'shifts' && <ShiftReportsPage shifts={shifts} />}
      {section === 'activity' && <ActivityLogPage audits={audits} />}
    </AppShell>
  );
}
