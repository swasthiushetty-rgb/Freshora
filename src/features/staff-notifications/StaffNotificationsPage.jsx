import { useCallback, useEffect, useState } from 'react';
import { CheckCheck } from 'lucide-react';
import { supabase } from '../../lib/supabase/client';
import { formatISTDateTime } from '../../lib/formatting/formatters';
import { useStaffAuth } from '../staff-auth/StaffAuthContext';
import { useToast } from '../../components/ui/ToastContext';
import {
  Badge,
  Button,
  EmptyState,
  ErrorState,
  LoadingState,
  PageHeader,
} from '../../components/ui/Primitives';

export function StaffNotificationsPage() {
  const { user } = useStaffAuth();
  const toast = useToast();
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  const loadNotifications = useCallback(async () => {
    if (!supabase || !user?.id) return;
    setLoading(true);
    setError(null);
    try {
      const { data, error: err } = await supabase
        .from('notifications')
        .select('id, title, body, type, is_read, read_at, created_at')
        .eq('recipient_user_id', user.id)
        .order('created_at', { ascending: false })
        .limit(50);
      if (err) throw err;
      setItems(data || []);
    } catch (err) {
      setError(err.message || 'Unable to load your notifications.');
    } finally {
      setLoading(false);
    }
  }, [user?.id]);

  useEffect(() => {
    loadNotifications();
  }, [loadNotifications]);

  const markRead = async (id) => {
    try {
      const readAt = new Date().toISOString();
      const { error: err } = await supabase
        .from('notifications')
        .update({ is_read: true, read_at: readAt })
        .eq('id', id)
        .eq('recipient_user_id', user.id);
      if (err) throw err;
      setItems((prev) =>
        prev.map((n) => (n.id === id ? { ...n, is_read: true, read_at: readAt } : n))
      );
    } catch (err) {
      toast.error(err.message || 'Could not update notification.');
    }
  };

  return (
    <div>
      <PageHeader
        title="Staff Notifications"
        description="Operational alerts and assignments addressed to your account."
      />

      {loading && <LoadingState />}
      {!loading && error && <ErrorState message={error} onRetry={loadNotifications} />}
      {!loading && !error && items.length === 0 && (
        <EmptyState
          title="No notifications yet"
          description="Order assignments and operational alerts sent to your account will appear here."
        />
      )}

      {!loading && !error && items.length > 0 && (
        <div className="space-y-3">
          {items.map((item) => (
            <div
              key={item.id}
              className={`rounded-2xl border p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 ${
                item.is_read
                  ? 'border-beige bg-white'
                  : 'border-navy/25 bg-yellow-pale/40'
              }`}
            >
              <div>
                <div className="flex flex-wrap items-center gap-2">
                  <h2 className="font-bold text-navy">{item.title}</h2>
                  <Badge tone={item.is_read ? 'neutral' : 'info'}>
                    {item.is_read ? 'Read' : 'Unread'}
                  </Badge>
                  {item.type && <Badge tone="neutral">{item.type}</Badge>}
                </div>
                {item.body && <p className="text-sm text-body mt-1">{item.body}</p>}
                <p className="text-xs text-muted mt-1">{formatISTDateTime(item.created_at)}</p>
              </div>
              {!item.is_read && (
                <Button size="sm" variant="secondary" onClick={() => markRead(item.id)}>
                  <CheckCheck className="w-4 h-4" /> Mark read
                </Button>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
