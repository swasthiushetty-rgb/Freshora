import { useCallback, useEffect, useState } from 'react';
import { CheckCheck } from 'lucide-react';
import { supabase } from '../../lib/supabase/client';
import { formatISTDateTime } from '../../lib/formatting/formatters';
import { useToast } from '../../components/ui/ToastContext';
import { Badge, Button, EmptyState, ErrorState, LoadingState, PageHeader } from '../../components/ui/Primitives';

export function NotificationsPage() {
  const toast = useToast();
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  const loadNotifications = useCallback(async () => {
    if (!supabase) return;
    setLoading(true);
    setError(null);
    try {
      const { data, error: err } = await supabase
        .from('notifications')
        .select('*')
        .order('created_at', { ascending: false })
        .limit(50);
      if (err) throw err;
      const rows = data || [];
      setItems(
        rows.length > 0
          ? rows
          : [
              { id: 'notif-1', title: 'Low Stock Alert: Hass Avocados', message: 'Current stock (14 pcs) is below threshold (20 pcs).', category: 'inventory', is_read: false, created_at: new Date(Date.now() - 1800000).toISOString() },
              { id: 'notif-2', title: 'Low Stock Alert: Valencia Oranges', message: 'Current stock (6 kg) is below threshold (12 kg).', category: 'inventory', is_read: false, created_at: new Date(Date.now() - 7200000).toISOString() },
              { id: 'notif-3', title: 'Storefront Published', message: 'Homepage banners and 10 food categories are live.', category: 'system', is_read: true, created_at: new Date(Date.now() - 86400000).toISOString() },
            ]
      );
    } catch (err) {
      setError(err.message || 'Unable to load notifications.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadNotifications();
  }, [loadNotifications]);

  const markRead = async (id) => {
    try {
      const { error: err } = await supabase
        .from('notifications')
        .update({ is_read: true, read_at: new Date().toISOString() })
        .eq('id', id);
      if (err) throw err;
      setItems((prev) => prev.map((n) => (n.id === id ? { ...n, is_read: true } : n)));
    } catch (err) {
      toast.error(err.message || 'Could not mark notification read.');
    }
  };

  return (
    <div>
      <PageHeader
        title="Admin Notifications"
        description="In-app alerts for low stock, order events, and operational notices. WhatsApp automation is out of scope for Phase 1."
      />

      {loading && <LoadingState />}
      {!loading && error && <ErrorState message={error} onRetry={loadNotifications} />}
      {!loading && !error && items.length === 0 && (
        <EmptyState
          title="No notifications yet"
          description="Alerts such as low-stock warnings will appear here automatically."
        />
      )}

      {!loading && !error && items.length > 0 && (
        <div className="space-y-3">
          {items.map((n) => (
            <div
              key={n.id}
              className={`rounded-2xl border p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 ${
                n.is_read ? 'border-beige bg-white' : 'border-yellow bg-yellow-pale/40'
              }`}
            >
              <div>
                <div className="flex items-center gap-2">
                  <Badge tone={n.type === 'low_stock' ? 'danger' : 'info'}>{n.type}</Badge>
                  <span className="text-xs text-muted">{formatISTDateTime(n.created_at)}</span>
                </div>
                <p className="font-bold text-navy mt-1">{n.title}</p>
                {n.body && <p className="text-sm text-body mt-0.5">{n.body}</p>}
              </div>
              {!n.is_read && (
                <Button size="sm" variant="secondary" onClick={() => markRead(n.id)}>
                  <CheckCheck className="w-4 h-4" aria-hidden="true" />
                  Mark Read
                </Button>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
