import { useEffect, useMemo, useState } from 'react';
import type { MenuAddonGroupDto, MenuItemDto } from './core/contracts';
import { formatMoneyMinor } from './core/permissions';
import { Modal } from './core/ui';

export interface SelectedLineResult {
  menuItem: MenuItemDto;
  variantId?: string;
  variantName?: string;
  modifierIds: string[];
  addonNames: string[];
  unitPriceMinor: number;
  notes: string;
}

export function VariationAddonModal({
  item,
  orderType,
  onClose,
  onSave,
}: {
  item: MenuItemDto | null;
  orderType: string;
  onClose: () => void;
  onSave: (result: SelectedLineResult) => void;
}) {
  const [selectedVariantId, setSelectedVariantId] = useState<string>('');
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [notes, setNotes] = useState('');
  const [alertMessage, setAlertMessage] = useState<string | null>(null);

  useEffect(() => {
    if (!item) return;
    setSelectedVariantId(item.variants?.[0]?.id ?? '');
    setSelectedIds([]);
    setNotes('');
    setAlertMessage(null);
  }, [item]);

  const baseForChannel = useMemo(() => {
    if (!item) return 0;
    if (orderType === 'DELIVERY') return item.deliveryPriceMinor ?? item.basePriceMinor;
    if (orderType === 'TAKEAWAY' || orderType === 'ONLINE_PICKUP') {
      return item.takeawayPriceMinor ?? item.basePriceMinor;
    }
    return item.basePriceMinor;
  }, [item, orderType]);

  const variantPriceMinor = useMemo(() => {
    if (!item) return 0;
    if (!selectedVariantId) return baseForChannel;
    const v = item.variants?.find((x) => x.id === selectedVariantId);
    return Math.max(0, baseForChannel + (v?.priceDeltaMinor ?? 0));
  }, [baseForChannel, item, selectedVariantId]);

  const optionPriceMinor = (opt: MenuAddonGroupDto['options'][number]): number => {
    if (selectedVariantId && opt.variantPricesMinor && selectedVariantId in opt.variantPricesMinor) {
      return opt.variantPricesMinor[selectedVariantId];
    }
    return opt.priceMinor;
  };

  const addonGroups = item?.addonGroups ?? [];
  const legacyModifiers = item?.modifiers ?? [];

  const addonsTotalMinor = useMemo(() => {
    let total = 0;
    for (const grp of addonGroups) {
      for (const opt of grp.options) {
        if (selectedIds.includes(opt.id)) {
          total += optionPriceMinor(opt);
        }
      }
    }
    for (const mod of legacyModifiers) {
      if (selectedIds.includes(mod.id)) {
        total += mod.priceMinor;
      }
    }
    return total;
  }, [addonGroups, legacyModifiers, selectedIds, selectedVariantId]);

  if (!item) return null;

  const toggleGroupOption = (grp: MenuAddonGroupDto, optId: string) => {
    if (selectedIds.includes(optId)) {
      setSelectedIds((prev) => prev.filter((id) => id !== optId));
      return;
    }
    const groupOptionIds = new Set(grp.options.map((o) => o.id));
    const currentInGroup = selectedIds.filter((id) => groupOptionIds.has(id)).length;
    if (grp.maxSelect > 0 && currentInGroup >= grp.maxSelect) {
      setAlertMessage(`You can select max ${grp.maxSelect} addon(s).`);
      return;
    }
    setSelectedIds((prev) => [...prev, optId]);
  };

  const handleSave = () => {
    for (const grp of addonGroups) {
      const groupOptionIds = new Set(grp.options.map((o) => o.id));
      const count = selectedIds.filter((id) => groupOptionIds.has(id)).length;
      if (grp.minSelect > 0 && count < grp.minSelect) {
        setAlertMessage(`Please select at least ${grp.minSelect} option(s) in ${grp.name}.`);
        return;
      }
    }
    const variant = item.variants?.find((v) => v.id === selectedVariantId);
    const addonNames: string[] = [];
    for (const grp of addonGroups) {
      for (const opt of grp.options) {
        if (selectedIds.includes(opt.id)) addonNames.push(opt.name);
      }
    }
    for (const mod of legacyModifiers) {
      if (selectedIds.includes(mod.id)) addonNames.push(mod.name);
    }
    onSave({
      menuItem: item,
      variantId: variant?.id,
      variantName: variant?.name,
      modifierIds: selectedIds,
      addonNames,
      unitPriceMinor: variantPriceMinor + addonsTotalMinor,
      notes: notes.trim(),
    });
  };

  return (
    <Modal open={Boolean(item)} title={item.name} onClose={onClose}>
      <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
        {item.variants && item.variants.length > 0 && (
          <div>
            <div style={{ fontSize: 12.5, fontWeight: 700, color: '#374151', marginBottom: 8 }}>Variation</div>
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
              {item.variants.map((v) => {
                const isSelected = selectedVariantId === v.id;
                const vPrice = Math.max(0, baseForChannel + v.priceDeltaMinor);
                return (
                  <button
                    key={v.id}
                    type="button"
                    onClick={() => setSelectedVariantId(v.id)}
                    style={{
                      minWidth: 100,
                      padding: '8px 14px',
                      borderRadius: 5,
                      border: '1px solid',
                      borderColor: isSelected ? '#d92b2b' : '#2f343a',
                      background: isSelected ? '#d92b2b' : '#35393f',
                      color: '#ffffff',
                      cursor: 'pointer',
                      textAlign: 'center',
                    }}
                  >
                    <div style={{ fontWeight: 700, fontSize: 12.5 }}>{v.name}</div>
                    <div style={{ fontSize: 11.5, opacity: 0.92 }}>{formatMoneyMinor(vPrice)}</div>
                  </button>
                );
              })}
            </div>
          </div>
        )}

        {addonGroups.map((grp) => (
          <div key={grp.id}>
            <div style={{ fontSize: 12.5, fontWeight: 700, color: '#374151', marginBottom: 8 }}>
              {grp.name} {grp.maxSelect > 0 ? `(Max ${grp.maxSelect})` : ''}
            </div>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(124px, 1fr))', gap: 8 }}>
              {grp.options.map((opt) => {
                const checked = selectedIds.includes(opt.id);
                const price = optionPriceMinor(opt);
                return (
                  <button
                    key={opt.id}
                    type="button"
                    disabled={!opt.available}
                    onClick={() => toggleGroupOption(grp, opt.id)}
                    style={{
                      position: 'relative',
                      padding: '10px 8px',
                      borderRadius: 5,
                      border: checked ? '1.5px solid #0284c7' : '1px solid #d1d5db',
                      background: checked ? '#e0f2fe' : '#f9fafb',
                      color: '#1f2937',
                      cursor: opt.available ? 'pointer' : 'not-allowed',
                      textAlign: 'center',
                    }}
                  >
                    {checked && (
                      <span
                        style={{
                          position: 'absolute',
                          top: -6,
                          right: -6,
                          width: 18,
                          height: 18,
                          borderRadius: 999,
                          background: '#0284c7',
                          color: '#fff',
                          fontSize: 11,
                          fontWeight: 700,
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'center',
                        }}
                      >
                        1
                      </span>
                    )}
                    <div style={{ fontWeight: 600, fontSize: 12.5 }}>{opt.name}</div>
                    <div style={{ fontSize: 11.5, color: '#4b5563', marginTop: 2 }}>{formatMoneyMinor(price)}</div>
                  </button>
                );
              })}
            </div>
          </div>
        ))}

        {legacyModifiers.length > 0 && (
          <div>
            <div style={{ fontSize: 12.5, fontWeight: 700, color: '#374151', marginBottom: 8 }}>Addons & Modifiers</div>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(130px, 1fr))', gap: 8 }}>
              {legacyModifiers.map((mod) => {
                const checked = selectedIds.includes(mod.id);
                return (
                  <button
                    key={mod.id}
                    type="button"
                    onClick={() =>
                      setSelectedIds((prev) =>
                        prev.includes(mod.id) ? prev.filter((id) => id !== mod.id) : [...prev, mod.id]
                      )
                    }
                    style={{
                      padding: '10px 8px',
                      borderRadius: 5,
                      border: checked ? '1.5px solid #0284c7' : '1px solid #d1d5db',
                      background: checked ? '#e0f2fe' : '#f9fafb',
                      cursor: 'pointer',
                    }}
                  >
                    <div style={{ fontWeight: 600, fontSize: 12.5 }}>{mod.name}</div>
                    <div style={{ fontSize: 11.5, color: '#4b5563' }}>{formatMoneyMinor(mod.priceMinor)}</div>
                  </button>
                );
              })}
            </div>
          </div>
        )}

        <div className="k-field" style={{ marginBottom: 0 }}>
          <label className="k-label">Special Kitchen Note (Optional)</label>
          <input
            className="k-input"
            placeholder="Less spicy, Jain, extra crisp..."
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
          />
        </div>

        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'flex-end',
            gap: 10,
            paddingTop: 10,
            borderTop: '1px solid #e5e7eb',
          }}
        >
          <div style={{ marginRight: 'auto', fontSize: 15, fontWeight: 700 }}>
            {formatMoneyMinor(variantPriceMinor + addonsTotalMinor)}
          </div>
          <button type="button" className="pp-btn-outline" onClick={onClose}>
            Cancel
          </button>
          <button type="button" className="pp-btn-red" onClick={handleSave}>
            Save
          </button>
        </div>
      </div>

      <Modal open={Boolean(alertMessage)} title="Kalas POS" onClose={() => setAlertMessage(null)}>
        <div style={{ padding: '6px 0 14px', fontSize: 14 }}>{alertMessage}</div>
        <div style={{ display: 'flex', justifyContent: 'flex-end' }}>
          <button type="button" className="pp-btn-outline" onClick={() => setAlertMessage(null)}>
            OK
          </button>
        </div>
      </Modal>
    </Modal>
  );
}
