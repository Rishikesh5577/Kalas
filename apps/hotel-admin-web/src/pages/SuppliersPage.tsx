import { PageHeader, StatusBadge } from '../core/ui';
import type { KalasApiClient } from '../core/api';
import { formatMoneyMinor } from '../core/permissions';
import type { PurchaseOrderDto, SupplierDto } from '../core/contracts';

export function SuppliersPage({
  api,
  pos,
  suppliers,
  onReload,
  pushToast,
}: {
  api: KalasApiClient;
  pos: PurchaseOrderDto[];
  suppliers: SupplierDto[];
  onReload: () => Promise<void>;
  pushToast: (msg: string, kind?: 'info' | 'success' | 'error') => void;
}) {
  return (
    <>
      <PageHeader title="Suppliers & Purchase Orders" subtitle="Approve purchase orders and record goods receipt directly into inventory." />
      <div className="k-grid k-grid-2">
        <div className="k-card">
          <h3 className="k-card-title">Purchase Orders</h3>
          {pos.map((po) => (
            <div key={po.id} style={{ padding: '10px 0', borderBottom: '1px solid var(--border)' }} className="k-between">
              <div>
                <strong className="k-mono">{po.poNumber}</strong> · {po.supplierName}
                <div className="k-muted">{formatMoneyMinor(po.totalCostMinor, po.currency)}</div>
              </div>
              <div className="k-row">
                <StatusBadge status={po.status} />
                {po.status === 'REQUESTED' && (
                  <button type="button" className="k-btn k-btn-sm k-btn-primary" onClick={async () => {
                    await api.post(`/api/v1/purchases/${po.id}/approve`);
                    await onReload();
                  }}>Approve</button>
                )}
                {po.status === 'APPROVED' && (
                  <button type="button" className="k-btn k-btn-sm k-btn-success" onClick={async () => {
                    await api.post(`/api/v1/purchases/${po.id}/receive`);
                    pushToast('Goods received into stock', 'success');
                    await onReload();
                  }}>Receive Goods</button>
                )}
              </div>
            </div>
          ))}
        </div>
        <div className="k-card">
          <h3 className="k-card-title">Approved Suppliers</h3>
          {suppliers.map((s) => (
            <div key={s.id} style={{ padding: '10px 0', borderBottom: '1px solid var(--border)' }}>
              <strong>{s.name}</strong>
              <div className="k-muted">{s.contactName} · {s.phone} · {s.email}</div>
            </div>
          ))}
        </div>
      </div>
    </>
  );
}
