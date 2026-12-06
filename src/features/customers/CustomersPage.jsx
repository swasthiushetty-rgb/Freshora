import { useCallback, useEffect, useMemo, useState } from 'react';
import { Eye, Lock } from 'lucide-react';
import { supabase } from '../../lib/supabase/client';
import { formatISTDateTime, formatPaiseToINR } from '../../lib/formatting/formatters';
import { PERMISSIONS } from '../../lib/permissions/permissions';
import { useAuth } from '../auth/AuthContext';
import { useToast } from '../../components/ui/ToastContext';
import { DataTable } from '../../components/tables/DataTable';
import { Badge, Button, Modal, PageHeader, StatusBadge } from '../../components/ui/Primitives';
import { Field, Input, Textarea } from '../../components/forms/FormFields';

export function CustomersPage() {
  const { can } = useAuth();
  const toast = useToast();
  const canViewPii = can(PERMISSIONS.CUSTOMERS_VIEW_PII);

  const [profiles, setProfiles] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [search, setSearch] = useState('');
  const [selected, setSelected] = useState(null);
  const [addresses, setAddresses] = useState([]);
  const [orders, setOrders] = useState([]);
  const [notes, setNotes] = useState('');
  const [saving, setSaving] = useState(false);

  const loadCustomers = useCallback(async () => {
    if (!supabase) return;
    setLoading(true);
    setError(null);
    try {
      const { data, error: err } = await supabase
        .from('profiles')
        .select('id, full_name, email, phone, is_active, admin_notes, created_at')
        .order('created_at', { ascending: false });
      if (err) throw err;
      setProfiles(data || []);
    } catch (err) {
      setError(err.message || 'Unable to load customer profiles.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadCustomers();
  }, [loadCustomers]);

  const openCustomer = async (cust) => {
    setSelected(cust);
    setNotes(cust.admin_notes || '');
    setAddresses([]);
    setOrders([]);
    try {
      const queries = [
        supabase
          .from('orders')
          .select('id, order_number, status, total_paise, created_at')
          .eq('user_id', cust.id)
          .order('created_at', { ascending: false })
          .limit(20),
      ];
      if (canViewPii) {
        queries.push(supabase.from('addresses').select('*').eq('user_id', cust.id));
      }
      const [ordRes, addrRes] = await Promise.all(queries);
      setOrders(ordRes?.data || []);
      setAddresses(addrRes?.data || []);
    } catch (err) {
      toast.error(err.message || 'Failed to load customer records.');
    }
  };

  const saveNotes = async () => {
    if (!selected) return;
    setSaving(true);
    try {
      const { error: err } = await supabase
        .from('profiles')
        .update({ admin_notes: notes })
        .eq('id', selected.id);
      if (err) throw err;
      toast.success('Support notes updated.');
      await loadCustomers();
    } catch (err) {
      toast.error(err.message || 'Failed to save support notes.');
    } finally {
      setSaving(false);
    }
  };

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return profiles;
    return profiles.filter(
      (p) =>
        (p.full_name || '').toLowerCase().includes(q) ||
        (p.email || '').toLowerCase().includes(q) ||
        (canViewPii && (p.phone || '').toLowerCase().includes(q))
    );
  }, [profiles, search, canViewPii]);

  const columns = [
    {
      key: 'full_name',
      label: 'Customer',
      render: (row) => (
        <div>
          <p className="font-bold text-navy">{row.full_name || 'Unnamed User'}</p>
          <p className="text-xs text-muted">{canViewPii ? row.email : 'Email restricted'}</p>
        </div>
      ),
    },
    {
      key: 'phone',
      label: 'Phone',
      render: (row) =>
        canViewPii ? (
          row.phone || '—'
        ) : (
          <Badge tone="neutral">
            <Lock className="w-3 h-3" aria-hidden="true" />
            PII Restricted
          </Badge>
        ),
    },
    {
      key: 'is_active',
      label: 'Account',
      render: (row) => <StatusBadge status={row.is_active ? 'active' : 'inactive'} />,
    },
    {
      key: 'created_at',
      label: 'Joined (IST)',
      render: (row) => formatISTDateTime(row.created_at),
    },
    {
      key: 'actions',
      label: 'Actions',
      render: (row) => (
        <Button size="sm" variant="secondary" onClick={() => openCustomer(row)}>
          <Eye className="w-3.5 h-3.5" aria-hidden="true" />
          Details
        </Button>
      ),
    },
  ];

  return (
    <div>
      <PageHeader
        title="Customers"
        description="Permission-restricted customer summary and order history. Detailed addresses and contact info require customers.view_pii."
      />

      <div className="mb-4 max-w-md">
        <Input
          placeholder="Search customers..."
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          aria-label="Search customers"
        />
      </div>

      <DataTable
        columns={columns}
        rows={filtered}
        loading={loading}
        error={error}
        onRetry={loadCustomers}
        emptyTitle="No customer profiles yet"
        emptyDescription="Customer accounts will appear here once Phase 3 registration/checkout is enabled."
      />

      <Modal
        open={Boolean(selected)}
        onClose={() => setSelected(null)}
        title={`Customer — ${selected?.full_name || 'Profile'}`}
        size="lg"
      >
        {selected && (
          <div className="space-y-5">
            {canViewPii ? (
              <div className="rounded-xl border border-beige bg-cream/40 p-4 text-sm space-y-1">
                <p>
                  <strong>Email:</strong> {selected.email || '—'}
                </p>
                <p>
                  <strong>Phone:</strong> {selected.phone || '—'}
                </p>
                <p className="pt-2 font-bold text-navy">Saved Addresses ({addresses.length})</p>
                {addresses.map((a) => (
                  <p key={a.id} className="text-xs text-muted">
                    [{a.label}] {a.line1}, {a.area} {a.city} {a.pincode}
                  </p>
                ))}
              </div>
            ) : (
              <Badge tone="warning">Contact &amp; address PII restricted for your role.</Badge>
            )}

            <div>
              <h3 className="text-sm font-bold text-navy mb-2">Order History ({orders.length})</h3>
              {orders.length === 0 ? (
                <p className="text-xs text-muted">No orders placed by this account.</p>
              ) : (
                <ul className="divide-y divide-beige border border-beige rounded-xl text-sm">
                  {orders.map((o) => (
                    <li key={o.id} className="p-3 flex justify-between items-center">
                      <span>
                        <strong className="font-mono text-navy">{o.order_number}</strong> •{' '}
                        <span className="text-xs text-muted">{formatISTDateTime(o.created_at)}</span>
                      </span>
                      <span className="font-bold text-navy">{formatPaiseToINR(o.total_paise)}</span>
                    </li>
                  ))}
                </ul>
              )}
            </div>

            <div className="space-y-2">
              <Field id="cust-notes" label="Internal Support Notes">
                <Textarea
                  id="cust-notes"
                  rows={2}
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                />
              </Field>
              <Button size="sm" onClick={saveNotes} loading={saving}>
                Save Notes
              </Button>
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
}
