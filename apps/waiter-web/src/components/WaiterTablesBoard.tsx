import { PageHeader } from '../core/ui';
import { formatMoneyMinor } from '../core/permissions';
import type { DiningTableDto, OrderDto } from '../core/contracts';

export function WaiterTablesBoard({
  title,
  tables,
  orders,
  onSelectTable,
}: {
  title: string;
  tables: DiningTableDto[];
  orders: OrderDto[];
  onSelectTable: (tableId: string, existingOrder: OrderDto | null) => void;
}) {
  const grouped = new Map<string, DiningTableDto[]>();
  for (const t of tables) {
    const key = t.sectionName || 'Dining Floor';
    const list = grouped.get(key) ?? [];
    list.push(t);
    grouped.set(key, list);
  }

  return (
    <>
      <PageHeader
        title={title}
        subtitle="Tap a table to start an order or add items to an active table."
      />
      {Array.from(grouped.entries()).map(([secName, secTables]) => (
        <div key={secName}>
          <div className="ppw-floor-title">{secName}</div>
          <div className="ppw-table-grid">
            {secTables.map((t) => {
              const ord = orders.find((o) => o.tableId === t.id && !['PAID', 'CANCELLED'].includes(o.status));
              const tileCls =
                t.status === 'RESERVED'
                  ? 'reserved'
                  : ord?.status === 'BILLED' || t.status === 'BILL_REQUESTED'
                    ? 'billed'
                    : ord && (ord.status === 'IN_KITCHEN' || (ord.kotCount ?? 0) > 0)
                      ? 'kot'
                      : ord || t.status === 'OCCUPIED'
                        ? 'occupied'
                        : '';
              return (
                <button
                  key={t.id}
                  type="button"
                  className={`ppw-table-tile ${tileCls}`}
                  onClick={() => onSelectTable(t.id, ord ?? null)}
                >
                  <strong style={{ fontSize: 15 }}>{t.tableNumber}</strong>
                  <span style={{ fontSize: 11, marginTop: 3 }}>
                    {ord ? formatMoneyMinor(ord.totals.totalMinor) : `${t.capacity} Seats`}
                  </span>
                  <span style={{ fontSize: 10, opacity: 0.75, marginTop: 2 }}>
                    {ord ? ord.status : t.status}
                  </span>
                </button>
              );
            })}
          </div>
        </div>
      ))}
    </>
  );
}
