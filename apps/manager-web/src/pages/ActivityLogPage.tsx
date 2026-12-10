import { PageHeader } from '../core/ui';
import type { AuditLogDto } from '../core/contracts';

export function ActivityLogPage({ audits }: { audits: AuditLogDto[] }) {
  return (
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
  );
}
