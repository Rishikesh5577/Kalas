import { PageHeader } from '../core/ui';
import type { AuditLogDto } from '../core/contracts';

export function AuditLogsPage({ auditLogs }: { auditLogs: AuditLogDto[] }) {
  return (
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
  );
}
