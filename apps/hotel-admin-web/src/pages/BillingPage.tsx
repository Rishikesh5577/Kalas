import { PageHeader, StatusBadge } from '../core/ui';
import { formatMoneyMinor } from '../core/permissions';
import type { InvoiceDto, PaymentDto } from '../core/contracts';

export function BillingPage({
  invoices,
  payments,
}: {
  invoices: InvoiceDto[];
  payments: PaymentDto[];
}) {
  return (
    <>
      <PageHeader title="POS, Invoices & Approvals" subtitle="Immutable bills, captured payments, and threshold approval queue." />
      <div className="k-grid k-grid-2">
        <div className="k-card">
          <h3 className="k-card-title">Issued Invoices ({invoices.length})</h3>
          <div className="k-table-wrap">
            <table className="k-table">
              <thead><tr><th>Invoice</th><th>Order</th><th>Total</th><th>Reprints</th><th>Status</th></tr></thead>
              <tbody>
                {invoices.map((i) => (
                  <tr key={i.id}>
                    <td className="k-mono">{i.invoiceNumber}</td>
                    <td className="k-mono">{i.orderNumber}</td>
                    <td>{formatMoneyMinor(i.totalMinor, i.currency)}</td>
                    <td>{i.reprintCount}</td>
                    <td><StatusBadge status={i.status} /></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
        <div className="k-card">
          <h3 className="k-card-title">Payments Ledger ({payments.length})</h3>
          <div className="k-table-wrap">
            <table className="k-table">
              <thead><tr><th>Ref</th><th>Method</th><th>Amount</th><th>Status</th></tr></thead>
              <tbody>
                {payments.map((p) => (
                  <tr key={p.id}>
                    <td className="k-mono">{p.providerReference}</td>
                    <td>{p.method}</td>
                    <td>{formatMoneyMinor(p.amountMinor, p.currency)}</td>
                    <td><StatusBadge status={p.status} /></td>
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
