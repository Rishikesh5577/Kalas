import { PageHeader, StatusBadge } from '../core/ui';
import type { KalasApiClient } from '../core/api';
import { formatMoneyMinor } from '../core/permissions';
import type { OrderDto } from '../core/contracts';

export function LiveOrdersPage({
  api,
  orders,
  onReload,
}: {
  api: KalasApiClient;
  orders: OrderDto[];
  onReload: () => Promise<void>;
}) {
  return (
    <>
      <PageHeader title="Live Branch Orders" subtitle="Monitor service progression and handle overrides." />
      <div className="k-table-wrap">
        <table className="k-table">
          <thead><tr><th>Order #</th><th>Table / Type</th><th>Items</th><th>Total</th><th>Status</th><th>Action</th></tr></thead>
          <tbody>
            {orders.map((o) => (
              <tr key={o.id}>
                <td className="k-mono"><strong>{o.orderNumber}</strong></td>
                <td>{o.tableNumber ? `Table ${o.tableNumber}` : o.orderType}</td>
                <td>{o.items.map((i) => `${i.quantity}x ${i.nameSnapshot}`).join(', ')}</td>
                <td>{formatMoneyMinor(o.totals.totalMinor, o.totals.currency)}</td>
                <td><StatusBadge status={o.status} /></td>
                <td>
                  <div className="k-row">
                    {o.status === 'READY' && (
                      <button type="button" className="k-btn k-btn-sm k-btn-success" onClick={async () => {
                        await api.patch(`/api/v1/orders/${o.id}/status`, { status: 'SERVED', reason: 'Manager marked served' });
                        await onReload();
                      }}>Mark Served</button>
                    )}
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </>
  );
}
