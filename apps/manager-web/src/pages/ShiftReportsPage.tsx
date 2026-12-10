import { PageHeader, StatusBadge } from '../core/ui';
import { formatMoneyMinor } from '../core/permissions';
import type { CashShiftDto } from '../core/contracts';

export function ShiftReportsPage({ shifts }: { shifts: CashShiftDto[] }) {
  return (
    <>
      <PageHeader title="Cash Shift Reconciliation Reports" subtitle="Closed shifts cannot be silently altered after finalization." />
      <div className="k-table-wrap">
        <table className="k-table">
          <thead><tr><th>Cashier</th><th>Opening Float</th><th>Cash Sales</th><th>Expected</th><th>Counted</th><th>Variance</th><th>Status</th></tr></thead>
          <tbody>
            {shifts.map((sh) => (
              <tr key={sh.id}>
                <td><strong>{sh.cashierName}</strong></td>
                <td>{formatMoneyMinor(sh.openingFloatMinor, sh.currency)}</td>
                <td>{formatMoneyMinor(sh.cashSalesMinor, sh.currency)}</td>
                <td>{formatMoneyMinor(sh.expectedCashMinor, sh.currency)}</td>
                <td>{sh.countedCashMinor !== undefined ? formatMoneyMinor(sh.countedCashMinor, sh.currency) : '-'}</td>
                <td>{sh.varianceMinor !== undefined ? formatMoneyMinor(sh.varianceMinor, sh.currency) : '-'}</td>
                <td><StatusBadge status={sh.status} /></td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </>
  );
}
