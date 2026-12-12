import { PageHeader } from '../core/ui';
import { formatMoneyMinor } from '../core/permissions';
import { getChannelBasePriceMinor } from '../VariationAddonModal';
import type { MenuCategoryDto, MenuItemDto, OrderType, PublicRestaurantDto } from '../core/contracts';

export function MenuPage({
  selectedRestaurant,
  categories,
  menuItems,
  orderType,
  selectedSeatLabel,
  cartCount,
  onChangeOrderType,
  onOpenTablePicker,
  onViewCart,
  onAddToCart,
}: {
  selectedRestaurant: PublicRestaurantDto | null;
  categories: MenuCategoryDto[];
  menuItems: MenuItemDto[];
  orderType: OrderType;
  selectedSeatLabel?: string;
  cartCount: number;
  onChangeOrderType: (t: OrderType) => void;
  onOpenTablePicker: () => void;
  onViewCart: () => void;
  onAddToCart: (item: MenuItemDto) => void;
}) {
  return (
    <>
      <PageHeader
        title={selectedRestaurant ? `${selectedRestaurant.tenantName} Menu` : 'Menu'}
        subtitle="Prices, taxes, and fees are verified server-side at checkout."
        actions={
          <div className="k-row">
            <button
              type="button"
              className={`k-btn k-btn-sm ${orderType === 'DINE_IN' ? 'k-btn-primary' : ''}`}
              onClick={() => onChangeOrderType('DINE_IN')}
            >
              Dine In
            </button>
            <button
              type="button"
              className={`k-btn k-btn-sm ${orderType === 'ONLINE_PICKUP' ? 'k-btn-primary' : ''}`}
              onClick={() => onChangeOrderType('ONLINE_PICKUP')}
            >
              Pickup
            </button>
            <button
              type="button"
              className={`k-btn k-btn-sm ${orderType === 'DELIVERY' ? 'k-btn-primary' : ''}`}
              onClick={() => onChangeOrderType('DELIVERY')}
            >
              Delivery
            </button>
            {cartCount > 0 && (
              <button type="button" className="k-btn k-btn-primary" onClick={onViewCart}>
                View Cart ({cartCount})
              </button>
            )}
          </div>
        }
      />
      {orderType === 'DINE_IN' && (
        <div className="k-banner k-banner-info" style={{ marginBottom: 16 }}>
          <span>
            <strong>Dine-In Seat:</strong> {selectedSeatLabel || 'No specific table (Walk-In NA)'}
          </span>
          <button type="button" className="k-btn k-btn-sm k-btn-primary" onClick={onOpenTablePicker}>
            {selectedSeatLabel ? 'Change Table / Chair' : 'Pick Table / Chair'}
          </button>
        </div>
      )}
      {categories.map((cat) => {
        const items = menuItems.filter((m) => m.categoryId === cat.id);
        if (items.length === 0) return null;
        return (
          <div key={cat.id} style={{ marginBottom: 24 }}>
            <h2 style={{ fontSize: 17, marginBottom: 10 }}>{cat.name}</h2>
            <div className="k-grid k-grid-3">
              {items.map((item) => {
                const hasCustom =
                  (item.variants && item.variants.length > 0) ||
                  (item.addonGroups && item.addonGroups.length > 0) ||
                  (item.modifiers && item.modifiers.length > 0);
                const diet = item.dietaryType ?? (item.vegetarian ? 'VEG' : 'NON_VEG');
                const chPrice = getChannelBasePriceMinor(item, orderType);
                return (
                  <div key={item.id} className="k-card">
                    <div className="k-between">
                      <strong>{item.name}</strong>
                      <span className="k-badge k-badge-neutral">{diet}</span>
                    </div>
                    <p className="k-muted" style={{ margin: '6px 0 10px' }}>{item.description}</p>
                    <div className="k-between">
                      <div>
                        <strong>{formatMoneyMinor(chPrice, item.currency)}</strong>
                        {hasCustom && <div className="k-muted" style={{ fontSize: 11 }}>Customizable</div>}
                      </div>
                      <button type="button" className="k-btn k-btn-sm k-btn-primary" disabled={!item.available} onClick={() => onAddToCart(item)}>
                        {!item.available ? 'Out of Stock' : hasCustom ? 'Customize +' : '+ Add to Cart'}
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        );
      })}
    </>
  );
}
