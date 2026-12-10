import React, { useState } from 'react';
import { Modal, PageHeader, StatusBadge } from '../core/ui';
import type { KalasApiClient } from '../core/api';
import type { BranchDto, HotelSettingsDto, StaffMemberDto } from '../core/contracts';

export function StaffManagementPage({
  api,
  staff,
  branches,
  activeBranchId,
  settings,
  onReload,
  pushToast,
}: {
  api: KalasApiClient;
  staff: StaffMemberDto[];
  branches: BranchDto[];
  activeBranchId: string;
  settings: HotelSettingsDto | null;
  onReload: () => Promise<void>;
  pushToast: (msg: string, kind?: 'info' | 'success' | 'error') => void;
}) {
  const [staffModal, setStaffModal] = useState(false);
  const [newStaff, setNewStaff] = useState<{
    fullName: string;
    email: string;
    phone: string;
    role: string;
    password: string;
    branchIds: string[];
    maxDiscountPercent: number;
    maxRefundMinor: number;
  }>({ fullName: '', email: '', phone: '', role: 'CASHIER', password: '', branchIds: [], maxDiscountPercent: 10, maxRefundMinor: 0 });
  const [editingStaff, setEditingStaff] = useState<StaffMemberDto | null>(null);
  const [editStaffForm, setEditStaffForm] = useState<{
    role: string;
    maxDiscountPercent: number;
    branchIds: string[];
    resetPassword: string;
  }>({ role: 'CASHIER', maxDiscountPercent: 10, branchIds: [], resetPassword: '' });

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const targetBranches = newStaff.branchIds.length > 0
        ? newStaff.branchIds
        : (activeBranchId ? [activeBranchId] : []);
      await api.post('/api/v1/staff/invitations', {
        ...newStaff,
        branchIds: targetBranches,
      });
      pushToast(
        newStaff.password.trim()
          ? `${newStaff.role} created with your custom password`
          : `${newStaff.role} created (default password: Password123!)`,
        'success'
      );
      setStaffModal(false);
      await onReload();
    } catch (err) {
      pushToast(err instanceof Error ? err.message : 'Unable to create employee account', 'error');
    }
  };

  return (
    <>
      <PageHeader
        title="Employees & Roles"
        subtitle="Invite team members, assign branch scopes, set discount/refund limits, or deactivate access."
        actions={
          <button
            type="button"
            className="k-btn k-btn-primary"
            onClick={() => {
              setNewStaff({
                fullName: '',
                email: '',
                phone: '',
                role: 'CASHIER',
                password: '',
                branchIds: activeBranchId ? [activeBranchId] : [],
                maxDiscountPercent: 10,
                maxRefundMinor: 0,
              });
              setStaffModal(true);
            }}
          >
            + Invite Employee
          </button>
        }
      />
      <div className="k-table-wrap">
        <table className="k-table">
          <thead><tr><th>Name</th><th>Role</th><th>Branches</th><th>Max Discount</th><th>On Duty</th><th>Status</th><th>Action</th></tr></thead>
          <tbody>
            {staff.map((s) => (
              <tr key={s.id}>
                <td><strong>{s.fullName}</strong><div className="k-muted">{s.email}{s.phone ? ` · ${s.phone}` : ''}</div></td>
                <td><span className="k-badge k-badge-info">{s.role}</span></td>
                <td>
                  {s.branchIds && s.branchIds.length > 0
                    ? s.branchIds.map((bid) => branches.find((b) => b.id === bid)?.code ?? bid).join(', ')
                    : 'All'}
                </td>
                <td>{s.maxDiscountPercent}%</td>
                <td>{s.onDuty ? 'Yes' : 'No'}</td>
                <td><StatusBadge status={s.status} /></td>
                <td>
                  <div className="k-row" style={{ gap: 6 }}>
                    <button
                      type="button"
                      className="k-btn k-btn-sm"
                      onClick={() => {
                        setEditingStaff(s);
                        setEditStaffForm({
                          role: s.role,
                          maxDiscountPercent: s.maxDiscountPercent ?? 0,
                          branchIds: s.branchIds ?? [],
                          resetPassword: '',
                        });
                      }}
                    >
                      Edit / Reset Pass
                    </button>
                    <button type="button" className="k-btn k-btn-sm" onClick={async () => {
                      await api.patch(`/api/v1/staff/${s.id}`, { status: s.status === 'ACTIVE' ? 'DEACTIVATED' : 'ACTIVE' });
                      pushToast('Updated staff access', 'success');
                      await onReload();
                    }}>
                      {s.status === 'ACTIVE' ? 'Deactivate & Revoke' : 'Reactivate'}
                    </button>
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <Modal open={staffModal} title="Create Hotel Employee / Cashier / Manager" onClose={() => setStaffModal(false)}>
        <form onSubmit={handleCreate}>
          <div className="k-grid k-grid-2">
            <div className="k-field"><label className="k-label">Full Name</label><input className="k-input" required value={newStaff.fullName} onChange={(e) => setNewStaff({ ...newStaff, fullName: e.target.value })} /></div>
            <div className="k-field"><label className="k-label">Phone</label><input className="k-input" placeholder="+91..." value={newStaff.phone} onChange={(e) => setNewStaff({ ...newStaff, phone: e.target.value })} /></div>
          </div>
          <div className="k-grid k-grid-2">
            <div className="k-field"><label className="k-label">Login Email</label><input className="k-input" type="email" required value={newStaff.email} onChange={(e) => setNewStaff({ ...newStaff, email: e.target.value })} /></div>
            <div className="k-field"><label className="k-label">Password (min 6 chars)</label><input className="k-input" type="password" minLength={6} placeholder="Blank = Password123!" value={newStaff.password} onChange={(e) => setNewStaff({ ...newStaff, password: e.target.value })} /></div>
          </div>
          <div className="k-grid k-grid-2">
            <div className="k-field">
              <label className="k-label">Role</label>
              <select className="k-select" value={newStaff.role} onChange={(e) => setNewStaff({ ...newStaff, role: e.target.value })}>
                <option value="CASHIER">CASHIER (POS Terminal)</option>
                <option value="HOTEL_MANAGER">HOTEL_MANAGER (Operations)</option>
                <option value="WAITER">WAITER (Table Ordering)</option>
                <option value="KITCHEN_STAFF">KITCHEN_STAFF (KDS)</option>
              </select>
            </div>
            <div className="k-field"><label className="k-label">Max Discount %</label><input className="k-input" type="number" min={0} max={100} value={newStaff.maxDiscountPercent} onChange={(e) => setNewStaff({ ...newStaff, maxDiscountPercent: Number(e.target.value) })} /></div>
          </div>
          <div className="k-field">
            <label className="k-label">Allowed Branches (Scoped strictly to {settings?.businessName ?? 'this hotel'})</label>
            <div className="k-row" style={{ gap: 12 }}>
              {branches.map((b) => {
                const checked = newStaff.branchIds.includes(b.id);
                return (
                  <label key={b.id} className="k-row" style={{ fontSize: 13, cursor: 'pointer', gap: 6 }}>
                    <input
                      type="checkbox"
                      checked={checked}
                      onChange={(e) => {
                        const next = e.target.checked
                          ? [...newStaff.branchIds, b.id]
                          : newStaff.branchIds.filter((id) => id !== b.id);
                        setNewStaff({ ...newStaff, branchIds: next });
                      }}
                    />
                    {b.name} ({b.code})
                  </label>
                );
              })}
            </div>
          </div>
          <button type="submit" className="k-btn k-btn-primary">Create Employee Account</button>
        </form>
      </Modal>

      <Modal open={Boolean(editingStaff)} title={`Manage ${editingStaff?.fullName ?? 'Staff'}`} onClose={() => setEditingStaff(null)}>
        {editingStaff && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
            <form onSubmit={async (e) => {
              e.preventDefault();
              await api.patch(`/api/v1/staff/${editingStaff.id}`, {
                role: editStaffForm.role,
                maxDiscountPercent: editStaffForm.maxDiscountPercent,
                branchIds: editStaffForm.branchIds,
              });
              pushToast('Staff role & branch access updated', 'success');
              setEditingStaff(null);
              await onReload();
            }}>
              <div className="k-grid k-grid-2">
                <div className="k-field">
                  <label className="k-label">Role</label>
                  <select className="k-select" value={editStaffForm.role} onChange={(e) => setEditStaffForm({ ...editStaffForm, role: e.target.value })}>
                    <option value="CASHIER">CASHIER</option>
                    <option value="HOTEL_MANAGER">HOTEL_MANAGER</option>
                    <option value="WAITER">WAITER</option>
                    <option value="KITCHEN_STAFF">KITCHEN_STAFF</option>
                    <option value="HOTEL_ADMIN">HOTEL_ADMIN</option>
                  </select>
                </div>
                <div className="k-field">
                  <label className="k-label">Max Discount %</label>
                  <input className="k-input" type="number" min={0} max={100} value={editStaffForm.maxDiscountPercent} onChange={(e) => setEditStaffForm({ ...editStaffForm, maxDiscountPercent: Number(e.target.value) })} />
                </div>
              </div>
              <div className="k-field">
                <label className="k-label">Allowed Branches</label>
                <div className="k-row" style={{ gap: 12, flexWrap: 'wrap' }}>
                  {branches.map((b) => {
                    const checked = editStaffForm.branchIds.includes(b.id);
                    return (
                      <label key={b.id} className="k-row" style={{ fontSize: 13, cursor: 'pointer', gap: 6 }}>
                        <input
                          type="checkbox"
                          checked={checked}
                          onChange={(e) => {
                            const next = e.target.checked
                              ? [...editStaffForm.branchIds, b.id]
                              : editStaffForm.branchIds.filter((id) => id !== b.id);
                            setEditStaffForm({ ...editStaffForm, branchIds: next });
                          }}
                        />
                        {b.name} ({b.code})
                      </label>
                    );
                  })}
                </div>
              </div>
              <button type="submit" className="k-btn k-btn-primary">Save Role & Branches</button>
            </form>

            <form
              style={{ borderTop: '1px solid var(--border)', paddingTop: 14 }}
              onSubmit={async (e) => {
                e.preventDefault();
                await api.post(`/api/v1/staff/${editingStaff.id}/reset-password`, {
                  newPassword: editStaffForm.resetPassword,
                });
                pushToast(`Password reset for ${editingStaff.email}`, 'success');
                setEditStaffForm({ ...editStaffForm, resetPassword: '' });
              }}
            >
              <div className="k-field">
                <label className="k-label">Reset Login Password (min 6 chars)</label>
                <div className="k-row">
                  <input
                    className="k-input"
                    type="password"
                    required
                    minLength={6}
                    placeholder="Enter new password for staff"
                    value={editStaffForm.resetPassword}
                    onChange={(e) => setEditStaffForm({ ...editStaffForm, resetPassword: e.target.value })}
                  />
                  <button type="submit" className="k-btn">Reset Password</button>
                </div>
              </div>
            </form>
          </div>
        )}
      </Modal>
    </>
  );
}
