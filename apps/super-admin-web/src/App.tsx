import React, { useCallback, useEffect, useMemo, useState } from 'react';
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
import {
  AppShell,
  EmptyState,
  LoginView,
  Modal,
  PageHeader,
  StatCard,
  StatusBadge,
  useAuth,
  useToast,
} from './core/ui';
import { formatMoneyMinor, hasPermission, PERMISSIONS } from './core/permissions';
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

const NAV = [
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
  const [section, setSection] = useState('overview');

  const [overview, setOverview] = useState<PlatformOverviewDto | null>(null);
  const [tenants, setTenants] = useState<TenantDto[]>([]);
  const [plans, setPlans] = useState<SubscriptionPlanDto[]>([]);
  const [subscriptions, setSubscriptions] = useState<SubscriptionDto[]>([]);
  const [invoices, setInvoices] = useState<PlatformInvoiceDto[]>([]);
  const [platformUsers, setPlatformUsers] = useState<{ id: string; email: string; fullName: string; role: string; mfaEnabled: boolean; status: string }[]>([]);
  const [flags, setFlags] = useState<FeatureFlagDto[]>([]);
  const [tickets, setTickets] = useState<SupportTicketDto[]>([]);
  const [announcements, setAnnouncements] = useState<AnnouncementDto[]>([]);
  const [auditLogs, setAuditLogs] = useState<AuditLogDto[]>([]);
  const [health, setHealth] = useState<Record<string, unknown> | null>(null);

  // Filters & modals
  const [statusFilter, setStatusFilter] = useState('');
  const [regionFilter, setRegionFilter] = useState('');
  const [createTenantOpen, setCreateTenantOpen] = useState(false);
  const [newTenant, setNewTenant] = useState({
    name: '', slug: '', category: 'RESTAURANT', region: 'IN-SOUTH',
    ownerName: '', ownerEmail: '', planId: '', initialBranchName: '', initialBranchAddress: '',
  });
  const [suspendTarget, setSuspendTarget] = useState<TenantDto | null>(null);
  const [suspendReason, setSuspendReason] = useState('');
  const [selectedTenantDetail, setSelectedTenantDetail] = useState<Record<string, unknown> | null>(null);
  const [createPlanOpen, setCreatePlanOpen] = useState(false);
  const [newPlan, setNewPlan] = useState({
    code: '', name: '', monthlyPriceMinor: 499900, annualPriceMinor: 4999000,
    trialDays: 14, maxBranches: 3, maxUsers: 30, maxDevices: 10, maxStorageMb: 5120,
    entitlements: 'POS_BILLING,KITCHEN_DISPLAY,INVENTORY_RECIPES',
  });
  const [newAnn, setNewAnn] = useState({ title: '', message: '', severity: 'INFO', targetAudience: 'ALL_TENANTS' });
  const [newTicket, setNewTicket] = useState({ tenantId: '', subject: '', description: '', priority: 'MEDIUM' });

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
        api.get<{ id: string; email: string; fullName: string; role: string; mfaEnabled: boolean; status: string }[]>('/api/v1/platform/users'),
      ]);
      setOverview(ov);
      setTenants(ts);
      setPlans(ps);
      setFlags(fl);
      setAnnouncements(an);
      setHealth(hl);
      setPlatformUsers(pu);
      if (!newTenant.planId && ps.length > 0) {
        setNewTenant((prev) => ({ ...prev, planId: ps[0].id }));
      }
      if (!newTicket.tenantId && ts.length > 0) {
        setNewTicket((prev) => ({ ...prev, tenantId: ts[0].id }));
      }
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

  const tenantCategories = useMemo(() => {
    const counts: Record<string, number> = {};
    tenants.forEach((t) => { counts[t.category] = (counts[t.category] ?? 0) + 1; });
    return Object.entries(counts);
  }, [tenants]);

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

  const handleCreateTenant = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await api.post('/api/v1/platform/tenants', { ...newTenant, ownerPassword: 'Password123!' });
      pushToast('Tenant created & owner onboarded', 'success');
      setCreateTenantOpen(false);
      await loadAll();
    } catch (err) {
      pushToast(err instanceof Error ? err.message : 'Failed to create tenant', 'error');
    }
  };

  const handleSuspendTenant = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!suspendTarget) return;
    try {
      await api.post(`/api/v1/platform/tenants/${suspendTarget.id}/suspend`, { reason: suspendReason });
      pushToast(`Suspended ${suspendTarget.name}`, 'success');
      setSuspendTarget(null);
      setSuspendReason('');
      await loadAll();
    } catch (err) {
      pushToast(err instanceof Error ? err.message : 'Suspension failed', 'error');
    }
  };

  const handleReactivate = async (tenant: TenantDto) => {
    try {
      await api.post(`/api/v1/platform/tenants/${tenant.id}/reactivate`, { reason: 'Operator reactivated' });
      pushToast(`Reactivated ${tenant.name}`, 'success');
      await loadAll();
    } catch (err) {
      pushToast(err instanceof Error ? err.message : 'Reactivation failed', 'error');
    }
  };

  const openTenantDetail = async (tenantId: string) => {
    try {
      const detail = await api.get<Record<string, unknown>>(`/api/v1/platform/tenants/${tenantId}`);
      setSelectedTenantDetail(detail);
    } catch (err) {
      pushToast(err instanceof Error ? err.message : 'Unable to load tenant detail', 'error');
    }
  };

  const handleCreatePlan = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await api.post('/api/v1/platform/plans', {
        ...newPlan,
        currency: 'INR',
        active: true,
        entitlements: newPlan.entitlements.split(',').map((s) => s.trim()).filter(Boolean),
      });
      pushToast('Subscription plan created', 'success');
      setCreatePlanOpen(false);
      await loadAll();
    } catch (err) {
      pushToast(err instanceof Error ? err.message : 'Failed to create plan', 'error');
    }
  };

  const toggleFlag = async (flag: FeatureFlagDto, field: 'enabledGlobally' | 'killSwitchActive') => {
    try {
      await api.patch(`/api/v1/platform/feature-flags/${flag.id}?reason=Operator+toggle`, {
        ...flag,
        [field]: !flag[field],
      });
      pushToast(`Updated feature flag ${flag.key}`, 'success');
      await loadAll();
    } catch (err) {
      pushToast(err instanceof Error ? err.message : 'Permission denied', 'error');
    }
  };

  return (
    <AppShell
      brandTitle="Kalas Platform"
      brandSubtitle="Super Admin Console"
      navItems={NAV.map((n) => ({
        ...n,
        badge: n.id === 'support' ? tickets.filter((t) => t.status === 'OPEN').length : undefined,
      }))}
      activeSection={section}
      onSelectSection={setSection}
      showBranchSelector={false}
    >
      {section === 'overview' && overview && (
        <>
          <PageHeader
            title="Platform Overview"
            subtitle="Cross-tenant health, SaaS subscriptions, and support backlog. Estimated MRR and finalized gateway revenue are tracked separately."
            actions={
              <button type="button" className="k-btn k-btn-primary" onClick={() => void loadAll()}>
                Refresh Metrics
              </button>
            }
          />
          <div className="k-grid k-grid-4" style={{ marginBottom: 20 }}>
            <StatCard label="Total Tenants" value={overview.totalTenants} hint={`${overview.activeTenants} active Â· ${overview.trialTenants} trial`} />
            <StatCard label="Suspended Tenants" value={overview.suspendedTenants} tone={overview.suspendedTenants > 0 ? 'danger' : 'neutral'} hint="Operational data preserved" />
            <StatCard label="Estimated MRR" value={formatMoneyMinor(overview.estimatedMrrMinor, overview.currency)} tone="info" hint="Estimated from active plan schedules" />
            <StatCard label="Finalized Revenue" value={formatMoneyMinor(overview.finalizedRevenueMinor, overview.currency)} tone="success" hint="Finalized settled platform invoices" />
            <StatCard label="Active Subscriptions" value={overview.activeSubscriptions} hint={`${overview.renewalsDueSoon} renewals due in 14d`} />
            <StatCard label="Failed Payments" value={overview.failedPaymentsCount} tone={overview.failedPaymentsCount > 0 ? 'danger' : 'neutral'} />
            <StatCard label="Open Support Backlog" value={overview.openSupportTickets} tone={overview.openSupportTickets > 0 ? 'warning' : 'success'} />
            <StatCard label="Service Health" value={overview.serviceHealthStatus} tone="success" />
          </div>

          <div className="k-grid k-grid-2">
            <div className="k-card">
              <h3 className="k-card-title">Recent Tenants</h3>
              <div className="k-table-wrap">
                <table className="k-table">
                  <thead><tr><th>Business</th><th>Plan</th><th>Region</th><th>Status</th></tr></thead>
                  <tbody>
                    {tenants.slice(0, 6).map((t) => (
                      <tr key={t.id}>
                        <td><strong>{t.name}</strong><div className="k-muted">{t.ownerEmail}</div></td>
                        <td>{t.planName}</td>
                        <td>{t.region}</td>
                        <td><StatusBadge status={t.status} /></td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>

            <div className="k-card">
              <h3 className="k-card-title">Latest Governance Audit Trail</h3>
              <div className="k-table-wrap">
                <table className="k-table">
                  <thead><tr><th>Action</th><th>Actor</th><th>Resource</th></tr></thead>
                  <tbody>
                    {auditLogs.slice(0, 6).map((a) => (
                      <tr key={a.id}>
                        <td><strong>{a.action}</strong><div className="k-muted">{a.reason}</div></td>
                        <td>{a.actorEmail}</td>
                        <td className="k-mono">{a.resourceType}</td>
                      </tr>
                    ))}
                    {auditLogs.length === 0 && (
                      <tr><td colSpan={3} className="k-muted">No audit events recorded yet.</td></tr>
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        </>
      )}

      {section === 'tenants' && (
        <>
          <PageHeader
            title="Tenants & Businesses"
            subtitle="Onboard hospitality accounts, inspect branch footprints, and suspend/reactivate with mandatory audit reasons."
            actions={
              hasPermission(user.permissions, PERMISSIONS.PLATFORM_TENANTS_CREATE) && (
                <button type="button" className="k-btn k-btn-primary" onClick={() => setCreateTenantOpen(true)}>
                  + Create Tenant
                </button>
              )
            }
          />
          <div className="k-card" style={{ marginBottom: 16 }}>
            <div className="k-row">
              <select className="k-select" style={{ width: 180 }} value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)}>
                <option value="">All Statuses</option>
                <option value="ACTIVE">ACTIVE</option>
                <option value="TRIAL">TRIAL</option>
                <option value="SUSPENDED">SUSPENDED</option>
              </select>
              <select className="k-select" style={{ width: 180 }} value={regionFilter} onChange={(e) => setRegionFilter(e.target.value)}>
                <option value="">All Regions</option>
                <option value="IN-SOUTH">IN-SOUTH</option>
                <option value="IN-NORTH">IN-NORTH</option>
                <option value="IN-WEST">IN-WEST</option>
              </select>
            </div>
          </div>

          <div className="k-table-wrap">
            <table className="k-table">
              <thead>
                <tr><th>Tenant</th><th>Category</th><th>Region</th><th>Plan</th><th>Branches / Devices</th><th>Status</th><th>Actions</th></tr>
              </thead>
              <tbody>
                {tenants.map((t) => (
                  <tr key={t.id}>
                    <td>
                      <strong>{t.name}</strong>
                      <div className="k-muted">{t.ownerName} Â· {t.ownerEmail}</div>
                    </td>
                    <td>{t.category}</td>
                    <td>{t.region}</td>
                    <td>{t.planName}</td>
                    <td>{t.branchCount} / {t.deviceCount}</td>
                    <td><StatusBadge status={t.status} /></td>
                    <td>
                      <div className="k-row">
                        <button type="button" className="k-btn k-btn-sm" onClick={() => void openTenantDetail(t.id)}>Inspect</button>
                        {hasPermission(user.permissions, PERMISSIONS.PLATFORM_TENANTS_SUSPEND) && (
                          t.status === 'SUSPENDED' ? (
                            <button type="button" className="k-btn k-btn-sm k-btn-success" onClick={() => void handleReactivate(t)}>Reactivate</button>
                          ) : (
                            <button type="button" className="k-btn k-btn-sm k-btn-danger" onClick={() => setSuspendTarget(t)}>Suspend</button>
                          )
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

      {section === 'plans' && (
        <>
          <PageHeader
            title="Plans & Subscriptions"
            subtitle="Entitlements and capacity limits are enforced server-side."
            actions={
              hasPermission(user.permissions, PERMISSIONS.PLATFORM_PLANS_MANAGE) && (
                <button type="button" className="k-btn k-btn-primary" onClick={() => setCreatePlanOpen(true)}>
                  + Create Plan
                </button>
              )
            }
          />
          <div className="k-grid k-grid-3" style={{ marginBottom: 20 }}>
            {plans.map((p) => (
              <div key={p.id} className="k-card">
                <div className="k-between">
                  <strong>{p.name}</strong>
                  <StatusBadge status={p.active ? 'ACTIVE' : 'DEACTIVATED'} />
                </div>
                <div style={{ fontSize: 22, fontWeight: 700, margin: '8px 0' }}>
                  {formatMoneyMinor(p.monthlyPriceMinor, p.currency)}<span className="k-muted"> /mo</span>
                </div>
                <div className="k-muted">Limits: {p.maxBranches} branches Â· {p.maxUsers} users Â· {p.maxDevices} devices</div>
                <div className="k-row" style={{ marginTop: 10 }}>
                  {p.entitlements.map((e) => <span key={e} className="k-badge k-badge-info">{e}</span>)}
                </div>
              </div>
            ))}
          </div>
          <div className="k-table-wrap">
            <table className="k-table">
              <thead><tr><th>Tenant</th><th>Plan</th><th>Interval</th><th>Amount</th><th>Status</th><th>Period End</th></tr></thead>
              <tbody>
                {subscriptions.map((s) => (
                  <tr key={s.id}>
                    <td><strong>{s.tenantName}</strong></td>
                    <td>{s.planName}</td>
                    <td>{s.billingInterval}</td>
                    <td>{formatMoneyMinor(s.amountMinor, s.currency)}</td>
                    <td><StatusBadge status={s.status} /></td>
                    <td className="k-muted">{new Date(s.currentPeriodEnd).toLocaleDateString()}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </>
      )}

      {section === 'invoices' && (
        <>
          <PageHeader title="Platform Payments & Invoices" subtitle="Gateway references and settled platform billing records." />
          <div className="k-table-wrap">
            <table className="k-table">
              <thead><tr><th>Invoice #</th><th>Tenant</th><th>Amount</th><th>Gateway Ref</th><th>Status</th><th>Issued</th></tr></thead>
              <tbody>
                {invoices.map((inv) => (
                  <tr key={inv.id}>
                    <td className="k-mono">{inv.invoiceNumber}</td>
                    <td>{inv.tenantName}</td>
                    <td>{formatMoneyMinor(inv.amountMinor, inv.currency)}</td>
                    <td className="k-mono">{inv.gatewayReference ?? '-'}</td>
                    <td><StatusBadge status={inv.status} /></td>
                    <td className="k-muted">{new Date(inv.issuedAt).toLocaleDateString()}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </>
      )}

      {section === 'users' && (
        <>
          <PageHeader title="Platform Users" subtitle="Least-privilege platform roles (Owner, Operations, Support, Finance)." />
          <div className="k-table-wrap">
            <table className="k-table">
              <thead><tr><th>Name</th><th>Email</th><th>Role</th><th>MFA</th><th>Status</th></tr></thead>
              <tbody>
                {platformUsers.map((pu) => (
                  <tr key={pu.id}>
                    <td><strong>{pu.fullName}</strong></td>
                    <td>{pu.email}</td>
                    <td><span className="k-badge k-badge-info">{pu.role}</span></td>
                    <td><StatusBadge status={pu.mfaEnabled ? 'ACTIVE' : 'PENDING'} /></td>
                    <td><StatusBadge status={pu.status} /></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </>
      )}

      {section === 'flags' && (
        <>
          <PageHeader title="Feature Flags & Kill Switches" subtitle="Every rollout and emergency kill-switch change is recorded in audit logs." />
          <div className="k-table-wrap">
            <table className="k-table">
              <thead><tr><th>Flag Key</th><th>Plans</th><th>Rollout</th><th>Global</th><th>Kill Switch</th><th>Updated By</th></tr></thead>
              <tbody>
                {flags.map((f) => (
                  <tr key={f.id}>
                    <td><strong>{f.name}</strong><div className="k-mono k-muted">{f.key}</div></td>
                    <td>{f.enabledPlans.join(', ')}</td>
                    <td>{f.rolloutPercent}%</td>
                    <td>
                      <button type="button" className={`k-btn k-btn-sm ${f.enabledGlobally ? 'k-btn-success' : ''}`} onClick={() => void toggleFlag(f, 'enabledGlobally')}>
                        {f.enabledGlobally ? 'Enabled' : 'Disabled'}
                      </button>
                    </td>
                    <td>
                      <button type="button" className={`k-btn k-btn-sm ${f.killSwitchActive ? 'k-btn-danger' : ''}`} onClick={() => void toggleFlag(f, 'killSwitchActive')}>
                        {f.killSwitchActive ? 'KILLED' : 'Off'}
                      </button>
                    </td>
                    <td className="k-muted">{f.updatedBy}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </>
      )}

      {section === 'support' && (
        <>
          <PageHeader title="Support Tickets" subtitle="Consent-based tenant support access requires explicit authorization and expiry." />
          <div className="k-grid k-grid-2" style={{ marginBottom: 16 }}>
            <form
              className="k-card"
              onSubmit={async (e) => {
                e.preventDefault();
                await api.post('/api/v1/platform/support-tickets', newTicket);
                pushToast('Support ticket created', 'success');
                setNewTicket({ ...newTicket, subject: '', description: '' });
                await loadAll();
              }}
            >
              <h3 className="k-card-title">Create Support Ticket</h3>
              <div className="k-field">
                <label className="k-label">Tenant</label>
                <select className="k-select" value={newTicket.tenantId} onChange={(e) => setNewTicket({ ...newTicket, tenantId: e.target.value })}>
                  {tenants.map((t) => <option key={t.id} value={t.id}>{t.name}</option>)}
                </select>
              </div>
              <div className="k-field">
                <label className="k-label">Subject</label>
                <input className="k-input" required value={newTicket.subject} onChange={(e) => setNewTicket({ ...newTicket, subject: e.target.value })} />
              </div>
              <div className="k-field">
                <label className="k-label">Description</label>
                <textarea className="k-textarea" rows={2} value={newTicket.description} onChange={(e) => setNewTicket({ ...newTicket, description: e.target.value })} />
              </div>
              <button type="submit" className="k-btn k-btn-primary">Create Ticket</button>
            </form>
            <div className="k-card">
              <h3 className="k-card-title">Active Queue</h3>
              <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
                {tickets.map((tk) => (
                  <div key={tk.id} style={{ padding: 12, border: '1px solid var(--border)', borderRadius: 8 }}>
                    <div className="k-between">
                      <strong>{tk.subject}</strong>
                      <StatusBadge status={tk.status} />
                    </div>
                    <div className="k-muted" style={{ marginTop: 4 }}>{tk.tenantName} Â· Priority {tk.priority} Â· Consent: {tk.supportConsentGranted ? 'Granted (2h)' : 'Not granted'}</div>
                    <div className="k-row" style={{ marginTop: 8 }}>
                      <button
                        type="button"
                        className="k-btn k-btn-sm"
                        onClick={async () => {
                          await api.patch(`/api/v1/platform/support-tickets/${tk.id}`, { status: 'RESOLVED', grantConsent: false });
                          await loadAll();
                        }}
                      >
                        Mark Resolved
                      </button>
                      <button
                        type="button"
                        className="k-btn k-btn-sm"
                        onClick={async () => {
                          await api.patch(`/api/v1/platform/support-tickets/${tk.id}`, { grantConsent: !tk.supportConsentGranted });
                          await loadAll();
                        }}
                      >
                        {tk.supportConsentGranted ? 'Revoke Consent' : 'Log Support Consent'}
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </>
      )}

      {section === 'announcements' && (
        <>
          <PageHeader title="Platform Announcements" subtitle="Broadcast operational, tax, or release notices to tenant admins." />
          <div className="k-grid k-grid-2">
            <form
              className="k-card"
              onSubmit={async (e) => {
                e.preventDefault();
                await api.post('/api/v1/platform/announcements', newAnn);
                pushToast('Announcement published', 'success');
                setNewAnn({ title: '', message: '', severity: 'INFO', targetAudience: 'ALL_TENANTS' });
                await loadAll();
              }}
            >
              <h3 className="k-card-title">Publish Announcement</h3>
              <div className="k-field"><label className="k-label">Title</label><input className="k-input" required value={newAnn.title} onChange={(e) => setNewAnn({ ...newAnn, title: e.target.value })} /></div>
              <div className="k-field"><label className="k-label">Message</label><textarea className="k-textarea" required rows={3} value={newAnn.message} onChange={(e) => setNewAnn({ ...newAnn, message: e.target.value })} /></div>
              <div className="k-field">
                <label className="k-label">Severity</label>
                <select className="k-select" value={newAnn.severity} onChange={(e) => setNewAnn({ ...newAnn, severity: e.target.value })}>
                  <option value="INFO">INFO</option>
                  <option value="WARNING">WARNING</option>
                  <option value="CRITICAL">CRITICAL</option>
                </select>
              </div>
              <button type="submit" className="k-btn k-btn-primary">Publish</button>
            </form>
            <div className="k-card">
              <h3 className="k-card-title">Published Notices</h3>
              {announcements.map((a) => (
                <div key={a.id} style={{ padding: '10px 0', borderBottom: '1px solid var(--border)' }}>
                  <div className="k-between"><strong>{a.title}</strong><StatusBadge status={a.severity} /></div>
                  <p className="k-muted" style={{ margin: '6px 0 0' }}>{a.message}</p>
                </div>
              ))}
            </div>
          </div>
        </>
      )}

      {section === 'analytics' && (
        <>
          <PageHeader title="Platform Analytics" subtitle="Tenant distribution and subscription posture." />
          <div className="k-grid k-grid-3">
            {tenantCategories.map(([cat, count]) => (
              <StatCard key={cat} label={cat} value={count} hint="Registered tenant accounts" />
            ))}
          </div>
        </>
      )}

      {section === 'health' && (
        <>
          <PageHeader title="System Health & Sync Lag" subtitle="Real-time API availability, database connectivity, and outbox telemetry." />
          {health ? (
            <div className="k-grid k-grid-4">
              <StatCard label="API Status" value={String(health.status)} tone="success" />
              <StatCard label="Availability" value={`${String(health.apiAvailabilityPercent)}%`} tone="info" />
              <StatCard label="Database" value={String(health.databaseStatus)} tone="success" />
              <StatCard label="Pending Outbox" value={Number(health.pendingOutboxEvents ?? 0)} />
              <StatCard label="Failed Outbox" value={Number(health.failedOutboxEvents ?? 0)} tone={Number(health.failedOutboxEvents ?? 0) > 0 ? 'danger' : 'success'} />
              <StatCard label="Sync Cursors" value={Number(health.activeSyncCursors ?? 0)} />
              <StatCard label="Error Rate" value={`${String(health.errorRatePercent)}%`} />
            </div>
          ) : (
            <EmptyState title="Health metrics unavailable" />
          )}
        </>
      )}

      {section === 'audit' && (
        <>
          <PageHeader title="Platform Audit Logs" subtitle="Immutable trail of tenant lifecycle, plans, feature flags, and support consent events." />
          <div className="k-table-wrap">
            <table className="k-table">
              <thead><tr><th>Time</th><th>Action</th><th>Actor</th><th>Resource</th><th>Reason</th></tr></thead>
              <tbody>
                {auditLogs.map((log) => (
                  <tr key={log.id}>
                    <td className="k-muted">{new Date(log.createdAt).toLocaleString()}</td>
                    <td><strong>{log.action}</strong></td>
                    <td>{log.actorEmail} ({log.actorRole})</td>
                    <td className="k-mono">{log.resourceType}:{log.resourceId.slice(0, 8)}</td>
                    <td>{log.reason ?? '-'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </>
      )}

      {section === 'settings' && (
        <>
          <PageHeader title="Platform Settings" subtitle="Security, data retention, and isolation guarantees." />
          <div className="k-card">
            <h3 className="k-card-title">Active Platform Policies</h3>
            <ul style={{ margin: 0, paddingLeft: 18, lineHeight: 1.8 }}>
              <li>Super Admin cannot access tenant POS orders without explicit consent-logged support access.</li>
              <li>Suspending a tenant preserves all local and cloud operational records.</li>
              <li>Refresh token rotation enabled (14-day sliding revocation).</li>
              <li>OpenAPI 3 schema published at <span className="k-mono">/swagger-ui.html</span>.</li>
            </ul>
          </div>
        </>
      )}

      <Modal open={createTenantOpen} title="Onboard New Tenant" onClose={() => setCreateTenantOpen(false)}>
        <form onSubmit={handleCreateTenant}>
          <div className="k-field"><label className="k-label">Business Name</label><input className="k-input" required value={newTenant.name} onChange={(e) => setNewTenant({ ...newTenant, name: e.target.value })} /></div>
          <div className="k-field"><label className="k-label">Slug</label><input className="k-input" required value={newTenant.slug} onChange={(e) => setNewTenant({ ...newTenant, slug: e.target.value })} placeholder="spice-garden" /></div>
          <div className="k-grid k-grid-2">
            <div className="k-field"><label className="k-label">Category</label><input className="k-input" value={newTenant.category} onChange={(e) => setNewTenant({ ...newTenant, category: e.target.value })} /></div>
            <div className="k-field"><label className="k-label">Region</label><input className="k-input" value={newTenant.region} onChange={(e) => setNewTenant({ ...newTenant, region: e.target.value })} /></div>
          </div>
          <div className="k-field"><label className="k-label">Owner Name</label><input className="k-input" required value={newTenant.ownerName} onChange={(e) => setNewTenant({ ...newTenant, ownerName: e.target.value })} /></div>
          <div className="k-field"><label className="k-label">Owner Email</label><input className="k-input" type="email" required value={newTenant.ownerEmail} onChange={(e) => setNewTenant({ ...newTenant, ownerEmail: e.target.value })} /></div>
          <div className="k-field">
            <label className="k-label">Subscription Plan</label>
            <select className="k-select" value={newTenant.planId} onChange={(e) => setNewTenant({ ...newTenant, planId: e.target.value })}>
              {plans.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
            </select>
          </div>
          <div className="k-field"><label className="k-label">Initial Branch Name</label><input className="k-input" value={newTenant.initialBranchName} onChange={(e) => setNewTenant({ ...newTenant, initialBranchName: e.target.value })} /></div>
          <button type="submit" className="k-btn k-btn-primary">Create Tenant</button>
        </form>
      </Modal>

      <Modal open={Boolean(suspendTarget)} title={`Suspend ${suspendTarget?.name ?? ''}`} onClose={() => setSuspendTarget(null)}>
        <form onSubmit={handleSuspendTenant}>
          <div className="k-banner k-banner-warning">Operational records will NOT be deleted; authorized cloud operations will be blocked.</div>
          <div className="k-field">
            <label className="k-label">Mandatory Suspension Reason</label>
            <textarea className="k-textarea" required rows={3} value={suspendReason} onChange={(e) => setSuspendReason(e.target.value)} />
          </div>
          <button type="submit" className="k-btn k-btn-danger">Confirm Suspend</button>
        </form>
      </Modal>

      <Modal open={Boolean(selectedTenantDetail)} title="Tenant Profile Inspection" onClose={() => setSelectedTenantDetail(null)}>
        {selectedTenantDetail && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
            <div><strong>{String(selectedTenantDetail.name)}</strong> (<span className="k-mono">{String(selectedTenantDetail.slug)}</span>)</div>
            <div className="k-muted">Owner: {String(selectedTenantDetail.ownerName)} ({String(selectedTenantDetail.ownerEmail)})</div>
            <div><strong>Branches ({Array.isArray(selectedTenantDetail.branches) ? selectedTenantDetail.branches.length : 0}):</strong></div>
            <ul style={{ margin: 0, paddingLeft: 18 }}>
              {Array.isArray(selectedTenantDetail.branches) && selectedTenantDetail.branches.map((b: { id: string; name: string; code: string; status: string }) => (
                <li key={b.id}>{b.name} ({b.code}) â€” {b.status}</li>
              ))}
            </ul>
          </div>
        )}
      </Modal>

      <Modal open={createPlanOpen} title="Create Subscription Plan" onClose={() => setCreatePlanOpen(false)}>
        <form onSubmit={handleCreatePlan}>
          <div className="k-field"><label className="k-label">Code</label><input className="k-input" required value={newPlan.code} onChange={(e) => setNewPlan({ ...newPlan, code: e.target.value })} /></div>
          <div className="k-field"><label className="k-label">Name</label><input className="k-input" required value={newPlan.name} onChange={(e) => setNewPlan({ ...newPlan, name: e.target.value })} /></div>
          <div className="k-grid k-grid-2">
            <div className="k-field"><label className="k-label">Monthly Price (paise/minor)</label><input className="k-input" type="number" value={newPlan.monthlyPriceMinor} onChange={(e) => setNewPlan({ ...newPlan, monthlyPriceMinor: Number(e.target.value) })} /></div>
            <div className="k-field"><label className="k-label">Max Branches</label><input className="k-input" type="number" value={newPlan.maxBranches} onChange={(e) => setNewPlan({ ...newPlan, maxBranches: Number(e.target.value) })} /></div>
          </div>
          <div className="k-field"><label className="k-label">Entitlements (comma-separated)</label><input className="k-input" value={newPlan.entitlements} onChange={(e) => setNewPlan({ ...newPlan, entitlements: e.target.value })} /></div>
          <button type="submit" className="k-btn k-btn-primary">Save Plan</button>
        </form>
      </Modal>
    </AppShell>
  );
}

