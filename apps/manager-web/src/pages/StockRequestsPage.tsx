import React, { useEffect, useState } from 'react';
import { PageHeader } from '../core/ui';
import type { KalasApiClient } from '../core/api';
import type { IngredientDto } from '../core/contracts';

export function StockRequestsPage({
  api,
  activeBranchId,
  ingredients,
  onReload,
  pushToast,
}: {
  api: KalasApiClient;
  activeBranchId: string;
  ingredients: IngredientDto[];
  onReload: () => Promise<void>;
  pushToast: (msg: string, kind?: 'info' | 'success' | 'error') => void;
}) {
  const [wastageForm, setWastageForm] = useState({ ingredientId: '', deltaQuantity: -1, reason: 'Spoilage / Prep wastage' });

  useEffect(() => {
    if (!wastageForm.ingredientId && ingredients.length > 0) {
      setWastageForm((p) => ({ ...p, ingredientId: ingredients[0].id }));
    }
  }, [ingredients, wastageForm.ingredientId]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await api.post(`/api/v1/inventory/adjustments?branchId=${activeBranchId}`, {
        ...wastageForm,
        movementType: wastageForm.deltaQuantity < 0 ? 'WASTAGE' : 'ADJUSTMENT',
      });
      pushToast('Stock movement logged', 'success');
      await onReload();
    } catch (err) {
      pushToast(err instanceof Error ? err.message : 'Unable to adjust stock', 'error');
    }
  };

  return (
    <>
      <PageHeader title="Stock Adjustments & Wastage" subtitle="Every adjustment records a mandatory reason and audit entry." />
      <form className="k-card" style={{ maxWidth: 520 }} onSubmit={handleSubmit}>
        <div className="k-field">
          <label className="k-label">Ingredient</label>
          <select className="k-select" value={wastageForm.ingredientId} onChange={(e) => setWastageForm({ ...wastageForm, ingredientId: e.target.value })}>
            {ingredients.map((i) => <option key={i.id} value={i.id}>{i.name} ({i.currentQuantity} {i.unit})</option>)}
          </select>
        </div>
        <div className="k-field"><label className="k-label">Delta Quantity (negative for wastage)</label><input className="k-input" type="number" step="0.1" value={wastageForm.deltaQuantity} onChange={(e) => setWastageForm({ ...wastageForm, deltaQuantity: Number(e.target.value) })} /></div>
        <div className="k-field"><label className="k-label">Reason</label><input className="k-input" required value={wastageForm.reason} onChange={(e) => setWastageForm({ ...wastageForm, reason: e.target.value })} /></div>
        <button type="submit" className="k-btn k-btn-primary">Submit Adjustment</button>
      </form>
    </>
  );
}
