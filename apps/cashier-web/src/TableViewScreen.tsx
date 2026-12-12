import { useMemo, useState } from 'react';
import { Calendar, QrCode, RefreshCw } from 'lucide-react';
import type { DiningTableDto, FloorSectionDto, OrderDto } from './core/contracts';
import { formatMoneyMinor } from './core/permissions';
import { Modal } from './core/ui';

export interface TableDraftSummary {
  slotKey: string;
  tableId: string;
  chairNumbers: number[];
  totalMinor: number;
  itemCount: number;
}

export function TableViewScreen({
  sections,
  tables,
  orders,
  drafts = [],
  canAddTable,
  onRefresh,
  onSelectBlankTable,
  onSelectActiveOrder,
  onStartDineInNA,
  onStartDelivery,
  onStartPickUp,
  onAddTable,
  onReserveTable,
  onClearTable,
  onMoveTableOrOrder,
}: {
  sections: FloorSectionDto[];
  tables: DiningTableDto[];
  orders: OrderDto[];
  drafts?: TableDraftSummary[];
  canAddTable: boolean;
  onRefresh: () => Promise<void>;
  onSelectBlankTable: (table: DiningTableDto, chairNumbers?: number[]) => void;
  onSelectActiveOrder: (order: OrderDto, table: DiningTableDto) => void;
  onStartDineInNA?: () => void;
  onStartDelivery: () => void;
  onStartPickUp: () => void;
  onAddTable: (payload: { sectionId: string; tableNumber: string; capacity: number }) => Promise<void>;
  onReserveTable: (tableId: string, payload: { reservationName: string; reservationPhone: string; reservationTime: string; guestCount: number }) => Promise<void>;
  onClearTable: (tableId: string) => Promise<void>;
  onMoveTableOrOrder: (sourceOrderId: string, targetTableId: string) => Promise<void>;
}) {
  const [moveMode, setMoveMode] = useState(false);
  const [moveSourceOrderId, setMoveSourceOrderId] = useState<string | null>(null);
  const [selectedAreaId, setSelectedAreaId] = useState<string>('ALL');
  const [addTableOpen, setAddTableOpen] = useState(false);
  const [reserveOpen, setReserveOpen] = useState(false);
  const [reservedActionTable, setReservedActionTable] = useState<DiningTableDto | null>(null);
  const [contactlessOpen, setContactlessOpen] = useState(false);
  const [chairPickerTable, setChairPickerTable] = useState<DiningTableDto | null>(null);
  const [pickedChairs, setPickedChairs] = useState<number[]>([]);

  const [newTableForm, setNewTableForm] = useState({
    sectionId: sections[0]?.id ?? '',
    tableNumber: '',
    capacity: 4,
  });
  const [reserveForm, setReserveForm] = useState({
    tableId: tables.find((t) => t.status === 'AVAILABLE')?.id ?? tables[0]?.id ?? '',
    reservationName: '',
    reservationPhone: '',
    reservationTime: '20:00',
    guestCount: 4,
  });

  const ordersByTableId = useMemo(() => {
    const map = new Map<string, OrderDto[]>();
    for (const o of orders) {
      if (o.tableId && !['PAID', 'CANCELLED', 'HOLD'].includes(o.status)) {
        const list = map.get(o.tableId) ?? [];
        list.push(o);
        map.set(o.tableId, list);
      }
    }
    return map;
  }, [orders]);

  const draftsByTableId = useMemo(() => {
    const map = new Map<string, TableDraftSummary[]>();
    for (const d of drafts) {
      if (d.tableId && d.itemCount > 0) {
        const list = map.get(d.tableId) ?? [];
        list.push(d);
        map.set(d.tableId, list);
      }
    }
    return map;
  }, [drafts]);

  const groupedSections = useMemo(() => {
    const known = new Map<string, { id: string; name: string; tables: DiningTableDto[] }>();
    for (const s of sections) {
      known.set(s.id, { id: s.id, name: s.name, tables: [] });
    }
    for (const t of tables) {
      const bucket = known.get(t.sectionId);
      if (bucket) {
        bucket.tables.push(t);
      } else {
        const fallbackKey = `__name:${t.sectionName || 'General Area'}`;
        const existing = known.get(fallbackKey) ?? { id: fallbackKey, name: t.sectionName || 'General Area', tables: [] };
        existing.tables.push(t);
        known.set(fallbackKey, existing);
      }
    }
    return Array.from(known.values()).filter((g) => !g.id.startsWith('__name:') || g.tables.length > 0);
  }, [sections, tables]);

  const visibleGroups = useMemo(() => {
    if (selectedAreaId === 'ALL') return groupedSections;
    return groupedSections.filter((g) => g.id === selectedAreaId);
  }, [groupedSections, selectedAreaId]);

  const getVisualState = (t: DiningTableDto): { cls: string; label: string; subLabel?: string; orders: OrderDto[]; drafts: TableDraftSummary[] } => {
    const activeOrders = ordersByTableId.get(t.id) ?? [];
    const localDrafts = draftsByTableId.get(t.id) ?? [];
    if (t.status === 'PAID' && activeOrders.length === 0 && localDrafts.length === 0) {
      return { cls: 'paid', label: 'Paid', orders: [], drafts: [] };
    }
    if (t.status === 'RESERVED' && activeOrders.length === 0 && localDrafts.length === 0) {
      return { cls: 'reserved', label: t.reservationTime || 'Reserved', orders: [], drafts: [] };
    }
    if (activeOrders.length > 0 || localDrafts.length > 0) {
      const serverTotal = activeOrders.reduce((s, o) => s + o.totals.totalMinor, 0);
      const draftTotal = localDrafts.reduce((s, d) => s + d.totalMinor, 0);
      const totalMinor = serverTotal + draftTotal;
      const hasFull =
        activeOrders.some((o) => !o.chairNumbers || o.chairNumbers.length === 0) ||
        localDrafts.some((d) => d.chairNumbers.length === 0);

      const occupiedChairs = new Set<number>();
      for (const o of activeOrders) {
        if (!o.chairNumbers || o.chairNumbers.length === 0) {
          for (let c = 1; c <= Math.max(1, t.capacity); c++) occupiedChairs.add(c);
        } else {
          for (const c of o.chairNumbers) occupiedChairs.add(c);
        }
      }
      for (const d of localDrafts) {
        if (d.chairNumbers.length === 0) {
          for (let c = 1; c <= Math.max(1, t.capacity); c++) occupiedChairs.add(c);
        } else {
          for (const c of d.chairNumbers) occupiedChairs.add(c);
        }
      }

      const cls = activeOrders.some((o) => o.status === 'BILLED') || t.status === 'BILL_REQUESTED'
        ? 'printed'
        : activeOrders.some((o) => o.status === 'IN_KITCHEN' || (o.kotCount ?? 0) > 0)
        ? 'kot'
        : 'running';

      const slotKeys = new Set<string>();
      activeOrders.forEach((o) => slotKeys.add((o.chairNumbers ?? []).slice().sort((a, b) => a - b).join(',') || 'FULL'));
      localDrafts.forEach((d) => slotKeys.add(d.chairNumbers.slice().sort((a, b) => a - b).join(',') || 'FULL'));

      const subLabel = hasFull
        ? activeOrders.length === 0
          ? 'Draft (Full)'
          : 'Full Table'
        : `${slotKeys.size} Bill${slotKeys.size > 1 ? 's' : ''} · ${occupiedChairs.size}/${t.capacity} Ch`;
      return { cls, label: formatMoneyMinor(totalMinor), subLabel, orders: activeOrders, drafts: localDrafts };
    }
    if (t.status === 'OCCUPIED') return { cls: 'running', label: 'Running', orders: [], drafts: [] };
    return { cls: '', label: `${t.capacity} ${t.capacity === 1 ? 'Chair' : 'Chairs'}`, orders: [], drafts: [] };
  };

  const handleTileClick = async (t: DiningTableDto) => {
    const state = getVisualState(t);
    if (moveMode) {
      if (!moveSourceOrderId) {
        if (state.orders.length === 0) return;
        setMoveSourceOrderId(state.orders[0].id);
        return;
      }
      if (state.orders.some((o) => o.id === moveSourceOrderId)) {
        setMoveSourceOrderId(null);
        return;
      }
      await onMoveTableOrOrder(moveSourceOrderId, t.id);
      setMoveSourceOrderId(null);
      setMoveMode(false);
      return;
    }

    if (t.status === 'PAID' && state.orders.length === 0 && state.drafts.length === 0) {
      await onClearTable(t.id);
      return;
    }
    if (t.status === 'RESERVED' && state.orders.length === 0 && state.drafts.length === 0) {
      setReservedActionTable(t);
      return;
    }
    const isChairSplit =
      state.orders.some((o) => Boolean(o.chairNumbers && o.chairNumbers.length > 0)) ||
      state.drafts.some((d) => d.chairNumbers.length > 0);
    if (state.orders.length === 0 && !isChairSplit) {
      onSelectBlankTable(t, []);
      return;
    }
    if (state.orders.length === 1 && !isChairSplit) {
      onSelectActiveOrder(state.orders[0], t);
      return;
    }
    setPickedChairs([]);
    setChairPickerTable(t);
  };

  return (
    <div className="pp-table-screen">
      <div className="pp-table-subbar">
        <strong style={{ fontSize: 15 }}>Table View</strong>
        <div className="k-row">
          <button type="button" className="pp-icon-btn" title="Refresh Tables" onClick={() => void onRefresh()}>
            <RefreshCw size={16} />
          </button>
          {onStartDineInNA && (
            <button type="button" className="pp-btn-red" onClick={onStartDineInNA}>Dine In (NA)</button>
          )}
          <button type="button" className="pp-btn-red" onClick={onStartDelivery}>Delivery</button>
          <button type="button" className="pp-btn-red" onClick={onStartPickUp}>Pick Up</button>
          {canAddTable && (
            <button
              type="button"
              className="pp-btn-red"
              onClick={() => {
                const defaultSection =
                  selectedAreaId !== 'ALL' && sections.some((s) => s.id === selectedAreaId)
                    ? selectedAreaId
                    : sections[0]?.id ?? '';
                setNewTableForm({ sectionId: defaultSection, tableNumber: '', capacity: 4 });
                setAddTableOpen(true);
              }}
            >
              + Add Table
            </button>
          )}
        </div>
      </div>

      <div className="pp-table-legend-bar">
        <div className="k-row">
          <button
            type="button"
            className="pp-btn-red"
            onClick={() => {
              setReserveForm({
                tableId: tables.find((t) => t.status === 'AVAILABLE')?.id ?? tables[0]?.id ?? '',
                reservationName: '',
                reservationPhone: '',
                reservationTime: '20:00',
                guestCount: 4,
              });
              setReserveOpen(true);
            }}
          >
            <Calendar size={14} /> + Table Reservation
          </button>
          <button type="button" className="pp-btn-red" onClick={() => setContactlessOpen(true)}>
            <QrCode size={14} /> + Contactless
          </button>
        </div>

        <div className="pp-legend-list">
          <button
            type="button"
            className={moveMode ? 'pp-btn-red' : 'pp-btn-outline'}
            style={{ padding: '5px 11px', fontSize: 12 }}
            onClick={() => {
              setMoveMode((v) => !v);
              setMoveSourceOrderId(null);
            }}
          >
            {moveMode
              ? moveSourceOrderId
                ? 'Select Target Table...'
                : 'Pick Running Table to Move'
              : 'Move KOT / Items'}
          </button>
          <span className="pp-legend-item"><span className="pp-dot" style={{ background: '#f4f5f7' }} /> Blank Table</span>
          <span className="pp-legend-item"><span className="pp-dot" style={{ background: '#93c5fd' }} /> Running Table</span>
          <span className="pp-legend-item"><span className="pp-dot" style={{ background: '#4ade80' }} /> Printed Table</span>
          <span className="pp-legend-item"><span className="pp-dot" style={{ background: '#fdba74' }} /> Paid Table</span>
          <span className="pp-legend-item"><span className="pp-dot" style={{ background: '#fde047' }} /> Running KOT Table</span>
        </div>
      </div>

      {groupedSections.length > 0 && (
        <div className="k-row" style={{ gap: 8, marginBottom: 12 }}>
          <button
            type="button"
            className={selectedAreaId === 'ALL' ? 'pp-btn-red' : 'pp-btn-outline'}
            style={{ padding: '5px 12px', fontSize: 12 }}
            onClick={() => setSelectedAreaId('ALL')}
          >
            All Areas ({tables.length})
          </button>
          {groupedSections.map((group) => (
            <button
              key={group.id}
              type="button"
              className={selectedAreaId === group.id ? 'pp-btn-red' : 'pp-btn-outline'}
              style={{ padding: '5px 12px', fontSize: 12 }}
              onClick={() => setSelectedAreaId(group.id)}
            >
              {group.name} ({group.tables.length})
            </button>
          ))}
        </div>
      )}

      {visibleGroups.map((group) => (
        <div key={group.id}>
          <div className="pp-floor-title">
            {group.name} ({group.tables.length})
          </div>
          {group.tables.length === 0 ? (
            <div className="k-muted" style={{ padding: '6px 0 12px' }}>
              No tables added in {group.name} yet.
            </div>
          ) : (
            <div className="pp-table-grid">
              {group.tables.map((t) => {
                const vs = getVisualState(t);
                const isMoveSource = vs.orders.some((o) => o.id === moveSourceOrderId);
                const hasFullOrder =
                  vs.orders.some((o) => !o.chairNumbers || o.chairNumbers.length === 0) ||
                  vs.drafts.some((d) => d.chairNumbers.length === 0);
                const showChairBtn =
                  !moveMode &&
                  t.capacity > 1 &&
                  !hasFullOrder &&
                  !(t.status === 'PAID' && vs.orders.length === 0 && vs.drafts.length === 0) &&
                  !(t.status === 'RESERVED' && vs.orders.length === 0 && vs.drafts.length === 0);
                return (
                  <div
                    key={t.id}
                    className={`pp-table-tile ${vs.cls} ${isMoveSource ? 'move-source' : ''}`}
                    title={t.reservationName ? `Reserved: ${t.reservationName}` : `Table ${t.tableNumber}`}
                  >
                    <button
                      type="button"
                      className="pp-table-tile-main"
                      onClick={() => void handleTileClick(t)}
                    >
                      <strong style={{ fontSize: 14 }}>{t.tableNumber}</strong>
                      <span style={{ fontSize: 11, marginTop: 3, opacity: 0.9 }}>{vs.label}</span>
                      {vs.subLabel && (
                        <span style={{ fontSize: 9.5, marginTop: 2, fontWeight: 700, opacity: 0.85 }}>{vs.subLabel}</span>
                      )}
                      {t.status === 'PAID' && vs.orders.length === 0 && (
                        <span style={{ fontSize: 10, marginTop: 2, fontWeight: 700 }}>Tap to Clear</span>
                      )}
                    </button>
                    {showChairBtn && (
                      <button
                        type="button"
                        className="pp-table-chairs-btn"
                        title={`Select chairs on Table ${t.tableNumber}`}
                        onClick={() => {
                          setPickedChairs([]);
                          setChairPickerTable(t);
                        }}
                      >
                        Chairs
                      </button>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </div>
      ))}

      <Modal open={addTableOpen} title="Add Table to Area" onClose={() => setAddTableOpen(false)}>
        {sections.length === 0 ? (
          <div className="k-banner k-banner-warning" style={{ marginBottom: 0 }}>
            No dining areas configured yet. Ask Hotel Admin to add an area first (e.g. First Floor, Second Room).
          </div>
        ) : (
          <form
            onSubmit={async (e) => {
              e.preventDefault();
              await onAddTable(newTableForm);
              setAddTableOpen(false);
            }}
          >
            <div className="k-field">
              <label className="k-label">1. Select Area</label>
              <select
                className="k-select"
                required
                value={newTableForm.sectionId}
                onChange={(e) => setNewTableForm({ ...newTableForm, sectionId: e.target.value })}
              >
                {sections.map((s) => (
                  <option key={s.id} value={s.id}>{s.name}</option>
                ))}
              </select>
            </div>
            <div className="k-grid k-grid-2">
              <div className="k-field">
                <label className="k-label">2. Table Number / Name</label>
                <input
                  className="k-input"
                  required
                  placeholder="e.g. 21 or Hall 2"
                  value={newTableForm.tableNumber}
                  onChange={(e) => setNewTableForm({ ...newTableForm, tableNumber: e.target.value })}
                />
              </div>
              <div className="k-field">
                <label className="k-label">3. Number of Chairs</label>
                <input
                  className="k-input"
                  type="number"
                  min={1}
                  max={100}
                  required
                  value={newTableForm.capacity}
                  onChange={(e) => setNewTableForm({ ...newTableForm, capacity: Number(e.target.value) })}
                />
              </div>
            </div>
            <button type="submit" className="pp-btn-red" disabled={!newTableForm.sectionId}>
              Create Table
            </button>
          </form>
        )}
      </Modal>

      <Modal open={reserveOpen} title="Table Reservation" onClose={() => setReserveOpen(false)}>
        <form
          onSubmit={async (e) => {
            e.preventDefault();
            await onReserveTable(reserveForm.tableId, {
              reservationName: reserveForm.reservationName,
              reservationPhone: reserveForm.reservationPhone,
              reservationTime: reserveForm.reservationTime,
              guestCount: reserveForm.guestCount,
            });
            setReserveOpen(false);
          }}
        >
          <div className="k-field">
            <label className="k-label">Select Table</label>
            <select
              className="k-select"
              value={reserveForm.tableId}
              onChange={(e) => setReserveForm({ ...reserveForm, tableId: e.target.value })}
            >
              {tables.map((t) => (
                <option key={t.id} value={t.id}>
                  Table {t.tableNumber} ({t.sectionName} · {t.status})
                </option>
              ))}
            </select>
          </div>
          <div className="k-grid k-grid-2">
            <div className="k-field">
              <label className="k-label">Guest Name</label>
              <input
                className="k-input"
                required
                value={reserveForm.reservationName}
                onChange={(e) => setReserveForm({ ...reserveForm, reservationName: e.target.value })}
              />
            </div>
            <div className="k-field">
              <label className="k-label">Phone</label>
              <input
                className="k-input"
                value={reserveForm.reservationPhone}
                onChange={(e) => setReserveForm({ ...reserveForm, reservationPhone: e.target.value })}
              />
            </div>
          </div>
          <div className="k-grid k-grid-2">
            <div className="k-field">
              <label className="k-label">Time</label>
              <input
                className="k-input"
                value={reserveForm.reservationTime}
                onChange={(e) => setReserveForm({ ...reserveForm, reservationTime: e.target.value })}
              />
            </div>
            <div className="k-field">
              <label className="k-label">Pax / Guests</label>
              <input
                className="k-input"
                type="number"
                min={1}
                value={reserveForm.guestCount}
                onChange={(e) => setReserveForm({ ...reserveForm, guestCount: Number(e.target.value) })}
              />
            </div>
          </div>
          <button type="submit" className="pp-btn-red">Confirm Reservation</button>
        </form>
      </Modal>

      <Modal
        open={Boolean(reservedActionTable)}
        title={`Reserved Table ${reservedActionTable?.tableNumber ?? ''}`}
        onClose={() => setReservedActionTable(null)}
      >
        {reservedActionTable && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
            <div style={{ fontSize: 13.5, lineHeight: 1.6 }}>
              <div><strong>Guest:</strong> {reservedActionTable.reservationName || 'Reserved Guest'}</div>
              {reservedActionTable.reservationPhone && (
                <div><strong>Phone:</strong> {reservedActionTable.reservationPhone}</div>
              )}
              {reservedActionTable.reservationTime && (
                <div><strong>Time:</strong> {reservedActionTable.reservationTime}</div>
              )}
              <div><strong>Chairs / Pax:</strong> {reservedActionTable.guestCount ?? reservedActionTable.capacity}</div>
            </div>
            <div className="k-between" style={{ paddingTop: 10, borderTop: '1px solid #e5e7eb' }}>
              <button
                type="button"
                className="pp-btn-outline"
                onClick={async () => {
                  const tid = reservedActionTable.id;
                  setReservedActionTable(null);
                  await onClearTable(tid);
                }}
              >
                Cancel Reservation
              </button>
              <button
                type="button"
                className="pp-btn-red"
                onClick={() => {
                  const tbl = reservedActionTable;
                  setReservedActionTable(null);
                  onSelectBlankTable(tbl);
                }}
              >
                Seat Guest &amp; Take Order
              </button>
            </div>
          </div>
        )}
      </Modal>

      <Modal
        open={Boolean(chairPickerTable)}
        title={`Table ${chairPickerTable?.tableNumber ?? ''} — Chairs & Active Bills`}
        onClose={() => setChairPickerTable(null)}
      >
        {chairPickerTable && (() => {
          const tbl = chairPickerTable;
          const activeOrders = ordersByTableId.get(tbl.id) ?? [];
          const localDrafts = (draftsByTableId.get(tbl.id) ?? []).filter((d) => {
            const dKey = d.chairNumbers.slice().sort((a, b) => a - b).join(',');
            return !activeOrders.some((o) => (o.chairNumbers ?? []).slice().sort((a, b) => a - b).join(',') === dKey);
          });
          const hasFullTableOrder =
            activeOrders.some((o) => !o.chairNumbers || o.chairNumbers.length === 0) ||
            localDrafts.some((d) => d.chairNumbers.length === 0);
          const occupiedChairLabelMap = new Map<number, string>();
          for (const o of activeOrders) {
            const amt = formatMoneyMinor(o.totals.totalMinor);
            if (!o.chairNumbers || o.chairNumbers.length === 0) {
              for (let c = 1; c <= tbl.capacity; c++) occupiedChairLabelMap.set(c, amt);
            } else {
              for (const c of o.chairNumbers) occupiedChairLabelMap.set(c, amt);
            }
          }
          for (const d of localDrafts) {
            const amt = `Draft ${formatMoneyMinor(d.totalMinor)}`;
            if (d.chairNumbers.length === 0) {
              for (let c = 1; c <= tbl.capacity; c++) occupiedChairLabelMap.set(c, amt);
            } else {
              for (const c of d.chairNumbers) occupiedChairLabelMap.set(c, amt);
            }
          }
          const freeChairCount = Array.from({ length: tbl.capacity }, (_, i) => i + 1)
            .filter((c) => !occupiedChairLabelMap.has(c)).length;

          return (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
              <div className="k-between" style={{ fontSize: 13, color: '#4b5563' }}>
                <span>Area: <strong>{tbl.sectionName}</strong></span>
                <span>{freeChairCount}/{tbl.capacity} Chairs Free</span>
              </div>

              {activeOrders.length === 0 && localDrafts.length === 0 && (
                <button
                  type="button"
                  className="pp-btn-red"
                  style={{ width: '100%', padding: '10px 14px', justifyContent: 'center' }}
                  onClick={() => {
                    setChairPickerTable(null);
                    onSelectBlankTable(tbl, []);
                  }}
                >
                  Full Table ({tbl.capacity} Chairs) — Start Order
                </button>
              )}

              {(activeOrders.length > 0 || localDrafts.length > 0) && (
                <div>
                  <div style={{ fontSize: 12, fontWeight: 700, marginBottom: 6, color: '#111827' }}>
                    Running Bills on Table {tbl.tableNumber}
                  </div>
                  <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
                    {activeOrders.map((o) => {
                      const seatTag = o.chairNumbers && o.chairNumbers.length > 0
                        ? o.chairNumbers.map((c) => `C${c}`).join(', ')
                        : 'Full Table';
                      return (
                        <div
                          key={o.id}
                          style={{
                            display: 'flex',
                            alignItems: 'center',
                            justifyContent: 'space-between',
                            gap: 8,
                            padding: '8px 10px',
                            border: '1px solid #e5e7eb',
                            borderRadius: 6,
                            background: '#f9fafb',
                          }}
                        >
                          <div style={{ fontSize: 12.5 }}>
                            <strong>{seatTag}</strong> · <span className="k-mono">{o.orderNumber}</span>
                            <div style={{ fontSize: 11, color: '#6b7280' }}>
                              {o.status} · {formatMoneyMinor(o.totals.totalMinor)}
                            </div>
                          </div>
                          <button
                            type="button"
                            className="pp-btn-dark"
                            style={{ padding: '5px 10px', fontSize: 11.5 }}
                            onClick={() => {
                              setChairPickerTable(null);
                              onSelectActiveOrder(o, tbl);
                            }}
                          >
                            Open / Bill
                          </button>
                        </div>
                      );
                    })}
                    {localDrafts.map((d) => {
                      const seatTag = d.chairNumbers.length > 0
                        ? d.chairNumbers.map((c) => `C${c}`).join(', ')
                        : 'Full Table';
                      return (
                        <div
                          key={d.slotKey}
                          style={{
                            display: 'flex',
                            alignItems: 'center',
                            justifyContent: 'space-between',
                            gap: 8,
                            padding: '8px 10px',
                            border: '1px solid #93c5fd',
                            borderRadius: 6,
                            background: '#eff6ff',
                          }}
                        >
                          <div style={{ fontSize: 12.5 }}>
                            <strong>{seatTag}</strong> · Unsaved Cart
                            <div style={{ fontSize: 11, color: '#1e40af' }}>
                              {d.itemCount} item(s) · {formatMoneyMinor(d.totalMinor)}
                            </div>
                          </div>
                          <button
                            type="button"
                            className="pp-btn-red"
                            style={{ padding: '5px 10px', fontSize: 11.5 }}
                            onClick={() => {
                              setChairPickerTable(null);
                              onSelectBlankTable(tbl, d.chairNumbers);
                            }}
                          >
                            Resume Draft
                          </button>
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}

              {!hasFullTableOrder && (
                <div>
                  <div style={{ fontSize: 12, fontWeight: 700, marginBottom: 6, color: '#111827' }}>
                    Or Select Free Chair(s) for Another Customer
                  </div>
                  <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(110px, 1fr))', gap: 8 }}>
                    {Array.from({ length: tbl.capacity }, (_, i) => i + 1).map((chairNum) => {
                      const busyLabel = occupiedChairLabelMap.get(chairNum);
                      const checked = pickedChairs.includes(chairNum);
                      return (
                        <button
                          key={chairNum}
                          type="button"
                          disabled={Boolean(busyLabel)}
                          onClick={() =>
                            setPickedChairs((prev) =>
                              prev.includes(chairNum)
                                ? prev.filter((c) => c !== chairNum)
                                : [...prev, chairNum].sort((a, b) => a - b)
                            )
                          }
                          style={{
                            padding: '9px 10px',
                            borderRadius: 6,
                            border: busyLabel
                              ? '1px solid #fde047'
                              : checked
                              ? '1.5px solid #d92b2b'
                              : '1px solid #d1d5db',
                            background: busyLabel ? '#fef9c3' : checked ? '#fff5f5' : '#ffffff',
                            color: busyLabel ? '#854d0e' : checked ? '#b91c1c' : '#1f2937',
                            cursor: busyLabel ? 'not-allowed' : 'pointer',
                            textAlign: 'left',
                            fontWeight: 600,
                            fontSize: 12.5,
                          }}
                        >
                          <div>{checked ? '✓ ' : ''}Chair {chairNum}</div>
                          <div style={{ fontSize: 10.5, fontWeight: 500, marginTop: 2 }}>
                            {busyLabel ?? (checked ? 'Selected' : 'Free')}
                          </div>
                        </button>
                      );
                    })}
                  </div>
                  {pickedChairs.length > 0 && (
                    <div style={{ display: 'flex', justifyContent: 'flex-end', marginTop: 12 }}>
                      <button
                        type="button"
                        className="pp-btn-red"
                        onClick={() => {
                          const chosen = [...pickedChairs];
                          setChairPickerTable(null);
                          onSelectBlankTable(tbl, chosen);
                        }}
                      >
                        Start Order ({pickedChairs.map((c) => `C${c}`).join(', ')})
                      </button>
                    </div>
                  )}
                </div>
              )}
            </div>
          );
        })()}
      </Modal>

      <Modal open={contactlessOpen} title="Contactless QR Ordering" onClose={() => setContactlessOpen(false)}>
        <div style={{ lineHeight: 1.6, fontSize: 13.5 }}>
          <p style={{ marginTop: 0 }}>
            Customers can scan and order directly via the <strong>Customer Portal</strong> (`http://localhost:5177`), and incoming orders will automatically arrive in Live Orders & Kitchen Display.
          </p>
          <div className="k-mono" style={{ padding: 10, background: '#f3f4f6', borderRadius: 4 }}>
            Customer Portal URL: http://localhost:5177
          </div>
        </div>
      </Modal>
    </div>
  );
}
