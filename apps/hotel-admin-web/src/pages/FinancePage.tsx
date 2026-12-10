import React, { useState } from 'react';
import { PageHeader, StatCard } from '../core/ui';
import type { KalasApiClient } from '../core/api';
import { formatMoneyMinor } from '../core/permissions';
import type { ExpenseDto } from '../core/contracts';

export function FinancePage({
  api,
  activeBranchId,
  finance,
  expenses,
  onReload,
  pushToast,
}: {
  api: KalasApiClient;
  activeBranchId: string;
  finance: Record<string, unknown> | null;
  expenses: ExpenseDto[];
  onReload: () => Promise<void>;
  pushToast: (msg: string, kind?: 'info' | 'success' | 'error') => void;
}) {
  const [newExpense, setNewExpense] = useState({ category: 'SUPPLIES', description: '', amountRupees: '2500' });

  if (!finance) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await api.post(`/api/v1/expenses?branchId=${activeBranchId}`, {
        category: newExpense.category,
        description: newExpense.description,
        amountMinor: Math.max(0, Math.round((Number(newExpense.amountRupees) || 0) * 100)),
      });
      pushToast('Expense recorded', 'success');
      setNewExpense({ ...newExpense, description: '' });
      await onReload();
    } catch (err) {
      pushToast(err instanceof Error ? err.message : 'Unable to record expense', 'error');
    }
  };

  return (
    <>
      <PageHeader title="Expenses & Financial Reconciliation" subtitle={String(finance.operatingContributionNote ?? '')} />
      <div className="k-grid k-grid-4" style={{ marginBottom: 16 }}>
        <StatCard label="Gross Sales" value={formatMoneyMinor(Number(finance.grossSalesMinor ?? 0))} />
        <StatCard label="Discounts" value={formatMoneyMinor(Number(finance.discountsMinor ?? 0))} tone="warning" />
        <StatCard label="Collected Payments" value={formatMoneyMinor(Number(finance.collectedPaymentsMinor ?? 0))} tone="success" />
        <StatCard label="Recorded Expenses" value={formatMoneyMinor(Number(finance.recordedExpensesMinor ?? 0))} tone="danger" />
      </div>
      <div className="k-grid k-grid-2">
        <form className="k-card" onSubmit={handleSubmit}>
          <h3 className="k-card-title">Record Branch Expense</h3>
          <div className="k-field"><label className="k-label">Category</label><input className="k-input" value={newExpense.category} onChange={(e) => setNewExpense({ ...newExpense, category: e.target.value })} /></div>
          <div className="k-field"><label className="k-label">Description</label><input className="k-input" required value={newExpense.description} onChange={(e) => setNewExpense({ ...newExpense, description: e.target.value })} /></div>
          <div className="k-field"><label className="k-label">Amount (₹)</label><input className="k-input" type="number" min="0" step="0.01" required value={newExpense.amountRupees} onChange={(e) => setNewExpense({ ...newExpense, amountRupees: e.target.value })} /></div>
          <button type="submit" className="k-btn k-btn-primary">Save Expense</button>
        </form>
        <div className="k-card">
          <h3 className="k-card-title">Recent Expenses</h3>
          {expenses.map((ex) => (
            <div key={ex.id} style={{ padding: '8px 0', borderBottom: '1px solid var(--border)' }} className="k-between">
              <div><strong>{ex.description}</strong><div className="k-muted">{ex.category}</div></div>
              <strong>{formatMoneyMinor(ex.amountMinor, ex.currency)}</strong>
            </div>
          ))}
        </div>
      </div>
    </>
  );
}
