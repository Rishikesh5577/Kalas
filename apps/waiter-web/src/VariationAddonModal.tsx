import { useEffect, useMemo, useState } from 'react';
import type { MenuAddonGroupDto, MenuItemDto } from './core/contracts';
import { formatMoneyMinor } from './core/permissions';
import { Modal } from './core/ui';

export interface WaiterSelectedLine {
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
  onClose,
  onSave,
}: {
  item: MenuItemDto | null;
  onClose: () => void;
  onSave: (line: WaiterSelectedLine) => void;
}) {
  const [selectedVariantId, setSelectedVariantId] = useState('');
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

  const variantPriceMinor = useMemo(() => {
    if (!item) return 0;
    if (!selectedVariantId) return item.basePriceMinor;
    const v = item.variants?.find((x) => x.id === selectedVariantId);
    return Math.max(0, item.basePriceMinor + (v?.priceDeltaMinor ?? 0));
  }, [item, selectedVariantId]);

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
        if (selectedIds.includes(opt.id)) total += optionPriceMinor(opt);
      }
    }
    for (const mod of legacyModifiers) {
      if (selectedIds.includes(mod.id)) total += mod.priceMinor;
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
    const currentCount = selectedIds.filter((id) => groupOptionIds.has(id)).length;
    if (grp.maxSelect > 0 && currentCount >= grp.maxSelect) {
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
            <div style={{ fontSize: 12.5, fontWeight: 700, marginBottom: 8 }}>Variation</div>
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
              {item.variants.map((v) => {
                const active = selectedVariantId === v.id;
                const price = Math.max(0, item.basePriceMinor + v.priceDeltaMinor);
                return (
                  <button
                    key={v.id}
                    type="button"
                    onClick={() => setSelectedVariantId(v.id)}
                    style={{
                      minWidth: 96,
                      padding: '8px 12px',
                      borderRadius: 5,
                      border: '1px solid',
                      borderColor: active ? '#d92b2b' : '#2f343a',
                      background: active ? '#d92b2b' : '#35393f',
                      color: '#fff',
                      cursor: 'pointer',
                    }}
                  >
                    <div style={{ fontWeight: 700, fontSize: 12.5 }}>{v.name}</div>
                    <div style={{ fontSize: 11.5 }}>{formatMoneyMinor(price)}</div>
                  </button>
                );
              })}
            </div>
          </div>
        )}

        {addonGroups.map((grp) => (
          <div key={grp.id}>
            <div style={{ fontSize: 12.5, fontWeight: 700, marginBottom: 8 }}>
              {grp.name} {grp.maxSelect > 0 ? `(Max ${grp.maxSelect})` : ''}
            </div>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(120px, 1fr))', gap: 8 }}>
              {grp.options.map((opt) => {
                const checked = selectedIds.includes(opt.id);
                return (
                  <button
                    key={opt.id}
                    type="button"
                    disabled={!opt.available}
                    onClick={() => toggleGroupOption(grp, opt.id)}
                    style={{
                      padding: '9px 8px',
                      borderRadius: 5,
                      border: checked ? '1.5px solid #0284c7' : '1px solid #d1d5db',
                      background: checked ? '#e0f2fe' : '#f9fafb',
                      cursor: opt.available ? 'pointer' : 'not-allowed',
                    }}
                  >
                    <div style={{ fontWeight: 600, fontSize: 12.5 }}>{opt.name}</div>
                    <div style={{ fontSize: 11.5, color: '#4b5563' }}>{formatMoneyMinor(optionPriceMinor(opt))}</div>
                  </button>
                );
              })}
            </div>
          </div>
        ))}

        {legacyModifiers.length > 0 && (
          <div>
            <div style={{ fontSize: 12.5, fontWeight: 700, marginBottom: 8 }}>Addons & Modifiers</div>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(120px, 1fr))', gap: 8 }}>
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
                      padding: '9px 8px',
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
          <label className="k-label">Kitchen Notes</label>
          <input className="k-input" value={notes} onChange={(e) => setNotes(e.target.value)} placeholder="e.g., Less spicy, no onion" />
        </div>

        <div className="k-between" style={{ paddingTop: 10, borderTop: '1px solid var(--border)' }}>
          <strong style={{ fontSize: 15 }}>{formatMoneyMinor(variantPriceMinor + addonsTotalMinor)}</strong>
          <div className="k-row">
            <button type="button" className="k-btn" onClick={onClose}>Cancel</button>
            <button type="button" className="k-btn k-btn-primary" onClick={handleSave}>Add to Order</button>
          </div>
        </div>
      </div>

      <Modal open={Boolean(alertMessage)} title="Notice" onClose={() => setAlertMessage(null)}>
        <p style={{ marginTop: 0 }}>{alertMessage}</p>
        <button type="button" className="k-btn k-btn-primary" onClick={() => setAlertMessage(null)}>OK</button>
      </Modal>
    </Modal>
  );
}
