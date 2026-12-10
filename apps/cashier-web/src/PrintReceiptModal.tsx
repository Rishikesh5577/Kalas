import { Download, Printer } from 'lucide-react';
import type { InvoiceDto, OrderDto } from './core/contracts';
import { formatMoneyMinor } from './core/permissions';
import { Modal } from './core/ui';

export type PrintPreviewTarget =
  | { kind: 'INVOICE'; invoice: InvoiceDto; triggerReprint?: () => Promise<void> }
  | { kind: 'KOT'; order: OrderDto };

export function PrintReceiptModal({
  target,
  branchName,
  onClose,
}: {
  target: PrintPreviewTarget | null;
  branchName: string;
  onClose: () => void;
}) {
  if (!target) return null;

  const downloadEBill = (inv: InvoiceDto) => {
    const lines = [
      `${branchName.toUpperCase()} — ELECTRONIC BILL`,
      `Bill No: ${inv.invoiceNumber}`,
      `Order No: ${inv.orderNumber}${inv.tableNumber ? ` | Table: ${inv.tableNumber}` : ''}`,
      `Date: ${new Date(inv.issuedAt).toLocaleString()}`,
      `Customer: ${inv.customerName || 'Walk-in Guest'}`,
      '----------------------------------------',
      ...inv.items.map(
        (it) =>
          `${it.quantity} x ${it.nameSnapshot}${it.variantName ? ` (${it.variantName})` : ''} = ${formatMoneyMinor((it.unitPriceMinor + it.modifierTotalMinor) * it.quantity)}`
      ),
      '----------------------------------------',
      `Subtotal: ${formatMoneyMinor(inv.subtotalMinor)}`,
      `Discount: -${formatMoneyMinor(inv.discountMinor)}`,
      `Service:  ${formatMoneyMinor(inv.serviceChargeMinor)}`,
      `Tax/GST:  ${formatMoneyMinor(inv.taxMinor)}`,
      `TOTAL:    ${formatMoneyMinor(inv.totalMinor)}`,
      `PAID:     ${formatMoneyMinor(inv.paidMinor)}`,
      `STATUS:   ${inv.status}`,
    ];
    const blob = new Blob([lines.join('\n')], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${inv.invoiceNumber}-eBill.txt`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <Modal
      open={Boolean(target)}
      title={target.kind === 'KOT' ? 'Kitchen Order Ticket (KOT)' : 'Tax Invoice / Thermal Receipt'}
      onClose={onClose}
    >
      <div
        className="k-mono"
        style={{
          maxWidth: 340,
          margin: '0 auto 14px',
          padding: 16,
          border: '1px dashed #9ca3af',
          borderRadius: 4,
          background: '#ffffff',
          color: '#111827',
        }}
      >
        {target.kind === 'INVOICE' ? (
          <>
            <div style={{ textAlign: 'center', borderBottom: '1px dashed #9ca3af', paddingBottom: 8 }}>
              <div style={{ fontWeight: 800, fontSize: 14 }}>{branchName}</div>
              <div style={{ fontSize: 12 }}>Bill No: {target.invoice.invoiceNumber}</div>
              <div style={{ fontSize: 11, color: '#4b5563' }}>
                Order {target.invoice.orderNumber} · {target.invoice.tableNumber ? `Table ${target.invoice.tableNumber}` : target.invoice.orderType}
              </div>
              {target.invoice.reprintCount > 0 && (
                <div style={{ color: '#dc2626', fontWeight: 700, marginTop: 4 }}>
                  *** DUPLICATE / REPRINT #{target.invoice.reprintCount} ***
                </div>
              )}
            </div>
            <div style={{ padding: '10px 0', borderBottom: '1px dashed #9ca3af' }}>
              {target.invoice.items.map((it) => (
                <div key={it.lineId} className="k-between" style={{ marginBottom: 4 }}>
                  <span>
                    {it.quantity}x {it.nameSnapshot}
                    {it.variantName ? ` (${it.variantName})` : ''}
                  </span>
                  <span>{formatMoneyMinor((it.unitPriceMinor + it.modifierTotalMinor) * it.quantity)}</span>
                </div>
              ))}
            </div>
            <div style={{ paddingTop: 8, fontSize: 12 }}>
              <div className="k-between"><span>Subtotal</span><span>{formatMoneyMinor(target.invoice.subtotalMinor)}</span></div>
              {target.invoice.discountMinor > 0 && (
                <div className="k-between"><span>Discount</span><span>-{formatMoneyMinor(target.invoice.discountMinor)}</span></div>
              )}
              {target.invoice.serviceChargeMinor > 0 && (
                <div className="k-between"><span>Service Charge</span><span>{formatMoneyMinor(target.invoice.serviceChargeMinor)}</span></div>
              )}
              <div className="k-between"><span>Tax / GST</span><span>{formatMoneyMinor(target.invoice.taxMinor)}</span></div>
              <div className="k-between" style={{ fontSize: 14, fontWeight: 800, marginTop: 6, borderTop: '1px solid #d1d5db', paddingTop: 6 }}>
                <span>GRAND TOTAL</span><span>{formatMoneyMinor(target.invoice.totalMinor)}</span>
              </div>
              <div className="k-between"><span>Paid</span><span>{formatMoneyMinor(target.invoice.paidMinor)}</span></div>
              <div className="k-between"><span>Balance</span><span>{formatMoneyMinor(Math.max(0, target.invoice.totalMinor - target.invoice.paidMinor))}</span></div>
            </div>
          </>
        ) : (
          <>
            <div style={{ textAlign: 'center', borderBottom: '1px dashed #9ca3af', paddingBottom: 8 }}>
              <div style={{ fontWeight: 800, fontSize: 15 }}>KITCHEN ORDER TICKET</div>
              <div>Order: {target.order.orderNumber} (Rev #{target.order.revision})</div>
              <div style={{ fontSize: 12 }}>
                {target.order.tableNumber ? `Table: ${target.order.tableNumber}` : target.order.orderType}
                {target.order.paxCount ? ` · Pax: ${target.order.paxCount}` : ''}
              </div>
            </div>
            <div style={{ padding: '10px 0' }}>
              {target.order.items.map((it) => (
                <div key={it.lineId} style={{ padding: '5px 0', borderBottom: '1px dotted #e5e7eb' }}>
                  <div className="k-between" style={{ fontWeight: 700 }}>
                    <span>{it.quantity} x {it.nameSnapshot}{it.variantName ? ` (${it.variantName})` : ''}</span>
                    <span>{it.station}</span>
                  </div>
                  {it.modifiers && it.modifiers.length > 0 && (
                    <div style={{ fontSize: 11, color: '#374151' }}>
                      + {it.modifiers.map((m) => m.name).join(', ')}
                    </div>
                  )}
                  {it.notes && <div style={{ fontSize: 11, color: '#b45309' }}>Note: {it.notes}</div>}
                </div>
              ))}
              {target.order.orderNote && (
                <div style={{ marginTop: 8, fontSize: 12, fontWeight: 700 }}>
                  Order Note: {target.order.orderNote}
                </div>
              )}
            </div>
          </>
        )}
      </div>

      <div className="k-row no-print" style={{ justifyContent: 'flex-end' }}>
        {target.kind === 'INVOICE' && (
          <button type="button" className="pp-btn-outline" onClick={() => downloadEBill(target.invoice)}>
            <Download size={14} /> Download eBill
          </button>
        )}
        {target.kind === 'INVOICE' && target.triggerReprint && (
          <button type="button" className="pp-btn-dark" onClick={() => void target.triggerReprint?.()}>
            Log Reprint
          </button>
        )}
        <button type="button" className="pp-btn-red" onClick={() => window.print()}>
          <Printer size={14} /> Print Now
        </button>
      </div>
    </Modal>
  );
}
