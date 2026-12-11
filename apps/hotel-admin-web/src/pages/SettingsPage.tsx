import React from 'react';
import { EmptyState, PageHeader } from '../core/ui';
import type { KalasApiClient } from '../core/api';
import type { HotelSettingsDto } from '../core/contracts';

export function SettingsPage({
  api,
  settings,
  onSettingsChange,
  onReload,
  pushToast,
}: {
  api: KalasApiClient;
  settings: HotelSettingsDto | null;
  onSettingsChange: (next: HotelSettingsDto) => void;
  onReload: () => Promise<void>;
  pushToast: (msg: string, kind?: 'info' | 'success' | 'error') => void;
}) {
  if (!settings) {
    return (
      <>
        <PageHeader title="Business & Tax Settings" subtitle="Changes to tax, invoice numbering, and approval thresholds are audited." />
        <EmptyState
          title="Settings not loaded"
          description="Verify the backend server is reachable and refresh."
          action={<button type="button" className="k-btn k-btn-primary" onClick={() => void onReload()}>Retry</button>}
        />
      </>
    );
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const updated = await api.patch<HotelSettingsDto>('/api/v1/business/settings', settings);
      onSettingsChange(updated);
      pushToast('Business settings saved & audited', 'success');
    } catch (err) {
      pushToast(err instanceof Error ? err.message : 'Unable to save settings', 'error');
    }
  };

  return (
    <>
      <PageHeader title="Business & Tax Settings" subtitle="Changes to tax, invoice numbering, and approval thresholds are audited." />
      <form className="k-card" style={{ maxWidth: 680 }} onSubmit={handleSubmit}>
        <div className="k-grid k-grid-2">
          <div className="k-field"><label className="k-label">Business Name</label><input className="k-input" value={settings.businessName} onChange={(e) => onSettingsChange({ ...settings, businessName: e.target.value })} /></div>
          <div className="k-field"><label className="k-label">Tax ID / GSTIN</label><input className="k-input" value={settings.taxId} onChange={(e) => onSettingsChange({ ...settings, taxId: e.target.value })} /></div>
          <div className="k-field"><label className="k-label">Default Tax (bps)</label><input className="k-input" type="number" value={settings.defaultTaxRateBps} onChange={(e) => onSettingsChange({ ...settings, defaultTaxRateBps: Number(e.target.value) })} /></div>
          <div className="k-field"><label className="k-label">Invoice Prefix</label><input className="k-input" value={settings.invoicePrefix} onChange={(e) => onSettingsChange({ ...settings, invoicePrefix: e.target.value })} /></div>
          <div className="k-field"><label className="k-label">Max Manager Discount %</label><input className="k-input" type="number" value={settings.maxManagerDiscountPercent} onChange={(e) => onSettingsChange({ ...settings, maxManagerDiscountPercent: Number(e.target.value) })} /></div>
          <div className="k-field"><label className="k-label">Max Manager Refund (minor)</label><input className="k-input" type="number" value={settings.maxManagerRefundMinor} onChange={(e) => onSettingsChange({ ...settings, maxManagerRefundMinor: Number(e.target.value) })} /></div>
        </div>
        <button type="submit" className="k-btn k-btn-primary">Save Settings</button>
      </form>
    </>
  );
}
