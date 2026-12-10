import { PageHeader, StatusBadge } from '../core/ui';
import type { KalasApiClient } from '../core/api';
import type { StaffMemberDto } from '../core/contracts';

export function StaffShiftsPage({
  api,
  staff,
  onReload,
  pushToast,
}: {
  api: KalasApiClient;
  staff: StaffMemberDto[];
  onReload: () => Promise<void>;
  pushToast: (msg: string, kind?: 'info' | 'success' | 'error') => void;
}) {
  return (
    <>
      <PageHeader title="Staff Attendance & Shifts" subtitle="Manage branch shift availability." />
      <div className="k-table-wrap">
        <table className="k-table">
          <thead><tr><th>Staff Member</th><th>Role</th><th>On Duty</th><th>Status</th><th>Shift Control</th></tr></thead>
          <tbody>
            {staff.map((s) => (
              <tr key={s.id}>
                <td><strong>{s.fullName}</strong><div className="k-muted">{s.email}</div></td>
                <td>{s.role}</td>
                <td><StatusBadge status={s.onDuty ? 'OPEN' : 'CLOSED'} /></td>
                <td><StatusBadge status={s.status} /></td>
                <td>
                  {s.role !== 'HOTEL_ADMIN' && (
                    <button
                      type="button"
                      className="k-btn k-btn-sm"
                      onClick={async () => {
                        try {
                          await api.patch(`/api/v1/staff/${s.id}/duty`, { onDuty: !s.onDuty });
                          pushToast(`${s.fullName} marked ${!s.onDuty ? 'On Duty' : 'Off Duty'}`, 'success');
                          await onReload();
                        } catch (err) {
                          pushToast(err instanceof Error ? err.message : 'Unable to update duty status', 'error');
                        }
                      }}
                    >
                      {s.onDuty ? 'Mark Off Duty' : 'Mark On Duty'}
                    </button>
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
