import { PageHeader, StatusBadge } from '../core/ui';
import { formatMoneyMinor } from '../core/permissions';
import type { CustomerProfileDto } from '../core/contracts';

export function CustomersCrmPage({ customers }: { customers: CustomerProfileDto[] }) {
  return (
    <>
      <PageHeader title="Customers & Loyalty CRM" subtitle="Consent preferences and loyalty tiers are respected." />
      <div className="k-table-wrap">
        <table className="k-table">
          <thead><tr><th>Customer</th><th>Tier</th><th>Loyalty Points</th><th>Orders</th><th>Lifetime Spend</th><th>Marketing Consent</th></tr></thead>
          <tbody>
            {customers.map((c) => (
              <tr key={c.id}>
                <td><strong>{c.fullName}</strong><div className="k-muted">{c.email}</div></td>
                <td><span className="k-badge k-badge-info">{c.tier}</span></td>
                <td>{c.loyaltyPoints} pts</td>
                <td>{c.totalOrders}</td>
                <td>{formatMoneyMinor(c.totalSpentMinor)}</td>
                <td><StatusBadge status={c.marketingOptIn ? 'ACTIVE' : 'PENDING'} /></td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </>
  );
}
