import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  AlertTriangle,
  Bell,
  ChefHat,
  ClipboardList,
  Headphones,
  RefreshCw,
  Truck,
} from 'lucide-react';
import { supabase } from '../../lib/supabase/client';
import { PERMISSIONS } from '../../lib/permissions/permissions';
import { useStaffAuth } from '../staff-auth/StaffAuthContext';
import {
  Button,
  Card,
  ErrorState,
  KpiCard,
  LoadingState,
  PageHeader,
} from '../../components/ui/Primitives';

export function StaffDashboardPage() {
  const { can, roles } = useStaffAuth();
  const [summary, setSummary] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  const loadSummary = useCallback(async () => {
    if (!supabase) return;
    setLoading(true);
    setError(null);
    try {
      const { data, error: err } = await supabase.rpc('get_staff_dashboard_summary');
      if (err) throw err;
      setSummary(data);
    } catch (err) {
      setError(err.message || 'Unable to load staff operational dashboard.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadSummary();
  }, [loadSummary]);

  return (
    <div className="space-y-6">
      <PageHeader
        title="Staff Operations Dashboard"
        description={`Role-scoped operational queues for ${roles.join(', ')}. Revenue and financial settings are restricted to authorized admin roles.`}
        actions={
          <Button variant="secondary" size="sm" onClick={loadSummary} disabled={loading}>
            <RefreshCw className="w-4 h-4" aria-hidden="true" />
            Refresh
          </Button>
        }
      />

      {loading && <LoadingState message="Loading your operational queues..." />}
      {!loading && error && <ErrorState message={error} onRetry={loadSummary} />}

      {!loading && !error && summary && (
        <>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {can(PERMISSIONS.ORDERS_VIEW_ASSIGNED) && (
              <KpiCard
                label="My Assigned Orders"
                value={summary.assigned_orders}
                hint="Active orders assigned to you"
                icon={ClipboardList}
              />
            )}
            {can(PERMISSIONS.ORDERS_VIEW_QUEUE) && (
              <KpiCard
                label="Orders Awaiting Review"
                value={summary.queue_pending}
                hint="Pending orders in shared queue"
                icon={ClipboardList}
                tone={summary.queue_pending > 0 ? 'warning' : 'neutral'}
              />
            )}
            {can(PERMISSIONS.KITCHEN_QUEUE_VIEW) && (
              <KpiCard
                label="Kitchen Queue (Wait / Prep)"
                value={`${summary.kitchen_waiting} / ${summary.kitchen_preparing}`}
                hint="Accepted waiting vs currently preparing"
                icon={ChefHat}
                tone={summary.kitchen_waiting > 0 ? 'warning' : 'neutral'}
              />
            )}
            {can(PERMISSIONS.INVENTORY_VIEW) && (
              <KpiCard
                label="Low-Stock Alerts"
                value={summary.low_stock_items}
                hint="Active items at or below threshold"
                icon={AlertTriangle}
                tone={summary.low_stock_items > 0 ? 'danger' : 'neutral'}
              />
            )}
            {can(PERMISSIONS.DELIVERY_VIEW_ASSIGNED) && (
              <KpiCard
                label="My Active Deliveries"
                value={summary.assigned_deliveries}
                hint="Assigned or picked-up deliveries"
                icon={Truck}
              />
            )}
            {can(PERMISSIONS.SUPPORT_VIEW_ASSIGNED) && (
              <KpiCard
                label="Open Support Tickets"
                value={summary.open_support_tickets}
                hint="Assigned open/in-progress tickets"
                icon={Headphones}
              />
            )}
            <KpiCard
              label="Unread Notifications"
              value={summary.unread_notifications}
              hint="Personal operational alerts"
              icon={Bell}
            />
          </div>

          <Card title="Quick Actions" subtitle="Permitted workspaces for your role">
            <div className="flex flex-wrap gap-3">
              {(can(PERMISSIONS.ORDERS_VIEW_QUEUE) || can(PERMISSIONS.ORDERS_VIEW_ASSIGNED)) && (
                <Link
                  to="/staff/orders"
                  className="rounded-full bg-navy px-5 py-2.5 text-sm font-bold text-white"
                >
                  Open Order Queue
                </Link>
              )}
              {can(PERMISSIONS.KITCHEN_QUEUE_VIEW) && (
                <Link
                  to="/staff/kitchen"
                  className="rounded-full bg-yellow px-5 py-2.5 text-sm font-extrabold text-navy"
                >
                  Open Kitchen Queue
                </Link>
              )}
              {(can(PERMISSIONS.INVENTORY_VIEW) || can(PERMISSIONS.PRODUCTS_UPDATE_SOLD_OUT)) && (
                <Link
                  to="/staff/inventory"
                  className="rounded-full border border-beige bg-white px-5 py-2.5 text-sm font-bold text-navy"
                >
                  Stock &amp; Sold-Out Controls
                </Link>
              )}
              {can(PERMISSIONS.DELIVERY_VIEW_ASSIGNED) && (
                <Link
                  to="/staff/deliveries"
                  className="rounded-full border border-beige bg-white px-5 py-2.5 text-sm font-bold text-navy"
                >
                  My Deliveries
                </Link>
              )}
              {can(PERMISSIONS.SUPPORT_VIEW_ASSIGNED) && (
                <Link
                  to="/staff/support"
                  className="rounded-full border border-beige bg-white px-5 py-2.5 text-sm font-bold text-navy"
                >
                  Support Queue
                </Link>
              )}
            </div>
          </Card>
        </>
      )}
    </div>
  );
}
