import { PageHeader, StatusBadge } from '../core/ui';
import type { KalasApiClient } from '../core/api';
import { formatMoneyMinor } from '../core/permissions';
import type { ApprovalRequestDto } from '../core/contracts';

export function ApprovalsPage({
  api,
  approvals,
  onReload,
  pushToast,
}: {
  api: KalasApiClient;
  approvals: ApprovalRequestDto[];
  onReload: () => Promise<void>;
  pushToast: (msg: string, kind?: 'info' | 'success' | 'error') => void;
}) {
  return (
    <>
      <PageHeader title="Discounts, Voids & Refund Approvals" subtitle="Server rejects approvals exceeding owner-configured manager thresholds." />
      <div className="k-table-wrap">
        <table className="k-table">
          <thead><tr><th>Type</th><th>Target</th><th>Amount</th><th>Reason</th><th>Requested By</th><th>Status</th><th>Decision</th></tr></thead>
          <tbody>
            {approvals.map((ap) => (
              <tr key={ap.id}>
                <td><span className="k-badge k-badge-info">{ap.type}</span></td>
                <td>{ap.targetLabel}</td>
                <td>{formatMoneyMinor(ap.amountMinor)}</td>
                <td>{ap.reason}</td>
                <td>{ap.requestedByName}</td>
                <td><StatusBadge status={ap.status} /></td>
                <td>
                  {ap.status === 'PENDING' && (
                    <div className="k-row">
                      <button type="button" className="k-btn k-btn-sm k-btn-success" onClick={async () => {
                        try {
                          await api.post(`/api/v1/approvals/${ap.id}/decision`, { approve: true, note: 'Approved by Manager' });
                          pushToast('Approved', 'success');
                          await onReload();
                        } catch (err) {
                          pushToast(err instanceof Error ? err.message : 'Threshold exceeded', 'error');
                        }
                      }}>Approve</button>
                      <button type="button" className="k-btn k-btn-sm k-btn-danger" onClick={async () => {
                        await api.post(`/api/v1/approvals/${ap.id}/decision`, { approve: false, note: 'Rejected by Manager' });
                        await onReload();
                      }}>Reject</button>
                    </div>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </>
  );
}
