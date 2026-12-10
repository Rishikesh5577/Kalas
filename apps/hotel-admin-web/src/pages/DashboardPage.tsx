import { PageHeader, StatCard, StatusBadge } from '../core/ui';
import type { KalasApiClient } from '../core/api';
import { formatMoneyMinor } from '../core/permissions';
import type { ApprovalRequestDto, BranchDto, IngredientDto } from '../core/contracts';

export function DashboardPage({
  api,
  dashboard,
  branchScopeAll,
  approvals,
  branches,
  ingredients,
  onReload,
  pushToast,
}: {
  api: KalasApiClient;
  dashboard: Record<string, unknown> | null;
  branchScopeAll: boolean;
  approvals: ApprovalRequestDto[];
  branches: BranchDto[];
  ingredients: IngredientDto[];
  onReload: () => Promise<void>;
  pushToast: (msg: string, kind?: 'info' | 'success' | 'error') => void;
}) {
  if (!dashboard) return null;

  return (
    <>
      <PageHeader
        title="Business Dashboard"
        subtitle={branchScopeAll ? 'Consolidated view across all authorized branches' : 'Branch-scoped operational & financial overview'}
        actions={<button type="button" className="k-btn k-btn-primary" onClick={() => void onReload()}>Refresh</button>}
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
  );
}
