import { PageHeader, StatCard } from '../core/ui';
import type { SyncStatusDto } from '../core/contracts';

export function IntegrationsSyncPage({ syncStatus }: { syncStatus: SyncStatusDto | null }) {
  return (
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
  );
}
