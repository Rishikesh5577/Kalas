import React, { useState } from 'react';
import { PageHeader } from '../core/ui';
import type { KalasApiClient } from '../core/api';
import { formatMoneyMinor } from '../core/permissions';
import type { CashShiftDto } from '../core/contracts';

export function CashDrawerPage({
  api,
  activeShift,
  onReload,
  pushToast,
}: {
  api: KalasApiClient;
  activeShift: CashShiftDto | null;
  onReload: () => Promise<void>;
  pushToast: (msg: string, kind?: 'info' | 'success' | 'error') => void;
}) {
  const [cashMove, setCashMove] = useState({ type: 'CASH_IN', amountMinor: 50000, reason: '' });

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeShift) return;
    try {
      await api.post(`/api/v1/cash-shifts/${activeShift.id}/movements`, cashMove);
      pushToast('Cash movement recorded', 'success');
      setCashMove({ ...cashMove, reason: '' });
      await onReload();
    } catch (err) {
      pushToast(err instanceof Error ? err.message : 'Unable to record movement', 'error');
    }
  };

  return (
    <div style={{ padding: 20 }}>
      <PageHeader title="Cash Drawer Movements" subtitle="Record petty cash payouts, safe drops, or float additions." />
      {activeShift ? (
        <div className="k-grid k-grid-2">
          <form className="k-card" onSubmit={handleSubmit}>
            <h3 className="k-card-title">Log Cash Movement</h3>
            <div className="k-field">
              <label className="k-label">Type</label>
              <select className="k-select" value={cashMove.type} onChange={(e) => setCashMove({ ...cashMove, type: e.target.value })}>
                <option value="CASH_IN">CASH_IN</option>
                <option value="CASH_OUT">CASH_OUT</option>
                <option value="SAFE_DROP">SAFE_DROP</option>
              </select>
            </div>
            <div className="k-field"><label className="k-label">Amount (₹)</label><input className="k-input" type="number" step="1" min={1} value={cashMove.amountMinor / 100} onChange={(e) => setCashMove({ ...cashMove, amountMinor: Math.round(Number(e.target.value) * 100) })} /></div>
            <div className="k-field"><label className="k-label">Reason</label><input className="k-input" required value={cashMove.reason} onChange={(e) => setCashMove({ ...cashMove, reason: e.target.value })} /></div>
            <button type="submit" className="pp-btn-red">Record Movement</button>
          </form>
          <div className="k-card">
            <h3 className="k-card-title">Current Shift Movements</h3>
            {activeShift.movements.map((mv) => (
              <div key={mv.id} className="k-between" style={{ padding: '7px 0', borderBottom: '1px solid var(--border)' }}>
                <div><strong>{mv.type}</strong><div className="k-muted">{mv.reason}</div></div>
                <strong>{formatMoneyMinor(mv.amountMinor)}</strong>
              </div>
            ))}
          </div>
        </div>
      ) : (
        <div className="k-banner k-banner-warning">Open a cash shift first under Shift Open / Close.</div>
      )}
    </div>
  );
}
