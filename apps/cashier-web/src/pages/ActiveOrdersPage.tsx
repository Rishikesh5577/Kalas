import { PageHeader, StatusBadge } from '../core/ui';
import type { KalasApiClient } from '../core/api';
import { formatMoneyMinor } from '../core/permissions';
import type { InvoiceDto, OrderDto } from '../core/contracts';
import type { PrintPreviewTarget } from '../PrintReceiptModal';

export function ActiveOrdersPage({
  api,
  activeOrdersList,
  invoices,
  onOpenOrder,
  onOpenSplitPayment,
  onPrintTarget,
  onReload,
  pushToast,
}: {
  api: KalasApiClient;
  activeOrdersList: OrderDto[];
  invoices: InvoiceDto[];
  onOpenOrder: (order: OrderDto) => void;
  onOpenSplitPayment: (invoice: InvoiceDto) => void;
  onPrintTarget: (target: PrintPreviewTarget) => void;
  onReload: () => Promise<void>;
  pushToast: (msg: string, kind?: 'info' | 'success' | 'error') => void;
}) {
  return (
    <div style={{ padding: 20 }}>
      <PageHeader
        title="Active, Hold & Live Branch Orders"
        subtitle="Resume Hold bills, add KOT items, or settle open bills."
      />
      <div className="k-table-wrap">
        <table className="k-table">
          <thead>
            <tr>
              <th>Order #</th>
              <th>Type / Table</th>
              <th>Items</th>
              <th>Total</th>
              <th>Status</th>
              <th>Actions</th>
            </tr>
          </thead>
          <tbody>
            {activeOrdersList.map((o) => {
              const inv = invoices.find((i) => i.orderId === o.id);
              return (
                <tr key={o.id}>
                  <td className="k-mono"><strong>{o.orderNumber}</strong></td>
                  <td>{o.tableNumber ? `Table ${o.tableNumber}` : o.orderType}</td>
                  <td>{o.items.map((i) => `${i.quantity}x ${i.nameSnapshot}`).join(', ')}</td>
                  <td>{formatMoneyMinor(o.totals.totalMinor, o.totals.currency)}</td>
                  <td><StatusBadge status={o.status} /></td>
                  <td>
                    <div className="k-row">
                      <button type="button" className="pp-btn-outline" onClick={() => onOpenOrder(o)}>
                        Open in POS
                      </button>
                      {inv ? (
                        <button type="button" className="pp-btn-red" onClick={() => onOpenSplitPayment(inv)}>
                          Collect / Split
                        </button>
                      ) : (
                        <button type="button" className="pp-btn-dark" onClick={() => onPrintTarget({ kind: 'KOT', order: o })}>
                          KOT Print
                        </button>
                      )}
                      {(o.status === 'HOLD' || o.status === 'DRAFT') && (
                        <button
                          type="button"
                          className="pp-btn-outline"
                          onClick={async () => {
                            await api.delete(`/api/v1/orders/${o.id}/hold`);
                            pushToast(`Discarded Hold order ${o.orderNumber}`, 'info');
                            await onReload();
                          }}
                        >
                          Discard
                        </button>
                      )}
                    </div>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
}
