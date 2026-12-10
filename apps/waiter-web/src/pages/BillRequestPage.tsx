import { WaiterOrdersBoard } from '../components/WaiterOrdersBoard';
import type { KalasApiClient } from '../core/api';
import type { DiningTableDto, OrderDto } from '../core/contracts';

export function BillRequestPage({
  api,
  orders,
  tables,
  onAddItems,
  onReload,
  pushToast,
}: {
  api: KalasApiClient;
  orders: OrderDto[];
  tables: DiningTableDto[];
  onAddItems: (order: OrderDto) => void;
  onReload: () => Promise<void>;
  pushToast: (msg: string, kind?: 'info' | 'success' | 'error') => void;
}) {
  return (
    <WaiterOrdersBoard
      title="Request Table Bill"
      mode="bill-req"
      api={api}
      orders={orders}
      tables={tables}
      onAddItems={onAddItems}
      onReload={onReload}
      pushToast={pushToast}
    />
  );
}
