import { WaiterTablesBoard } from '../components/WaiterTablesBoard';
import type { DiningTableDto, OrderDto } from '../core/contracts';

export function FloorPlanPage({
  tables,
  orders,
  onSelectTable,
}: {
  tables: DiningTableDto[];
  orders: OrderDto[];
  onSelectTable: (tableId: string, existingOrder: OrderDto | null) => void;
}) {
  return (
    <WaiterTablesBoard
      title="Full Floor Plan"
      tables={tables}
      orders={orders}
      onSelectTable={onSelectTable}
    />
  );
}
