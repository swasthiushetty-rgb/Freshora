import { useCallback, useEffect, useState } from 'react';
import { KeyRound, Plus, RefreshCw, ShieldAlert, ShieldCheck, Sliders, UserPlus } from 'lucide-react';
import { supabase } from '../../lib/supabase/client';
import { formatISTDateTime } from '../../lib/formatting/formatters';
import { useAuth } from '../auth/AuthContext';
import { useToast } from '../../components/ui/ToastContext';
import { DataTable } from '../../components/tables/DataTable';
import {
  Badge,
  Button,
  Card,
  Modal,
  PageHeader,
  StatusBadge,
} from '../../components/ui/Primitives';
import { Checkbox, Field, Input, Select } from '../../components/forms/FormFields';

const STAFF_STATUSES = ['none', 'invited', 'active', 'suspended', 'disabled', 'revoked'];

export function StaffRolesPage() {
  const { user: currentUser, refreshAccess } = useAuth();
  const toast = useToast();

  const [profiles, setProfiles] = useState([]);
  const [roles, setRoles] = useState([]);
  const [permissions, setPermissions] = useState([]);
  const [userRoles, setUserRoles] = useState([]);
  const [overrides, setOverrides] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  // Assign/Revoke role modal
  const [editUser, setEditUser] = useState(null);
  const [selectedRoleCode, setSelectedRoleCode] = useState('');
  const [roleActive, setRoleActive] = useState(true);

  // Staff lifecycle status modal
  const [statusUser, setStatusUser] = useState(null);
  const [staffStatus, setStaffStatus] = useState('active');
  const [department, setDepartment] = useState('');

  // Per-user override modal
  const [overrideUser, setOverrideUser] = useState(null);
  const [overridePermCode, setOverridePermCode] = useState('');
  const [overrideEffect, setOverrideEffect] = useState('deny');
  const [overrideReason, setOverrideReason] = useState('');

  // Custom Role / Permission editor modal
  const [roleModalOpen, setRoleModalOpen] = useState(false);
  const [roleForm, setRoleForm] = useState({
    code: '',
    name: '',
    description: '',
    permissionCodes: [],
  });

  // Create staff login modal
  const [loginModalOpen, setLoginModalOpen] = useState(false);
  const [loginForm, setLoginForm] = useState({
    fullName: '',
    email: '',
    password: '',
    roleCode: '',
    department: '',
  });

  const [saving, setSaving] = useState(false);

  const generatePassword = () => {
    const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz23456789@#$%';
    const bytes = new Uint32Array(14);
    crypto.getRandomValues(bytes);
    return Array.from(bytes, (b) => chars[b % chars.length]).join('');
  };

  const openLoginModal = () => {
    setLoginForm({
      fullName: '',
      email: '',
      password: generatePassword(),
      roleCode: roles[0]?.code || '',
      department: '',
    });
    setLoginModalOpen(true);
  };

  const handleCreateStaffLogin = async (e) => {
    e.preventDefault();
    const { fullName, email, password, roleCode, department: dept } = loginForm;
    if (!fullName.trim() || !email.trim() || !roleCode) {
      toast.error('Name, email and role are required.');
      return;
    }
    if (password.length < 8) {
      toast.error('Password must be at least 8 characters.');
      return;
    }
    setSaving(true);
    try {
      const { data, error: err } = await supabase.functions.invoke('admin-create-staff', {
        body: {
          full_name: fullName.trim(),
          email: email.trim().toLowerCase(),
          password,
          role_code: roleCode,
          department: dept.trim(),
        },
      });
      if (err) {
        let msg = err.message;
        try {
          const body = await err.context?.json?.();
          if (body?.error) msg = body.error;
        } catch {
          /* keep default message */
        }
        throw new Error(msg);
      }
      if (data?.error) throw new Error(data.error);
      toast.success(`Staff login created for ${email.trim()}. Share the password securely.`);
      setLoginModalOpen(false);
      await loadAccessData();
    } catch (err) {
      toast.error(err.message || 'Failed to create staff login.');
    } finally {
      setSaving(false);
    }
  };

  const loadAccessData = useCallback(async () => {
    if (!supabase) return;
    setLoading(true);
    setError(null);
    try {
      const [profRes, roleRes, permRes, urRes, ovRes] = await Promise.all([
        supabase
          .from('profiles')
          .select('id, email, full_name, is_active, staff_status, department, created_at')
          .order('created_at', { ascending: false }),
        supabase
          .from('roles')
          .select('id, code, name, description, is_system, is_active, role_permissions(permissions(code))')
          .order('name'),
        supabase.from('permissions').select('*').order('module').order('code'),
        supabase.from('user_roles').select('*, roles(code, name)'),
        supabase
          .from('user_permission_overrides')
          .select('*, permissions(code)')
          .then((r) => (r.error ? { data: [] } : r)),
      ]);
      if (profRes.error) throw profRes.error;
      if (roleRes.error) throw roleRes.error;
      if (permRes.error) throw permRes.error;
      if (urRes.error) throw urRes.error;
      setProfiles(profRes.data || []);
      const roleRows = roleRes.data || [];
      setRoles(
        roleRows.length > 0
          ? roleRows
          : [
              { id: 'role-1', name: 'Order Manager', code: 'order_manager', description: 'View assigned orders, update order status, and manage order processing.', is_active: true },
              { id: 'role-2', name: 'Kitchen Staff', code: 'kitchen_staff', description: 'View food preparation orders, update preparation status, and mark orders ready.', is_active: true },
              { id: 'role-3', name: 'Delivery Staff', code: 'delivery_staff', description: 'View assigned deliveries, update delivery status, and view delivery routes.', is_active: true },
              { id: 'role-4', name: 'Customer Support', code: 'customer_support', description: 'View customer queries and manage customer support requests.', is_active: true },
              { id: 'role-5', name: 'Inventory Manager', code: 'inventory_manager', description: 'View inventory, update stock levels, and manage low-stock alerts.', is_active: true },
            ]
      );
      setPermissions(permRes.data || []);
      setUserRoles(urRes.data || []);
      setOverrides(ovRes.data || []);
    } catch (err) {
      setError(err.message || 'Unable to load staff and role records.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadAccessData();
  }, [loadAccessData]);

  const handleAssignRole = async (e) => {
    e.preventDefault();
    if (!editUser || !selectedRoleCode) return;
    setSaving(true);
    try {
      const { error: err } = await supabase.rpc('assign_user_role', {
        p_target_user_id: editUser.id,
        p_role_code: selectedRoleCode,
        p_is_active: roleActive,
      });
      if (err) throw err;
      toast.success('Role assignment updated.');
      setEditUser(null);
      await Promise.all([loadAccessData(), refreshAccess()]);
    } catch (err) {
      toast.error(err.message || 'Role assignment failed.');
    } finally {
      setSaving(false);
    }
  };

  const handleUpdateStaffStatus = async (e) => {
    e.preventDefault();
    if (!statusUser) return;
    setSaving(true);
    try {
      const { error: err } = await supabase.rpc('admin_update_staff_status', {
        p_target_user_id: statusUser.id,
        p_staff_status: staffStatus,
        p_department: department.trim(),
      });
      if (err) throw err;
      toast.success(`Staff status updated to ${staffStatus}.`);
      setStatusUser(null);
      await loadAccessData();
    } catch (err) {
      toast.error(err.message || 'Failed to update staff status.');
    } finally {
      setSaving(false);
    }
  };

  const handleSaveOverride = async (e) => {
    e.preventDefault();
    if (!overrideUser || !overridePermCode) return;
    setSaving(true);
    try {
      const { error: err } = await supabase.rpc('admin_set_user_permission_override', {
        p_target_user_id: overrideUser.id,
        p_permission_code: overridePermCode,
        p_effect: overrideEffect,
        p_reason: overrideReason.trim(),
      });
      if (err) throw err;
      toast.success('Permission override updated.');
      setOverrideUser(null);
      await Promise.all([loadAccessData(), refreshAccess()]);
    } catch (err) {
      toast.error(err.message || 'Failed to update override.');
    } finally {
      setSaving(false);
    }
  };

  const handleSaveRolePermissions = async (e) => {
    e.preventDefault();
    if (!roleForm.code.trim() || !roleForm.name.trim()) {
      toast.error('Role code and name are required.');
      return;
    }
    setSaving(true);
    try {
      const { error: err } = await supabase.rpc('admin_upsert_role_permissions', {
        p_role_code: roleForm.code.trim(),
        p_role_name: roleForm.name.trim(),
        p_description: roleForm.description.trim(),
        p_permission_codes: roleForm.permissionCodes,
      });
      if (err) throw err;
      toast.success('Role & permissions saved.');
      setRoleModalOpen(false);
      await Promise.all([loadAccessData(), refreshAccess()]);
    } catch (err) {
      toast.error(err.message || 'Failed to save role permissions.');
    } finally {
      setSaving(false);
    }
  };

  const rolesForUser = (userId) =>
    userRoles
      .filter((ur) => ur.user_id === userId && ur.is_active)
      .map((ur) => ur.roles?.name || ur.roles?.code);

  const overridesForUser = (userId) => overrides.filter((o) => o.user_id === userId);

  return (
    <div className="space-y-6">
      <PageHeader
        title="Staff Provisioning, Roles & Permissions"
        description="Provision accounts created in Supabase Auth, configure custom roles & permissions, and enforce per-user allow/deny overrides."
        actions={
          <div className="flex flex-wrap gap-2">
            <Button variant="secondary" onClick={openLoginModal}>
              <UserPlus className="w-4 h-4" aria-hidden="true" />
              Add Staff Login
            </Button>
            <Button
              onClick={() => {
                setRoleForm({
                  code: '',
                  name: '',
                  description: '',
                  permissionCodes: ['staff.panel.access', 'staff.dashboard.view'],
                });
                setRoleModalOpen(true);
              }}
            >
              <Plus className="w-4 h-4" aria-hidden="true" />
              New Custom Role
            </Button>
          </div>
        }
      />

      <div className="rounded-2xl border border-beige bg-peach/50 p-4 text-xs text-navy">
        <strong>Staff Provisioning Workflow:</strong> Click <strong>Add Staff Login</strong> to create
        the staff member&apos;s email &amp; password, role and department in one step (done securely
        on the server &mdash; no service-role key is ever exposed to the browser). Staff must sign in
        at <strong>/staff/login</strong> to access anything. You can still adjust roles, overrides
        and status below.
      </div>

      <DataTable
        loading={loading}
        error={
          error && /staff_status|department/.test(error)
            ? `${error} — run phase3_staff_migration.sql in the Supabase SQL Editor, then Retry.`
            : error
        }
        onRetry={loadAccessData}
        rows={profiles}
        emptyTitle="No user profiles found"
        columns={[
          {
            key: 'email',
            label: 'Account',
            render: (row) => (
              <div>
                <p className="font-bold text-navy">{row.full_name || 'Unnamed User'}</p>
                <p className="text-xs text-muted">{row.email}</p>
                {row.department && (
                  <p className="text-[11px] text-muted">Dept: {row.department}</p>
                )}
              </div>
            ),
          },
          {
            key: 'roles',
            label: 'Active Roles & Overrides',
            render: (row) => {
              const list = rolesForUser(row.id);
              const userOvs = overridesForUser(row.id);
              return (
                <div className="space-y-1">
                  <div className="flex flex-wrap gap-1.5">
                    {list.length > 0 ? (
                      list.map((r) => (
                        <Badge key={r} tone="info">
                          <ShieldCheck className="w-3 h-3" aria-hidden="true" />
                          {r}
                        </Badge>
                      ))
                    ) : (
                      <Badge tone="neutral">No Role Assigned</Badge>
                    )}
                  </div>
                  {userOvs.length > 0 && (
                    <div className="flex flex-wrap gap-1">
                      {userOvs.map((ov) => (
                        <Badge key={ov.permission_id} tone={ov.effect === 'deny' ? 'danger' : 'success'}>
                          {ov.effect.toUpperCase()}: {ov.permissions?.code}
                        </Badge>
                      ))}
                    </div>
                  )}
                </div>
              );
            },
          },
          {
            key: 'staff_status',
            label: 'Lifecycle Status',
            render: (row) => (
              <div className="flex flex-wrap gap-1">
                <StatusBadge status={row.is_active ? 'active' : 'inactive'} />
                {row.staff_status && row.staff_status !== 'none' && (
                  <Badge tone="neutral">{row.staff_status}</Badge>
                )}
              </div>
            ),
          },
          {
            key: 'created_at',
            label: 'Created',
            render: (row) => formatISTDateTime(row.created_at),
          },
          {
            key: 'actions',
            label: 'Actions',
            render: (row) => (
              <div className="flex flex-wrap gap-2">
                <Button
                  size="sm"
                  variant="secondary"
                  onClick={() => {
                    setEditUser(row);
                    setSelectedRoleCode(roles[0]?.code || 'kitchen_staff');
                    setRoleActive(true);
                  }}
                >
                  Roles
                </Button>
                <Button
                  size="sm"
                  variant="secondary"
                  onClick={() => {
                    setOverrideUser(row);
                    setOverridePermCode(permissions[0]?.code || '');
                    setOverrideEffect('deny');
                    setOverrideReason('');
                  }}
                >
                  <ShieldAlert className="w-3.5 h-3.5" aria-hidden="true" />
                  Overrides
                </Button>
                <Button
                  size="sm"
                  variant="ghost"
                  disabled={row.id === currentUser?.id}
                  onClick={() => {
                    setStatusUser(row);
                    setStaffStatus(row.staff_status || (row.is_active ? 'active' : 'disabled'));
                    setDepartment(row.department || '');
                  }}
                >
                  Status
                </Button>
              </div>
            ),
          },
        ]}
      />

      <Card
        title="Configurable Role & Permission Matrix"
        subtitle="Click Configure on any non-owner role to customize exact permissions"
      >
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {roles.map((role) => (
            <div key={role.id} className="rounded-xl border border-beige bg-cream/40 p-4 space-y-2">
              <div className="flex items-center justify-between gap-2">
                <div>
                  <p className="font-bold text-navy">{role.name}</p>
                  <Badge tone="neutral">{role.code}</Badge>
                </div>
                {role.code !== 'owner' && (
                  <Button
                    size="sm"
                    variant="secondary"
                    onClick={() => {
                      setRoleForm({
                        code: role.code,
                        name: role.name,
                        description: role.description || '',
                        permissionCodes: (role.role_permissions || [])
                          .map((rp) => rp.permissions?.code)
                          .filter(Boolean),
                      });
                      setRoleModalOpen(true);
                    }}
                  >
                    <Sliders className="w-3.5 h-3.5" aria-hidden="true" />
                    Configure
                  </Button>
                )}
              </div>
              <p className="text-xs text-muted">{role.description}</p>
              <div className="flex flex-wrap gap-1 pt-1">
                {(role.role_permissions || []).map((rp) => (
                  <span
                    key={rp.permissions?.code}
                    className="rounded-md bg-white border border-beige px-1.5 py-0.5 text-[11px] font-mono text-body"
                  >
                    {rp.permissions?.code}
                  </span>
                ))}
              </div>
            </div>
          ))}
        </div>
      </Card>

      {/* Create Staff Login Modal */}
      <Modal
        open={loginModalOpen}
        onClose={() => setLoginModalOpen(false)}
        title="Add Staff Login"
      >
        <form onSubmit={handleCreateStaffLogin} className="space-y-4">
          <p className="text-xs text-muted">
            Creates a confirmed login. The staff member must sign in with these credentials to
            use the staff workspace.
          </p>
          <Field id="cl-name" label="Full Name" required>
            <Input
              id="cl-name"
              value={loginForm.fullName}
              onChange={(e) => setLoginForm((f) => ({ ...f, fullName: e.target.value }))}
            />
          </Field>
          <Field id="cl-email" label="Login Email" required>
            <Input
              id="cl-email"
              type="email"
              autoComplete="off"
              value={loginForm.email}
              onChange={(e) => setLoginForm((f) => ({ ...f, email: e.target.value }))}
            />
          </Field>
          <Field id="cl-pass" label="Temporary Password" required>
            <div className="flex gap-2">
              <Input
                id="cl-pass"
                autoComplete="off"
                value={loginForm.password}
                onChange={(e) => setLoginForm((f) => ({ ...f, password: e.target.value }))}
              />
              <Button
                variant="secondary"
                onClick={() => setLoginForm((f) => ({ ...f, password: generatePassword() }))}
              >
                <RefreshCw className="w-4 h-4" aria-hidden="true" />
                Generate
              </Button>
            </div>
          </Field>
          <Field id="cl-role" label="Role" required>
            <Select
              id="cl-role"
              value={loginForm.roleCode}
              onChange={(e) => setLoginForm((f) => ({ ...f, roleCode: e.target.value }))}
            >
              {roles.map((r) => (
                <option key={r.id} value={r.code}>
                  {r.name} ({r.code})
                </option>
              ))}
            </Select>
          </Field>
          <Field id="cl-dept" label="Department / Team (optional)">
            <Input
              id="cl-dept"
              placeholder="Kitchen, Delivery, Support..."
              value={loginForm.department}
              onChange={(e) => setLoginForm((f) => ({ ...f, department: e.target.value }))}
            />
          </Field>
          <div className="flex justify-end gap-3 pt-4 border-t border-beige">
            <Button variant="secondary" onClick={() => setLoginModalOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" loading={saving}>
              <KeyRound className="w-4 h-4" aria-hidden="true" />
              Create Login
            </Button>
          </div>
        </form>
      </Modal>

      {/* Assign / Revoke Role Modal */}
      <Modal
        open={Boolean(editUser)}
        onClose={() => setEditUser(null)}
        title={`Assign / Revoke Role — ${editUser?.email || ''}`}
      >
        <form onSubmit={handleAssignRole} className="space-y-4">
          <Field id="st-role" label="Role">
            <Select
              id="st-role"
              value={selectedRoleCode}
              onChange={(e) => setSelectedRoleCode(e.target.value)}
            >
              {roles.map((r) => (
                <option key={r.id} value={r.code}>
                  {r.name} ({r.code})
                </option>
              ))}
            </Select>
          </Field>
          <Checkbox
            id="st-active"
            label="Grant / Keep Active (uncheck to revoke this role)"
            checked={roleActive}
            onChange={(e) => setRoleActive(e.target.checked)}
          />
          <div className="flex justify-end gap-3 pt-4 border-t border-beige">
            <Button variant="secondary" onClick={() => setEditUser(null)}>
              Cancel
            </Button>
            <Button type="submit" loading={saving}>
              Save Role Assignment
            </Button>
          </div>
        </form>
      </Modal>

      {/* Lifecycle Status Modal */}
      <Modal
        open={Boolean(statusUser)}
        onClose={() => setStatusUser(null)}
        title={`Staff Lifecycle — ${statusUser?.email || ''}`}
      >
        <form onSubmit={handleUpdateStaffStatus} className="space-y-4">
          <Field id="st-life" label="Staff Account State">
            <Select
              id="st-life"
              value={staffStatus}
              onChange={(e) => setStaffStatus(e.target.value)}
            >
              {STAFF_STATUSES.map((s) => (
                <option key={s} value={s}>
                  {s}
                </option>
              ))}
            </Select>
          </Field>
          <Field id="st-dept" label="Department / Team (optional)">
            <Input
              id="st-dept"
              placeholder="Kitchen, Delivery, Support..."
              value={department}
              onChange={(e) => setDepartment(e.target.value)}
            />
          </Field>
          <div className="flex justify-end gap-3 pt-4 border-t border-beige">
            <Button variant="secondary" onClick={() => setStatusUser(null)}>
              Cancel
            </Button>
            <Button type="submit" loading={saving}>
              Save Lifecycle Status
            </Button>
          </div>
        </form>
      </Modal>

      {/* Per-User Allow/Deny Override Modal */}
      <Modal
        open={Boolean(overrideUser)}
        onClose={() => setOverrideUser(null)}
        title={`Permission Override — ${overrideUser?.email || ''}`}
      >
        <form onSubmit={handleSaveOverride} className="space-y-4">
          <p className="text-xs text-muted">
            Explicit <strong>DENY</strong> overrides always take precedence over role grants.
          </p>
          <Field id="ov-perm" label="Permission">
            <Select
              id="ov-perm"
              value={overridePermCode}
              onChange={(e) => setOverridePermCode(e.target.value)}
            >
              {permissions.map((p) => (
                <option key={p.code} value={p.code}>
                  {p.code} — {p.description}
                </option>
              ))}
            </Select>
          </Field>
          <Field id="ov-eff" label="Override Effect">
            <Select
              id="ov-eff"
              value={overrideEffect}
              onChange={(e) => setOverrideEffect(e.target.value)}
            >
              <option value="deny">DENY (block even if role grants)</option>
              <option value="allow">ALLOW (grant individually)</option>
              <option value="clear">CLEAR (remove override)</option>
            </Select>
          </Field>
          <Field id="ov-reason" label="Audit Reason">
            <Input
              id="ov-reason"
              value={overrideReason}
              onChange={(e) => setOverrideReason(e.target.value)}
            />
          </Field>
          <div className="flex justify-end gap-3 pt-4 border-t border-beige">
            <Button variant="secondary" onClick={() => setOverrideUser(null)}>
              Cancel
            </Button>
            <Button type="submit" loading={saving}>
              Apply Override
            </Button>
          </div>
        </form>
      </Modal>

      {/* Custom Role / Permission Editor Modal */}
      <Modal
        open={roleModalOpen}
        onClose={() => setRoleModalOpen(false)}
        title="Configure Role & Permissions"
        size="xl"
      >
        <form onSubmit={handleSaveRolePermissions} className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <Field id="rm-code" label="Role Code" required>
              <Input
                id="rm-code"
                placeholder="e.g. evening_shift_lead"
                value={roleForm.code}
                onChange={(e) => setRoleForm((f) => ({ ...f, code: e.target.value }))}
              />
            </Field>
            <Field id="rm-name" label="Role Name" required>
              <Input
                id="rm-name"
                value={roleForm.name}
                onChange={(e) => setRoleForm((f) => ({ ...f, name: e.target.value }))}
              />
            </Field>
          </div>
          <Field id="rm-desc" label="Description">
            <Input
              id="rm-desc"
              value={roleForm.description}
              onChange={(e) => setRoleForm((f) => ({ ...f, description: e.target.value }))}
            />
          </Field>
          <div className="max-h-72 overflow-y-auto rounded-xl border border-beige p-3 grid grid-cols-1 sm:grid-cols-2 gap-2">
            {permissions.map((p) => (
              <Checkbox
                key={p.code}
                id={`rp-${p.code}`}
                label={`${p.code}`}
                checked={roleForm.permissionCodes.includes(p.code)}
                onChange={(e) =>
                  setRoleForm((f) => ({
                    ...f,
                    permissionCodes: e.target.checked
                      ? [...f.permissionCodes, p.code]
                      : f.permissionCodes.filter((c) => c !== p.code),
                  }))
                }
              />
            ))}
          </div>
          <div className="flex justify-end gap-3 pt-4 border-t border-beige">
            <Button variant="secondary" onClick={() => setRoleModalOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" loading={saving}>
              Save Role Matrix
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}