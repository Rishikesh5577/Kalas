import { useMemo, useState } from 'react';
import { Armchair, ArrowLeft, ArrowRight, Layers, MapPin, Plus } from 'lucide-react';
import { EmptyState, Modal, PageHeader, StatusBadge } from '../core/ui';
import type { KalasApiClient } from '../core/api';
import type { DiningTableDto, FloorSectionDto, StaffMemberDto } from '../core/contracts';

function getTableTheme(status: string) {
  const norm = (status || '').toUpperCase();
  if (norm === 'OCCUPIED') return { tableFill: '#fff7ed', tableStroke: '#ea580c', chairFill: '#ffedd5', chairStroke: '#c2410c', label: '#9a3412' };
  if (norm === 'BILL_REQUESTED') return { tableFill: '#eff6ff', tableStroke: '#2563eb', chairFill: '#dbeafe', chairStroke: '#1d4ed8', label: '#1e40af' };
  if (norm === 'RESERVED') return { tableFill: '#f5f3ff', tableStroke: '#7c3aed', chairFill: '#ede9fe', chairStroke: '#6d28d9', label: '#5b21b6' };
  if (norm === 'PAID' || norm === 'CLEANING') return { tableFill: '#fef2f2', tableStroke: '#dc2626', chairFill: '#fee2e2', chairStroke: '#b91c1c', label: '#991b1b' };
  return { tableFill: '#ecfdf5', tableStroke: '#059669', chairFill: '#d1fae5', chairStroke: '#047857', label: '#065f46' };
}

function TableVisualGraphic({ table }: { table: DiningTableDto }) {
  const theme = getTableTheme(table.status);
  const visualCount = Math.max(1, Math.min(table.capacity || 4, 12));
  const cx = 80;
  const cy = 60;
  let tableX = 53;
  let tableY = 36;
  let tableW = 54;
  let tableH = 48;
  let isRound = false;
  const chairs: Array<{ x: number; y: number; angle: number }> = [];

  if (visualCount <= 2) {
    isRound = true;
    if (visualCount === 1) chairs.push({ x: cx, y: 24, angle: 0 });
    else chairs.push({ x: 42, y: cy, angle: 270 }, { x: 118, y: cy, angle: 90 });
  } else if (visualCount <= 4) {
    const four = [
      { x: cx, y: 23, angle: 0 },
      { x: 120, y: cy, angle: 90 },
      { x: cx, y: 97, angle: 180 },
      { x: 40, y: cy, angle: 270 },
    ];
    chairs.push(...four.slice(0, visualCount));
  } else {
    const rem = visualCount - 2;
    const topCount = Math.ceil(rem / 2);
    const bottomCount = Math.floor(rem / 2);
    tableW = topCount >= 4 ? 104 : topCount >= 3 ? 92 : 76;
    tableH = 46;
    tableX = cx - tableW / 2;
    tableY = cy - tableH / 2;
    chairs.push({ x: tableX - 13, y: cy, angle: 270 }, { x: tableX + tableW + 13, y: cy, angle: 90 });
    const spreadX = (count: number, y: number, angle: number) => {
      const usable = tableW - 14;
      const step = count > 1 ? usable / (count - 1) : 0;
      const startX = count > 1 ? tableX + 7 : cx;
      for (let i = 0; i < count; i++) chairs.push({ x: startX + i * step, y, angle });
    };
    spreadX(topCount, tableY - 12, 0);
    spreadX(bottomCount, tableY + tableH + 12, 180);
  }

  return (
    <div style={{ background: '#f8fafc', border: '1px solid var(--border)', borderRadius: 10, padding: '6px', margin: '10px 0' }}>
      <svg viewBox="0 0 160 120" width="100%" height="108">
        {chairs.map((c, idx) => (
          <g key={idx} transform={`translate(${c.x}, ${c.y}) rotate(${c.angle})`}>
            <rect x={-8} y={-7} width={16} height={4} rx={2} fill={theme.chairStroke} />
            <rect x={-7} y={-2} width={14} height={9} rx={3} fill={theme.chairFill} stroke={theme.chairStroke} strokeWidth={1.3} />
          </g>
        ))}
        {isRound ? (
          <circle cx={cx} cy={cy} r={22} fill={theme.tableFill} stroke={theme.tableStroke} strokeWidth={2} />
        ) : (
          <rect x={tableX} y={tableY} width={tableW} height={tableH} rx={10} fill={theme.tableFill} stroke={theme.tableStroke} strokeWidth={2} />
        )}
        <text x={cx} y={cy - 2} textAnchor="middle" dominantBaseline="central" fontSize="13" fontWeight="800" fill={theme.label}>
          {table.tableNumber.length > 8 ? `${table.tableNumber.slice(0, 7)}…` : table.tableNumber}
        </text>
        <text x={cx} y={cy + 13} textAnchor="middle" fontSize="9" fontWeight="600" fill={theme.label} opacity={0.85}>
          {table.capacity} {table.capacity === 1 ? 'chair' : 'chairs'}
        </text>
      </svg>
    </div>
  );
}

export function TablesFloorPage({
  api,
  activeBranchId,
  sections,
  tables,
  waiters,
  onReload,
  pushToast,
}: {
  api: KalasApiClient;
  activeBranchId: string;
  sections: FloorSectionDto[];
  tables: DiningTableDto[];
  waiters: StaffMemberDto[];
  onReload: () => Promise<void>;
  pushToast: (msg: string, kind?: 'info' | 'success' | 'error') => void;
}) {
  const [selectedAreaId, setSelectedAreaId] = useState<string | null>(null);
  const [addAreaOpen, setAddAreaOpen] = useState(false);
  const [addTableOpen, setAddTableOpen] = useState(false);
  const [reserveTarget, setReserveTarget] = useState<DiningTableDto | null>(null);
  const [newAreaName, setNewAreaName] = useState('');
  const [newTable, setNewTable] = useState({ sectionId: '', tableNumber: '', capacity: 4 });
  const [resForm, setResForm] = useState({ reservationName: '', reservationPhone: '', reservationTime: '20:00', guestCount: 4 });
  const [saving, setSaving] = useState(false);

  const areaStats = useMemo(() => {
    const map = new Map<string, { tables: DiningTableDto[]; chairs: number; available: number; busy: number }>();
    for (const s of sections) map.set(s.id, { tables: [], chairs: 0, available: 0, busy: 0 });
    for (const t of tables) {
      const b = map.get(t.sectionId);
      if (!b) continue;
      b.tables.push(t);
      b.chairs += Math.max(0, t.capacity || 0);
      if (t.status === 'AVAILABLE') b.available += 1;
      else b.busy += 1;
    }
    return map;
  }, [sections, tables]);

  const selectedSection = useMemo(
    () => (selectedAreaId ? sections.find((s) => s.id === selectedAreaId) ?? null : null),
    [sections, selectedAreaId]
  );

  const areaTables = useMemo(
    () => (selectedSection ? tables.filter((t) => t.sectionId === selectedSection.id) : []),
    [tables, selectedSection]
  );

  const openAddTable = (prefAreaId?: string) => {
    setNewTable({ sectionId: prefAreaId ?? selectedSection?.id ?? sections[0]?.id ?? '', tableNumber: '', capacity: 4 });
    setAddTableOpen(true);
  };

  return (
    <>
      {selectedSection ? (
        <>
          <PageHeader
            title={selectedSection.name}
            subtitle={`${areaTables.length} Tables · Assign waiters, inspect visual chair layout, or reserve/clear tables.`}
            actions={
              <>
                <button type="button" className="k-btn" onClick={() => setSelectedAreaId(null)}>
                  <ArrowLeft size={15} /> Back to Areas
                </button>
                <button type="button" className="k-btn" onClick={() => { setNewAreaName(''); setAddAreaOpen(true); }}>
                  <Layers size={15} /> + Add Area
                </button>
                <button type="button" className="k-btn k-btn-primary" onClick={() => openAddTable(selectedSection.id)}>
                  <Plus size={15} /> Add Table
                </button>
              </>
            }
          />
          {areaTables.length === 0 ? (
            <EmptyState
              title={`No tables in ${selectedSection.name} yet`}
              description="Add tables to this area with chair counts to start assigning waiters."
              action={<button type="button" className="k-btn k-btn-primary" onClick={() => openAddTable(selectedSection.id)}>+ Add Table</button>}
            />
          ) : (
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(260px, 1fr))', gap: 16 }}>
              {areaTables.map((t) => (
                <div key={t.id} className="k-card" style={{ padding: 15 }}>
                  <div className="k-between">
                    <strong>Table {t.tableNumber}</strong>
                    <StatusBadge status={t.status} />
                  </div>
                  <TableVisualGraphic table={t} />
                  <div className="k-between" style={{ marginBottom: 8, fontSize: 12.5 }}>
                    <span className="k-badge k-badge-neutral"><Armchair size={13} /> {t.capacity} {t.capacity === 1 ? 'Chair' : 'Chairs'}</span>
                    {t.reservationName && <span className="k-muted">Res: {t.reservationName}</span>}
                  </div>
                  <div className="k-field" style={{ marginBottom: 10 }}>
                    <label className="k-label">Assigned Waiter</label>
                    <select
                      className="k-select"
                      value={t.assignedWaiterId ?? ''}
                      onChange={async (e) => {
                        const waiter = waiters.find((w) => w.userId === e.target.value);
                        await api.post(`/api/v1/tables/${t.id}/assign`, {
                          waiterId: waiter?.userId ?? '',
                          waiterName: waiter?.fullName ?? 'Unassigned',
                        });
                        pushToast(`Updated waiter on Table ${t.tableNumber}`, 'success');
                        await onReload();
                      }}
                    >
                      <option value="">Unassigned</option>
                      {waiters.map((w) => <option key={w.userId} value={w.userId}>{w.fullName}</option>)}
                    </select>
                  </div>
                  <div className="k-row" style={{ gap: 6 }}>
                    <button
                      type="button"
                      className="k-btn k-btn-sm"
                      disabled={t.status === 'AVAILABLE'}
                      onClick={async () => {
                        await api.post(`/api/v1/tables/${t.id}/assign`, { status: 'AVAILABLE' });
                        pushToast(`Table ${t.tableNumber} marked Available`, 'success');
                        await onReload();
                      }}
                    >
                      Mark Available
                    </button>
                    <button
                      type="button"
                      className="k-btn k-btn-sm"
                      disabled={t.status === 'RESERVED' || t.status === 'OCCUPIED'}
                      onClick={() => {
                        setReserveTarget(t);
                        setResForm({ reservationName: '', reservationPhone: '', reservationTime: '20:00', guestCount: t.capacity || 4 });
                      }}
                    >
                      Reserve
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </>
      ) : (
        <>
          <PageHeader
            title="Dining Areas & Waiter Control"
            subtitle="Click any area to open visual tables, assign waiters, or update reservations."
            actions={
              <>
                <button type="button" className="k-btn" onClick={() => { setNewAreaName(''); setAddAreaOpen(true); }}>
                  <Layers size={15} /> + Add Area
                </button>
                <button type="button" className="k-btn k-btn-primary" onClick={() => openAddTable()}>
                  <Plus size={15} /> Add Table
                </button>
              </>
            }
          />
          {sections.length === 0 ? (
            <EmptyState
              title="No dining areas created yet"
              description="Add a dining area (e.g. First Floor, Garden, Family Hall) to organize tables."
              action={<button type="button" className="k-btn k-btn-primary" onClick={() => setAddAreaOpen(true)}>+ Add Area</button>}
            />
          ) : (
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(260px, 1fr))', gap: 16 }}>
              {sections.map((sec) => {
                const st = areaStats.get(sec.id) ?? { tables: [], chairs: 0, available: 0, busy: 0 };
                return (
                  <button
                    key={sec.id}
                    type="button"
                    className="k-card"
                    onClick={() => setSelectedAreaId(sec.id)}
                    style={{ textAlign: 'left', cursor: 'pointer', display: 'flex', flexDirection: 'column', gap: 12, padding: 20 }}
                  >
                    <div className="k-between" style={{ width: '100%' }}>
                      <div className="k-row" style={{ gap: 8 }}>
                        <span style={{ width: 34, height: 34, borderRadius: 8, background: 'var(--sidebar-active)', color: 'var(--primary)', display: 'inline-flex', alignItems: 'center', justifyContent: 'center' }}>
                          <MapPin size={17} />
                        </span>
                        <div>
                          <div style={{ fontSize: 16, fontWeight: 700 }}>{sec.name}</div>
                          <div className="k-muted" style={{ fontSize: 12 }}>
                            {st.tables.length} Tables · {st.chairs} Chairs
                          </div>
                        </div>
                      </div>
                      <ArrowRight size={16} color="#9ca3af" />
                    </div>
                    <div className="k-between" style={{ width: '100%', paddingTop: 10, borderTop: '1px solid var(--border)', fontSize: 12.5 }}>
                      <div className="k-row" style={{ gap: 6 }}>
                        <span className="k-badge k-badge-success">{st.available} Available</span>
                        {st.busy > 0 && <span className="k-badge k-badge-warning">{st.busy} Active</span>}
                      </div>
                      <span style={{ color: 'var(--primary)', fontWeight: 600 }}>Open Tables →</span>
                    </div>
                  </button>
                );
              })}
            </div>
          )}
        </>
      )}

      <Modal open={addAreaOpen} title="Add Dining Area" onClose={() => setAddAreaOpen(false)}>
        <form
          onSubmit={async (e) => {
            e.preventDefault();
            setSaving(true);
            try {
              await api.post(`/api/v1/tables/sections?branchId=${activeBranchId}`, { name: newAreaName.trim() });
              pushToast('Dining area added', 'success');
              setAddAreaOpen(false);
              await onReload();
            } catch (err) {
              pushToast(err instanceof Error ? err.message : 'Unable to add area', 'error');
            } finally {
              setSaving(false);
            }
          }}
        >
          <div className="k-field">
            <label className="k-label">Area Name</label>
            <input className="k-input" required autoFocus placeholder="e.g. First Floor, Garden, AC Hall" value={newAreaName} onChange={(e) => setNewAreaName(e.target.value)} />
          </div>
          <div className="k-row" style={{ justifyContent: 'flex-end' }}>
            <button type="button" className="k-btn" onClick={() => setAddAreaOpen(false)}>Cancel</button>
            <button type="submit" className="k-btn k-btn-primary" disabled={saving || !newAreaName.trim()}>Create Area</button>
          </div>
        </form>
      </Modal>

      <Modal open={addTableOpen} title="Add Table to Area" onClose={() => setAddTableOpen(false)}>
        <form
          onSubmit={async (e) => {
            e.preventDefault();
            setSaving(true);
            try {
              await api.post(`/api/v1/tables?branchId=${activeBranchId}`, newTable);
              pushToast(`Table ${newTable.tableNumber} added`, 'success');
              setAddTableOpen(false);
              await onReload();
            } catch (err) {
              pushToast(err instanceof Error ? err.message : 'Unable to add table', 'error');
            } finally {
              setSaving(false);
            }
          }}
        >
          <div className="k-field">
            <label className="k-label">1. Select Area</label>
            <select className="k-select" required value={newTable.sectionId} onChange={(e) => setNewTable({ ...newTable, sectionId: e.target.value })}>
              {sections.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
            </select>
          </div>
          <div className="k-grid k-grid-2">
            <div className="k-field">
              <label className="k-label">2. Table Number / Name</label>
              <input className="k-input" required value={newTable.tableNumber} onChange={(e) => setNewTable({ ...newTable, tableNumber: e.target.value })} />
            </div>
            <div className="k-field">
              <label className="k-label">3. Chairs</label>
              <input className="k-input" type="number" min={1} max={100} required value={newTable.capacity} onChange={(e) => setNewTable({ ...newTable, capacity: Number(e.target.value) })} />
            </div>
          </div>
          <div className="k-row" style={{ justifyContent: 'flex-end' }}>
            <button type="button" className="k-btn" onClick={() => setAddTableOpen(false)}>Cancel</button>
            <button type="submit" className="k-btn k-btn-primary" disabled={saving || !newTable.sectionId}>Create Table</button>
          </div>
        </form>
      </Modal>

      <Modal open={Boolean(reserveTarget)} title={`Reserve Table ${reserveTarget?.tableNumber ?? ''}`} onClose={() => setReserveTarget(null)}>
        {reserveTarget && (
          <form
            onSubmit={async (e) => {
              e.preventDefault();
              await api.post(`/api/v1/tables/${reserveTarget.id}/assign`, { status: 'RESERVED', ...resForm });
              pushToast(`Table ${reserveTarget.tableNumber} reserved`, 'success');
              setReserveTarget(null);
              await onReload();
            }}
          >
            <div className="k-grid k-grid-2">
              <div className="k-field"><label className="k-label">Guest Name</label><input className="k-input" required value={resForm.reservationName} onChange={(e) => setResForm({ ...resForm, reservationName: e.target.value })} /></div>
              <div className="k-field"><label className="k-label">Phone</label><input className="k-input" value={resForm.reservationPhone} onChange={(e) => setResForm({ ...resForm, reservationPhone: e.target.value })} /></div>
              <div className="k-field"><label className="k-label">Time</label><input className="k-input" value={resForm.reservationTime} onChange={(e) => setResForm({ ...resForm, reservationTime: e.target.value })} /></div>
              <div className="k-field"><label className="k-label">Guests</label><input className="k-input" type="number" min={1} value={resForm.guestCount} onChange={(e) => setResForm({ ...resForm, guestCount: Number(e.target.value) })} /></div>
            </div>
            <button type="submit" className="k-btn k-btn-primary">Confirm Reservation</button>
          </form>
        )}
      </Modal>
    </>
  );
}
