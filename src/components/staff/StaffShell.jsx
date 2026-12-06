import { useEffect, useState } from 'react';
import { NavLink, Outlet } from 'react-router-dom';
import {
  Activity,
  BarChart3,
  Bell,
  Boxes,
  ChefHat,
  ClipboardList,
  Headphones,
  LayoutDashboard,
  LogOut,
  Menu,
  Moon,
  Sun,
  Truck,
  User,
  X,
} from 'lucide-react';
import { useStaffAuth } from '../../features/staff-auth/StaffAuthContext';
import { useTheme } from '../../context/ThemeContext';
import { PERMISSIONS } from '../../lib/permissions/permissions';
import { supabase } from '../../lib/supabase/client';
import { Button } from '../ui/Primitives';

function StaffThemeToggle() {
  const { isDark, toggleTheme } = useTheme();
  return (
    <button
      type="button"
      onClick={toggleTheme}
      aria-label={isDark ? 'Switch to light mode' : 'Switch to dark mode'}
      className="rounded-xl border border-beige dark:border-slate-700 p-2 text-navy dark:text-slate-100 hover:bg-cream dark:hover:bg-slate-800 transition-colors"
    >
      {isDark ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
    </button>
  );
}

const STAFF_NAV_ITEMS = [
  {
    to: '/staff',
    label: 'Dashboard',
    icon: LayoutDashboard,
    perms: [PERMISSIONS.STAFF_DASHBOARD_VIEW, PERMISSIONS.STAFF_PANEL_ACCESS],
    end: true,
  },
  {
    to: '/staff/orders',
    label: 'Order Queue',
    icon: ClipboardList,
    perms: [PERMISSIONS.ORDERS_VIEW_QUEUE, PERMISSIONS.ORDERS_VIEW_ASSIGNED],
  },
  {
    to: '/staff/kitchen',
    label: 'Kitchen Prep',
    icon: ChefHat,
    perms: [PERMISSIONS.KITCHEN_QUEUE_VIEW],
  },
  {
    to: '/staff/inventory',
    label: 'Stock & Availability',
    icon: Boxes,
    perms: [
      PERMISSIONS.INVENTORY_VIEW,
      PERMISSIONS.INVENTORY_ADJUST,
      PERMISSIONS.PRODUCTS_UPDATE_SOLD_OUT,
      PERMISSIONS.PRODUCTS_VIEW_OPERATIONAL,
    ],
  },
  {
    to: '/staff/deliveries',
    label: 'My Deliveries',
    icon: Truck,
    perms: [PERMISSIONS.DELIVERY_VIEW_ASSIGNED, PERMISSIONS.ORDERS_ASSIGN],
  },
  {
    to: '/staff/support',
    label: 'Support Queue',
    icon: Headphones,
    perms: [PERMISSIONS.SUPPORT_VIEW_ASSIGNED, PERMISSIONS.ORDERS_ASSIGN],
  },
  {
    to: '/staff/notifications',
    label: 'Notifications',
    icon: Bell,
    perms: [PERMISSIONS.STAFF_NOTIFICATIONS_VIEW_OWN, PERMISSIONS.STAFF_PANEL_ACCESS],
  },
  {
    to: '/staff/activity',
    label: 'My Activity',
    icon: Activity,
    perms: [PERMISSIONS.ACTIVITY_VIEW_OWN],
  },
  {
    to: '/staff/performance',
    label: 'Work Summary',
    icon: BarChart3,
    perms: [PERMISSIONS.REPORTS_VIEW_OWN_PERFORMANCE, PERMISSIONS.REPORTS_VIEW_TEAM_PERFORMANCE],
  },
  {
    to: '/staff/profile',
    label: 'My Profile',
    icon: User,
    perms: [PERMISSIONS.STAFF_PANEL_ACCESS],
  },
];

export function StaffShell() {
  const { user, profile, roles, canAny, signOut } = useStaffAuth();
  const [mobileOpen, setMobileOpen] = useState(false);
  const [unreadCount, setUnreadCount] = useState(0);

  useEffect(() => {
    const onKey = (e) => {
      if (e.key === 'Escape') setMobileOpen(false);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  useEffect(() => {
    if (!supabase || !user) return;
    supabase
      .from('notifications')
      .select('id', { count: 'exact', head: true })
      .eq('recipient_user_id', user.id)
      .eq('is_read', false)
      .then(({ count }) => setUnreadCount(count || 0))
      .catch(() => {});
  }, [user]);

  const visibleItems = STAFF_NAV_ITEMS.filter((item) => canAny(item.perms));

  const sidebarContent = (
    <div className="flex flex-col h-full bg-white border-r border-beige">
      <div className="flex items-center justify-between px-5 py-4 border-b border-beige bg-peach/35">
        <div className="flex items-center gap-2.5 min-w-0">
          <img
            src="/freshora-logo.png"
            alt="Freshora"
            className="h-9 w-auto object-contain rounded-md"
          />
          <span className="text-xs font-extrabold uppercase tracking-wider text-navy border-l border-beige pl-2">
            Staff
          </span>
        </div>
        <button
          type="button"
          onClick={() => setMobileOpen(false)}
          aria-label="Close staff menu"
          className="lg:hidden rounded-lg p-1.5 text-muted hover:text-navy"
        >
          <X className="w-5 h-5" />
        </button>
      </div>

      <nav aria-label="Staff Navigation" className="flex-1 overflow-y-auto px-3 py-4 space-y-1">
        {visibleItems.map((item) => {
          const Icon = item.icon;
          return (
            <NavLink
              key={item.to}
              to={item.to}
              end={item.end}
              onClick={() => setMobileOpen(false)}
              className={({ isActive }) =>
                `flex items-center gap-3 rounded-xl px-3.5 py-3 text-sm font-semibold transition-colors min-h-[44px] ${
                  isActive
                    ? 'bg-navy text-white shadow-sm'
                    : 'text-body hover:bg-cream hover:text-navy'
                }`
              }
            >
              <Icon className="w-4 h-4 shrink-0" aria-hidden="true" />
              <span className="flex-1 truncate">{item.label}</span>
              {item.to === '/staff/notifications' && unreadCount > 0 && (
                <span className="rounded-full bg-yellow px-2 py-0.5 text-[11px] font-bold text-navy">
                  {unreadCount}
                </span>
              )}
            </NavLink>
          );
        })}
      </nav>

      <div className="border-t border-beige p-4 bg-cream/40 space-y-2">
        <div className="min-w-0">
          <p className="text-xs font-bold text-navy truncate">{profile?.full_name || profile?.email}</p>
          <p className="text-[11px] text-muted truncate">{roles.join(', ')}</p>
        </div>
        <NavLink
          to="/"
          className="block w-full text-center rounded-xl border border-beige dark:border-slate-700 px-3 py-1.5 text-xs font-semibold text-navy dark:text-slate-200 hover:bg-cream dark:hover:bg-slate-800 transition-colors"
        >
          View storefront
        </NavLink>
        <Button variant="secondary" size="sm" className="w-full" onClick={signOut}>
          <LogOut className="w-3.5 h-3.5" aria-hidden="true" />
          Sign Out
        </Button>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen flex bg-cream">
      <aside className="hidden lg:block w-64 shrink-0 sticky top-0 h-screen">
        {sidebarContent}
      </aside>

      {mobileOpen && (
        <div className="fixed inset-0 z-40 lg:hidden flex">
          <div
            className="fixed inset-0 bg-navy/40"
            onClick={() => setMobileOpen(false)}
            aria-hidden="true"
          />
          <aside className="relative z-50 w-72 max-w-[85vw] h-full">{sidebarContent}</aside>
        </div>
      )}

      <div className="flex-1 flex flex-col min-w-0">
        <header className="sticky top-0 z-30 flex items-center justify-between gap-3 border-b border-beige dark:border-slate-800 bg-white/95 dark:bg-[#111C2E]/95 backdrop-blur-sm px-4 sm:px-6 py-3">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileOpen(true)}
              aria-label="Open staff menu"
              className="lg:hidden rounded-xl border border-beige dark:border-slate-700 p-2 text-navy dark:text-slate-100 hover:bg-cream dark:hover:bg-slate-800"
            >
              <Menu className="w-5 h-5" />
            </button>
            <span className="text-xs sm:text-sm font-bold text-navy dark:text-slate-100 truncate">
              Freshora Staff Operations • IST
            </span>
          </div>
          <div className="flex items-center gap-2">
            <StaffThemeToggle />
            <NavLink
              to="/staff/notifications"
              className="relative rounded-xl border border-beige dark:border-slate-700 p-2 text-navy dark:text-slate-100 hover:bg-cream dark:hover:bg-slate-800"
              aria-label={`Notifications (${unreadCount} unread)`}
            >
            <Bell className="w-4 h-4" />
            {unreadCount > 0 && (
              <span className="absolute -top-1 -right-1 rounded-full bg-yellow px-1.5 text-[10px] font-bold text-navy">
                {unreadCount}
              </span>
            )}
          </NavLink>
          </div>
        </header>

        <main className="flex-1 p-4 sm:p-6 lg:p-8 max-w-[1280px] w-full mx-auto bg-cream/40 dark:bg-[#0B1220] dark:text-slate-100">
          <Outlet />
        </main>
      </div>
    </div>
  );
}
