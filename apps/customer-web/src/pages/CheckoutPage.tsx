import React, { useState } from 'react';
import { PageHeader } from '../core/ui';
import { formatMoneyMinor } from '../core/permissions';
import type { CartQuoteResponse, UserProfileDto } from '../core/contracts';

export function CheckoutPage({
  user,
  cartEmpty,
  quote,
  onPlaceOrder,
}: {
  user: UserProfileDto | null;
  cartEmpty: boolean;
  quote: CartQuoteResponse | null;
  onPlaceOrder: (info: { guestName: string; guestPhone: string; paymentMethod: 'GATEWAY' | 'PAY_AT_PICKUP' }) => Promise<void>;
}) {
  const [guestName, setGuestName] = useState('');
  const [guestPhone, setGuestPhone] = useState('');
  const [paymentMethod, setPaymentMethod] = useState<'GATEWAY' | 'PAY_AT_PICKUP'>('GATEWAY');

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    await onPlaceOrder({ guestName, guestPhone, paymentMethod });
  };

  return (
    <>
      <PageHeader title="Checkout" subtitle={user ? `Ordering as ${user.fullName}` : 'Guest Checkout (no account required)'} />
      <form className="k-card" style={{ maxWidth: 520 }} onSubmit={handleSubmit}>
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
        <button type="submit" className="k-btn k-btn-success" style={{ width: '100%', padding: 12 }} disabled={cartEmpty}>
          Confirm & Place Order
        </button>
      </form>
    </>
  );
}
