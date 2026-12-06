import { useCallback, useEffect, useMemo, useState } from 'react';
import { supabase } from '../../lib/supabase/client';
import { formatISTDateTime } from '../../lib/formatting/formatters';
import { useStaffAuth } from '../staff-auth/StaffAuthContext';
import { DataTable } from '../../components/tables/DataTable';
import { Badge, PageHeader } from '../../components/ui/Primitives';
import { Input } from '../../components/forms/FormFields';

export function StaffActivityPage() {
  const { user } = useStaffAuth();
  const [logs, setLogs] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [search, setSearch] = useState('');

  const loadLogs = useCallback(async () => {
    if (!supabase || !user?.id) return;
    setLoading(true);
    setError(null);
    try {
      const { data, error: err } = await supabase
        .from('activity_logs')
        .select('id, action, entity_type, entity_id, metadata, created_at')
        .eq('actor_id', user.id)
        .order('created_at', { ascending: false })
        .limit(100);
      if (err) throw err;
      setLogs(data || []);
    } catch (err) {
      setError(err.message || 'Unable to load your activity history.');
    } finally {
      setLoading(false);
    }
  }, [user?.id]);

  useEffect(() => {
    loadLogs();
  }, [loadLogs]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return logs;
    return logs.filter(
      (l) =>
        (l.action || '').toLowerCase().includes(q) ||
        (l.entity_type || '').toLowerCase().includes(q) ||
        (l.entity_id || '').toLowerCase().includes(q)
    );
  }, [logs, search]);

  return (
    <div>
      <PageHeader
        title="My Activity History"
        description="Read-only record of operational actions performed under your staff account."
      />

      <div className="mb-4 max-w-md">
        <Input
          placeholder="Filter by action, entity, or ID..."
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          aria-label="Filter my activity logs"
        />
      </div>

      <DataTable
        loading={loading}
        error={error}
        onRetry={loadLogs}
        rows={filtered}
        emptyTitle="No matching activity"
        emptyDescription="Your recent order, kitchen, inventory, delivery, and support updates will appear here."
        columns={[
          {
            key: 'created_at',
            label: 'Time (IST)',
            render: (row) => (
              <span className="text-xs text-muted">{formatISTDateTime(row.created_at)}</span>
            ),
          },
          {
            key: 'action',
            label: 'Action',
            render: (row) => <Badge tone="info">{row.action}</Badge>,
          },
          {
            key: 'entity',
            label: 'Target',
            render: (row) => (
              <span className="text-xs text-navy font-medium">
                {row.entity_type} {row.entity_id ? `(${row.entity_id})` : ''}
              </span>
            ),
          },
          {
            key: 'metadata',
            label: 'Details',
            render: (row) => (
              <code className="text-xs text-muted break-all">
                {row.metadata ? JSON.stringify(row.metadata) : '—'}
              </code>
            ),
          },
        ]}
      />
    </div>
  );
}
