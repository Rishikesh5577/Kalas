import React, { useEffect, useState } from 'react';
import { PageHeader, StatusBadge } from '../core/ui';
import type { KalasApiClient } from '../core/api';
import type { IngredientDto, PurchaseOrderDto, SupplierDto } from '../core/contracts';

export function PurchaseRequestsPage({
  api,
  activeBranchId,
  suppliers,
  ingredients,
  pos,
  onReload,
  pushToast,
}: {
  api: KalasApiClient;
  activeBranchId: string;
  suppliers: SupplierDto[];
  ingredients: IngredientDto[];
  pos: PurchaseOrderDto[];
  onReload: () => Promise<void>;
  pushToast: (msg: string, kind?: 'info' | 'success' | 'error') => void;
}) {
  const [poForm, setPoForm] = useState({ supplierId: '', ingredientId: '', quantity: 10 });

  useEffect(() => {
    if (!poForm.supplierId && suppliers.length > 0) setPoForm((p) => ({ ...p, supplierId: suppliers[0].id }));
    if (!poForm.ingredientId && ingredients.length > 0) setPoForm((p) => ({ ...p, ingredientId: ingredients[0].id }));
  }, [ingredients, poForm.ingredientId, poForm.supplierId, suppliers]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const ing = ingredients.find((i) => i.id === poForm.ingredientId);
    if (!ing) return;
    try {
      await api.post(`/api/v1/purchases/requests?branchId=${activeBranchId}`, {
        supplierId: poForm.supplierId,
        items: [{ ingredientId: ing.id, ingredientName: ing.name, quantity: poForm.quantity, unit: ing.unit, unitCostMinor: ing.unitCostMinor }],
      });
      pushToast('Purchase request submitted', 'success');
      await onReload();
    } catch (err) {
      pushToast(err instanceof Error ? err.message : 'Unable to submit purchase request', 'error');
    }
  };

  return (
    <>
      <PageHeader title="Purchase Requests" subtitle="Raise branch purchase requests for owner approval." />
      <div className="k-grid k-grid-2">
        <form className="k-card" onSubmit={handleSubmit}>
          <h3 className="k-card-title">New Purchase Request</h3>
          <div className="k-field">
            <label className="k-label">Supplier</label>
            <select className="k-select" value={poForm.supplierId} onChange={(e) => setPoForm({ ...poForm, supplierId: e.target.value })}>
              {suppliers.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
            </select>
          </div>
          <div className="k-field">
            <label className="k-label">Ingredient</label>
            <select className="k-select" value={poForm.ingredientId} onChange={(e) => setPoForm({ ...poForm, ingredientId: e.target.value })}>
              {ingredients.map((i) => <option key={i.id} value={i.id}>{i.name}</option>)}
            </select>
          </div>
          <div className="k-field"><label className="k-label">Quantity</label><input className="k-input" type="number" min={1} value={poForm.quantity} onChange={(e) => setPoForm({ ...poForm, quantity: Number(e.target.value) })} /></div>
          <button type="submit" className="k-btn k-btn-primary">Submit Request</button>
        </form>
        <div className="k-card">
          <h3 className="k-card-title">Recent Purchase Requests</h3>
          {pos.map((po) => (
            <div key={po.id} className="k-between" style={{ padding: '8px 0', borderBottom: '1px solid var(--border)' }}>
              <div><strong className="k-mono">{po.poNumber}</strong> · {po.supplierName}</div>
              <StatusBadge status={po.status} />
            </div>
          ))}
        </div>
      </div>
    </>
  );
}
