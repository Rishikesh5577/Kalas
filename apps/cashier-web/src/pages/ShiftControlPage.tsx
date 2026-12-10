import React, { useState } from 'react';
import { PageHeader, StatusBadge } from '../core/ui';
import type { KalasApiClient } from '../core/api';
import { formatMoneyMinor } from '../core/permissions';
import type { CashShiftDto } from '../core/contracts';

export function ShiftControlPage({
  api,
  activeBranchId,
  activeShift,
  shifts,
  onReload,
  pushToast,
}: {
  api: KalasApiClient;
  activeBranchId: string;
  activeShift: CashShiftDto | null;
  shifts: CashShiftDto[];
  onReload: () => Promise<void>;
  pushToast: (msg: string, kind?: 'info' | 'success' | 'error') => void;
}) {
  const [openingFloatMinor, setOpeningFloatMinor] = useState(500000);
  const [countedCashMinor, setCountedCashMinor] = useState(500000);
  const [closeNotes, setCloseNotes] = useState('');

  const handleOpen = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await api.post('/api/v1/cash-shifts/open', { branchId: activeBranchId, openingFloatMinor });
      pushToast('Cash shift opened', 'success');
      await onReload();
    } catch (err) {
      pushToast(err instanceof Error ? err.message : 'Unable to open shift', 'error');
    }
  };

  const handleClose = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeShift) return;
    try {
      await api.post(`/api/v1/cash-shifts/${activeShift.id}/close`, { countedCashMinor, notes: closeNotes });
      pushToast('Shift closed & reconciled', 'success');
      setCloseNotes('');
      await onReload();
    } catch (err) {
      pushToast(err instanceof Error ? err.message : 'Unable to close shift', 'error');
    }
  };

  return (
    <div style={{ padding: 20 }}>
      <PageHeader title="Cash Shift Open & Close" subtitle="Reconcile expected drawer cash against physical count." />
      <div className="k-grid k-grid-2">
        {!activeShift ? (
          <form className="k-card" onSubmit={handleOpen}>
            <h3 className="k-card-title">Open Cash Shift</h3>
            <div className="k-field"><label className="k-label">Opening Float (₹)</label><input className="k-input" type="number" step="1" value={openingFloatMinor / 100} onChange={(e) => setOpeningFloatMinor(Math.round(Number(e.target.value) * 100))} /></div>
            <button type="submit" className="pp-btn-red">Open Shift</button>
          </form>
        ) : (
          <form className="k-card" onSubmit={handleClose}>
            <h3 className="k-card-title">Close Active Shift</h3>
            <div>Expected Cash: <strong>{formatMoneyMinor(activeShift.expectedCashMinor)}</strong></div>
            <div className="k-field" style={{ marginTop: 10 }}><label className="k-label">Counted Cash (₹)</label><input className="k-input" type="number" step="1" value={countedCashMinor / 100} onChange={(e) => setCountedCashMinor(Math.round(Number(e.target.value) * 100))} /></div>
            <div className="k-field"><label className="k-label">Variance Notes</label><input className="k-input" value={closeNotes} onChange={(e) => setCloseNotes(e.target.value)} /></div>
            <button type="submit" className="pp-btn-red">Close & Submit Shift</button>
          </form>
        )}
        <div className="k-card">
          <h3 className="k-card-title">Shift History</h3>
          {shifts.map((sh) => (
            <div key={sh.id} className="k-between" style={{ padding: '8px 0', borderBottom: '1px solid var(--border)' }}>
              <div><strong>{sh.cashierName}</strong><div className="k-muted">Expected: {formatMoneyMinor(sh.expectedCashMinor)}</div></div>
              <StatusBadge status={sh.status} />
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
