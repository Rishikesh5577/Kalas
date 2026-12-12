import { useMemo, useState } from 'react';
import { Calendar, QrCode, RefreshCw } from 'lucide-react';
import type { DiningTableDto, FloorSectionDto, OrderDto } from './core/contracts';
import { formatMoneyMinor } from './core/permissions';
import { Modal } from './core/ui';

export function TableViewScreen({
  sections,
  tables,
  orders,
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
  canAddTable: boolean;
  onRefresh: () => Promise<void>;
  onSelectBlankTable: (table: DiningTableDto) => void;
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

  const orderByTableId = useMemo(() => {
    const map = new Map<string, OrderDto>();
    for (const o of orders) {
      if (o.tableId && !['PAID', 'CANCELLED', 'HOLD'].includes(o.status)) {
        map.set(o.tableId, o);
      }
    }
    return map;
  }, [orders]);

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

  const getVisualState = (t: DiningTableDto): { cls: string; label: string; order?: OrderDto } => {
    const ord = orderByTableId.get(t.id);
    if (t.status === 'PAID') return { cls: 'paid', label: 'Paid', order: ord };
    if (t.status === 'RESERVED') return { cls: 'reserved', label: t.reservationTime || 'Reserved', order: ord };
    if (ord) {
      if (ord.status === 'BILLED' || t.status === 'BILL_REQUESTED') {
        return { cls: 'printed', label: formatMoneyMinor(ord.totals.totalMinor), order: ord };
      }
      if (ord.status === 'IN_KITCHEN' || (ord.kotCount ?? 0) > 0) {
        return { cls: 'kot', label: formatMoneyMinor(ord.totals.totalMinor), order: ord };
      }
      return { cls: 'running', label: formatMoneyMinor(ord.totals.totalMinor), order: ord };
    }
    if (t.status === 'OCCUPIED') return { cls: 'running', label: 'Running' };
    return { cls: '', label: `${t.capacity} ${t.capacity === 1 ? 'Chair' : 'Chairs'}` };
  };

  const handleTileClick = async (t: DiningTableDto) => {
    const state = getVisualState(t);
    if (moveMode) {
      if (!moveSourceOrderId) {
        if (!state.order) return;
        setMoveSourceOrderId(state.order.id);
        return;
      }
      if (state.order?.id === moveSourceOrderId) {
        setMoveSourceOrderId(null);
        return;
      }
      await onMoveTableOrOrder(moveSourceOrderId, t.id);
      setMoveSourceOrderId(null);
      setMoveMode(false);
      return;
    }

    if (t.status === 'PAID') {
      await onClearTable(t.id);
      return;
    }
    if (t.status === 'RESERVED' && !state.order) {
      setReservedActionTable(t);
      return;
    }
    if (state.order) {
      onSelectActiveOrder(state.order, t);
      return;
    }
    onSelectBlankTable(t);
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
                const isMoveSource = Boolean(vs.order && vs.order.id === moveSourceOrderId);
                return (
                  <button
                    key={t.id}
                    type="button"
                    className={`pp-table-tile ${vs.cls} ${isMoveSource ? 'move-source' : ''}`}
                    onClick={() => void handleTileClick(t)}
                    title={t.reservationName ? `Reserved: ${t.reservationName}` : `Table ${t.tableNumber}`}
                  >
                    <strong style={{ fontSize: 14 }}>{t.tableNumber}</strong>
                    <span style={{ fontSize: 11, marginTop: 3, opacity: 0.85 }}>{vs.label}</span>
                    {t.status === 'PAID' && (
                      <span style={{ fontSize: 10, marginTop: 2, fontWeight: 700 }}>Tap to Clear</span>
                    )}
                  </button>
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
