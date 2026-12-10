import { PageHeader, StatCard, StatusBadge } from '../core/ui';
import type { ApprovalRequestDto, FeedbackDto, IngredientDto } from '../core/contracts';

export function DashboardPage({
  dashboard,
  approvals,
  ingredients,
  feedbacks,
}: {
  dashboard: Record<string, unknown> | null;
  approvals: ApprovalRequestDto[];
  ingredients: IngredientDto[];
  feedbacks: FeedbackDto[];
}) {
  if (!dashboard) return null;

  return (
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
  );
}
