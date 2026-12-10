import React, { useState } from 'react';
import { Modal, PageHeader, StatusBadge } from '../core/ui';
import type { KalasApiClient } from '../core/api';
import { createIdempotencyKey, formatMoneyMinor } from '../core/permissions';
import type { InvoiceDto, PaymentDto } from '../core/contracts';
import type { PrintPreviewTarget } from '../PrintReceiptModal';

export function InvoicesRefundsPage({
  api,
  invoices,
  payments,
  onPrintTarget,
  onOpenPartPay,
  onReload,
  pushToast,
}: {
  api: KalasApiClient;
  invoices: InvoiceDto[];
  payments: PaymentDto[];
  onPrintTarget: (target: PrintPreviewTarget) => void;
  onOpenPartPay: (invoice: InvoiceDto) => void;
  onReload: () => Promise<void>;
  pushToast: (msg: string, kind?: 'info' | 'success' | 'error') => void;
}) {
  const [refundTarget, setRefundTarget] = useState<PaymentDto | null>(null);
  const [refundForm, setRefundForm] = useState({ amountMinor: 0, reason: '' });

  const handleRefundSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!refundTarget) return;
    try {
      await api.post(`/api/v1/payments/${refundTarget.id}/refund-requests`, refundForm, createIdempotencyKey('refund'));
      pushToast('Refund request submitted for approval', 'success');
      setRefundTarget(null);
      await onReload();
    } catch (err) {
      pushToast(err instanceof Error ? err.message : 'Unable to submit refund request', 'error');
    }
  };

  return (
    <div style={{ padding: 20 }}>
      <PageHeader title="Invoices, Split Settlement & Refunds" subtitle="Print, reprint (with audit counter), collect part payments, or request refunds." />
      <div className="k-table-wrap" style={{ marginBottom: 16 }}>
        <table className="k-table">
          <thead><tr><th>Invoice</th><th>Order</th><th>Total</th><th>Paid</th><th>Reprints</th><th>Status</th><th>Action</th></tr></thead>
          <tbody>
            {invoices.map((i) => (
              <tr key={i.id}>
                <td className="k-mono">{i.invoiceNumber}</td>
                <td className="k-mono">{i.orderNumber}</td>
                <td>{formatMoneyMinor(i.totalMinor)}</td>
                <td>{formatMoneyMinor(i.paidMinor)}</td>
                <td>{i.reprintCount}</td>
                <td><StatusBadge status={i.status} /></td>
                <td>
                  <div className="k-row">
                    <button
                      type="button"
                      className="pp-btn-outline"
                      onClick={() =>
                        onPrintTarget({
                          kind: 'INVOICE',
                          invoice: i,
                          triggerReprint: async () => {
                            const updated = await api.post<InvoiceDto>(`/api/v1/bills/${i.id}/reprint`);
                            onPrintTarget({ kind: 'INVOICE', invoice: updated });
                            await onReload();
                          },
                        })
                      }
                    >
                      Receipt / Print
                    </button>
                    {i.status !== 'PAID' && (
                      <button type="button" className="pp-btn-red" onClick={() => onOpenPartPay(i)}>
                        Part Pay
                      </button>
                    )}
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <div className="k-table-wrap">
        <table className="k-table">
          <thead><tr><th>Payment Ref</th><th>Method</th><th>Amount</th><th>Status</th><th>Action</th></tr></thead>
          <tbody>
            {payments.map((p) => (
              <tr key={p.id}>
                <td className="k-mono">{p.providerReference}</td>
                <td>{p.method}</td>
                <td>{formatMoneyMinor(p.amountMinor)}</td>
                <td><StatusBadge status={p.status} /></td>
                <td>
                  {p.status === 'CAPTURED' && (
                    <button type="button" className="pp-btn-red" onClick={() => {
                      setRefundTarget(p);
                      setRefundForm({ amountMinor: p.amountMinor, reason: '' });
                    }}>Request Refund</button>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <Modal open={Boolean(refundTarget)} title="Request Payment Refund" onClose={() => setRefundTarget(null)}>
        <form onSubmit={handleRefundSubmit}>
          <div className="k-field"><label className="k-label">Amount (₹)</label><input className="k-input" type="number" step="0.01" max={(refundTarget?.amountMinor ?? 0) / 100} min={0.01} value={refundForm.amountMinor / 100} onChange={(e) => setRefundForm({ ...refundForm, amountMinor: Math.round(Number(e.target.value) * 100) })} /></div>
          <div className="k-field"><label className="k-label">Reason</label><input className="k-input" required value={refundForm.reason} onChange={(e) => setRefundForm({ ...refundForm, reason: e.target.value })} /></div>
          <button type="submit" className="pp-btn-red">Submit Refund Request</button>
        </form>
      </Modal>
    </div>
  );
}
