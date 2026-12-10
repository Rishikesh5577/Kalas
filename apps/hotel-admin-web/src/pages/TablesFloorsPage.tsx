import React, { useEffect, useState } from 'react';
import { PageHeader, StatusBadge } from '../core/ui';
import type { KalasApiClient } from '../core/api';
import type { DiningTableDto, FloorSectionDto } from '../core/contracts';

export function TablesFloorsPage({
  api,
  activeBranchId,
  sections,
  tables,
  onReload,
  pushToast,
}: {
  api: KalasApiClient;
  activeBranchId: string;
  sections: FloorSectionDto[];
  tables: DiningTableDto[];
  onReload: () => Promise<void>;
  pushToast: (msg: string, kind?: 'info' | 'success' | 'error') => void;
}) {
  const [newSectionName, setNewSectionName] = useState('');
  const [newTable, setNewTable] = useState({ sectionId: '', tableNumber: '', capacity: 4 });

  useEffect(() => {
    if (!newTable.sectionId && sections.length > 0) {
      setNewTable((p) => ({ ...p, sectionId: sections[0].id }));
    }
  }, [sections, newTable.sectionId]);

  const handleAddTable = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await api.post(`/api/v1/tables?branchId=${activeBranchId}`, newTable);
      pushToast('Table added', 'success');
      setNewTable({ ...newTable, tableNumber: '' });
      await onReload();
    } catch (err) {
      pushToast(err instanceof Error ? err.message : 'Unable to add table', 'error');
    }
  };

  const handleAddSection = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newSectionName.trim()) return;
    try {
      await api.post(`/api/v1/tables/sections?branchId=${activeBranchId}`, { name: newSectionName.trim() });
      setNewSectionName('');
      pushToast('Floor section added', 'success');
      await onReload();
    } catch (err) {
      pushToast(err instanceof Error ? err.message : 'Unable to add floor section', 'error');
    }
  };

  return (
    <>
      <PageHeader title="Tables & Floor Plans" subtitle="Manage dining sections and table capacities for the selected branch." />
      <div className="k-grid k-grid-2" style={{ marginBottom: 16 }}>
        <form className="k-card" onSubmit={handleAddTable}>
          <h3 className="k-card-title">Add Dining Table</h3>
          <div className="k-row">
            <select className="k-select" style={{ flex: 1 }} value={newTable.sectionId} onChange={(e) => setNewTable({ ...newTable, sectionId: e.target.value })}>
              {sections.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
            </select>
            <input className="k-input" style={{ width: 110 }} placeholder="Table #" required value={newTable.tableNumber} onChange={(e) => setNewTable({ ...newTable, tableNumber: e.target.value })} />
            <input className="k-input" style={{ width: 90 }} type="number" min={1} value={newTable.capacity} onChange={(e) => setNewTable({ ...newTable, capacity: Number(e.target.value) })} />
            <button type="submit" className="k-btn k-btn-primary">Add Table</button>
          </div>
        </form>
        <form className="k-card" onSubmit={handleAddSection}>
          <h3 className="k-card-title">Floor Sections ({sections.length})</h3>
          <div className="k-row" style={{ marginBottom: 10 }}>
            <input className="k-input" style={{ flex: 1 }} placeholder="e.g. Ground Floor, Basement, Party Hall" value={newSectionName} onChange={(e) => setNewSectionName(e.target.value)} />
            <button type="submit" className="k-btn">+ Add Floor</button>
          </div>
          <div className="k-row">{sections.map((s) => <span key={s.id} className="k-badge k-badge-info">{s.name}</span>)}</div>
        </form>
      </div>
      <div className="k-grid k-grid-4">
        {tables.map((t) => (
          <div key={t.id} className="k-card">
            <div className="k-between"><strong>Table {t.tableNumber}</strong><StatusBadge status={t.status} /></div>
            <div className="k-muted" style={{ marginTop: 6 }}>{t.sectionName} · {t.capacity} seats</div>
            <div className="k-muted" style={{ marginTop: 4 }}>Waiter: {t.assignedWaiterName ?? 'Unassigned'}</div>
          </div>
        ))}
      </div>
    </>
  );
}
