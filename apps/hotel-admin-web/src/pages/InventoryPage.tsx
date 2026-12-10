import React, { useState } from 'react';
import { PageHeader, StatusBadge } from '../core/ui';
import type { KalasApiClient } from '../core/api';
import { formatMoneyMinor } from '../core/permissions';
import type { IngredientDto } from '../core/contracts';

export function InventoryPage({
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
  const [newIngredient, setNewIngredient] = useState({ name: '', unit: 'kg', currentQuantity: 10, reorderThreshold: 3, unitCostMinor: 15000 });

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await api.post(`/api/v1/inventory/ingredients?branchId=${activeBranchId}`, newIngredient);
      pushToast('Ingredient added', 'success');
      setNewIngredient({ ...newIngredient, name: '' });
      await onReload();
    } catch (err) {
      pushToast(err instanceof Error ? err.message : 'Unable to add ingredient', 'error');
    }
  };

  return (
    <>
      <PageHeader title="Inventory & Recipes" subtitle="Auto-deducted on order confirmation; manual wastage/adjustments audited." />
      <form className="k-card" style={{ marginBottom: 16 }} onSubmit={handleSubmit}>
        <h3 className="k-card-title">Add Ingredient</h3>
        <div className="k-row">
          <input className="k-input" style={{ flex: 2 }} placeholder="Ingredient name" required value={newIngredient.name} onChange={(e) => setNewIngredient({ ...newIngredient, name: e.target.value })} />
          <input className="k-input" style={{ width: 90 }} placeholder="kg" value={newIngredient.unit} onChange={(e) => setNewIngredient({ ...newIngredient, unit: e.target.value })} />
          <input className="k-input" style={{ width: 100 }} type="number" step="0.1" value={newIngredient.currentQuantity} onChange={(e) => setNewIngredient({ ...newIngredient, currentQuantity: Number(e.target.value) })} />
          <input className="k-input" style={{ width: 100 }} type="number" step="0.1" value={newIngredient.reorderThreshold} onChange={(e) => setNewIngredient({ ...newIngredient, reorderThreshold: Number(e.target.value) })} />
          <button type="submit" className="k-btn k-btn-primary">Add</button>
        </div>
      </form>
      <div className="k-table-wrap">
        <table className="k-table">
          <thead><tr><th>Ingredient</th><th>Stock</th><th>Reorder Threshold</th><th>Unit Cost</th><th>Alert</th><th>Quick Adjust</th></tr></thead>
          <tbody>
            {ingredients.map((ing) => (
              <tr key={ing.id}>
                <td><strong>{ing.name}</strong></td>
                <td>{ing.currentQuantity.toFixed(2)} {ing.unit}</td>
                <td>{ing.reorderThreshold} {ing.unit}</td>
                <td>{formatMoneyMinor(ing.unitCostMinor, ing.currency)}</td>
                <td><StatusBadge status={ing.lowStock ? 'PAST_DUE' : 'AVAILABLE'} /></td>
                <td>
                  <button type="button" className="k-btn k-btn-sm" onClick={async () => {
                    await api.post(`/api/v1/inventory/adjustments?branchId=${activeBranchId}`, {
                      ingredientId: ing.id, movementType: 'ADJUSTMENT', deltaQuantity: 5, reason: 'Owner stock top-up',
                    });
                    await onReload();
                  }}>+5 {ing.unit}</button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </>
  );
}
