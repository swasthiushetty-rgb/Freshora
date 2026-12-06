import { useCallback, useEffect, useState } from 'react';
import {
  AlertTriangle,
  Clock,
  IndianRupee,
  RefreshCw,
  ShoppingBag,
  Sparkles,
  TrendingUp,
  Users,
} from 'lucide-react';
import { Link } from 'react-router-dom';
import { supabase } from '../../lib/supabase/client';
import { formatISTDateTime, formatPaiseToINR } from '../../lib/formatting/formatters';
import { useAuth } from '../auth/AuthContext';
import { PERMISSIONS } from '../../lib/permissions/permissions';
import { ADMIN_DASHBOARD_SAMPLE } from '../admin-seed/adminSampleData';
import { useAdminTheme } from '../../components/admin/useAdminTheme';
import {
  AdminAnimatedAreaChart,
  AdminDonutChart,
  AdminGlassCard,
  AdminSkeletonGrid,
  AdminStatCard,
  AdminWeeklyBarChart,
} from '../../components/admin/AdminUiPrimitives';
import { ErrorState, StatusBadge } from '../../components/ui/Primitives';
import { Select } from '../../components/forms/FormFields';

const DATE_RANGES = {
  today: { label: 'Today', days: 0 },
  '7d': { label: 'Last 7 days', days: 7 },
  '30d': { label: 'Last 30 days', days: 30 },
  '90d': { label: 'Last 90 days', days: 90 },
};

function computeWindow(rangeKey) {
  const end = new Date();
  const start = new Date();
  const days = DATE_RANGES[rangeKey]?.days ?? 30;
  if (days === 0) {
    start.setHours(0, 0, 0, 0);
  } else {
    start.setDate(start.getDate() - days);
  }
  return { startAt: start.toISOString(), endAt: end.toISOString() };
}

function getGreeting() {
  const h = new Date().getHours();
  if (h < 12) return 'Good morning';
  if (h < 17) return 'Good afternoon';
  return 'Good evening';
}

export function DashboardPage() {
  const { profile, can } = useAuth();
  const { useDemoData, setUseDemoData } = useAdminTheme();

  const [range, setRange] = useState('30d');
  const [summary, setSummary] = useState(null);
  const [recentOrders, setRecentOrders] = useState([]);
  const [lowStockItems, setLowStockItems] = useState([]);
  const [recentLogs, setRecentLogs] = useState([]);
  const [customerCount, setCustomerCount] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  const loadDashboard = useCallback(async () => {
    if (!supabase) {
      setLoading(false);
      return;
    }
    setLoading(true);
    setError(null);
    try {
      const { startAt, endAt } = computeWindow(range);
      const { data: kpiData, error: kpiErr } = await supabase.rpc('get_admin_dashboard_summary', {
        p_start_at: startAt,
        p_end_at: endAt,
      });
      if (kpiErr) throw kpiErr;
      setSummary(kpiData);

      const tasks = [];
      if (can(PERMISSIONS.ORDERS_VIEW)) {
        tasks.push(
          supabase
            .from('orders')
            .select('id, order_number, status, payment_status, total_paise, customer_snapshot, created_at')
            .order('created_at', { ascending: false })
            .limit(6)
            .then(({ data }) =>
              setRecentOrders(
                (data || []).map((o) => ({
                  ...o,
                  customer_name: o.customer_snapshot?.name || 'Guest Customer',
                }))
              )
            )
        );
      }
      if (can(PERMISSIONS.CUSTOMERS_VIEW)) {
        tasks.push(
          supabase
            .from('profiles')
            .select('id', { count: 'exact', head: true })
            .then(({ count }) => setCustomerCount(count || 0))
        );
      }
      if (can(PERMISSIONS.INVENTORY_VIEW)) {
        tasks.push(
          supabase
            .from('inventory_items')
            .select('id, name, quantity, low_stock_threshold, units_of_measure(code)')
            .eq('is_active', true)
            .order('quantity', { ascending: true })
            .limit(25)
            .then(({ data }) => {
              const alerts = (data || []).filter(
                (item) => Number(item.quantity) <= Number(item.low_stock_threshold)
              );
              setLowStockItems(alerts.slice(0, 5));
            })
        );
      }
      if (can(PERMISSIONS.LOGS_VIEW)) {
        tasks.push(
          supabase
            .from('activity_logs')
            .select('id, actor_email_snapshot, action, entity_type, created_at')
            .order('created_at', { ascending: false })
            .limit(5)
            .then(({ data }) => setRecentLogs(data || []))
        );
      }

      await Promise.all(tasks);
    } catch (err) {
      setError(err.message || 'Failed to load dashboard summary.');
    } finally {
      setLoading(false);
    }
  }, [range, can]);

  useEffect(() => {
    loadDashboard();
  }, [loadDashboard]);

  const liveHasData = Number(summary?.total_orders || 0) > 0 || recentOrders.length > 0;
  const showSample = useDemoData || (!loading && !error && !liveHasData);

  const activeSummary = showSample
    ? ADMIN_DASHBOARD_SAMPLE.summary
    : {
        total_sales_paise: summary?.total_sales_paise || 0,
        paid_revenue_paise: summary?.paid_revenue_paise || 0,
        total_orders: summary?.total_orders || 0,
        pending_orders: summary?.pending_orders || 0,
        total_customers: customerCount || 0,
        low_stock_count: summary?.low_stock_count ?? lowStockItems.length,
        growth: {},
      };

  const displayOrders = showSample ? ADMIN_DASHBOARD_SAMPLE.recentOrders : recentOrders;
  const displayLowStock = showSample ? ADMIN_DASHBOARD_SAMPLE.lowStockItems : lowStockItems;
  const displayLogs = showSample ? ADMIN_DASHBOARD_SAMPLE.recentLogs : recentLogs;
  const firstName = profile?.full_name?.split(' ')[0] || 'Admin';

  return (
    <div className="space-y-6">
      {/* Greeting & Filter Header */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <span className="inline-flex items-center gap-1.5 rounded-full bg-orange-500/15 text-orange-600 dark:text-orange-300 px-3 py-1 text-xs font-extrabold">
              <Sparkles className="w-3.5 h-3.5" /> Executive Overview
            </span>
            {showSample && (
              <span className="inline-flex items-center gap-1.5 rounded-full bg-amber-500/15 text-amber-700 dark:text-amber-300 px-3 py-1 text-xs font-bold">
                Sample Seed Preview {!liveHasData ? '(No live orders yet)' : ''}
              </span>
            )}
          </div>
          <h1 className="mt-2 font-heading text-2xl sm:text-3xl font-black tracking-tight text-slate-900 dark:text-white">
            {getGreeting()}, <span className="admin-gradient-text">{firstName}</span>
          </h1>
          <p className="text-sm text-slate-500 dark:text-slate-400 mt-0.5">
            Track Freshora sales velocity, kitchen throughput, and inventory health in real time.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <div className="w-40">
            <Select
              aria-label="Dashboard date range"
              value={range}
              onChange={(e) => setRange(e.target.value)}
            >
              {Object.entries(DATE_RANGES).map(([key, cfg]) => (
                <option key={key} value={key}>
                  {cfg.label}
                </option>
              ))}
            </Select>
          </div>
          <button
            type="button"
            onClick={() => setUseDemoData((v) => !v)}
            className="rounded-xl border border-slate-200/80 dark:border-slate-700 bg-white/80 dark:bg-slate-900/60 px-3.5 py-2 text-xs font-bold text-slate-700 dark:text-slate-200 hover:border-orange-400 transition-colors"
          >
            {showSample && !liveHasData ? 'Viewing Sample Seed' : useDemoData ? 'Switch to Live' : 'Preview Sample'}
          </button>
          <button
            type="button"
            onClick={loadDashboard}
            disabled={loading}
            className="inline-flex items-center gap-2 rounded-xl admin-btn-gradient px-4 py-2 text-xs font-extrabold text-white cursor-pointer disabled:opacity-50"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
            Refresh
          </button>
        </div>
      </div>

      {loading && <AdminSkeletonGrid />}
      {!loading && error && !showSample && <ErrorState message={error} onRetry={loadDashboard} />}

      {!loading && (
        <>
          {/* 6 Animated KPI Cards */}
          <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-4">
            <AdminStatCard
              label="Total Sales"
              rawValue={activeSummary.total_sales_paise}
              formatter={(v) => formatPaiseToINR(v)}
              growth={activeSummary.growth?.sales || '+14.2%'}
              positive
              icon={TrendingUp}
              tone="orange"
              subtitle={DATE_RANGES[range]?.label}
              delayMs={0}
            />
            <AdminStatCard
              label="Orders"
              rawValue={activeSummary.total_orders}
              formatter={(v) => v.toLocaleString('en-IN')}
              growth={activeSummary.growth?.orders || '+9.4%'}
              positive
              icon={ShoppingBag}
              tone="rose"
              subtitle="Across all channels"
              delayMs={50}
            />
            <AdminStatCard
              label="Customers"
              rawValue={activeSummary.total_customers}
              formatter={(v) => v.toLocaleString('en-IN')}
              growth={activeSummary.growth?.customers || '+21.0%'}
              positive
              icon={Users}
              tone="blue"
              subtitle="Registered profiles"
              delayMs={100}
            />
            <AdminStatCard
              label="Revenue (Settled)"
              rawValue={activeSummary.paid_revenue_paise}
              formatter={(v) => formatPaiseToINR(v)}
              growth={activeSummary.growth?.revenue || '+16.1%'}
              positive
              icon={IndianRupee}
              tone="emerald"
              subtitle="Verified payments"
              delayMs={150}
            />
            <AdminStatCard
              label="Low Stock Alerts"
              rawValue={activeSummary.low_stock_count}
              formatter={(v) => String(v)}
              growth={activeSummary.growth?.low_stock || 'Needs restock'}
              positive={Number(activeSummary.low_stock_count) === 0}
              icon={AlertTriangle}
              tone="amber"
              subtitle="At or below threshold"
              delayMs={200}
            />
            <AdminStatCard
              label="Pending Orders"
              rawValue={activeSummary.pending_orders}
              formatter={(v) => String(v)}
              growth={activeSummary.growth?.pending || 'Live queue'}
              positive={Number(activeSummary.pending_orders) < 10}
              icon={Clock}
              tone="rose"
              subtitle="Awaiting acceptance"
              delayMs={250}
            />
          </div>

          {/* 3 Charts Grid */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
            <AdminGlassCard
              title="Sales Trend"
              subtitle="Daily revenue & order momentum"
              className="lg:col-span-6"
            >
              <AdminAnimatedAreaChart data={ADMIN_DASHBOARD_SAMPLE.salesSeries} />
            </AdminGlassCard>

            <AdminGlassCard
              title="Orders by Category"
              subtitle="Distribution across menu families"
              className="lg:col-span-3"
            >
              <AdminDonutChart data={ADMIN_DASHBOARD_SAMPLE.categoryShares} />
            </AdminGlassCard>

            <AdminGlassCard
              title="Weekly Revenue"
              subtitle="4-week gross comparison"
              className="lg:col-span-3"
            >
              <AdminWeeklyBarChart data={ADMIN_DASHBOARD_SAMPLE.weeklyRevenue} />
            </AdminGlassCard>
          </div>

          {/* Bottom Operational Panels */}
          <div className="grid grid-cols-1 xl:grid-cols-12 gap-6">
            {/* Recent Orders Table */}
            <AdminGlassCard
              title="Recent Orders"
              subtitle="Latest incoming & fulfilled customer orders"
              className="xl:col-span-7"
              actions={
                <Link
                  to="/admin/orders"
                  className="text-xs font-extrabold text-orange-600 dark:text-orange-400 hover:underline"
                >
                  View all &rarr;
                </Link>
              }
            >
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs border-collapse">
                  <thead>
                    <tr className="border-b border-slate-200/70 dark:border-slate-700/60 text-slate-500 dark:text-slate-400 uppercase tracking-wider">
                      <th className="py-2.5 pr-3">Order</th>
                      <th className="py-2.5 px-3">Customer</th>
                      <th className="py-2.5 px-3">Status</th>
                      <th className="py-2.5 pl-3 text-right">Total</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-200/50 dark:divide-slate-700/40">
                    {displayOrders.map((ord) => (
                      <tr
                        key={ord.id}
                        className="hover:bg-orange-500/5 dark:hover:bg-slate-800/50 transition-colors"
                      >
                        <td className="py-3 pr-3 font-bold text-slate-900 dark:text-white">
                          <p>{ord.order_number}</p>
                          <p className="text-[10px] font-normal text-slate-400">
                            {formatISTDateTime(ord.created_at)}
                          </p>
                        </td>
                        <td className="py-3 px-3 font-medium text-slate-700 dark:text-slate-200">
                          {ord.customer_name || 'Guest'}
                        </td>
                        <td className="py-3 px-3">
                          <StatusBadge status={ord.status} />
                        </td>
                        <td className="py-3 pl-3 text-right font-extrabold text-slate-900 dark:text-white">
                          {formatPaiseToINR(ord.total_paise)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </AdminGlassCard>

            {/* Right Column: Top Products + Low Stock + Activity */}
            <div className="xl:col-span-5 space-y-6">
              <AdminGlassCard
                title="Top-Selling Products"
                subtitle="Best performing items"
                actions={
                  <Link
                    to="/admin/products"
                    className="text-xs font-extrabold text-orange-600 dark:text-orange-400 hover:underline"
                  >
                    Catalog &rarr;
                  </Link>
                }
              >
                <div className="space-y-3">
                  {ADMIN_DASHBOARD_SAMPLE.topProducts.map((item) => (
                    <div
                      key={item.id}
                      className="flex items-center justify-between gap-3 rounded-2xl border border-slate-200/60 dark:border-slate-700/50 bg-white/50 dark:bg-slate-900/40 p-2.5"
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        <img
                          src={item.image}
                          alt={item.name}
                          className="h-11 w-11 rounded-xl object-cover shrink-0"
                        />
                        <div className="min-w-0">
                          <p className="text-xs font-bold text-slate-900 dark:text-white truncate">
                            {item.name}
                          </p>
                          <p className="text-[11px] text-slate-500 dark:text-slate-400">
                            {item.category} • {item.sold} sold
                          </p>
                        </div>
                      </div>
                      <span className="text-xs font-extrabold text-emerald-600 dark:text-emerald-400 shrink-0">
                        {formatPaiseToINR(item.revenuePaise)}
                      </span>
                    </div>
                  ))}
                </div>
              </AdminGlassCard>

              <AdminGlassCard
                title="Low-Stock & Activity Feed"
                actions={
                  <Link
                    to="/admin/inventory"
                    className="text-xs font-extrabold text-orange-600 dark:text-orange-400 hover:underline"
                  >
                    Inventory &rarr;
                  </Link>
                }
              >
                <div className="space-y-4">
                  <div className="space-y-2">
                    <p className="text-[11px] font-extrabold uppercase tracking-wider text-rose-500">
                      Low Stock Warnings
                    </p>
                    {displayLowStock.slice(0, 3).map((item) => (
                      <div
                        key={item.id}
                        className="flex items-center justify-between text-xs rounded-xl bg-rose-500/10 px-3 py-2"
                      >
                        <span className="font-semibold text-slate-800 dark:text-slate-100">
                          {item.name}
                        </span>
                        <span className="font-extrabold text-rose-600 dark:text-rose-300">
                          {item.quantity} {item.units_of_measure?.code || ''} left
                        </span>
                      </div>
                    ))}
                  </div>

                  <div className="pt-2 border-t border-slate-200/60 dark:border-slate-700/60 space-y-2">
                    <p className="text-[11px] font-extrabold uppercase tracking-wider text-slate-400">
                      Recent Admin Activity
                    </p>
                    {displayLogs.slice(0, 3).map((log) => (
                      <div key={log.id} className="flex items-center justify-between text-xs">
                        <span className="text-slate-600 dark:text-slate-300 truncate">
                          <strong className="text-slate-900 dark:text-white">{log.action}</strong> on{' '}
                          {log.entity_type}
                        </span>
                        <span className="text-[10px] text-slate-400 shrink-0 ml-2">
                          {formatISTDateTime(log.created_at)}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
              </AdminGlassCard>
            </div>
          </div>
        </>
      )}
    </div>
  );
}
