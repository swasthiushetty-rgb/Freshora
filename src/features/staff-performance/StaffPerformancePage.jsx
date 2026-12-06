import { useCallback, useEffect, useState } from 'react';
import {
  Boxes,
  CheckCircle2,
  ClipboardCheck,
  Headphones,
  Truck,
  Users,
} from 'lucide-react';
import { supabase } from '../../lib/supabase/client';
import { PERMISSIONS } from '../../lib/permissions/permissions';
import { useStaffAuth } from '../staff-auth/StaffAuthContext';
import {
  Card,
  ErrorState,
  KpiCard,
  LoadingState,
  PageHeader,
} from '../../components/ui/Primitives';
import { Select } from '../../components/forms/FormFields';

export function StaffPerformancePage() {
  const { can } = useStaffAuth();
  const [days, setDays] = useState(30);
  const [summary, setSummary] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  const loadSummary = useCallback(async () => {
    if (!supabase) return;
    setLoading(true);
    setError(null);
    try {
      const { data, error: err } = await supabase.rpc('get_staff_own_performance', {
        p_days: Number(days),
      });
      if (err) throw err;
      setSummary(data || null);
    } catch (err) {
      setError(err.message || 'Unable to load your work summary.');
    } finally {
      setLoading(false);
    }
  }, [days]);

  useEffect(() => {
    loadSummary();
  }, [loadSummary]);

  const showTeamTotal =
    can(PERMISSIONS.REPORTS_VIEW_TEAM_PERFORMANCE) &&
    summary?.team_total_orders !== null &&
    summary?.team_total_orders !== undefined;

  return (
    <div>
      <PageHeader
        title="My Work Summary"
        description="Factual operational counts for actions completed by your account. Financial totals and employee rankings are excluded."
        actions={
          <div className="w-44">
            <Select
              aria-label="Time window"
              value={String(days)}
              onChange={(e) => setDays(Number(e.target.value))}
            >
              <option value="7">Last 7 days</option>
              <option value="30">Last 30 days</option>
              <option value="90">Last 90 days</option>
            </Select>
          </div>
        }
      />

      {loading && <LoadingState />}
      {!loading && error && <ErrorState message={error} onRetry={loadSummary} />}

      {!loading && !error && summary && (
        <div className="space-y-6">
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            <KpiCard
              label="Orders Processed"
              value={summary.orders_processed ?? 0}
              hint={`Last ${summary.window_days ?? days} days`}
              icon={ClipboardCheck}
            />
            <KpiCard
              label="Marked Ready in Kitchen"
              value={summary.prep_marked_ready ?? 0}
              hint="Orders transitioned to ready"
              icon={CheckCircle2}
              tone="success"
            />
            <KpiCard
              label="Stock Adjustments Logged"
              value={summary.stock_adjustments ?? 0}
              hint="Includes restocks & waste"
              icon={Boxes}
            />
            <KpiCard
              label="Deliveries Completed"
              value={summary.deliveries_completed ?? 0}
              hint="Assigned drops marked delivered"
              icon={Truck}
              tone="success"
            />
            <KpiCard
              label="Support Tickets Resolved"
              value={summary.tickets_resolved ?? 0}
              hint="Assigned tickets closed"
              icon={Headphones}
            />
            {showTeamTotal && (
              <KpiCard
                label="Store Order Volume (Team)"
                value={summary.team_total_orders}
                hint={`Total orders across store (${summary.window_days ?? days}d)`}
                icon={Users}
                tone="warning"
              />
            )}
          </div>

          <Card title="Scope Notice">
            <p className="text-sm text-body">
              These counts reflect logged actions in Freshora over the selected window. Revenue,
              profit margins, and staff comparisons remain restricted to Admin reports.
            </p>
          </Card>
        </div>
      )}
    </div>
  );
}
