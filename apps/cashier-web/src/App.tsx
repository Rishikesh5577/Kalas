import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Banknote,
  ClipboardList,
  Clock,
  FileText,
  Grid2X2,
  LogOut,
  Menu,
  Plus,
  Power,
  RefreshCw,
  Search,
  ShoppingBag,
  Utensils,
} from 'lucide-react';
import './posStyles.css';
import {
  LoginView,
  Modal,
  PageHeader,
  StatCard,
  StatusBadge,
  useAuth,
  useOfflineQueue,
  useRealtimeBranch,
  useToast,
} from './core/ui';
import { createIdempotencyKey, formatMoneyMinor } from './core/permissions';
import type {
  CashShiftDto,
  DiningTableDto,
  FloorSectionDto,
  InvoiceDto,
  MenuCategoryDto,
  MenuItemDto,
  OrderDto,
  OrderType,
  PaymentDto,
  PaymentMethod,
  StaffMemberDto,
  SyncStatusDto,
} from './core/contracts';
import { PartPaymentScreen, type SplitTenderLine } from './PartPaymentScreen';
import {
  PosBillingScreen,
  type PosCartLine,
  type PosOrderMetaState,
  type PosSubmitAction,
} from './PosBillingScreen';
import { PrintReceiptModal, type PrintPreviewTarget } from './PrintReceiptModal';
import { TableViewScreen } from './TableViewScreen';
import { VariationAddonModal, type SelectedLineResult } from './VariationAddonModal';

type PosScreenView =
  | 'tables'
  | 'billing'
  | 'part-payment'
  | 'active'
  | 'drawer'
  | 'shift'
  | 'reprints'
  | 'sync';

function defaultOrderMeta(): PosOrderMetaState {
  return {
    customerName: '',
    customerPhone: '',
    deliveryAddress: '',
    paxCount: 2,
    orderNote: '',
    assignedWaiterId: '',
    assignedWaiterName: '',
    bogoApplied: false,
    complimentary: false,
    discountPercent: 0,
    discountReason: '',
    payMode: 'CASH',
    itsPaid: true,
    loyaltyApplied: true,
    sendFeedbackSms: true,
  };
}

export default function App() {
  const { api, user, loading, branches, activeBranchId, setActiveBranchId, accessToken, logout } = useAuth();
  const { pushToast } = useToast();
  const offline = useOfflineQueue('kalas:cashier:outbox', api);

  const [view, setView] = useState<PosScreenView>('tables');
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [billSearch, setBillSearch] = useState('');

  const [orderType, setOrderType] = useState<OrderType>('DINE_IN');
  const [selectedTableId, setSelectedTableId] = useState('');
  const [editingOrder, setEditingOrder] = useState<OrderDto | null>(null);
  const [cart, setCart] = useState<PosCartLine[]>([]);
  const [meta, setMeta] = useState<PosOrderMetaState>(defaultOrderMeta);

  const [categories, setCategories] = useState<MenuCategoryDto[]>([]);
  const [menuItems, setMenuItems] = useState<MenuItemDto[]>([]);
  const [sections, setSections] = useState<FloorSectionDto[]>([]);
  const [tables, setTables] = useState<DiningTableDto[]>([]);
  const [orders, setOrders] = useState<OrderDto[]>([]);
  const [invoices, setInvoices] = useState<InvoiceDto[]>([]);
  const [payments, setPayments] = useState<PaymentDto[]>([]);
  const [shifts, setShifts] = useState<CashShiftDto[]>([]);
  const [syncStatus, setSyncStatus] = useState<SyncStatusDto | null>(null);
  const [staffList, setStaffList] = useState<StaffMemberDto[]>([]);

  const [modalItem, setModalItem] = useState<MenuItemDto | null>(null);
  const [selectedInvoice, setSelectedInvoice] = useState<InvoiceDto | null>(null);
  const [printTarget, setPrintTarget] = useState<PrintPreviewTarget | null>(null);

  const [openingFloatMinor, setOpeningFloatMinor] = useState(500000);
  const [countedCashMinor, setCountedCashMinor] = useState(500000);
  const [closeNotes, setCloseNotes] = useState('');
  const [cashMove, setCashMove] = useState({ type: 'CASH_IN', amountMinor: 50000, reason: '' });
  const [refundTarget, setRefundTarget] = useState<PaymentDto | null>(null);
  const [refundForm, setRefundForm] = useState({ amountMinor: 0, reason: '' });

  const loadData = useCallback(async () => {
    if (!user || !activeBranchId) return;
    try {
      const [cats, items, secs, tbls, ords, invs, pays, shs, sync] = await Promise.all([
        api.get<MenuCategoryDto[]>('/api/v1/menu/categories'),
        api.get<MenuItemDto[]>('/api/v1/menu/items'),
        api.get<FloorSectionDto[]>(`/api/v1/tables/sections?branchId=${activeBranchId}`),
        api.get<DiningTableDto[]>(`/api/v1/tables?branchId=${activeBranchId}`),
        api.get<OrderDto[]>(`/api/v1/orders?branchId=${activeBranchId}`),
        api.get<InvoiceDto[]>(`/api/v1/bills?branchId=${activeBranchId}`),
        api.get<PaymentDto[]>(`/api/v1/payments?branchId=${activeBranchId}`),
        api.get<CashShiftDto[]>(`/api/v1/cash-shifts?branchId=${activeBranchId}`),
        api.get<SyncStatusDto>('/api/v1/pos/sync-status'),
      ]);
      setCategories(cats);
      setMenuItems(items);
      setSections(secs);
      setTables(tbls);
      setOrders(ords);
      setInvoices(invs);
      setPayments(pays);
      setShifts(shs);
      setSyncStatus(sync);
      if (user.permissions.includes('staff.read_branch') || user.permissions.includes('tables.assign')) {
        api.get<StaffMemberDto[]>(`/api/v1/staff?branchId=${activeBranchId}`).then(setStaffList).catch(() => {});
      }
    } catch {
      // keep cached state if offline
    }
  }, [activeBranchId, api, user]);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  useEffect(() => {
    setSelectedTableId('');
    setEditingOrder(null);
    setCart([]);
  }, [activeBranchId]);

  const { connected } = useRealtimeBranch({
    accessToken,
    branchId: activeBranchId || null,
    topics: ['orders', 'kitchen'],
    onEvent: () => void loadData(),
  });

  const derivedWaiters = useMemo(() => {
    if (staffList.length > 0) return staffList;
    const seen = new Map<string, StaffMemberDto>();
    for (const t of tables) {
      if (t.assignedWaiterId && t.assignedWaiterName && !seen.has(t.assignedWaiterId)) {
        seen.set(t.assignedWaiterId, {
          id: t.assignedWaiterId,
          userId: t.assignedWaiterId,
          email: '',
          fullName: t.assignedWaiterName,
          role: 'WAITER',
          branchIds: [activeBranchId],
          permissions: [],
          maxDiscountPercent: 0,
          maxRefundMinor: 0,
          status: 'ACTIVE',
        });
      }
    }
    return Array.from(seen.values());
  }, [activeBranchId, staffList, tables]);

  const activeBranch = branches.find((b) => b.id === activeBranchId);
  const activeShift = shifts.find((s) => s.status === 'OPEN') ?? null;

  if (loading) return <div style={{ padding: 40 }}>Loading Kalas POS...</div>;
  if (!user) {
    return (
      <LoginView
        panelTitle="Kalas POS Terminal"
        panelDescription="PetPooja-Style Fast Billing, Table Management & Payments"
        demoAccounts={[
          { label: 'Indiranagar Cashier', email: 'cashier@saffron.io', password: 'Password123!' },
        ]}
      />
    );
  }

  const resetOrderDraft = (nextType: OrderType = 'DINE_IN', nextTableId = '') => {
    setOrderType(nextType);
    setSelectedTableId(nextTableId);
    setEditingOrder(null);
    setCart([]);
    setMeta(defaultOrderMeta());
  };

  const getChannelPriceMinor = (item: MenuItemDto, ot: OrderType) => {
    if (ot === 'DELIVERY') return item.deliveryPriceMinor ?? item.basePriceMinor;
    if (ot === 'TAKEAWAY' || ot === 'ONLINE_PICKUP') return item.takeawayPriceMinor ?? item.basePriceMinor;
    return item.basePriceMinor;
  };

  const handlePickItem = (item: MenuItemDto) => {
    if (!item.available) {
      pushToast(`${item.name} is sold out`, 'error');
      return;
    }
    const hasChoices =
      (item.variants && item.variants.length > 0) ||
      (item.addonGroups && item.addonGroups.length > 0) ||
      (item.modifiers && item.modifiers.length > 0);
    if (hasChoices) {
      setModalItem(item);
      return;
    }
    const price = getChannelPriceMinor(item, orderType);
    setCart((prev) => {
      const idx = prev.findIndex((c) => c.menuItem.id === item.id && !c.variantId && c.modifierIds.length === 0 && !c.notes);
      if (idx >= 0) {
        const next = [...prev];
        next[idx] = { ...next[idx], quantity: next[idx].quantity + 1 };
        return next;
      }
      return [
        ...prev,
        {
          id: `line-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
          menuItem: item,
          modifierIds: [],
          addonNames: [],
          quantity: 1,
          unitPriceMinor: price,
          notes: '',
        },
      ];
    });
  };

  const handleSaveVariantAddon = (sel: SelectedLineResult) => {
    setCart((prev) => [
      ...prev,
      {
        id: `line-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        menuItem: sel.menuItem,
        variantId: sel.variantId,
        variantName: sel.variantName,
        modifierIds: sel.modifierIds,
        addonNames: sel.addonNames,
        quantity: 1,
        unitPriceMinor: sel.unitPriceMinor,
        notes: sel.notes,
      },
    ]);
    setModalItem(null);
  };

  const loadOrderIntoBilling = (ord: OrderDto, table?: DiningTableDto) => {
    setOrderType(ord.orderType);
    setSelectedTableId(table?.id ?? ord.tableId ?? '');
    const isEditableHold = ord.status === 'HOLD' || ord.status === 'DRAFT';
    if (isEditableHold) {
      const hydrated: PosCartLine[] = ord.items.map((snap, idx) => {
        const matchedMenu = menuItems.find((m) => m.id === snap.menuItemId);
        const matchedVariant = matchedMenu?.variants?.find((v) => v.name === snap.variantName);
        const unit = snap.unitPriceMinor + snap.modifierTotalMinor;
        const fallbackItem: MenuItemDto = matchedMenu ?? {
          id: snap.menuItemId,
          tenantId: ord.tenantId,
          categoryId: '',
          name: snap.nameSnapshot,
          description: '',
          basePriceMinor: snap.unitPriceMinor,
          currency: ord.totals.currency || 'INR',
          taxRateBps: 500,
          station: snap.station,
          vegetarian: true,
          available: true,
          prepTimeMinutes: 15,
          variants: [],
          modifiers: [],
        };
        return {
          id: `hold-${snap.lineId || idx}`,
          menuItem: fallbackItem,
          variantId: matchedVariant?.id,
          variantName: snap.variantName,
          modifierIds: (snap.modifiers ?? []).map((m) => m.id),
          addonNames: (snap.modifiers ?? []).map((m) => m.name),
          quantity: snap.quantity,
          unitPriceMinor: unit,
          notes: snap.notes ?? '',
        };
      });
      setEditingOrder({ ...ord, items: [] });
      setCart(hydrated);
    } else {
      setEditingOrder(ord);
      setCart([]);
    }
    setMeta({
      ...defaultOrderMeta(),
      customerName: ord.customerName ?? '',
      customerPhone: ord.customerPhone ?? '',
      deliveryAddress: ord.deliveryAddress ?? '',
      paxCount: ord.paxCount ?? 2,
      orderNote: ord.orderNote ?? '',
      assignedWaiterId: ord.assignedWaiterId ?? '',
      assignedWaiterName: ord.assignedWaiterName ?? '',
      bogoApplied: Boolean(ord.bogoApplied),
      complimentary: Boolean(ord.complimentary),
      loyaltyApplied: ord.loyaltyApplied ?? true,
      sendFeedbackSms: ord.sendFeedbackSms ?? true,
    });
    setView('billing');
  };

  const mapPayModeToMethod = (mode: PosOrderMetaState['payMode']): PaymentMethod => {
    if (mode === 'CARD') return 'CARD';
    if (mode === 'OTHER') return 'OTHER';
    if (mode === 'DUE') return 'DUE';
    return 'CASH';
  };

  const buildOrderPayload = (saveAsHold: boolean) => ({
    branchId: activeBranchId,
    orderType,
    tableId: orderType === 'DINE_IN' ? selectedTableId || null : null,
    customerName: meta.customerName || null,
    customerPhone: meta.customerPhone || null,
    deliveryAddress: meta.deliveryAddress || null,
    paxCount: meta.paxCount,
    orderNote: meta.orderNote || null,
    assignedWaiterId: meta.assignedWaiterId || null,
    assignedWaiterName: meta.assignedWaiterName || null,
    saveAsDraft: false,
    saveAsHold,
    complimentary: meta.complimentary,
    bogoApplied: meta.bogoApplied,
    loyaltyApplied: meta.loyaltyApplied,
    sendFeedbackSms: meta.sendFeedbackSms,
    discountPercent: meta.discountPercent,
    discountReason: meta.discountReason || null,
    sourceDeviceId: 'cashier-web-pos',
    items: cart.map((c) => ({
      menuItemId: c.menuItem.id,
      variantId: c.variantId,
      modifierIds: c.modifierIds,
      quantity: c.quantity,
      notes: c.notes || undefined,
    })),
  });

  const handlePosSubmitAction = async (action: PosSubmitAction) => {
    try {
      if (action === 'HOLD') {
        if (editingOrder && ['HOLD', 'DRAFT'].includes(editingOrder.status)) {
          await api.put<OrderDto>(`/api/v1/orders/${editingOrder.id}`, buildOrderPayload(true));
        } else {
          await api.post<OrderDto>('/api/v1/orders', buildOrderPayload(true), createIdempotencyKey('hold'));
        }
        pushToast('Order placed on Hold', 'info');
        resetOrderDraft('DINE_IN', '');
        await loadData();
        setView('tables');
        return;
      }

      if (action === 'KOT' || action === 'KOT_PRINT') {
        let resultingOrder: OrderDto;
        if (editingOrder && ['HOLD', 'DRAFT'].includes(editingOrder.status)) {
          resultingOrder = await api.put<OrderDto>(`/api/v1/orders/${editingOrder.id}`, buildOrderPayload(false));
        } else if (editingOrder) {
          resultingOrder = await api.post<OrderDto>(
            `/api/v1/orders/${editingOrder.id}/items`,
            { items: buildOrderPayload(false).items },
            createIdempotencyKey('kot-add')
          );
        } else {
          const res = await offline.executeOrQueue<OrderDto>({
            endpoint: '/api/v1/orders',
            payload: buildOrderPayload(false),
            description: `KOT Order (${cart.length} items, ${orderType})`,
          });
          if (!res.synced) {
            pushToast('Offline: KOT queued locally until network recovers', 'info');
            resetOrderDraft('DINE_IN', '');
            return;
          }
          resultingOrder = res.data;
        }
        pushToast(`KOT sent to kitchen (${resultingOrder.orderNumber})`, 'success');
        resetOrderDraft('DINE_IN', '');
        await loadData();
        if (action === 'KOT_PRINT') {
          setPrintTarget({ kind: 'KOT', order: resultingOrder });
        }
        setView('tables');
        return;
      }

      // SAVE / SAVE_PRINT / SAVE_EBILL
      let targetOrder: OrderDto;
      if (editingOrder) {
        if (cart.length > 0 && ['HOLD', 'DRAFT'].includes(editingOrder.status)) {
          targetOrder = await api.put<OrderDto>(`/api/v1/orders/${editingOrder.id}`, buildOrderPayload(false));
        } else if (cart.length > 0 && !['BILLED', 'PAID', 'CANCELLED'].includes(editingOrder.status)) {
          targetOrder = await api.post<OrderDto>(
            `/api/v1/orders/${editingOrder.id}/items`,
            { items: buildOrderPayload(false).items },
            createIdempotencyKey('save-add')
          );
        } else {
          targetOrder = editingOrder;
        }
      } else {
        const res = await offline.executeOrQueue<OrderDto>({
          endpoint: '/api/v1/orders',
          payload: buildOrderPayload(false),
          description: `POS Bill (${cart.length} items, ${orderType})`,
        });
        if (!res.synced) {
          pushToast('Offline: Order saved to offline device queue', 'info');
          resetOrderDraft('DINE_IN', '');
          return;
        }
        targetOrder = res.data;
      }

      let invoice = invoices.find((i) => i.orderId === targetOrder.id) ?? null;
      if (!invoice) {
        invoice = await api.post<InvoiceDto>(
          '/api/v1/bills',
          {
            orderId: targetOrder.id,
            discountPercent: meta.discountPercent,
            discountReason: meta.discountReason || undefined,
            complimentary: meta.complimentary,
            bogoApplied: meta.bogoApplied,
            loyaltyApplied: meta.loyaltyApplied,
            sendFeedbackSms: meta.sendFeedbackSms,
          },
          createIdempotencyKey('bill')
        );
      }

      setSelectedInvoice(invoice);

      if (meta.payMode === 'PART' && invoice.status !== 'PAID') {
        resetOrderDraft('DINE_IN', '');
        await loadData();
        setView('part-payment');
        return;
      }

      if (meta.itsPaid && meta.payMode !== 'DUE' && invoice.status !== 'PAID') {
        const remainingMinor = Math.max(0, invoice.totalMinor - invoice.paidMinor);
        if (remainingMinor > 0) {
          await api.post<PaymentDto>(
            '/api/v1/payments',
            {
              invoiceId: invoice.id,
              method: mapPayModeToMethod(meta.payMode),
              amountMinor: remainingMinor,
              keepTablePaid: action !== 'SAVE',
            },
            createIdempotencyKey('pay')
          );
        }
      }

      const refreshedInvs = await api.get<InvoiceDto[]>(`/api/v1/bills?branchId=${activeBranchId}`);
      const latestInv = refreshedInvs.find((x) => x.id === invoice!.id) ?? invoice;
      setSelectedInvoice(latestInv);
      pushToast(`Bill ${latestInv.invoiceNumber} saved (${latestInv.status})`, 'success');
      resetOrderDraft('DINE_IN', '');
      await loadData();

      if (action === 'SAVE_PRINT' || action === 'SAVE_EBILL') {
        setPrintTarget({
          kind: 'INVOICE',
          invoice: latestInv,
          triggerReprint: async () => {
            const updated = await api.post<InvoiceDto>(`/api/v1/bills/${latestInv.id}/reprint`);
            setSelectedInvoice(updated);
            setPrintTarget({ kind: 'INVOICE', invoice: updated });
            await loadData();
          },
        });
      }
      setView('tables');
    } catch (err) {
      pushToast(err instanceof Error ? err.message : 'Unable to save order/bill', 'error');
    }
  };

  const handleBillSearch = (e: React.FormEvent) => {
    e.preventDefault();
    const q = billSearch.trim().toLowerCase();
    if (!q) return;
    const foundInv = invoices.find(
      (i) =>
        i.invoiceNumber.toLowerCase().includes(q) ||
        i.orderNumber.toLowerCase().includes(q) ||
        (i.tableNumber ?? '').toLowerCase() === q
    );
    if (foundInv) {
      setSelectedInvoice(foundInv);
      if (foundInv.status !== 'PAID') {
        setView('part-payment');
      } else {
        setPrintTarget({ kind: 'INVOICE', invoice: foundInv });
      }
      return;
    }
    const foundOrd = orders.find(
      (o) =>
        o.orderNumber.toLowerCase().includes(q) ||
        (o.tableNumber ?? '').toLowerCase() === q
    );
    if (foundOrd) {
      loadOrderIntoBilling(foundOrd);
      return;
    }
    pushToast(`No bill or active order matching "${billSearch}"`, 'error');
  };

  const holdOrders = orders.filter((o) => o.status === 'HOLD' || o.status === 'DRAFT');
  const activeOrdersList = orders.filter((o) => !['PAID', 'CANCELLED'].includes(o.status));

  return (
    <div className="pp-pos-shell">
      {/* Top PetPooja POS Header */}
      <header className="pp-topbar no-print">
        <div className="pp-topbar-left">
          <button type="button" className="pp-icon-btn" title="Open POS Menu" onClick={() => setDrawerOpen(true)}>
            <Menu size={20} />
          </button>
          <div className="pp-brand" style={{ cursor: 'pointer' }} onClick={() => setView('tables')}>
            KalasPOS
          </div>
          <button
            type="button"
            className="pp-btn-red"
            onClick={() => {
              resetOrderDraft('DINE_IN', '');
              setView('billing');
            }}
          >
            <Plus size={14} /> New Order
          </button>
          <form className="pp-bill-search" onSubmit={handleBillSearch}>
            <Search size={14} color="#9ca3af" style={{ marginRight: 5 }} />
            <input
              placeholder="Bill No (Enter)"
              value={billSearch}
              onChange={(e) => setBillSearch(e.target.value)}
            />
          </form>
        </div>

        <div className="pp-topbar-right">
          {holdOrders.length > 0 && (
            <button type="button" className="k-badge k-badge-warning" style={{ border: 'none', cursor: 'pointer' }} onClick={() => setView('active')}>
              Hold Bills: {holdOrders.length}
            </button>
          )}
          <span className={`k-badge ${activeShift ? 'k-badge-success' : 'k-badge-warning'}`}>
            {activeShift ? `Shift: ${formatMoneyMinor(activeShift.expectedCashMinor)}` : 'Shift Closed'}
          </span>
          <span className={`k-badge ${connected ? 'k-badge-success' : 'k-badge-neutral'}`}>
            {connected ? 'Live' : 'Offline'}
          </span>

          <button type="button" className={`pp-icon-btn ${view === 'tables' ? 'active' : ''}`} title="Table View" onClick={() => setView('tables')}>
            <Grid2X2 size={18} />
          </button>
          <button type="button" className={`pp-icon-btn ${view === 'active' ? 'active' : ''}`} title="Active & Hold Orders" onClick={() => setView('active')}>
            <ClipboardList size={18} />
          </button>
          <button type="button" className={`pp-icon-btn ${view === 'drawer' ? 'active' : ''}`} title="Cash Drawer" onClick={() => setView('drawer')}>
            <Banknote size={18} />
          </button>
          <button type="button" className={`pp-icon-btn ${view === 'reprints' ? 'active' : ''}`} title="Bills & Reprints" onClick={() => setView('reprints')}>
            <FileText size={18} />
          </button>
          <button type="button" className={`pp-icon-btn ${view === 'shift' ? 'active' : ''}`} title="Shift Open / Close" onClick={() => setView('shift')}>
            <Clock size={18} />
          </button>
          <button type="button" className={`pp-icon-btn ${view === 'sync' ? 'active' : ''}`} title="Sync & Offline Queue" onClick={() => setView('sync')}>
            <RefreshCw size={17} />
          </button>
          <button type="button" className="pp-icon-btn" title="Sign Out" onClick={() => void logout()}>
            <Power size={18} color="#dc2626" />
          </button>
        </div>
      </header>

      {/* Slide-out Drawer Navigation */}
      {drawerOpen && (
        <div className="pp-drawer-backdrop no-print" onClick={() => setDrawerOpen(false)}>
          <div className="pp-drawer" onClick={(e) => e.stopPropagation()}>
            <div style={{ padding: '6px 8px 14px', borderBottom: '1px solid rgba(255,255,255,0.1)', marginBottom: 10 }}>
              <div style={{ fontWeight: 800, fontSize: 16, color: '#fff' }}>Kalas POS</div>
              <div style={{ fontSize: 12, color: '#9ca3af' }}>{user.fullName} · {activeBranch?.name ?? ''}</div>
              {branches.length > 1 && (
                <select
                  className="k-select"
                  style={{ marginTop: 10, background: '#111827', color: '#fff', borderColor: '#374151' }}
                  value={activeBranchId}
                  onChange={(e) => setActiveBranchId(e.target.value)}
                >
                  {branches.map((b) => <option key={b.id} value={b.id}>{b.name} ({b.code})</option>)}
                </select>
              )}
            </div>

            {[
              { id: 'tables', label: 'Table View', icon: <Utensils size={16} /> },
              { id: 'billing', label: 'New Order / Billing', icon: <ShoppingBag size={16} /> },
              { id: 'active', label: `Active & Hold Orders (${activeOrdersList.length})`, icon: <ClipboardList size={16} /> },
              { id: 'drawer', label: 'Cash Drawer', icon: <Banknote size={16} /> },
              { id: 'shift', label: 'Shift Open / Close', icon: <Clock size={16} /> },
              { id: 'reprints', label: 'Invoices & Refunds', icon: <FileText size={16} /> },
              { id: 'sync', label: `Offline Queue (${offline.queue.length})`, icon: <RefreshCw size={16} /> },
            ].map((item) => (
              <button
                key={item.id}
                type="button"
                className={`k-nav-item ${view === item.id ? 'active' : ''}`}
                onClick={() => {
                  setView(item.id as PosScreenView);
                  setDrawerOpen(false);
                }}
              >
                {item.icon}
                <span>{item.label}</span>
              </button>
            ))}

            <button
              type="button"
              onClick={() => void logout()}
              className="pp-btn-red"
              style={{ marginTop: 'auto', justifyContent: 'center' }}
            >
              <LogOut size={15} /> Sign Out
            </button>
          </div>
        </div>
      )}

      {/* Main Screens */}
      {view === 'tables' && (
        <TableViewScreen
          sections={sections}
          tables={tables}
          orders={orders}
          canAddTable={user.permissions.includes('tables.manage')}
          onRefresh={loadData}
          onSelectBlankTable={(t) => {
            resetOrderDraft('DINE_IN', t.id);
            if (t.status === 'RESERVED') {
              setMeta((prev) => ({
                ...prev,
                customerName: t.reservationName ?? '',
                customerPhone: t.reservationPhone ?? '',
                paxCount: t.guestCount ?? t.capacity ?? 2,
              }));
            }
            setView('billing');
          }}
          onSelectActiveOrder={(ord, tbl) => loadOrderIntoBilling(ord, tbl)}
          onStartDelivery={() => {
            resetOrderDraft('DELIVERY', '');
            setView('billing');
          }}
          onStartPickUp={() => {
            resetOrderDraft('TAKEAWAY', '');
            setView('billing');
          }}
          onAddTable={async (payload) => {
            await api.post(`/api/v1/tables?branchId=${activeBranchId}`, payload);
            pushToast(`Table ${payload.tableNumber} added`, 'success');
            await loadData();
          }}
          onReserveTable={async (tableId, payload) => {
            await api.post(`/api/v1/tables/${tableId}/assign`, { status: 'RESERVED', ...payload });
            pushToast('Table reserved', 'success');
            await loadData();
          }}
          onClearTable={async (tableId) => {
            await api.post(`/api/v1/tables/${tableId}/assign`, { status: 'AVAILABLE' });
            pushToast('Table marked blank / available', 'success');
            await loadData();
          }}
          onMoveTableOrOrder={async (sourceOrderId, targetTableId) => {
            await api.post(`/api/v1/orders/${sourceOrderId}/transfer-table`, {
              targetTableId,
              reason: 'POS Table Move',
            });
            pushToast('Moved KOT / Table successfully', 'success');
            await loadData();
          }}
        />
      )}

      {view === 'billing' && (
        <PosBillingScreen
          categories={categories}
          menuItems={menuItems}
          tables={tables}
          staff={derivedWaiters}
          selectedTableId={selectedTableId}
          orderType={orderType}
          editingOrder={editingOrder}
          cart={cart}
          meta={meta}
          onSelectOrderType={(ot) => setOrderType(ot)}
          onOpenTableView={() => setView('tables')}
          onPickItem={handlePickItem}
          onUpdateQty={(lineId, delta) =>
            setCart((prev) =>
              prev
                .map((l) => (l.id === lineId ? { ...l, quantity: l.quantity + delta } : l))
                .filter((l) => l.quantity > 0)
            )
          }
          onRemoveLine={(lineId) => setCart((prev) => prev.filter((l) => l.id !== lineId))}
          onUpdateMeta={(patch) => setMeta((prev) => ({ ...prev, ...patch }))}
          onSubmitAction={handlePosSubmitAction}
          onClearDraft={() => resetOrderDraft('DINE_IN', '')}
        />
      )}

      {view === 'part-payment' && selectedInvoice && (
        <PartPaymentScreen
          invoice={selectedInvoice}
          onBackToOrder={() => setView('tables')}
          onNewOrder={() => {
            resetOrderDraft('DINE_IN', '');
            setView('billing');
          }}
          onOpenPrint={(inv) => setPrintTarget({ kind: 'INVOICE', invoice: inv })}
          onSubmitSplit={async (tenders: SplitTenderLine[], postAction) => {
            await api.post('/api/v1/payments/batch', {
              invoiceId: selectedInvoice.id,
              tenders: tenders.map((t) => ({
                method: t.method,
                amountMinor: t.amountMinor,
                providerReference: t.providerReference,
              })),
              keepTablePaid: postAction !== 'NEW_ORDER',
            });
            const refreshed = await api.get<InvoiceDto[]>(`/api/v1/bills?branchId=${activeBranchId}`);
            const updatedInv = refreshed.find((i) => i.id === selectedInvoice.id) ?? selectedInvoice;
            setSelectedInvoice(updatedInv);
            pushToast('Split payment recorded', 'success');
            await loadData();
            if (postAction === 'PRINT' || postAction === 'EBILL') {
              setPrintTarget({ kind: 'INVOICE', invoice: updatedInv });
            } else {
              resetOrderDraft('DINE_IN', '');
              setView('billing');
            }
          }}
        />
      )}

      {view === 'active' && (
        <div style={{ padding: 20 }}>
          <PageHeader
            title="Active, Hold & Live Branch Orders"
            subtitle="Resume Hold bills, add KOT items, or settle open bills."
          />
          <div className="k-table-wrap">
            <table className="k-table">
              <thead>
                <tr>
                  <th>Order #</th>
                  <th>Type / Table</th>
                  <th>Items</th>
                  <th>Total</th>
                  <th>Status</th>
                  <th>Actions</th>
                </tr>
              </thead>
              <tbody>
                {activeOrdersList.map((o) => {
                  const inv = invoices.find((i) => i.orderId === o.id);
                  return (
                    <tr key={o.id}>
                      <td className="k-mono"><strong>{o.orderNumber}</strong></td>
                      <td>{o.tableNumber ? `Table ${o.tableNumber}` : o.orderType}</td>
                      <td>{o.items.map((i) => `${i.quantity}x ${i.nameSnapshot}`).join(', ')}</td>
                      <td>{formatMoneyMinor(o.totals.totalMinor, o.totals.currency)}</td>
                      <td><StatusBadge status={o.status} /></td>
                      <td>
                        <div className="k-row">
                          <button type="button" className="pp-btn-outline" onClick={() => loadOrderIntoBilling(o)}>
                            Open in POS
                          </button>
                          {inv ? (
                            <button
                              type="button"
                              className="pp-btn-red"
                              onClick={() => {
                                setSelectedInvoice(inv);
                                setView('part-payment');
                              }}
                            >
                              Collect / Split
                            </button>
                          ) : (
                            <button
                              type="button"
                              className="pp-btn-dark"
                              onClick={() => setPrintTarget({ kind: 'KOT', order: o })}
                            >
                              KOT Print
                            </button>
                          )}
                          {(o.status === 'HOLD' || o.status === 'DRAFT') && (
                            <button
                              type="button"
                              className="pp-btn-outline"
                              onClick={async () => {
                                await api.delete(`/api/v1/orders/${o.id}/hold`);
                                pushToast(`Discarded Hold order ${o.orderNumber}`, 'info');
                                await loadData();
                              }}
                            >
                              Discard
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {view === 'drawer' && (
        <div style={{ padding: 20 }}>
          <PageHeader title="Cash Drawer Movements" subtitle="Record petty cash payouts, safe drops, or float additions." />
          {activeShift ? (
            <div className="k-grid k-grid-2">
              <form className="k-card" onSubmit={async (e) => {
                e.preventDefault();
                await api.post(`/api/v1/cash-shifts/${activeShift.id}/movements`, cashMove);
                pushToast('Cash movement recorded', 'success');
                setCashMove({ ...cashMove, reason: '' });
                await loadData();
              }}>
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
      )}

      {view === 'shift' && (
        <div style={{ padding: 20 }}>
          <PageHeader title="Cash Shift Open & Close" subtitle="Reconcile expected drawer cash against physical count." />
          <div className="k-grid k-grid-2">
            {!activeShift ? (
              <form className="k-card" onSubmit={async (e) => {
                e.preventDefault();
                await api.post('/api/v1/cash-shifts/open', { branchId: activeBranchId, openingFloatMinor });
                pushToast('Cash shift opened', 'success');
                await loadData();
              }}>
                <h3 className="k-card-title">Open Cash Shift</h3>
                <div className="k-field"><label className="k-label">Opening Float (₹)</label><input className="k-input" type="number" step="1" value={openingFloatMinor / 100} onChange={(e) => setOpeningFloatMinor(Math.round(Number(e.target.value) * 100))} /></div>
                <button type="submit" className="pp-btn-red">Open Shift</button>
              </form>
            ) : (
              <form className="k-card" onSubmit={async (e) => {
                e.preventDefault();
                await api.post(`/api/v1/cash-shifts/${activeShift.id}/close`, { countedCashMinor, notes: closeNotes });
                pushToast('Shift closed & reconciled', 'success');
                await loadData();
              }}>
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
      )}

      {view === 'reprints' && (
        <div style={{ padding: 20 }}>
          <PageHeader title="Invoices, Split Settlement & Refunds" subtitle="Print, reprint (with audit counter), collect part payments, or request refunds." />
          <div className="k-table-wrap" style={{ marginBottom: 16 }}>
            <table className="k-table">
              <thead><tr><th>Invoice</th><th>Order</th><th>Total</th><th>Paid</th><th>Reprints</th><th>Status</th><th>Action</th></tr></thead>
              <tbody>
                {invoices.map((i) => (
                  <tr key={i.id}>
                    <td className="k-mono">{i.invoiceNumber}</td>
                    <td className="k-mono">{i.orderNumber}</td>
                    <td>{formatMoneyMinor(i.totalMinor)}</td>
                    <td>{formatMoneyMinor(i.paidMinor)}</td>
                    <td>{i.reprintCount}</td>
                    <td><StatusBadge status={i.status} /></td>
                    <td>
                      <div className="k-row">
                        <button
                          type="button"
                          className="pp-btn-outline"
                          onClick={() =>
                            setPrintTarget({
                              kind: 'INVOICE',
                              invoice: i,
                              triggerReprint: async () => {
                                const updated = await api.post<InvoiceDto>(`/api/v1/bills/${i.id}/reprint`);
                                setPrintTarget({ kind: 'INVOICE', invoice: updated });
                                await loadData();
                              },
                            })
                          }
                        >
                          Receipt / Print
                        </button>
                        {i.status !== 'PAID' && (
                          <button
                            type="button"
                            className="pp-btn-red"
                            onClick={() => {
                              setSelectedInvoice(i);
                              setView('part-payment');
                            }}
                          >
                            Part Pay
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <div className="k-table-wrap">
            <table className="k-table">
              <thead><tr><th>Payment Ref</th><th>Method</th><th>Amount</th><th>Status</th><th>Action</th></tr></thead>
              <tbody>
                {payments.map((p) => (
                  <tr key={p.id}>
                    <td className="k-mono">{p.providerReference}</td>
                    <td>{p.method}</td>
                    <td>{formatMoneyMinor(p.amountMinor)}</td>
                    <td><StatusBadge status={p.status} /></td>
                    <td>
                      {p.status === 'CAPTURED' && (
                        <button type="button" className="pp-btn-red" onClick={() => {
                          setRefundTarget(p);
                          setRefundForm({ amountMinor: p.amountMinor, reason: '' });
                        }}>Request Refund</button>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {view === 'sync' && (
        <div style={{ padding: 20 }}>
          <PageHeader
            title="POS Offline Queue & Sync"
            subtitle="Local browser queue and server sync metrics."
            actions={
              <button type="button" className="pp-btn-red" onClick={async () => {
                const res = await offline.flushQueue();
                pushToast(`Flushed ${res.flushed} queued commands; ${res.remaining} remaining`, 'info');
                await loadData();
              }}>Flush Offline Queue</button>
            }
          />
          {syncStatus && (
            <div className="k-grid k-grid-4" style={{ marginBottom: 16 }}>
              <StatCard label="Server Node" value={syncStatus.nodeMode} />
              <StatCard label="Device Queue" value={offline.queue.length} tone={offline.queue.length > 0 ? 'warning' : 'success'} />
              <StatCard label="Pending Events" value={syncStatus.pendingEventsCount} />
              <StatCard label="Cursor Position" value={syncStatus.cursorPosition} />
            </div>
          )}
          <div className="k-card">
            <h3 className="k-card-title">Pending Device Commands ({offline.queue.length})</h3>
            {offline.queue.map((cmd) => (
              <div key={cmd.commandId} className="k-between" style={{ padding: '8px 0', borderBottom: '1px solid var(--border)' }}>
                <div><strong>{cmd.description}</strong><div className="k-mono k-muted">{cmd.idempotencyKey}</div></div>
                <StatusBadge status={cmd.status} />
              </div>
            ))}
            {offline.queue.length === 0 && <div className="k-muted">All device commands acknowledged.</div>}
          </div>
        </div>
      )}

      <VariationAddonModal
        item={modalItem}
        orderType={orderType}
        onClose={() => setModalItem(null)}
        onSave={handleSaveVariantAddon}
      />

      <PrintReceiptModal
        target={printTarget}
        branchName={activeBranch?.name ?? 'Kalas Hospitality'}
        onClose={() => setPrintTarget(null)}
      />

      <Modal open={Boolean(refundTarget)} title="Request Payment Refund" onClose={() => setRefundTarget(null)}>
        <form onSubmit={async (e) => {
          e.preventDefault();
          if (!refundTarget) return;
          await api.post(`/api/v1/payments/${refundTarget.id}/refund-requests`, refundForm, createIdempotencyKey('refund'));
          pushToast('Refund request submitted for approval', 'success');
          setRefundTarget(null);
          await loadData();
        }}>
          <div className="k-field"><label className="k-label">Amount (₹)</label><input className="k-input" type="number" step="0.01" max={(refundTarget?.amountMinor ?? 0) / 100} min={0.01} value={refundForm.amountMinor / 100} onChange={(e) => setRefundForm({ ...refundForm, amountMinor: Math.round(Number(e.target.value) * 100) })} /></div>
          <div className="k-field"><label className="k-label">Reason</label><input className="k-input" required value={refundForm.reason} onChange={(e) => setRefundForm({ ...refundForm, reason: e.target.value })} /></div>
          <button type="submit" className="pp-btn-red">Submit Refund Request</button>
        </form>
      </Modal>
    </div>
  );
}
