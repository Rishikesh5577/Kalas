import { PageHeader, StatusBadge } from '../core/ui';
import type { IngredientDto } from '../core/contracts';

export function InventoryPage({ ingredients }: { ingredients: IngredientDto[] }) {
  return (
    <>
      <PageHeader title="Branch Inventory" subtitle="Current stock levels and reorder status." />
      <div className="k-table-wrap">
        <table className="k-table">
          <thead><tr><th>Ingredient</th><th>Quantity</th><th>Threshold</th><th>Status</th></tr></thead>
          <tbody>
            {ingredients.map((i) => (
              <tr key={i.id}>
                <td><strong>{i.name}</strong></td>
                <td>{i.currentQuantity.toFixed(2)} {i.unit}</td>
                <td>{i.reorderThreshold} {i.unit}</td>
                <td><StatusBadge status={i.lowStock ? 'PAST_DUE' : 'AVAILABLE'} /></td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </>
  );
}
