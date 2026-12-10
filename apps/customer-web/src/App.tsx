import React, { useCallback, useEffect, useState } from 'react';
import {
  Award,
  Clock,
  CreditCard,
  History,
  MapPin,
  MessageSquare,
  ShoppingBag,
  Store,
  User,
  UtensilsCrossed,
} from 'lucide-react';
import {
  AppShell,
  EmptyState,
  LoginView,
  Modal,
  PageHeader,
  StatCard,
  StatusBadge,
  useAuth,
  useToast,
} from './core/ui';
import { createIdempotencyKey, formatMoneyMinor } from './core/permissions';
import type {
  BranchDto,
  CartQuoteResponse,
  CustomerProfileDto,
  MenuCategoryDto,
  MenuItemDto,
  OrderDto,
  OrderType,
  PublicRestaurantDto,
} from './core/contracts';

const NAV = [
  { id: 'discover', label: 'Restaurant Discovery', icon: <Store size={16} /> },
  { id: 'profile', label: 'Restaurant Profile', icon: <MapPin size={16} /> },
  { id: 'menu', label: 'Menu', icon: <UtensilsCrossed size={16} /> },
  { id: 'cart', label: 'Cart', icon: <ShoppingBag size={16} /> },
  { id: 'checkout', label: 'Checkout', icon: <CreditCard size={16} /> },
  { id: 'tracking', label: 'Order Tracking', icon: <Clock size={16} /> },
  { id: 'history', label: 'Order History', icon: <History size={16} /> },
  { id: 'loyalty', label: 'Loyalty & Offers', icon: <Award size={16} /> },
  { id: 'feedback', label: 'Feedback', icon: <MessageSquare size={16} /> },
  { id: 'preferences', label: 'Profile & Preferences', icon: <User size={16} /> },
];

interface CartEntry {
  item: MenuItemDto;
  variantId?: string;
  modifierIds: string[];
  quantity: number;
}

export default function App() {
  const { api, user, loading, registerCustomer, logout } = useAuth();
  const { pushToast } = useToast();
  const [section, setSection] = useState('discover');
  const [guestMode, setGuestMode] = useState(false);
  const [authTab, setAuthTab] = useState<'login' | 'register'>('login');
  const [regForm, setRegForm] = useState({ fullName: '', email: '', phone: '', password: 'Password123!', marketingOptIn: true });

  const [restaurants, setRestaurants] = useState<PublicRestaurantDto[]>([]);
  const [selectedRestaurant, setSelectedRestaurant] = useState<PublicRestaurantDto | null>(null);
  const [branches, setBranches] = useState<BranchDto[]>([]);
  const [categories, setCategories] = useState<MenuCategoryDto[]>([]);
  const [menuItems, setMenuItems] = useState<MenuItemDto[]>([]);

  const [cart, setCart] = useState<CartEntry[]>([]);
  const [orderType, setOrderType] = useState<OrderType>('ONLINE_PICKUP');
  const [couponCode, setCouponCode] = useState('');
  const [redeemPoints, setRedeemPoints] = useState(0);
  const [quote, setQuote] = useState<CartQuoteResponse | null>(null);
  const [guestName, setGuestName] = useState('');
  const [guestPhone, setGuestPhone] = useState('');
  const [paymentMethod, setPaymentMethod] = useState<'GATEWAY' | 'PAY_AT_PICKUP'>('GATEWAY');

  const [trackedOrder, setTrackedOrder] = useState<OrderDto | null>(null);
  const [myOrders, setMyOrders] = useState<OrderDto[]>([]);
  const [loyalty, setLoyalty] = useState<CustomerProfileDto | null>(null);
  const [fbForm, setFbForm] = useState({ rating: 5, comment: '' });
  const [loginModalOpen, setLoginModalOpen] = useState(false);

  const loadDiscovery = useCallback(async () => {
    try {
      const list = await api.get<PublicRestaurantDto[]>('/api/v1/public/restaurants');
      setRestaurants(list);
      if (list.length > 0 && !selectedRestaurant) {
        setSelectedRestaurant(list[0]);
      }
    } catch (err) {
      pushToast(err instanceof Error ? err.message : 'Unable to load restaurants', 'error');
    }
  }, [api, pushToast, selectedRestaurant]);

  const loadRestaurantMenu = useCallback(async (rest: PublicRestaurantDto) => {
    try {
      const data = await api.get<{
        branches: BranchDto[];
        categories: MenuCategoryDto[];
        items: MenuItemDto[];
      }>(`/api/v1/public/restaurants/${rest.slug}/menu?branchId=${rest.branchId}`);
      setBranches(data.branches);
      setCategories(data.categories);
      setMenuItems(data.items);
    } catch (err) {
      pushToast(err instanceof Error ? err.message : 'Failed to load menu', 'error');
    }
  }, [api, pushToast]);

  const loadCustomerAccountData = useCallback(async () => {
    if (!user) {
      setMyOrders([]);
      setLoyalty(null);
      return;
    }
    try {
      const [ords, loy] = await Promise.all([
        api.get<OrderDto[]>('/api/v1/customer/orders'),
        api.get<CustomerProfileDto>('/api/v1/customer/loyalty'),
      ]);
      setMyOrders(ords);
      setLoyalty(loy);
      if (!trackedOrder && ords.length > 0) setTrackedOrder(ords[0]);
    } catch {
      // ignore if guest
    }
  }, [api, trackedOrder, user]);

  useEffect(() => {
    void loadDiscovery();
  }, [loadDiscovery]);

  useEffect(() => {
    if (selectedRestaurant) {
      void loadRestaurantMenu(selectedRestaurant);
    }
  }, [loadRestaurantMenu, selectedRestaurant]);

  useEffect(() => {
    void loadCustomerAccountData();
  }, [loadCustomerAccountData]);

  // Recalculate authoritative server quote whenever cart / coupon / orderType changes
  useEffect(() => {
    if (!selectedRestaurant || cart.length === 0) {
      setQuote(null);
      return;
    }
    const timer = window.setTimeout(async () => {
      try {
        const res = await api.post<CartQuoteResponse>('/api/v1/customer/cart/quote', {
          tenantId: selectedRestaurant.tenantId,
          branchId: selectedRestaurant.branchId,
          orderType,
          couponCode: couponCode.trim() || null,
          redeemPoints: user ? redeemPoints : 0,
          items: cart.map((c) => ({
            menuItemId: c.item.id,
            variantId: c.variantId,
            modifierIds: c.modifierIds,
            quantity: c.quantity,
          })),
        });
        setQuote(res);
      } catch (err) {
        pushToast(err instanceof Error ? err.message : 'Quote calculation error', 'error');
      }
    }, 150);
    return () => window.clearTimeout(timer);
  }, [api, cart, couponCode, orderType, pushToast, redeemPoints, selectedRestaurant, user]);

  const addToCart = (item: MenuItemDto) => {
    setCart((prev) => {
      const idx = prev.findIndex((c) => c.item.id === item.id);
      if (idx >= 0) {
        const next = [...prev];
        next[idx] = { ...next[idx], quantity: next[idx].quantity + 1 };
        return next;
      }
      return [...prev, { item, modifierIds: [], quantity: 1 }];
    });
    pushToast(`Added ${item.name} to cart`, 'success');
  };

  const placeOrder = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedRestaurant || cart.length === 0) return;
    try {
      const endpoint = user ? '/api/v1/customer/orders' : '/api/v1/customer/orders/guest';
      const order = await api.post<OrderDto>(
        endpoint,
        {
          tenantId: selectedRestaurant.tenantId,
          branchId: selectedRestaurant.branchId,
          orderType,
          couponCode: couponCode.trim() || null,
          redeemPoints: user ? redeemPoints : 0,
          customerName: user ? user.fullName : guestName,
          customerPhone: guestPhone,
          paymentMethod,
          paymentGatewayToken: paymentMethod === 'GATEWAY' ? 'GW_VERIFIED_SANDBOX_OK' : null,
          items: cart.map((c) => ({
            menuItemId: c.item.id,
            variantId: c.variantId,
            modifierIds: c.modifierIds,
            quantity: c.quantity,
          })),
        },
        createIdempotencyKey('cust-ord')
      );
      setCart([]);
      setTrackedOrder(order);
      setSection('tracking');
      pushToast(`Order ${order.orderNumber} placed!`, 'success');
      await loadCustomerAccountData();
    } catch (err) {
      pushToast(err instanceof Error ? err.message : 'Checkout failed', 'error');
    }
  };

  const handleRegister = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await registerCustomer({
        ...regForm,
        tenantId: selectedRestaurant?.tenantId,
      });
      pushToast('Customer account created & signed in!', 'success');
      setLoginModalOpen(false);
    } catch (err) {
      pushToast(err instanceof Error ? err.message : 'Registration failed', 'error');
    }
  };

  if (loading) return <div style={{ padding: 40 }}>Loading Customer Portal...</div>;
  if (!user && !guestMode) {
    return (
      <div className="k-login-page">
        <div style={{ width: '100%', maxWidth: 460 }}>
          <div className="k-row" style={{ justifyContent: 'center', marginBottom: 14 }}>
            <button type="button" className={`k-btn ${authTab === 'login' ? 'k-btn-primary' : ''}`} onClick={() => setAuthTab('login')}>
              Customer Sign In
            </button>
            <button type="button" className={`k-btn ${authTab === 'register' ? 'k-btn-primary' : ''}`} onClick={() => setAuthTab('register')}>
              Create Account
            </button>
            <button type="button" className="k-btn" onClick={() => setGuestMode(true)}>
              Continue as Guest
            </button>
          </div>
          {authTab === 'login' ? (
            <LoginView
              panelTitle="Kalas Dining â€” Customer"
              panelDescription="Browse restaurants, place orders, track fulfillment & earn loyalty points"
              demoAccounts={[
                { label: 'Demo Diner (Ananya Iyer)', email: 'customer@saffron.io', password: 'Password123!' },
              ]}
            />
          ) : (
            <form className="k-login-card" onSubmit={handleRegister}>
              <h1 style={{ margin: '0 0 6px', fontSize: 20, fontWeight: 700 }}>Create Customer Account</h1>
              <div className="k-muted" style={{ marginBottom: 14 }}>Earn loyalty points and track all your dining orders.</div>
              <div className="k-field"><label className="k-label">Full Name</label><input className="k-input" required value={regForm.fullName} onChange={(e) => setRegForm({ ...regForm, fullName: e.target.value })} /></div>
              <div className="k-field"><label className="k-label">Email</label><input className="k-input" type="email" required value={regForm.email} onChange={(e) => setRegForm({ ...regForm, email: e.target.value })} /></div>
              <div className="k-field"><label className="k-label">Phone</label><input className="k-input" required value={regForm.phone} onChange={(e) => setRegForm({ ...regForm, phone: e.target.value })} /></div>
              <div className="k-field"><label className="k-label">Password</label><input className="k-input" type="password" required value={regForm.password} onChange={(e) => setRegForm({ ...regForm, password: e.target.value })} /></div>
              <label className="k-row" style={{ marginBottom: 14, cursor: 'pointer' }}>
                <input type="checkbox" checked={regForm.marketingOptIn} onChange={(e) => setRegForm({ ...regForm, marketingOptIn: e.target.checked })} />
                <span>Send me loyalty offers and restaurant updates</span>
              </label>
              <button type="submit" className="k-btn k-btn-primary" style={{ width: '100%', padding: '10px 14px' }}>
                Create Account & Sign In
              </button>
            </form>
          )}
        </div>
      </div>
    );
  }

  return (
    <AppShell
      brandTitle="Kalas Dining"
      brandSubtitle="Customer Portal"
      navItems={NAV.map((n) => ({
        ...n,
        badge: n.id === 'cart' ? cart.reduce((a, b) => a + b.quantity, 0) : undefined,
      }))}
      activeSection={section}
      onSelectSection={setSection}
      showBranchSelector={false}
      topbarExtra={
        <div className="k-row">
          {selectedRestaurant && (
            <span className="k-badge k-badge-info">
              {selectedRestaurant.tenantName} Â· {selectedRestaurant.branchName}
            </span>
          )}
          {user ? (
            <button type="button" className="k-btn k-btn-sm" onClick={() => void logout()}>
              {user.fullName} (Sign Out)
            </button>
          ) : (
            <button type="button" className="k-btn k-btn-sm k-btn-primary" onClick={() => setLoginModalOpen(true)}>
              Sign In / Loyalty
            </button>
          )}
        </div>
      }
    >
      {section === 'discover' && (
        <>
          <PageHeader title="Discover Restaurants" subtitle="Choose a restaurant and branch to view live menus and availability." />
          <div className="k-grid k-grid-2">
            {restaurants.map((r) => (
              <div key={r.branchId} className="k-card">
                <div className="k-between">
                  <div>
                    <h3 style={{ margin: 0 }}>{r.tenantName}</h3>
                    <div className="k-muted">{r.branchName} Â· {r.address}</div>
                  </div>
                  <StatusBadge status="OPEN" />
                </div>
                <div className="k-muted" style={{ marginTop: 8 }}>Hours: {r.businessHours}</div>
                <div className="k-row" style={{ marginTop: 12 }}>
                  {r.pickupEnabled && <span className="k-badge k-badge-success">Pickup</span>}
                  {r.deliveryEnabled && <span className="k-badge k-badge-info">Delivery</span>}
                  <button
                    type="button"
                    className="k-btn k-btn-primary k-btn-sm"
                    style={{ marginLeft: 'auto' }}
                    onClick={() => {
                      setSelectedRestaurant(r);
                      setCart([]);
                      setSection('menu');
                    }}
                  >
                    Browse Menu
                  </button>
                </div>
              </div>
            ))}
          </div>
        </>
      )}

      {section === 'profile' && selectedRestaurant && (
        <>
          <PageHeader title={selectedRestaurant.tenantName} subtitle="Select branch & verify ordering capabilities." />
          <div className="k-grid k-grid-2">
            {branches.map((b) => (
              <div key={b.id} className="k-card">
                <div className="k-between"><strong>{b.name}</strong><StatusBadge status={b.status} /></div>
                <div className="k-muted" style={{ marginTop: 4 }}>{b.address} Â· {b.businessHours}</div>
                <button
                  type="button"
                  className="k-btn k-btn-sm k-btn-primary"
                  style={{ marginTop: 10 }}
                  onClick={() => {
                    setSelectedRestaurant({ ...selectedRestaurant, branchId: b.id, branchName: b.name, address: b.address });
                    setSection('menu');
                  }}
                >
                  Select Branch
                </button>
              </div>
            ))}
          </div>
        </>
      )}

      {section === 'menu' && (
        <>
          <PageHeader
            title={selectedRestaurant ? `${selectedRestaurant.tenantName} Menu` : 'Menu'}
            subtitle="Prices, taxes, and fees are verified server-side at checkout."
            actions={
              cart.length > 0 && (
                <button type="button" className="k-btn k-btn-primary" onClick={() => setSection('cart')}>
                  View Cart ({cart.reduce((s, c) => s + c.quantity, 0)})
                </button>
              )
            }
          />
          {categories.map((cat) => {
            const items = menuItems.filter((m) => m.categoryId === cat.id);
            if (items.length === 0) return null;
            const handleRegister = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await registerCustomer({
        ...regForm,
        tenantId: selectedRestaurant?.tenantId,
      });
      pushToast('Customer account created & signed in!', 'success');
      setLoginModalOpen(false);
    } catch (err) {
      pushToast(err instanceof Error ? err.message : 'Registration failed', 'error');
    }
  };

  if (loading) return <div style={{ padding: 40 }}>Loading Customer Portal...</div>;
  if (!user && !guestMode) {
    return (
      <div className="k-login-page">
        <div style={{ width: '100%', maxWidth: 460 }}>
          <div className="k-row" style={{ justifyContent: 'center', marginBottom: 14 }}>
            <button type="button" className={`k-btn ${authTab === 'login' ? 'k-btn-primary' : ''}`} onClick={() => setAuthTab('login')}>
              Customer Sign In
            </button>
            <button type="button" className={`k-btn ${authTab === 'register' ? 'k-btn-primary' : ''}`} onClick={() => setAuthTab('register')}>
              Create Account
            </button>
            <button type="button" className="k-btn" onClick={() => setGuestMode(true)}>
              Continue as Guest
            </button>
          </div>
          {authTab === 'login' ? (
            <LoginView
              panelTitle="Kalas Dining â€” Customer"
              panelDescription="Browse restaurants, place orders, track fulfillment & earn loyalty points"
              demoAccounts={[
                { label: 'Demo Diner (Ananya Iyer)', email: 'customer@saffron.io', password: 'Password123!' },
              ]}
            />
          ) : (
            <form className="k-login-card" onSubmit={handleRegister}>
              <h1 style={{ margin: '0 0 6px', fontSize: 20, fontWeight: 700 }}>Create Customer Account</h1>
              <div className="k-muted" style={{ marginBottom: 14 }}>Earn loyalty points and track all your dining orders.</div>
              <div className="k-field"><label className="k-label">Full Name</label><input className="k-input" required value={regForm.fullName} onChange={(e) => setRegForm({ ...regForm, fullName: e.target.value })} /></div>
              <div className="k-field"><label className="k-label">Email</label><input className="k-input" type="email" required value={regForm.email} onChange={(e) => setRegForm({ ...regForm, email: e.target.value })} /></div>
              <div className="k-field"><label className="k-label">Phone</label><input className="k-input" required value={regForm.phone} onChange={(e) => setRegForm({ ...regForm, phone: e.target.value })} /></div>
              <div className="k-field"><label className="k-label">Password</label><input className="k-input" type="password" required value={regForm.password} onChange={(e) => setRegForm({ ...regForm, password: e.target.value })} /></div>
              <label className="k-row" style={{ marginBottom: 14, cursor: 'pointer' }}>
                <input type="checkbox" checked={regForm.marketingOptIn} onChange={(e) => setRegForm({ ...regForm, marketingOptIn: e.target.checked })} />
                <span>Send me loyalty offers and restaurant updates</span>
              </label>
              <button type="submit" className="k-btn k-btn-primary" style={{ width: '100%', padding: '10px 14px' }}>
                Create Account & Sign In
              </button>
            </form>
          )}
        </div>
      </div>
    );
  }

  return (
              <div key={cat.id} style={{ marginBottom: 24 }}>
                <h2 style={{ fontSize: 17, marginBottom: 10 }}>{cat.name}</h2>
                <div className="k-grid k-grid-3">
                  {items.map((item) => (
                    <div key={item.id} className="k-card">
                      <div className="k-between">
                        <strong>{item.name}</strong>
                        <span className="k-badge k-badge-neutral">{item.vegetarian ? 'VEG' : 'NON-VEG'}</span>
                      </div>
                      <p className="k-muted" style={{ margin: '6px 0 10px' }}>{item.description}</p>
                      <div className="k-between">
                        <strong>{formatMoneyMinor(item.basePriceMinor, item.currency)}</strong>
                        <button type="button" className="k-btn k-btn-sm k-btn-primary" onClick={() => addToCart(item)}>
                          + Add to Cart
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            );
          })}
        </>
      )}

      {section === 'cart' && (
        <>
          <PageHeader title="Your Cart" subtitle="Live server quote with taxes, fees, and coupons." />
          {cart.length === 0 ? (
            <EmptyState
              title="Your cart is empty"
              description="Add dishes from the restaurant menu."
              action={<button type="button" className="k-btn k-btn-primary" onClick={() => setSection('menu')}>Browse Menu</button>}
            />
          ) : (
            <div className="k-grid k-grid-2">
              <div className="k-card">
                <h3 className="k-card-title">Order Items</h3>
                {cart.map((c, idx) => (
                  <div key={c.item.id} className="k-between" style={{ padding: '8px 0', borderBottom: '1px solid var(--border)' }}>
                    <div><strong>{c.item.name}</strong><div className="k-muted">{formatMoneyMinor(c.item.basePriceMinor)}</div></div>
                    <div className="k-row">
                      <button type="button" className="k-btn k-btn-sm" onClick={() => setCart((p) => p.map((x, i) => i === idx ? { ...x, quantity: x.quantity - 1 } : x).filter((x) => x.quantity > 0))}>-</button>
                      <span>{c.quantity}</span>
                      <button type="button" className="k-btn k-btn-sm" onClick={() => setCart((p) => p.map((x, i) => i === idx ? { ...x, quantity: x.quantity + 1 } : x))}>+</button>
                    </div>
                  </div>
                ))}
              </div>
              <div className="k-card">
                <h3 className="k-card-title">Server-Verified Quote</h3>
                <div className="k-row" style={{ marginBottom: 10 }}>
                  <button type="button" className={`k-btn k-btn-sm ${orderType === 'ONLINE_PICKUP' ? 'k-btn-primary' : ''}`} onClick={() => setOrderType('ONLINE_PICKUP')}>Pickup</button>
                  <button type="button" className={`k-btn k-btn-sm ${orderType === 'DELIVERY' ? 'k-btn-primary' : ''}`} onClick={() => setOrderType('DELIVERY')}>Delivery</button>
                </div>
                <div className="k-field">
                  <label className="k-label">Coupon Code (try WELCOME10 or FEAST100)</label>
                  <input className="k-input" value={couponCode} onChange={(e) => setCouponCode(e.target.value)} placeholder="WELCOME10" />
                </div>
                {user && loyalty && (
                  <div className="k-field">
                    <label className="k-label">Redeem Loyalty Points (Available: {loyalty.loyaltyPoints})</label>
                    <input className="k-input" type="number" min={0} max={loyalty.loyaltyPoints} value={redeemPoints} onChange={(e) => setRedeemPoints(Number(e.target.value))} />
                  </div>
                )}
                {quote && (
                  <div style={{ marginTop: 12, lineHeight: 1.8 }}>
                    <div className="k-between"><span>Subtotal</span><span>{formatMoneyMinor(quote.subtotalMinor, quote.currency)}</span></div>
                    <div className="k-between"><span>Discount</span><span>-{formatMoneyMinor(quote.discountMinor, quote.currency)}</span></div>
                    <div className="k-between"><span>Delivery Fee</span><span>{formatMoneyMinor(quote.deliveryFeeMinor, quote.currency)}</span></div>
                    <div className="k-between"><span>Taxes</span><span>{formatMoneyMinor(quote.taxMinor, quote.currency)}</span></div>
                    <div className="k-between" style={{ fontSize: 17, fontWeight: 700, borderTop: '1px solid var(--border)', paddingTop: 6 }}>
                      <span>Total</span><span>{formatMoneyMinor(quote.totalMinor, quote.currency)}</span>
                    </div>
                  </div>
                )}
                <button type="button" className="k-btn k-btn-primary" style={{ width: '100%', marginTop: 14 }} onClick={() => setSection('checkout')}>
                  Proceed to Checkout
                </button>
              </div>
            </div>
          )}
        </>
      )}

      {section === 'checkout' && (
        <>
          <PageHeader title="Checkout" subtitle={user ? `Ordering as ${user.fullName}` : 'Guest Checkout (no account required)'} />
          <form className="k-card" style={{ maxWidth: 520 }} onSubmit={placeOrder}>
            {!user && (
              <>
                <div className="k-field"><label className="k-label">Your Name</label><input className="k-input" required value={guestName} onChange={(e) => setGuestName(e.target.value)} /></div>
                <div className="k-field"><label className="k-label">Phone</label><input className="k-input" required value={guestPhone} onChange={(e) => setGuestPhone(e.target.value)} /></div>
              </>
            )}
            <div className="k-field">
              <label className="k-label">Payment Method</label>
              <select className="k-select" value={paymentMethod} onChange={(e) => setPaymentMethod(e.target.value as 'GATEWAY' | 'PAY_AT_PICKUP')}>
                <option value="GATEWAY">Online Payment Gateway (Server-Verified)</option>
                <option value="PAY_AT_PICKUP">Pay at Pickup Counter</option>
              </select>
            </div>
            {quote && <div style={{ marginBottom: 14, fontSize: 17 }}>Total Payable: <strong>{formatMoneyMinor(quote.totalMinor, quote.currency)}</strong></div>}
            <button type="submit" className="k-btn k-btn-success" style={{ width: '100%', padding: 12 }} disabled={cart.length === 0}>
              Confirm & Place Order
            </button>
          </form>
        </>
      )}

      {section === 'tracking' && (
        <>
          <PageHeader title="Order Tracking" subtitle="Live kitchen & fulfillment progression." />
          {trackedOrder ? (
            <div className="k-card" style={{ maxWidth: 640 }}>
              <div className="k-between">
                <div><strong className="k-mono" style={{ fontSize: 18 }}>{trackedOrder.orderNumber}</strong><div className="k-muted">{trackedOrder.orderType}</div></div>
                <StatusBadge status={trackedOrder.status} />
              </div>
              <div style={{ margin: '14px 0' }}>
                {trackedOrder.items.map((it) => (
                  <div key={it.lineId} className="k-between" style={{ padding: '6px 0', borderBottom: '1px solid var(--border)' }}>
                    <span>{it.quantity}Ã— {it.nameSnapshot}</span>
                    <StatusBadge status={it.kitchenStatus} />
                  </div>
                ))}
              </div>
              <div className="k-between"><span>Total Paid / Due</span><strong>{formatMoneyMinor(trackedOrder.totals.totalMinor)}</strong></div>
            </div>
          ) : (
            <EmptyState title="No active tracked order" description="Place an order or select one from Order History." />
          )}
        </>
      )}

      {section === 'history' && (
        <>
          <PageHeader title="My Order History" subtitle="Strict privacy isolation: shows only your own orders." />
          {!user ? (
            <EmptyState title="Sign in to view your order history" action={<button type="button" className="k-btn k-btn-primary" onClick={() => setLoginModalOpen(true)}>Sign In</button>} />
          ) : (
            <div className="k-table-wrap">
              <table className="k-table">
                <thead><tr><th>Order #</th><th>Type</th><th>Total</th><th>Status</th><th>Date</th><th>Track</th></tr></thead>
                <tbody>
                  {myOrders.map((o) => (
                    <tr key={o.id}>
                      <td className="k-mono">{o.orderNumber}</td>
                      <td>{o.orderType}</td>
                      <td>{formatMoneyMinor(o.totals.totalMinor)}</td>
                      <td><StatusBadge status={o.status} /></td>
                      <td className="k-muted">{new Date(o.createdAt).toLocaleString()}</td>
                      <td><button type="button" className="k-btn k-btn-sm" onClick={() => { setTrackedOrder(o); setSection('tracking'); }}>Track</button></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </>
      )}

      {section === 'loyalty' && (
        <>
          <PageHeader title="Loyalty & Offers" subtitle="Points verified and redeemed server-side." />
          {loyalty ? (
            <div className="k-grid k-grid-3">
              <StatCard label="Available Points" value={loyalty.loyaltyPoints} tone="success" hint="1 pt = â‚¹1.00 at checkout" />
              <StatCard label="Loyalty Tier" value={loyalty.tier} tone="info" />
              <StatCard label="Promo Offers" value="WELCOME10" hint="10% off online orders Â· FEAST100 above â‚¹500" />
            </div>
          ) : (
            <EmptyState title="Sign in to view your loyalty balance" action={<button type="button" className="k-btn k-btn-primary" onClick={() => setLoginModalOpen(true)}>Sign In</button>} />
          )}
        </>
      )}

      {section === 'feedback' && (
        <>
          <PageHeader title="Rate Your Experience" subtitle="Feedback is routed directly to the branch manager." />
          {!user ? (
            <EmptyState title="Sign in to submit feedback" action={<button type="button" className="k-btn k-btn-primary" onClick={() => setLoginModalOpen(true)}>Sign In</button>} />
          ) : (
            <form className="k-card" style={{ maxWidth: 480 }} onSubmit={async (e) => {
              e.preventDefault();
              if (!selectedRestaurant) return;
              await api.post('/api/v1/customer/feedback', {
                tenantId: selectedRestaurant.tenantId,
                branchId: selectedRestaurant.branchId,
                rating: fbForm.rating,
                comment: fbForm.comment,
              });
              pushToast('Thank you for your feedback!', 'success');
              setFbForm({ rating: 5, comment: '' });
            }}>
              <div className="k-field"><label className="k-label">Rating (1-5)</label><input className="k-input" type="number" min={1} max={5} value={fbForm.rating} onChange={(e) => setFbForm({ ...fbForm, rating: Number(e.target.value) })} /></div>
              <div className="k-field"><label className="k-label">Comments</label><textarea className="k-textarea" required rows={3} value={fbForm.comment} onChange={(e) => setFbForm({ ...fbForm, comment: e.target.value })} /></div>
              <button type="submit" className="k-btn k-btn-primary">Submit Feedback</button>
            </form>
          )}
        </>
      )}

      {section === 'preferences' && (
        <>
          <PageHeader title="Profile & Marketing Consent" subtitle="Manage your communication preferences." />
          {user && loyalty ? (
            <div className="k-card" style={{ maxWidth: 480 }}>
              <div><strong>{user.fullName}</strong> ({user.email})</div>
              <label className="k-row" style={{ marginTop: 14, cursor: 'pointer' }}>
                <input
                  type="checkbox"
                  checked={loyalty.marketingOptIn}
                  onChange={async (e) => {
                    const updated = await api.patch<CustomerProfileDto>('/api/v1/customer/preferences', { marketingOptIn: e.target.checked });
                    setLoyalty(updated);
                    pushToast('Consent preferences updated', 'success');
                  }}
                />
                <span>Receive promotional offers and loyalty updates</span>
              </label>
            </div>
          ) : (
            <EmptyState title="Sign in to manage preferences" action={<button type="button" className="k-btn k-btn-primary" onClick={() => setLoginModalOpen(true)}>Sign In</button>} />
          )}
        </>
      )}

      <Modal open={loginModalOpen} title="Customer Sign In" onClose={() => setLoginModalOpen(false)}>
        <LoginView
          panelTitle="Kalas Customer Account"
          panelDescription="Track orders, redeem loyalty points, and manage preferences"
          demoAccounts={[{ label: 'Demo Diner (Ananya Iyer)', email: 'customer@saffron.io', password: 'Password123!' }]}
        />
        <div className="k-muted" style={{ marginTop: 8, textAlign: 'center' }}>
          Or close this dialog to continue with Guest Checkout.
        </div>
      </Modal>
    </AppShell>
  );
}

