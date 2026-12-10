import { useCallback, useEffect, useState } from 'react';
import {
  ArrowRightLeft,
  Bell,
  CheckCircle,
  ClipboardList,
  Flame,
  Grid,
  PlusCircle,
  Receipt,
  User,
  Utensils,
} from 'lucide-react';
import {
  AppShell,
  LoginView,
  Modal,
  PageHeader,
  StatusBadge,
  useAuth,
  useOfflineQueue,
  useRealtimeBranch,
  useToast,
} from './core/ui';
import { formatMoneyMinor } from './core/permissions';
import { VariationAddonModal, type WaiterSelectedLine } from './VariationAddonModal';
import type {
  DiningTableDto,
  MenuCategoryDto,
  MenuItemDto,
  OrderDto,
} from './core/contracts';

const NAV = [
  { id: 'my-tables', label: 'My Tables', icon: <Utensils size={16} /> },
  { id: 'floor', label: 'Floor Plan', icon: <Grid size={16} /> },
  { id: 'new-order', label: 'New Order', icon: <PlusCircle size={16} /> },
  { id: 'active', label: 'Active Orders', icon: <ClipboardList size={16} /> },
  { id: 'kitchen', label: 'Kitchen Status', icon: <Flame size={16} /> },
  { id: 'ready', label: 'Ready Orders', icon: <CheckCircle size={16} /> },
  { id: 'bill-req', label: 'Bill Request', icon: <Receipt size={16} /> },
  { id: 'notifications', label: 'Notifications', icon: <Bell size={16} /> },
  { id: 'profile', label: 'My Shift / Profile', icon: <User size={16} /> },
];

interface DraftLine {
  id: string;
  menuItem: MenuItemDto;
  variantId?: string;
  variantName?: string;
  modifierIds: string[];
  addonNames: string[];
  unitPriceMinor: number;
  quantity: number;
  notes: string;
}

export default function App() {
  const { api, user, loading, activeBranchId, accessToken } = useAuth();
  const { pushToast } = useToast();
  const offline = useOfflineQueue('kalas:waiter:outbox', api);

  const [section, setSection] = useState('my-tables');
  const [tables, setTables] = useState<DiningTableDto[]>([]);
  const [categories, setCategories] = useState<MenuCategoryDto[]>([]);
  const [menuItems, setMenuItems] = useState<MenuItemDto[]>([]);
  const [orders, setOrders] = useState<OrderDto[]>([]);
  const [notifications, setNotifications] = useState<{ id: string; text: string; time: string }[]>([]);

  const [selectedTableId, setSelectedTableId] = useState('');
  const [selectedCatId, setSelectedCatId] = useState('FAVORITES');
  const [itemSearch, setItemSearch] = useState('');
  const [shortCode, setShortCode] = useState('');
  const [draftLines, setDraftLines] = useState<DraftLine[]>(() => {
    try {
      const raw = localStorage.getItem('kalas:waiter:draft');
      return raw ? (JSON.parse(raw) as DraftLine[]) : [];
    } catch {
      return [];
    }
  });
  const [itemModal, setItemModal] = useState<MenuItemDto | null>(null);
  const [addToOrderTarget, setAddToOrderTarget] = useState<OrderDto | null>(null);
  const [transferTarget, setTransferTarget] = useState<OrderDto | null>(null);
  const [transferTableId, setTransferTableId] = useState('');

  useEffect(() => {
    localStorage.setItem('kalas:waiter:draft', JSON.stringify(draftLines));
  }, [draftLines]);

  const loadData = useCallback(async () => {
    if (!user || !activeBranchId) return;
    try {
      const [tbls, cats, items, ords] = await Promise.all([
        api.get<DiningTableDto[]>(`/api/v1/waiter/tables?branchId=${activeBranchId}`),
        api.get<MenuCategoryDto[]>('/api/v1/menu/categories'),
        api.get<MenuItemDto[]>('/api/v1/menu/items'),
        api.get<OrderDto[]>(`/api/v1/orders/assigned?branchId=${activeBranchId}`),
      ]);
      setTables(tbls);
      setCategories(cats);
      setMenuItems(items);
      setOrders(ords);
      localStorage.setItem('kalas:waiter:cachedMenu', JSON.stringify(items));
      localStorage.setItem('kalas:waiter:cachedTables', JSON.stringify(tbls));
      if (!selectedTableId && tbls.length > 0) setSelectedTableId(tbls[0].id);
    } catch {
      // fallback to cached menu/tables when offline
      try {
        const cm = localStorage.getItem('kalas:waiter:cachedMenu');
        const ct = localStorage.getItem('kalas:waiter:cachedTables');
        if (cm) setMenuItems(JSON.parse(cm) as MenuItemDto[]);
        if (ct) setTables(JSON.parse(ct) as DiningTableDto[]);
      } catch {
        // ignore
      }
    }
  }, [activeBranchId, api, selectedTableId, user]);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  const { connected } = useRealtimeBranch({
    accessToken,
    branchId: activeBranchId || null,
    topics: ['orders', 'kitchen'],
    onEvent: (msg) => {
      if (msg.eventType === 'KitchenItemReady' || msg.eventType === 'KitchenTicketCompleted') {
        const text = `Kitchen ready: ${String(msg.payload.orderNumber ?? msg.payload.ticketNumber ?? msg.aggregateId)}`;
        setNotifications((prev) => [{ id: msg.eventId, text, time: msg.occurredAt }, ...prev.slice(0, 20)]);
        pushToast(text, 'success');
      }
      void loadData();
    },
  });

  if (loading) return <div style={{ padding: 40 }}>Loading Waiter Terminal...</div>;
  if (!user) {
    return (
      <LoginView
        panelTitle="Kalas Waiter Service"
        panelDescription="Table Management, Mobile Ordering & Kitchen Tracking"
        demoAccounts={[
          { label: 'Waiter (Arjun Verma)', email: 'waiter@saffron.io', password: 'Password123!' },
        ]}
      />
    );
  }

  const openAddDialog = (item: MenuItemDto) => {
    if (!item.available) return;
    const hasChoices =
      (item.variants && item.variants.length > 0) ||
      (item.addonGroups && item.addonGroups.length > 0) ||
      (item.modifiers && item.modifiers.length > 0);
    if (!hasChoices) {
      setDraftLines((prev) => {
        const idx = prev.findIndex((p) => p.menuItem.id === item.id && !p.variantId && p.modifierIds.length === 0 && !p.notes);
        if (idx >= 0) {
          const next = [...prev];
          next[idx] = { ...next[idx], quantity: next[idx].quantity + 1 };
          return next;
        }
        return [
          ...prev,
          {
            id: `wl-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
            menuItem: item,
            modifierIds: [],
            addonNames: [],
            unitPriceMinor: item.basePriceMinor,
            quantity: 1,
            notes: '',
          },
        ];
      });
      return;
    }
    setItemModal(item);
  };

  const confirmLineAdd = (line: WaiterSelectedLine) => {
    setDraftLines((prev) => [
      ...prev,
      {
        id: `wl-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        menuItem: line.menuItem,
        variantId: line.variantId,
        variantName: line.variantName,
        modifierIds: line.modifierIds,
        addonNames: line.addonNames,
        unitPriceMinor: line.unitPriceMinor,
        quantity: 1,
        notes: line.notes,
      },
    ]);
    setItemModal(null);
  };

  const submitOrder = async (saveAsDraft: boolean) => {
    if (draftLines.length === 0) return;
    const payload = {
      branchId: activeBranchId,
      orderType: 'DINE_IN',
      tableId: selectedTableId || null,
      saveAsDraft,
      sourceDeviceId: 'waiter-web',
      items: draftLines.map((d) => ({
        menuItemId: d.menuItem.id,
        variantId: d.variantId,
        modifierIds: d.modifierIds,
        quantity: d.quantity,
        notes: d.notes,
      })),
    };

    try {
      const result = await offline.executeOrQueue<OrderDto>({
        endpoint: addToOrderTarget ? `/api/v1/orders/${addToOrderTarget.id}/items` : '/api/v1/orders',
        payload: addToOrderTarget ? { items: payload.items } : payload,
        description: addToOrderTarget ? `Add ${draftLines.length} items to ${addToOrderTarget.orderNumber}` : `New Dine-In Order`,
      });
      setDraftLines([]);
      setAddToOrderTarget(null);
      if (!result.synced) {
        pushToast('Queued offline locally â€” NOT yet visible to kitchen staff until synced!', 'info');
      } else {
        pushToast(
          saveAsDraft
            ? `Saved draft ${result.data.orderNumber}`
            : `Order ${result.data.orderNumber} acknowledged & sent to kitchen!`,
          'success'
        );
        setSection('active');
        await loadData();
      }
    } catch (err) {
      pushToast(err instanceof Error ? err.message : 'Order submission failed', 'error');
    }
  };

  const myTables = tables.filter((t) => !t.assignedWaiterId || t.assignedWaiterId === user.id || user.activeRole !== 'WAITER');
  const readyOrders = orders.filter((o) => o.status === 'READY' || o.items.some((i) => i.kitchenStatus === 'READY'));

  return (
    <AppShell
      brandTitle="Kalas Waiter"
      brandSubtitle="Table & Order App"
      navItems={NAV.map((n) => ({
        ...n,
        badge:
          n.id === 'ready'
            ? readyOrders.length
            : n.id === 'notifications'
              ? notifications.length
              : n.id === 'profile'
                ? offline.queue.length
                : undefined,
      }))}
      activeSection={section}
      onSelectSection={setSection}
      wsConnected={connected}
      pendingOfflineCount={offline.queue.length}
    >
      {offline.queue.length > 0 && (
        <div className="k-banner k-banner-warning">
          <span>
            <strong>{offline.queue.length} order command(s) queued offline.</strong> These orders have NOT yet reached kitchen staff.
          </span>
          <button type="button" className="k-btn k-btn-sm k-btn-primary" onClick={() => void offline.flushQueue().then(() => loadData())}>
            Retry Sync Now
          </button>
        </div>
      )}

      {(section === 'my-tables' || section === 'floor') && (() => {
        const visibleTables = section === 'my-tables' ? myTables : tables;
        const grouped = new Map<string, DiningTableDto[]>();
        for (const t of visibleTables) {
          const key = t.sectionName || 'Dining Floor';
          const list = grouped.get(key) ?? [];
          list.push(t);
          grouped.set(key, list);
        }
        return (
          <>
            <PageHeader
              title={section === 'my-tables' ? 'My Table View' : 'Full Floor Plan'}
              subtitle="Tap a table to start an order or add items to an active table."
            />
            {Array.from(grouped.entries()).map(([secName, secTables]) => (
              <div key={secName}>
                <div className="ppw-floor-title">{secName}</div>
                <div className="ppw-table-grid">
                  {secTables.map((t) => {
                    const ord = orders.find((o) => o.tableId === t.id && !['PAID', 'CANCELLED'].includes(o.status));
                    const tileCls =
                      t.status === 'RESERVED'
                        ? 'reserved'
                        : ord?.status === 'BILLED' || t.status === 'BILL_REQUESTED'
                          ? 'billed'
                          : ord && (ord.status === 'IN_KITCHEN' || (ord.kotCount ?? 0) > 0)
                            ? 'kot'
                            : ord || t.status === 'OCCUPIED'
                              ? 'occupied'
                              : '';
                    return (
                      <button
                        key={t.id}
                        type="button"
                        className={`ppw-table-tile ${tileCls}`}
                        onClick={() => {
                          setSelectedTableId(t.id);
                          setAddToOrderTarget(ord ?? null);
                          setSection('new-order');
                        }}
                      >
                        <strong style={{ fontSize: 15 }}>{t.tableNumber}</strong>
                        <span style={{ fontSize: 11, marginTop: 3 }}>
                          {ord ? formatMoneyMinor(ord.totals.totalMinor) : `${t.capacity} Seats`}
                        </span>
                        <span style={{ fontSize: 10, opacity: 0.75, marginTop: 2 }}>
                          {ord ? ord.status : t.status}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>
            ))}
          </>
        );
      })()}

      {section === 'new-order' && (() => {
        const filteredWaiterItems = menuItems.filter((m) => {
          const sc = shortCode.trim().toLowerCase();
          if (sc) return (m.shortCode ?? '').toLowerCase().includes(sc);
          const q = itemSearch.trim().toLowerCase();
          if (q) return m.name.toLowerCase().includes(q) || (m.shortCode ?? '').toLowerCase().includes(q);
          if (selectedCatId === 'FAVORITES') return menuItems.some((x) => x.favorite) ? Boolean(m.favorite) : true;
          if (!selectedCatId || selectedCatId === 'ALL') return true;
          return m.categoryId === selectedCatId;
        });
        const draftTotal = draftLines.reduce((sum, l) => sum + (l.unitPriceMinor ?? l.menuItem.basePriceMinor) * l.quantity, 0);

        return (
          <>
            <PageHeader
              title={addToOrderTarget ? `Add KOT Items to ${addToOrderTarget.orderNumber}` : 'Take Table Order'}
              subtitle="Simple category & short-code ordering; menu cached locally for Wi-Fi drops."
            />
            <div className="ppw-order-layout">
              <div className="ppw-cat-rail">
                <button
                  type="button"
                  className={`ppw-cat-btn ${selectedCatId === 'FAVORITES' && !itemSearch ? 'fav' : ''}`}
                  onClick={() => { setSelectedCatId('FAVORITES'); setItemSearch(''); setShortCode(''); }}
                >
                  Favorite Items
                </button>
                <button
                  type="button"
                  className={`ppw-cat-btn ${selectedCatId === 'ALL' && !itemSearch ? 'active' : ''}`}
                  onClick={() => { setSelectedCatId('ALL'); setItemSearch(''); setShortCode(''); }}
                >
                  All Items
                </button>
                {categories.map((c) => (
                  <button
                    key={c.id}
                    type="button"
                    className={`ppw-cat-btn ${selectedCatId === c.id && !itemSearch ? 'active' : ''}`}
                    onClick={() => { setSelectedCatId(c.id); setItemSearch(''); setShortCode(''); }}
                  >
                    {c.name}
                  </button>
                ))}
              </div>

              <div>
                <div className="k-row" style={{ marginBottom: 10 }}>
                  <input
                    className="k-input"
                    style={{ flex: 2 }}
                    placeholder="Search Item..."
                    value={itemSearch}
                    onChange={(e) => setItemSearch(e.target.value)}
                  />
                  <input
                    className="k-input"
                    style={{ flex: 1 }}
                    placeholder="Short Code (Enter)"
                    value={shortCode}
                    onChange={(e) => setShortCode(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key !== 'Enter') return;
                      e.preventDefault();
                      const match =
                        menuItems.find((m) => (m.shortCode ?? '').toLowerCase() === shortCode.trim().toLowerCase()) ??
                        filteredWaiterItems[0];
                      if (match) {
                        openAddDialog(match);
                        setShortCode('');
                      }
                    }}
                  />
                </div>
                <div className="ppw-item-grid">
                  {filteredWaiterItems.map((m) => {
                    const diet = m.dietaryType ?? (m.vegetarian ? 'VEG' : 'NON_VEG');
                    return (
                      <button
                        key={m.id}
                        type="button"
                        disabled={!m.available}
                        className={`ppw-item-tile ${diet === 'NON_VEG' ? 'non-veg' : diet === 'EGG' ? 'egg' : ''}`}
                        onClick={() => openAddDialog(m)}
                      >
                        <strong style={{ fontSize: 13 }}>{m.name}</strong>
                        <div className="k-between" style={{ marginTop: 6, fontSize: 11.5, color: '#6b7280' }}>
                          <span>{formatMoneyMinor(m.basePriceMinor, m.currency)}</span>
                          {m.shortCode && <span className="k-mono">{m.shortCode}</span>}
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="k-card" style={{ position: 'sticky', top: 76 }}>
                <div className="k-between" style={{ marginBottom: 10 }}>
                  <h3 className="k-card-title" style={{ margin: 0 }}>
                    {addToOrderTarget ? `Add KOT (${addToOrderTarget.orderNumber})` : 'Table Order'}
                  </h3>
                  {addToOrderTarget && (
                    <button type="button" className="k-btn k-btn-sm" onClick={() => setAddToOrderTarget(null)}>New</button>
                  )}
                </div>
                {!addToOrderTarget && (
                  <div className="k-field">
                    <label className="k-label">Table</label>
                    <select className="k-select" value={selectedTableId} onChange={(e) => setSelectedTableId(e.target.value)}>
                      {tables.map((t) => <option key={t.id} value={t.id}>Table {t.tableNumber} ({t.status})</option>)}
                    </select>
                  </div>
                )}
                <div style={{ maxHeight: 280, overflowY: 'auto' }}>
                  {draftLines.map((d, idx) => (
                    <div key={d.id ?? idx} style={{ padding: '8px 0', borderBottom: '1px solid var(--border)' }} className="k-between">
                      <div>
                        <strong>{d.menuItem.name}{d.variantName ? ` (${d.variantName})` : ''}</strong>
                        {d.addonNames && d.addonNames.length > 0 && (
                          <div className="k-muted">+ {d.addonNames.join(', ')}</div>
                        )}
                        {d.notes && <div className="k-muted">Note: {d.notes}</div>}
                        <div className="k-muted">{formatMoneyMinor((d.unitPriceMinor ?? d.menuItem.basePriceMinor) * d.quantity)}</div>
                      </div>
                      <div className="k-row">
                        <button type="button" className="k-btn k-btn-sm" onClick={() => setDraftLines((p) => p.map((x, i) => i === idx ? { ...x, quantity: x.quantity - 1 } : x).filter((x) => x.quantity > 0))}>-</button>
                        <span>{d.quantity}</span>
                        <button type="button" className="k-btn k-btn-sm" onClick={() => setDraftLines((p) => p.map((x, i) => i === idx ? { ...x, quantity: x.quantity + 1 } : x))}>+</button>
                      </div>
                    </div>
                  ))}
                  {draftLines.length === 0 && <div className="k-muted" style={{ padding: '20px 0' }}>Tap menu items to build KOT.</div>}
                </div>
                <div className="k-between" style={{ marginTop: 12, fontWeight: 700, fontSize: 14 }}>
                  <span>Estimated Total</span>
                  <span>{formatMoneyMinor(draftTotal)}</span>
                </div>
                <div className="k-row" style={{ marginTop: 12 }}>
                  {!addToOrderTarget && (
                    <button type="button" className="k-btn" style={{ flex: 1 }} disabled={draftLines.length === 0} onClick={() => void submitOrder(true)}>
                      Hold / Draft
                    </button>
                  )}
                  <button type="button" className="k-btn k-btn-primary" style={{ flex: 2 }} disabled={draftLines.length === 0} onClick={() => void submitOrder(false)}>
                    {addToOrderTarget ? 'Send Added KOT' : 'Send KOT to Kitchen'}
                  </button>
                </div>
              </div>
            </div>
          </>
        );
      })()}

      {(section === 'active' || section === 'kitchen' || section === 'ready' || section === 'bill-req') && (
        <>
          <PageHeader
            title={
              section === 'kitchen'
                ? 'Item-Level Kitchen Status'
                : section === 'ready'
                  ? 'Ready Orders to Serve'
                  : section === 'bill-req'
                    ? 'Request Table Bill'
                    : 'Active Orders'
            }
            subtitle="Add items incrementally, transfer tables, or request bills from Cashier."
          />
          <div className="k-grid k-grid-2">
            {orders
              .filter((o) => {
                if (section === 'ready') return o.status === 'READY';
                if (section === 'bill-req') return !['PAID', 'CANCELLED', 'DRAFT'].includes(o.status);
                return !['PAID', 'CANCELLED'].includes(o.status);
              })
              .map((o) => (
                <div key={o.id} className="k-card">
                  <div className="k-between">
                    <div>
                      <strong className="k-mono">{o.orderNumber}</strong> Â· {o.tableNumber ? `Table ${o.tableNumber}` : o.orderType} (rev {o.revision})
                    </div>
                    <StatusBadge status={o.status} />
                  </div>
                  <div style={{ margin: '10px 0' }}>
                    {o.items.map((it) => (
                      <div key={it.lineId} className="k-between" style={{ padding: '4px 0', fontSize: 13 }}>
                        <span>{it.quantity}x {it.nameSnapshot} {it.variantName ? `(${it.variantName})` : ''}</span>
                        <StatusBadge status={it.kitchenStatus} />
                      </div>
                    ))}
                  </div>
                  <div className="k-between" style={{ marginBottom: 10 }}>
                    <span className="k-muted">Total</span>
                    <strong>{formatMoneyMinor(o.totals.totalMinor, o.totals.currency)}</strong>
                  </div>
                  <div className="k-row">
                    {o.status === 'DRAFT' && (
                      <button type="button" className="k-btn k-btn-sm k-btn-primary" onClick={async () => {
                        await api.post(`/api/v1/orders/${o.id}/confirm`);
                        pushToast('Draft sent to kitchen', 'success');
                        await loadData();
                      }}>Send Draft</button>
                    )}
                    {!['BILLED', 'PAID', 'CANCELLED'].includes(o.status) && (
                      <button type="button" className="k-btn k-btn-sm" onClick={() => { setAddToOrderTarget(o); setSection('new-order'); }}>
                        + Add Items
                      </button>
                    )}
                    {o.status === 'READY' && (
                      <button type="button" className="k-btn k-btn-sm k-btn-success" onClick={async () => {
                        await api.patch(`/api/v1/orders/${o.id}/status`, { status: 'SERVED', reason: 'Served by waiter' });
                        await loadData();
                      }}>Mark Served</button>
                    )}
                    {o.orderType === 'DINE_IN' && !['PAID', 'CANCELLED'].includes(o.status) && (
                      <button type="button" className="k-btn k-btn-sm" onClick={() => { setTransferTarget(o); setTransferTableId(''); }}>
                        <ArrowRightLeft size={13} /> Transfer
                      </button>
                    )}
                    {!['BILL_REQUESTED', 'BILLED', 'PAID', 'CANCELLED', 'DRAFT'].includes(o.status) && (
                      <button type="button" className="k-btn k-btn-sm k-btn-primary" onClick={async () => {
                        await api.post(`/api/v1/orders/${o.id}/bill-requests`);
                        pushToast('Bill requested from Cashier', 'success');
                        await loadData();
                      }}>Request Bill</button>
                    )}
                    {!['PAID', 'CANCELLED'].includes(o.status) && (
                      <button type="button" className="k-btn k-btn-sm k-btn-danger" onClick={async () => {
                        await api.post(`/api/v1/orders/${o.id}/cancel-requests`, { reason: 'Guest changed mind' });
                        pushToast('Cancel request sent to Manager', 'info');
                      }}>Request Cancel</button>
                    )}
                  </div>
                </div>
              ))}
          </div>
        </>
      )}

      {section === 'notifications' && (
        <>
          <PageHeader title="Kitchen & Service Notifications" subtitle="Live WebSocket readiness alerts." />
          <div className="k-card">
            {notifications.length === 0 ? (
              <div className="k-muted">No new notifications yet. Kitchen updates appear here in real time.</div>
            ) : (
              notifications.map((n) => (
                <div key={n.id} style={{ padding: '8px 0', borderBottom: '1px solid var(--border)' }} className="k-between">
                  <strong>{n.text}</strong>
                  <span className="k-muted">{new Date(n.time).toLocaleTimeString()}</span>
                </div>
              ))
            )}
          </div>
        </>
      )}

      {section === 'profile' && (
        <>
          <PageHeader title="My Shift & Offline Queue" subtitle="Cached menu & outbox state for Wi-Fi / LAN interruptions." />
          <div className="k-card">
            <div><strong>{user.fullName}</strong> ({user.email})</div>
            <div className="k-muted" style={{ marginTop: 4 }}>Role: {user.activeRole} Â· Pending Offline Commands: {offline.queue.length}</div>
            {offline.queue.length > 0 && (
              <button type="button" className="k-btn k-btn-primary" style={{ marginTop: 12 }} onClick={() => void offline.flushQueue().then(() => loadData())}>
                Sync {offline.queue.length} Queued Commands
              </button>
            )}
          </div>
        </>
      )}

      <VariationAddonModal
        item={itemModal}
        onClose={() => setItemModal(null)}
        onSave={confirmLineAdd}
      />

      <Modal open={Boolean(transferTarget)} title={`Transfer ${transferTarget?.orderNumber ?? ''}`} onClose={() => setTransferTarget(null)}>
        <div className="k-field">
          <label className="k-label">Target Available Table</label>
          <select className="k-select" value={transferTableId} onChange={(e) => setTransferTableId(e.target.value)}>
            <option value="">Select table...</option>
            {tables.filter((t) => t.status === 'AVAILABLE').map((t) => (
              <option key={t.id} value={t.id}>Table {t.tableNumber} ({t.sectionName})</option>
            ))}
          </select>
        </div>
        <button
          type="button"
          className="k-btn k-btn-primary"
          disabled={!transferTableId || !transferTarget}
          onClick={async () => {
            if (!transferTarget) return;
            await api.post(`/api/v1/orders/${transferTarget.id}/transfer-table`, { targetTableId: transferTableId, reason: 'Guest moved table' });
            pushToast('Table transferred & audited', 'success');
            setTransferTarget(null);
            await loadData();
          }}
        >
          Confirm Table Transfer
        </button>
      </Modal>
    </AppShell>
  );
}

