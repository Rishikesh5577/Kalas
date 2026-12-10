import { Download } from 'lucide-react';
import { PageHeader } from '../core/ui';
import type { OrderDto } from '../core/contracts';

export function ReportsPage({
  orders,
  activeBranchId,
}: {
  orders: OrderDto[];
  activeBranchId: string;
}) {
  const exportCsv = () => {
    const headers = ['OrderNumber,Type,Status,SubtotalMinor,DiscountMinor,TaxMinor,TotalMinor,CreatedAt'];
    const rows = orders.map((o) =>
      [o.orderNumber, o.orderType, o.status, o.totals.subtotalMinor, o.totals.discountMinor, o.totals.taxMinor, o.totals.totalMinor, o.createdAt].join(',')
    );
    const blob = new Blob([headers.concat(rows).join('\n')], { type: 'text/csv' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `kalas-sales-${activeBranchId}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <>
      <PageHeader
        title="Exportable Sales & Tax Reports"
        subtitle="Download audited branch order & tax datasets."
        actions={
          <button type="button" className="k-btn k-btn-primary" onClick={exportCsv}>
            <Download size={15} /> Export Sales CSV
          </button>
        }
      />
      <div className="k-card">
        <div className="k-muted">Total orders included in export: <strong>{orders.length}</strong></div>
      </div>
    </>
  );
}
