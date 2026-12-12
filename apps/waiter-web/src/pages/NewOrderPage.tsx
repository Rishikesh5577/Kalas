import { useState } from 'react';
import { PageHeader } from '../core/ui';
import { formatMoneyMinor } from '../core/permissions';
import type { DiningTableDto, MenuCategoryDto, MenuItemDto, OrderDto } from '../core/contracts';

export interface WaiterDraftLine {
  id: string;
  menuItem: MenuItemDto;
  variantId?: string;
  variantName?: string;
  modifierIds: string[];
  addonNames: string[];
  unitPriceMinor: number;
  quantity: number;
  notes: string;
}

export function NewOrderPage({
  categories,
  menuItems,
  tables,
  orders,
  selectedTableId,
  selectedChairNumbers,
  onSelectTableId,
  onSelectChairs,
  addToOrderTarget,
  onClearAddToOrder,
  draftLines,
  onUpdateQty,
  onPickItem,
  onSubmitOrder,
}: {
  categories: MenuCategoryDto[];
  menuItems: MenuItemDto[];
  tables: DiningTableDto[];
  orders: OrderDto[];
  selectedTableId: string;
  selectedChairNumbers: number[];
  onSelectTableId: (id: string) => void;
  onSelectChairs: (chairs: number[]) => void;
  addToOrderTarget: OrderDto | null;
  onClearAddToOrder: () => void;
  draftLines: WaiterDraftLine[];
  onUpdateQty: (idx: number, delta: number) => void;
  onPickItem: (item: MenuItemDto) => void;
  onSubmitOrder: (saveAsDraft: boolean) => Promise<void>;
}) {
  const [selectedCatId, setSelectedCatId] = useState('FAVORITES');
  const [itemSearch, setItemSearch] = useState('');
  const [shortCode, setShortCode] = useState('');

  const filteredWaiterItems = menuItems.filter((m) => {
    const sc = shortCode.trim().toLowerCase();
    if (sc) return (m.shortCode ?? '').toLowerCase().includes(sc);
    const q = itemSearch.trim().toLowerCase();
    if (q) return m.name.toLowerCase().includes(q) || (m.shortCode ?? '').toLowerCase().includes(q);
    if (selectedCatId === 'FAVORITES') return menuItems.some((x) => x.favorite) ? Boolean(m.favorite) : true;
    if (!selectedCatId || selectedCatId === 'ALL') return true;
    return m.categoryId === selectedCatId;
  });

  const draftTotal = draftLines.reduce((sum, l) => sum + (l.unitPriceMinor ?? l.menuItem.basePriceMinor) * l.quantity, 0);

  return (
    <>
      <PageHeader
        title={addToOrderTarget ? `Add KOT Items to ${addToOrderTarget.orderNumber}` : 'Take Table Order'}
        subtitle="Live category & short-code ordering synced directly with Kitchen & POS."
      />
      <div className="ppw-order-layout">
        <div className="ppw-cat-rail">
          <button
            type="button"
            className={`ppw-cat-btn ${selectedCatId === 'FAVORITES' && !itemSearch ? 'fav' : ''}`}
            onClick={() => { setSelectedCatId('FAVORITES'); setItemSearch(''); setShortCode(''); }}
          >
            Favorite Items
          </button>
          <button
            type="button"
            className={`ppw-cat-btn ${selectedCatId === 'ALL' && !itemSearch ? 'active' : ''}`}
            onClick={() => { setSelectedCatId('ALL'); setItemSearch(''); setShortCode(''); }}
          >
            All Items
          </button>
          {categories.map((c) => (
            <button
              key={c.id}
              type="button"
              className={`ppw-cat-btn ${selectedCatId === c.id && !itemSearch ? 'active' : ''}`}
              onClick={() => { setSelectedCatId(c.id); setItemSearch(''); setShortCode(''); }}
            >
              {c.name}
            </button>
          ))}
        </div>

        <div>
          <div className="k-row" style={{ marginBottom: 10 }}>
            <input
              className="k-input"
              style={{ flex: 2 }}
              placeholder="Search Item..."
              value={itemSearch}
              onChange={(e) => setItemSearch(e.target.value)}
            />
            <input
              className="k-input"
              style={{ flex: 1 }}
              placeholder="Short Code (Enter)"
              value={shortCode}
              onChange={(e) => setShortCode(e.target.value)}
              onKeyDown={(e) => {
                if (e.key !== 'Enter') return;
                e.preventDefault();
                const match =
                  menuItems.find((m) => (m.shortCode ?? '').toLowerCase() === shortCode.trim().toLowerCase()) ??
                  filteredWaiterItems[0];
                if (match) {
                  onPickItem(match);
                  setShortCode('');
                }
              }}
            />
          </div>
          <div className="ppw-item-grid">
            {filteredWaiterItems.map((m) => {
              const diet = m.dietaryType ?? (m.vegetarian ? 'VEG' : 'NON_VEG');
              return (
                <button
                  key={m.id}
                  type="button"
                  disabled={!m.available}
                  className={`ppw-item-tile ${diet === 'NON_VEG' ? 'non-veg' : diet === 'EGG' ? 'egg' : ''}`}
                  onClick={() => onPickItem(m)}
                >
                  <strong style={{ fontSize: 13 }}>{m.name}</strong>
                  <div className="k-between" style={{ marginTop: 6, fontSize: 11.5, color: '#6b7280' }}>
                    <span>{formatMoneyMinor(m.basePriceMinor, m.currency)}</span>
                    {m.shortCode && <span className="k-mono">{m.shortCode}</span>}
                  </div>
                </button>
              );
            })}
          </div>
        </div>

        <div className="k-card" style={{ position: 'sticky', top: 76 }}>
          <div className="k-between" style={{ marginBottom: 10 }}>
            <h3 className="k-card-title" style={{ margin: 0 }}>
              {addToOrderTarget ? `Add KOT (${addToOrderTarget.orderNumber})` : 'Table Order'}
            </h3>
            {addToOrderTarget && (
              <button type="button" className="k-btn k-btn-sm" onClick={onClearAddToOrder}>New</button>
            )}
          </div>
          {!addToOrderTarget && (() => {
            const currentTable = tables.find((t) => t.id === selectedTableId) ?? null;
            const activeOnTable = currentTable
              ? orders.filter((o) => o.tableId === currentTable.id && !['PAID', 'CANCELLED', 'HOLD'].includes(o.status))
              : [];
            const hasFullOrder = activeOnTable.some((o) => !o.chairNumbers || o.chairNumbers.length === 0);
            const occupiedSet = new Set<number>();
            if (currentTable) {
              for (const o of activeOnTable) {
                if (!o.chairNumbers || o.chairNumbers.length === 0) {
                  for (let c = 1; c <= currentTable.capacity; c++) occupiedSet.add(c);
                } else {
                  for (const c of o.chairNumbers) occupiedSet.add(c);
                }
              }
            }
            return (
              <>
                <div className="k-field">
                  <label className="k-label">Table</label>
                  <select
                    className="k-select"
                    value={selectedTableId}
                    onChange={(e) => {
                      onSelectTableId(e.target.value);
                      onSelectChairs([]);
                    }}
                  >
                    <option value="">No Table (NA / Extra)</option>
                    {tables.map((t) => (
                      <option key={t.id} value={t.id}>
                        Table {t.tableNumber} ({t.capacity} Chairs · {t.status})
                      </option>
                    ))}
                  </select>
                </div>
                {currentTable && (
                  <div className="k-field">
                    <label className="k-label">
                      Seat / Chair Selection ({selectedChairNumbers.length > 0 ? selectedChairNumbers.map((c) => `C${c}`).join(', ') : 'Full Table'})
                    </label>
                    <div className="k-row" style={{ gap: 6 }}>
                      <button
                        type="button"
                        disabled={activeOnTable.length > 0}
                        className={`k-btn k-btn-sm ${selectedChairNumbers.length === 0 && activeOnTable.length === 0 ? 'k-btn-primary' : ''}`}
                        onClick={() => onSelectChairs([])}
                      >
                        Full Table
                      </button>
                      {!hasFullOrder && Array.from({ length: Math.max(1, currentTable.capacity) }, (_, i) => i + 1).map((c) => {
                        const busy = occupiedSet.has(c);
                        const selected = selectedChairNumbers.includes(c);
                        return (
                          <button
                            key={c}
                            type="button"
                            disabled={busy}
                            className={`k-btn k-btn-sm ${selected ? 'k-btn-primary' : ''}`}
                            style={busy ? { background: '#fef9c3', borderColor: '#eab308', color: '#713f12' } : undefined}
                            onClick={() =>
                              onSelectChairs(
                                selected
                                  ? selectedChairNumbers.filter((x) => x !== c)
                                  : [...selectedChairNumbers, c].sort((a, b) => a - b)
                              )
                            }
                          >
                            {busy ? `C${c} Busy` : `C${c}`}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                )}
              </>
            );
          })()}
          <div style={{ maxHeight: 280, overflowY: 'auto' }}>
            {draftLines.map((d, idx) => (
              <div key={d.id ?? idx} style={{ padding: '8px 0', borderBottom: '1px solid var(--border)' }} className="k-between">
                <div>
                  <strong>{d.menuItem.name}{d.variantName ? ` (${d.variantName})` : ''}</strong>
                  {d.addonNames && d.addonNames.length > 0 && (
                    <div className="k-muted">+ {d.addonNames.join(', ')}</div>
                  )}
                  {d.notes && <div className="k-muted">Note: {d.notes}</div>}
                  <div className="k-muted">{formatMoneyMinor((d.unitPriceMinor ?? d.menuItem.basePriceMinor) * d.quantity)}</div>
                </div>
                <div className="k-row">
                  <button type="button" className="k-btn k-btn-sm" onClick={() => onUpdateQty(idx, -1)}>-</button>
                  <span>{d.quantity}</span>
                  <button type="button" className="k-btn k-btn-sm" onClick={() => onUpdateQty(idx, 1)}>+</button>
                </div>
              </div>
            ))}
            {draftLines.length === 0 && <div className="k-muted" style={{ padding: '20px 0' }}>Tap menu items to build KOT.</div>}
          </div>
          <div className="k-between" style={{ marginTop: 12, fontWeight: 700, fontSize: 14 }}>
            <span>Estimated Total</span>
            <span>{formatMoneyMinor(draftTotal)}</span>
          </div>
          <div className="k-row" style={{ marginTop: 12 }}>
            {!addToOrderTarget && (
              <button type="button" className="k-btn" style={{ flex: 1 }} disabled={draftLines.length === 0} onClick={() => void onSubmitOrder(true)}>
                Hold / Draft
              </button>
            )}
            <button type="button" className="k-btn k-btn-primary" style={{ flex: 2 }} disabled={draftLines.length === 0} onClick={() => void onSubmitOrder(false)}>
              {addToOrderTarget ? 'Send Added KOT' : 'Send KOT to Kitchen'}
            </button>
          </div>
        </div>
      </div>
    </>
  );
}
