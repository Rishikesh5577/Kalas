import { PageHeader } from '../core/ui';

export function NotificationsPage({
  notifications,
}: {
  notifications: { id: string; text: string; time: string }[];
}) {
  return (
    <>
      <PageHeader title="Kitchen & Service Notifications" subtitle="Live WebSocket readiness alerts." />
      <div className="k-card">
        {notifications.length === 0 ? (
          <div className="k-muted">No new notifications yet. Kitchen updates appear here in real time.</div>
        ) : (
          notifications.map((n) => (
            <div key={n.id} style={{ padding: '8px 0', borderBottom: '1px solid var(--border)' }} className="k-between">
              <strong>{n.text}</strong>
              <span className="k-muted">{new Date(n.time).toLocaleTimeString()}</span>
            </div>
          ))
        )}
      </div>
    </>
  );
}
