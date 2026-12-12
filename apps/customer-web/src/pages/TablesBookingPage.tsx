import { useMemo, useState } from 'react';
import { Calendar, CheckCircle2, RefreshCw, Users, Utensils } from 'lucide-react';
import { EmptyState, Modal, PageHeader, StatusBadge } from '../core/ui';
import type {
  FloorSectionDto,
  PublicRestaurantDto,
  PublicTableAvailabilityDto,
  UserProfileDto,
} from '../core/contracts';

export function TablesBookingPage({
  user,
  selectedRestaurant,
  sections,
  tables,
  selectedTableId,
  selectedChairNumbers,
  bookedTable,
  onRefresh,
  onChooseDineInSeat,
  onBookFullTable,
  onGoDiscover,
}: {
  user: UserProfileDto | null;
  selectedRestaurant: PublicRestaurantDto | null;
  sections: FloorSectionDto[];
  tables: PublicTableAvailabilityDto[];
  selectedTableId: string;
  selectedChairNumbers: number[];
  bookedTable: { tableNumber: string; reservationTime: string; guestCount: number } | null;
  onRefresh: () => Promise<void>;
  onChooseDineInSeat: (table: PublicTableAvailabilityDto, chairNumbers: number[]) => void;
  onBookFullTable: (payload: {
    tableId: string;
    customerName: string;
    customerPhone: string;
    reservationTime: string;
    guestCount: number;
  }) => Promise<void>;
  onGoDiscover: () => void;
}) {
  const [selectedAreaId, setSelectedAreaId] = useState<string>('ALL');
  const [chairDraftByTable, setChairDraftByTable] = useState<Record<string, number[]>>({});
  const [bookingTable, setBookingTable] = useState<PublicTableAvailabilityDto | null>(null);
  const [bookingForm, setBookingForm] = useState({
    customerName: user?.fullName ?? '',
    customerPhone: '',
    reservationTime: '20:00',
    guestCount: 4,
  });
  const [bookingBusy, setBookingBusy] = useState(false);

  const areaGroups = useMemo(() => {
    const map = new Map<string, { id: string; name: string; tables: PublicTableAvailabilityDto[] }>();
    for (const s of sections) {
      map.set(s.id, { id: s.id, name: s.name, tables: [] });
    }
    for (const t of tables) {
      const bucket = map.get(t.sectionId);
      if (bucket) {
        bucket.tables.push(t);
      } else {
        const key = `__sec:${t.sectionName || 'Dining Area'}`;
        const existing = map.get(key) ?? { id: key, name: t.sectionName || 'Dining Area', tables: [] };
        existing.tables.push(t);
        map.set(key, existing);
      }
    }
    return Array.from(map.values()).filter((g) => g.tables.length > 0);
  }, [sections, tables]);

  const visibleGroups = selectedAreaId === 'ALL'
    ? areaGroups
    : areaGroups.filter((g) => g.id === selectedAreaId);

  if (!selectedRestaurant) {
    return (
      <EmptyState
        title="No restaurant selected"
        description="Choose a restaurant first to browse tables and book a seat."
        action={<button type="button" className="k-btn k-btn-primary" onClick={onGoDiscover}>Discover Restaurants</button>}
      />
    );
  }

  const toggleChair = (tableId: string, chair: number) => {
    setChairDraftByTable((prev) => {
      const curr = prev[tableId] ?? [];
      const next = curr.includes(chair) ? curr.filter((c) => c !== chair) : [...curr, chair].sort((a, b) => a - b);
      return { ...prev, [tableId]: next };
    });
  };

  return (
    <>
      <PageHeader
        title={`${selectedRestaurant.tenantName} — Tables & Booking`}
        subtitle="Book a full table in advance, or pick a full table / specific free chair(s) to dine in and order directly."
        actions={
          <button type="button" className="k-btn k-btn-sm" onClick={() => void onRefresh()}>
            <RefreshCw size={14} /> Refresh Availability
          </button>
        }
      />

      {bookedTable && (
        <div className="k-banner k-banner-info" style={{ marginBottom: 14 }}>
          <span>
            <CheckCircle2 size={15} style={{ verticalAlign: 'text-bottom', marginRight: 6 }} />
            <strong>Table {bookedTable.tableNumber} Reserved!</strong> Slot: {bookedTable.reservationTime} · {bookedTable.guestCount} Guests.
          </span>
        </div>
      )}

      {areaGroups.length > 1 && (
        <div className="k-row" style={{ marginBottom: 14 }}>
          <button
            type="button"
            className={`k-btn k-btn-sm ${selectedAreaId === 'ALL' ? 'k-btn-primary' : ''}`}
            onClick={() => setSelectedAreaId('ALL')}
          >
            All Areas ({tables.length})
          </button>
          {areaGroups.map((g) => (
            <button
              key={g.id}
              type="button"
              className={`k-btn k-btn-sm ${selectedAreaId === g.id ? 'k-btn-primary' : ''}`}
              onClick={() => setSelectedAreaId(g.id)}
            >
              {g.name} ({g.tables.length})
            </button>
          ))}
        </div>
      )}

      {tables.length === 0 ? (
        <EmptyState
          title="No tables configured for online view"
          description="You can still place Pickup or Delivery orders from the Menu."
        />
      ) : (
        visibleGroups.map((grp) => (
          <div key={grp.id} style={{ marginBottom: 22 }}>
            <h2 style={{ fontSize: 16, marginBottom: 10 }}>{grp.name}</h2>
            <div className="k-grid k-grid-3">
              {grp.tables.map((tbl) => {
                const draftChairs = chairDraftByTable[tbl.id] ?? (selectedTableId === tbl.id ? selectedChairNumbers : []);
                const canBookFull = tbl.status === 'AVAILABLE' && tbl.occupiedChairs.length === 0 && !tbl.fullTableOccupied;
                const isSelectedTable = selectedTableId === tbl.id;
                const badgeStatus = tbl.status === 'RESERVED'
                  ? 'RESERVED'
                  : tbl.fullTableOccupied || tbl.freeChairs.length === 0
                  ? 'OCCUPIED'
                  : 'AVAILABLE';

                return (
                  <div
                    key={tbl.id}
                    className="k-card"
                    style={{
                      borderColor: isSelectedTable ? 'var(--primary)' : undefined,
                      display: 'flex',
                      flexDirection: 'column',
                      gap: 10,
                    }}
                  >
                    <div className="k-between">
                      <div>
                        <strong style={{ fontSize: 16 }}>Table {tbl.tableNumber}</strong>
                        <div className="k-muted" style={{ fontSize: 12 }}>
                          <Users size={12} style={{ verticalAlign: 'text-bottom', marginRight: 4 }} />
                          {tbl.freeChairs.length}/{tbl.capacity} Chairs Free
                        </div>
                      </div>
                      <StatusBadge status={badgeStatus} />
                    </div>

                    {tbl.status === 'RESERVED' && tbl.reservationTime && (
                      <div className="k-muted" style={{ fontSize: 12 }}>
                        Reserved slot: {tbl.reservationTime}
                      </div>
                    )}

                    {tbl.status !== 'RESERVED' && (
                      <div>
                        <div style={{ fontSize: 11.5, fontWeight: 600, marginBottom: 6, color: 'var(--text-muted)' }}>
                          Select Chair(s) for Dine-In Order:
                        </div>
                        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
                          {Array.from({ length: tbl.capacity }, (_, i) => i + 1).map((c) => {
                            const occupied = tbl.occupiedChairs.includes(c) || !tbl.freeChairs.includes(c);
                            const picked = draftChairs.includes(c);
                            return (
                              <button
                                key={c}
                                type="button"
                                disabled={occupied}
                                className={`k-btn k-btn-sm ${picked ? 'k-btn-primary' : ''}`}
                                style={{
                                  padding: '4px 9px',
                                  fontSize: 11.5,
                                  opacity: occupied ? 0.5 : 1,
                                  background: occupied ? '#fef3c7' : undefined,
                                  color: occupied ? '#92400e' : undefined,
                                }}
                                onClick={() => toggleChair(tbl.id, c)}
                              >
                                {occupied ? `C${c} Busy` : picked ? `✓ C${c}` : `C${c}`}
                              </button>
                            );
                          })}
                        </div>
                      </div>
                    )}

                    <div className="k-row" style={{ marginTop: 'auto', gap: 6 }}>
                      {canBookFull && (
                        <>
                          <button
                            type="button"
                            className="k-btn k-btn-sm k-btn-primary"
                            onClick={() => onChooseDineInSeat(tbl, [])}
                          >
                            <Utensils size={13} /> Order Full Table
                          </button>
                          <button
                            type="button"
                            className="k-btn k-btn-sm"
                            onClick={() => {
                              setBookingForm({
                                customerName: user?.fullName ?? '',
                                customerPhone: '',
                                reservationTime: '20:00',
                                guestCount: tbl.capacity,
                              });
                              setBookingTable(tbl);
                            }}
                          >
                            <Calendar size={13} /> Book Full Table
                          </button>
                        </>
                      )}

                      {tbl.freeChairs.length > 0 && (
                        <button
                          type="button"
                          className="k-btn k-btn-sm k-btn-success"
                          disabled={draftChairs.length === 0}
                          onClick={() => onChooseDineInSeat(tbl, draftChairs)}
                        >
                          Order Selected ({draftChairs.length > 0 ? draftChairs.map((c) => `C${c}`).join(',') : 'Pick Chair'})
                        </button>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        ))
      )}

      <Modal
        open={Boolean(bookingTable)}
        title={`Book Full Table ${bookingTable?.tableNumber ?? ''}`}
        onClose={() => setBookingTable(null)}
      >
        {bookingTable && (
          <form
            onSubmit={async (e) => {
              e.preventDefault();
              setBookingBusy(true);
              try {
                await onBookFullTable({
                  tableId: bookingTable.id,
                  customerName: bookingForm.customerName,
                  customerPhone: bookingForm.customerPhone,
                  reservationTime: bookingForm.reservationTime,
                  guestCount: bookingForm.guestCount,
                });
                setBookingTable(null);
              } finally {
                setBookingBusy(false);
              }
            }}
          >
            <div className="k-muted" style={{ marginBottom: 12 }}>
              {bookingTable.sectionName} · Full Table Capacity: {bookingTable.capacity} Chairs
            </div>
            {!user && (
              <div className="k-field">
                <label className="k-label">Your Name</label>
                <input
                  className="k-input"
                  required
                  value={bookingForm.customerName}
                  onChange={(e) => setBookingForm({ ...bookingForm, customerName: e.target.value })}
                />
              </div>
            )}
            <div className="k-field">
              <label className="k-label">Phone Number</label>
              <input
                className="k-input"
                required
                placeholder="10-digit mobile number"
                value={bookingForm.customerPhone}
                onChange={(e) => setBookingForm({ ...bookingForm, customerPhone: e.target.value })}
              />
            </div>
            <div className="k-grid k-grid-2">
              <div className="k-field">
                <label className="k-label">Arrival Time</label>
                <input
                  className="k-input"
                  required
                  value={bookingForm.reservationTime}
                  onChange={(e) => setBookingForm({ ...bookingForm, reservationTime: e.target.value })}
                />
              </div>
              <div className="k-field">
                <label className="k-label">Number of Guests (Max {bookingTable.capacity})</label>
                <input
                  className="k-input"
                  type="number"
                  min={1}
                  max={bookingTable.capacity}
                  required
                  value={bookingForm.guestCount}
                  onChange={(e) => setBookingForm({ ...bookingForm, guestCount: Number(e.target.value) })}
                />
              </div>
            </div>
            <div className="k-row" style={{ justifyContent: 'flex-end', marginTop: 10 }}>
              <button type="button" className="k-btn" onClick={() => setBookingTable(null)}>Cancel</button>
              <button type="submit" className="k-btn k-btn-primary" disabled={bookingBusy}>
                {bookingBusy ? 'Booking...' : 'Confirm Full Table Booking'}
              </button>
            </div>
          </form>
        )}
      </Modal>
    </>
  );
}
