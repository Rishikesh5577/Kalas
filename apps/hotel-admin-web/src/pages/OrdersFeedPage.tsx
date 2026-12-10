import { PageHeader, StatusBadge } from '../core/ui';
import { formatMoneyMinor } from '../core/permissions';
import type { OrderDto } from '../core/contracts';

export function OrdersFeedPage({ orders }: { orders: OrderDto[] }) {
  return (
    <>
      <PageHeader title="Orders Explorer" subtitle="Immutable item snapshots and channel breakdown." />
      <div className="k-table-wrap">
        <table className="k-table">
          <thead><tr><th>Order #</th><th>Type</th><th>Table / Guest</th><th>Items</th><th>Total</th><th>Status</th><th>Created</th></tr></thead>
          <tbody>
            {orders.map((o) => (
              <tr key={o.id}>
                <td className="k-mono"><strong>{o.orderNumber}</strong></td>
                <td>{o.orderType}</td>
                <td>{o.tableNumber ?? o.customerName ?? '-'}</td>
                <td>{o.items.length}</td>
                <td>{formatMoneyMinor(o.totals.totalMinor, o.totals.currency)}</td>
                <td><StatusBadge status={o.status} /></td>
                <td className="k-muted">{new Date(o.createdAt).toLocaleString()}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </>
  );
}
