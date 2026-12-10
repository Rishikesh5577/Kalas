import { useCallback, useEffect, useState } from 'react';
import {
  Activity,
  BarChart3,
  Building2,
  CreditCard,
  Flag,
  LayoutDashboard,
  LifeBuoy,
  Megaphone,
  Receipt,
  ScrollText,
  Settings,
  Users,
} from 'lucide-react';
import { AppShell, LoginView, useAuth, usePanelRoute, useToast } from './core/ui';
import { hasPermission, PERMISSIONS } from './core/permissions';
import type {
  AnnouncementDto,
  AuditLogDto,
  FeatureFlagDto,
  PlatformInvoiceDto,
  PlatformOverviewDto,
  SubscriptionDto,
  SubscriptionPlanDto,
  SupportTicketDto,
  TenantDto,
} from './core/contracts';
import { OverviewPage } from './pages/OverviewPage';
import { TenantsPage } from './pages/TenantsPage';
import { PlansPage } from './pages/PlansPage';
import { InvoicesPage } from './pages/InvoicesPage';
import { PlatformUsersPage, type PlatformUserSummary } from './pages/PlatformUsersPage';
import { FeatureFlagsPage } from './pages/FeatureFlagsPage';
import { SupportTicketsPage } from './pages/SupportTicketsPage';
import { AnnouncementsPage } from './pages/AnnouncementsPage';
import { AnalyticsPage } from './pages/AnalyticsPage';
import { SystemHealthPage } from './pages/SystemHealthPage';
import { AuditLogsPage } from './pages/AuditLogsPage';
import { PlatformSettingsPage } from './pages/PlatformSettingsPage';

const ROUTES = [
  'overview',
  'tenants',
  'plans',
  'invoices',
  'users',
  'flags',
  'support',
  'announcements',
  'analytics',
  'health',
  'audit',
  'settings',
] as const;

type SuperAdminRoute = (typeof ROUTES)[number];

const NAV: { id: SuperAdminRoute; label: string; icon: React.ReactNode }[] = [
  { id: 'overview', label: 'Overview', icon: <LayoutDashboard size={16} /> },
  { id: 'tenants', label: 'Tenants / Businesses', icon: <Building2 size={16} /> },
  { id: 'plans', label: 'Plans & Subscriptions', icon: <CreditCard size={16} /> },
  { id: 'invoices', label: 'Payments & Invoices', icon: <Receipt size={16} /> },
  { id: 'users', label: 'Platform Users', icon: <Users size={16} /> },
  { id: 'flags', label: 'Feature Flags', icon: <Flag size={16} /> },
  { id: 'support', label: 'Support Tickets', icon: <LifeBuoy size={16} /> },
  { id: 'announcements', label: 'Announcements', icon: <Megaphone size={16} /> },
  { id: 'analytics', label: 'Platform Analytics', icon: <BarChart3 size={16} /> },
  { id: 'health', label: 'System Health', icon: <Activity size={16} /> },
  { id: 'audit', label: 'Audit Logs', icon: <ScrollText size={16} /> },
  { id: 'settings', label: 'Platform Settings', icon: <Settings size={16} /> },
];

export default function App() {
  const { api, user, loading } = useAuth();
  const { pushToast } = useToast();
  const [section, setSection] = usePanelRoute(ROUTES, 'overview');

  const [overview, setOverview] = useState<PlatformOverviewDto | null>(null);
  const [tenants, setTenants] = useState<TenantDto[]>([]);
  const [plans, setPlans] = useState<SubscriptionPlanDto[]>([]);
  const [subscriptions, setSubscriptions] = useState<SubscriptionDto[]>([]);
  const [invoices, setInvoices] = useState<PlatformInvoiceDto[]>([]);
  const [platformUsers, setPlatformUsers] = useState<PlatformUserSummary[]>([]);
  const [flags, setFlags] = useState<FeatureFlagDto[]>([]);
  const [tickets, setTickets] = useState<SupportTicketDto[]>([]);
  const [announcements, setAnnouncements] = useState<AnnouncementDto[]>([]);
  const [auditLogs, setAuditLogs] = useState<AuditLogDto[]>([]);
  const [health, setHealth] = useState<Record<string, unknown> | null>(null);

  const [statusFilter, setStatusFilter] = useState('');
  const [regionFilter, setRegionFilter] = useState('');

  const loadAll = useCallback(async () => {
    if (!user) return;
    try {
      const [ov, ts, ps, fl, an, hl, pu] = await Promise.all([
        api.get<PlatformOverviewDto>('/api/v1/platform/overview'),
        api.get<TenantDto[]>(`/api/v1/platform/tenants?status=${encodeURIComponent(statusFilter)}&region=${encodeURIComponent(regionFilter)}`),
        api.get<SubscriptionPlanDto[]>('/api/v1/platform/plans'),
        api.get<FeatureFlagDto[]>('/api/v1/platform/feature-flags'),
        api.get<AnnouncementDto[]>('/api/v1/platform/announcements'),
        api.get<Record<string, unknown>>('/api/v1/platform/health'),
        api.get<PlatformUserSummary[]>('/api/v1/platform/users'),
      ]);
      setOverview(ov);
      setTenants(ts);
      setPlans(ps);
      setFlags(fl);
      setAnnouncements(an);
      setHealth(hl);
      setPlatformUsers(pu);
      if (hasPermission(user.permissions, PERMISSIONS.PLATFORM_SUBSCRIPTIONS_READ)) {
        const [subs, invs] = await Promise.all([
          api.get<SubscriptionDto[]>('/api/v1/platform/subscriptions'),
          api.get<PlatformInvoiceDto[]>('/api/v1/platform/invoices'),
        ]);
        setSubscriptions(subs);
        setInvoices(invs);
      }
      if (hasPermission(user.permissions, PERMISSIONS.PLATFORM_SUPPORT_MANAGE)) {
        setTickets(await api.get<SupportTicketDto[]>('/api/v1/platform/support-tickets'));
      }
      if (hasPermission(user.permissions, PERMISSIONS.PLATFORM_AUDIT_READ)) {
        setAuditLogs(await api.get<AuditLogDto[]>('/api/v1/platform/audit-logs'));
      }
    } catch (err) {
      pushToast(err instanceof Error ? err.message : 'Failed to load platform data', 'error');
    }
  }, [api, pushToast, regionFilter, statusFilter, user]);

  useEffect(() => {
    void loadAll();
  }, [loadAll]);

  if (loading) return <div style={{ padding: 40 }}>Loading Super Admin console...</div>;
  if (!user) {
    return (
      <LoginView
        panelTitle="Kalas Super Admin"
        panelDescription="Platform Owner Governance & SaaS Operations (/platform)"
        demoAccounts={[
          { label: 'Platform Owner', email: 'superadmin@kalas.io', password: 'Password123!' },
          { label: 'Platform Support', email: 'support@kalas.io', password: 'Password123!' },
        ]}
      />
    );
  }

  return (
    <AppShell
      brandTitle="Kalas Platform"
      brandSubtitle="Super Admin Console"
      navItems={NAV.map((n) => ({
        ...n,
        badge: n.id === 'support' ? tickets.filter((t) => t.status === 'OPEN').length : undefined,
      }))}
      activeSection={section}
      onSelectSection={(id) => setSection(id as SuperAdminRoute)}
      showBranchSelector={false}
    >
      {section === 'overview' && (
        <OverviewPage overview={overview} tenants={tenants} auditLogs={auditLogs} onRefresh={loadAll} />
      )}
      {section === 'tenants' && (
        <TenantsPage
          api={api}
          permissions={user.permissions}
          tenants={tenants}
          plans={plans}
          statusFilter={statusFilter}
          regionFilter={regionFilter}
          onStatusFilterChange={setStatusFilter}
          onRegionFilterChange={setRegionFilter}
          onReload={loadAll}
          pushToast={pushToast}
        />
      )}
      {section === 'plans' && (
        <PlansPage
          api={api}
          permissions={user.permissions}
          plans={plans}
          subscriptions={subscriptions}
          onReload={loadAll}
          pushToast={pushToast}
        />
      )}
      {section === 'invoices' && <InvoicesPage invoices={invoices} />}
      {section === 'users' && (
        <PlatformUsersPage
          api={api}
          platformUsers={platformUsers}
          onReload={loadAll}
          pushToast={pushToast}
        />
      )}
      {section === 'flags' && (
        <FeatureFlagsPage api={api} flags={flags} onReload={loadAll} pushToast={pushToast} />
      )}
      {section === 'support' && (
        <SupportTicketsPage
          api={api}
          tickets={tickets}
          tenants={tenants}
          onReload={loadAll}
          pushToast={pushToast}
        />
      )}
      {section === 'announcements' && (
        <AnnouncementsPage
          api={api}
          announcements={announcements}
          onReload={loadAll}
          pushToast={pushToast}
        />
      )}
      {section === 'analytics' && <AnalyticsPage tenants={tenants} />}
      {section === 'health' && <SystemHealthPage health={health} />}
      {section === 'audit' && <AuditLogsPage auditLogs={auditLogs} />}
      {section === 'settings' && <PlatformSettingsPage />}
    </AppShell>
  );
}
