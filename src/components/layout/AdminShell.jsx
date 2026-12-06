import { useEffect, useMemo, useState } from 'react';
import { NavLink, Outlet, useNavigate } from 'react-router-dom';
import {
  Activity,
  Bell,
  Boxes,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  FolderTree,
  Image,
  LayoutDashboard,
  LogOut,
  MapPin,
  Menu,
  Moon,
  PauseCircle,
  ReceiptIndianRupee,
  Search,
  Settings,
  ShieldCheck,
  ShoppingBag,
  SlidersHorizontal,
  Sparkles,
  Sun,
  Tag,
  Truck,
  Users,
  UtensilsCrossed,
  X,
} from 'lucide-react';
import { useAuth } from '../../features/auth/AuthContext';
import { PERMISSIONS } from '../../lib/permissions/permissions';
import { supabase } from '../../lib/supabase/client';
import { AdminThemeProvider } from '../admin/AdminThemeContext';
import { useAdminTheme } from '../admin/useAdminTheme';

const NAV_GROUPS = [
  {
    title: 'Overview',
    items: [
      {
        to: '/admin',
        label: 'Dashboard',
        icon: LayoutDashboard,
        perms: [PERMISSIONS.DASHBOARD_VIEW],
        end: true,
      },
    ],
  },
  {
    title: 'Catalog',
    items: [
      {
        to: '/admin/products',
        label: 'Products & Combos',
        icon: UtensilsCrossed,
        perms: [PERMISSIONS.PRODUCTS_VIEW, PERMISSIONS.PRODUCTS_MANAGE, PERMISSIONS.INVENTORY_ADJUST],
      },
      {
        to: '/admin/categories',
        label: 'Categories',
        icon: FolderTree,
        perms: [PERMISSIONS.CATEGORIES_MANAGE, PERMISSIONS.PRODUCTS_VIEW],
      },
      {
        to: '/admin/options',
        label: 'Product Options',
        icon: SlidersHorizontal,
        perms: [PERMISSIONS.PRODUCTS_MANAGE, PERMISSIONS.PRODUCTS_VIEW],
      },
      {
        to: '/admin/banners',
        label: 'Banners & Content',
        icon: Image,
        perms: [PERMISSIONS.BANNERS_MANAGE],
      },
    ],
  },
  {
    title: 'Purchasing & Inventory',
    items: [
      {
        to: '/admin/suppliers',
        label: 'Suppliers',
        icon: Truck,
        perms: [PERMISSIONS.SUPPLIERS_MANAGE, PERMISSIONS.INVENTORY_VIEW],
      },
      {
        to: '/admin/inventory',
        label: 'Inventory & Stock',
        icon: Boxes,
        perms: [PERMISSIONS.INVENTORY_VIEW, PERMISSIONS.INVENTORY_ADJUST],
      },
    ],
  },
  {
    title: 'Sales',
    items: [
      {
        to: '/admin/orders',
        label: 'Orders',
        icon: ShoppingBag,
        perms: [PERMISSIONS.ORDERS_VIEW, PERMISSIONS.ORDERS_MANAGE],
      },
      {
        to: '/admin/customers',
        label: 'Customers',
        icon: Users,
        perms: [PERMISSIONS.CUSTOMERS_VIEW],
      },
      {
        to: '/admin/coupons',
        label: 'Coupons',
        icon: Tag,
        perms: [PERMISSIONS.COUPONS_MANAGE, PERMISSIONS.ORDERS_VIEW],
      },
    ],
  },
  {
    title: 'Delivery & Operations',
    items: [
      {
        to: '/admin/delivery',
        label: 'Delivery & Order Pause',
        icon: MapPin,
        perms: [PERMISSIONS.DELIVERY_MANAGE, PERMISSIONS.DELIVERY_PAUSE, PERMISSIONS.SETTINGS_VIEW],
      },
    ],
  },
  {
    title: 'Finance',
    items: [
      {
        to: '/admin/finance',
        label: 'Pricing, Tax & Invoices',
        icon: ReceiptIndianRupee,
        perms: [PERMISSIONS.TAX_VIEW, PERMISSIONS.TAX_MANAGE],
      },
    ],
  },
  {
    title: 'People & Security',
    items: [
      {
        to: '/admin/staff',
        label: 'Staff & Roles',
        icon: ShieldCheck,
        perms: [PERMISSIONS.ROLES_MANAGE],
      },
    ],
  },
  {
    title: 'System',
    items: [
      {
        to: '/admin/notifications',
        label: 'Notifications',
        icon: Bell,
        perms: [PERMISSIONS.NOTIFICATIONS_VIEW],
      },
      {
        to: '/admin/activity-logs',
        label: 'Activity Logs',
        icon: Activity,
        perms: [PERMISSIONS.LOGS_VIEW],
      },
      {
        to: '/admin/settings',
        label: 'Business Settings',
        icon: Settings,
        perms: [PERMISSIONS.SETTINGS_VIEW, PERMISSIONS.SETTINGS_MANAGE],
      },
    ],
  },
];

function AdminShellInner() {
  const { profile, roles, canAny, signOut } = useAuth();
  const { dark, toggleTheme, useDemoData, setUseDemoData } = useAdminTheme();
  const navigate = useNavigate();

  const [collapsed, setCollapsed] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [cmdOpen, setCmdOpen] = useState(false);
  const [cmdQuery, setCmdQuery] = useState('');
  const [avatarOpen, setAvatarOpen] = useState(false);
  const [unreadCount, setUnreadCount] = useState(0);
  const [ordersPaused, setOrdersPaused] = useState(false);

  useEffect(() => {
    const onKey = (e) => {
      if (e.key === 'Escape') {
        setMobileOpen(false);
        setCmdOpen(false);
        setAvatarOpen(false);
      }
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setCmdOpen((v) => !v);
        setCmdQuery('');
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  useEffect(() => {
    if (!supabase) return;
    let active = true;

    async function loadStatusBadges() {
      const [{ count }, { data: pauseRow }] = await Promise.all([
        supabase
          .from('notifications')
          .select('id', { count: 'exact', head: true })
          .eq('is_read', false),
        supabase.from('business_settings').select('value').eq('key', 'order_pause').maybeSingle(),
      ]);
      if (!active) return;
      setUnreadCount(count || 0);
      setOrdersPaused(Boolean(pauseRow?.value?.is_paused));
    }

    loadStatusBadges().catch(() => {});
    return () => {
      active = false;
    };
  }, []);

  const visibleGroups = useMemo(
    () =>
      NAV_GROUPS.map((g) => ({
        ...g,
        items: g.items.filter((item) => canAny(item.perms)),
      })).filter((g) => g.items.length > 0),
    [canAny]
  );

  const flatItems = useMemo(() => visibleGroups.flatMap((g) => g.items), [visibleGroups]);
  const cmdMatches = useMemo(() => {
    const q = cmdQuery.trim().toLowerCase();
    if (!q) return flatItems;
    return flatItems.filter((i) => i.label.toLowerCase().includes(q));
  }, [flatItems, cmdQuery]);

  const initials = (profile?.full_name || profile?.email || 'FA')
    .split(/[\s@]+/)
    .slice(0, 2)
    .map((s) => s[0]?.toUpperCase() || '')
    .join('');

  const renderNav = (isMobile = false) => (
    <div className="flex flex-col h-full admin-glass rounded-none lg:rounded-r-3xl border-y-0 border-l-0">
      <div className="flex items-center justify-between px-4 py-4 border-b border-slate-200/60 dark:border-slate-700/50">
        <div className="flex items-center gap-2.5 min-w-0">
          <div className="h-9 w-9 rounded-xl bg-white/95 p-1 shadow-sm flex items-center justify-center shrink-0">
            <img src="/freshora-logo.png" alt="Freshora" className="h-7 w-auto object-contain" />
          </div>
          {(!collapsed || isMobile) && (
            <div className="min-w-0">
              <p className="font-heading text-sm font-black tracking-tight text-slate-900 dark:text-white truncate">
                Freshora
              </p>
              <p className="text-[10px] font-bold uppercase tracking-widest admin-gradient-text">
                Admin Suite
              </p>
            </div>
          )}
        </div>

        {isMobile ? (
          <button
            type="button"
            onClick={() => setMobileOpen(false)}
            aria-label="Close navigation menu"
            className="rounded-lg p-1.5 text-slate-500 hover:text-slate-900 dark:hover:text-white"
          >
            <X className="w-5 h-5" />
          </button>
        ) : (
          <button
            type="button"
            onClick={() => setCollapsed((c) => !c)}
            aria-label={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
            className="hidden lg:inline-flex rounded-lg p-1.5 text-slate-500 hover:bg-slate-200/60 dark:hover:bg-slate-800"
          >
            {collapsed ? <ChevronRight className="w-4 h-4" /> : <ChevronLeft className="w-4 h-4" />}
          </button>
        )}
      </div>

      <nav aria-label="Admin Navigation" className="flex-1 overflow-y-auto px-3 py-4 space-y-5">
        {visibleGroups.map((group) => (
          <div key={group.title}>
            {(!collapsed || isMobile) && (
              <p className="px-3 mb-1.5 text-[10px] font-extrabold uppercase tracking-widest text-slate-400 dark:text-slate-500">
                {group.title}
              </p>
            )}
            <ul className="space-y-1">
              {group.items.map((item) => {
                const Icon = item.icon;
                return (
                  <li key={item.to}>
                    <NavLink
                      to={item.to}
                      end={item.end}
                      title={collapsed && !isMobile ? item.label : undefined}
                      onClick={() => setMobileOpen(false)}
                      className={({ isActive }) =>
                        `group flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-semibold transition-all ${
                          isActive
                            ? 'admin-btn-gradient text-white'
                            : 'text-slate-600 dark:text-slate-300 hover:bg-slate-200/60 dark:hover:bg-slate-800/70 hover:text-slate-900 dark:hover:text-white'
                        }`
                      }
                    >
                      <Icon className="w-4 h-4 shrink-0" aria-hidden="true" />
                      {(!collapsed || isMobile) && (
                        <>
                          <span className="truncate flex-1">{item.label}</span>
                          {item.to === '/admin/notifications' && unreadCount > 0 && (
                            <span className="rounded-full bg-amber-400 px-2 py-0.5 text-[10px] font-extrabold text-slate-900">
                              {unreadCount}
                            </span>
                          )}
                        </>
                      )}
                    </NavLink>
                  </li>
                );
              })}
            </ul>
          </div>
        ))}
      </nav>

      <div className="p-3 border-t border-slate-200/60 dark:border-slate-700/50 space-y-2">
        <NavLink
          to="/"
          title={collapsed && !isMobile ? 'View storefront' : undefined}
          className="w-full flex items-center justify-center gap-2 rounded-xl border border-slate-200/80 dark:border-slate-700 px-3 py-2 text-xs font-semibold text-slate-600 dark:text-slate-300 hover:bg-orange-500/10 hover:text-orange-600 dark:hover:text-orange-400 transition-colors"
        >
          {(!collapsed || isMobile) ? <span>View storefront</span> : <span>Store</span>}
        </NavLink>
        <button
          type="button"
          onClick={signOut}
          title={collapsed && !isMobile ? 'Sign Out' : undefined}
          className="w-full flex items-center justify-center gap-2 rounded-xl border border-slate-200/80 dark:border-slate-700 px-3 py-2 text-xs font-bold text-slate-700 dark:text-slate-200 hover:bg-rose-500/10 hover:text-rose-600 dark:hover:text-rose-400 transition-colors"
        >
          <LogOut className="w-4 h-4 shrink-0" aria-hidden="true" />
          {(!collapsed || isMobile) && <span>Sign Out</span>}
        </button>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen flex">
      {/* Desktop Collapsible Glass Sidebar */}
      <aside
        className={`hidden lg:block shrink-0 sticky top-0 h-screen transition-all duration-300 z-30 ${
          collapsed ? 'w-[78px]' : 'w-[264px]'
        }`}
      >
        {renderNav(false)}
      </aside>

      {/* Mobile Drawer */}
      {mobileOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex" role="dialog" aria-modal="true">
          <div
            className="fixed inset-0 bg-slate-950/60 backdrop-blur-xs"
            onClick={() => setMobileOpen(false)}
          />
          <div className="relative z-10 w-72 max-w-[85vw] h-full">{renderNav(true)}</div>
        </div>
      )}

      {/* Main Content */}
      <div className="flex-1 flex flex-col min-w-0">
        {/* Sticky Glass Top Bar */}
        <header className="sticky top-0 z-20 px-4 sm:px-6 lg:px-8 pt-3">
          <div className="admin-glass px-4 py-2.5 flex items-center justify-between gap-3">
            <div className="flex items-center gap-3 min-w-0">
              <button
                type="button"
                onClick={() => setMobileOpen(true)}
                aria-label="Open navigation menu"
                className="lg:hidden rounded-xl p-2 text-slate-700 dark:text-slate-200 hover:bg-slate-200/60 dark:hover:bg-slate-800"
              >
                <Menu className="w-5 h-5" />
              </button>

              <button
                type="button"
                onClick={() => {
                  setCmdOpen(true);
                  setCmdQuery('');
                }}
                className="flex items-center gap-2.5 rounded-xl border border-slate-200/80 dark:border-slate-700/70 bg-white/70 dark:bg-slate-900/60 px-3 py-1.5 text-xs text-slate-500 dark:text-slate-400 hover:border-orange-400 transition-colors min-w-[180px] sm:min-w-[260px]"
              >
                <Search className="w-3.5 h-3.5 shrink-0" />
                <span className="truncate flex-1 text-left">Jump to page or action...</span>
                <kbd className="hidden sm:inline-block rounded bg-slate-200/70 dark:bg-slate-800 px-1.5 py-0.5 text-[10px] font-bold">
                  Ctrl K
                </kbd>
              </button>

              {ordersPaused && (
                <span className="hidden md:inline-flex items-center gap-1.5 rounded-full bg-rose-500/15 text-rose-600 dark:text-rose-300 px-3 py-1 text-xs font-bold">
                  <PauseCircle className="w-3.5 h-3.5" aria-hidden="true" />
                  Orders Paused
                </span>
              )}
            </div>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setUseDemoData((v) => !v)}
                className={`hidden sm:inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-bold border transition-all ${
                  useDemoData
                    ? 'bg-orange-500/15 border-orange-400/50 text-orange-600 dark:text-orange-300'
                    : 'border-slate-200/80 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-200/50 dark:hover:bg-slate-800'
                }`}
                title="Toggle sample SaaS preview data when database tables are empty"
              >
                <Sparkles className="w-3.5 h-3.5" />
                {useDemoData ? 'Demo Seed: ON' : 'Demo Seed'}
              </button>

              <button
                type="button"
                onClick={toggleTheme}
                aria-label={dark ? 'Switch to light mode' : 'Switch to dark mode'}
                className="rounded-xl p-2 border border-slate-200/80 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-200/60 dark:hover:bg-slate-800 transition-colors"
              >
                {dark ? <Sun className="w-4 h-4 text-amber-400" /> : <Moon className="w-4 h-4" />}
              </button>

              <button
                type="button"
                onClick={() => navigate('/admin/notifications')}
                aria-label="Notifications"
                className="relative rounded-xl p-2 border border-slate-200/80 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-200/60 dark:hover:bg-slate-800 transition-colors"
              >
                <Bell className="w-4 h-4" />
                <span className="absolute top-1.5 right-1.5 h-2 w-2 rounded-full bg-rose-500">
                  <span className="absolute inset-0 rounded-full bg-rose-500 animate-ping" />
                </span>
              </button>

              <div className="relative">
                <button
                  type="button"
                  onClick={() => setAvatarOpen((o) => !o)}
                  className="flex items-center gap-2 rounded-xl border border-slate-200/80 dark:border-slate-700 px-2.5 py-1.5 hover:bg-slate-200/50 dark:hover:bg-slate-800 transition-colors"
                >
                  <span className="h-7 w-7 rounded-lg admin-btn-gradient text-white text-xs font-extrabold flex items-center justify-center">
                    {initials}
                  </span>
                  <span className="hidden md:block text-left max-w-[110px]">
                    <span className="block text-xs font-bold text-slate-900 dark:text-white truncate">
                      {profile?.full_name || 'Admin'}
                    </span>
                  </span>
                  <ChevronDown className="w-3.5 h-3.5 text-slate-400" />
                </button>

                {avatarOpen && (
                  <div className="absolute right-0 mt-2 w-56 admin-glass p-2 shadow-2xl z-40">
                    <div className="px-3 py-2 border-b border-slate-200/60 dark:border-slate-700/60">
                      <p className="text-xs font-bold text-slate-900 dark:text-white truncate">
                        {profile?.full_name || profile?.email}
                      </p>
                      <p className="text-[11px] text-slate-500 dark:text-slate-400 capitalize truncate">
                        {roles.join(', ') || 'Admin'}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        setAvatarOpen(false);
                        navigate('/admin/settings');
                      }}
                      className="w-full text-left px-3 py-2 text-xs font-semibold rounded-lg hover:bg-slate-200/60 dark:hover:bg-slate-800 mt-1"
                    >
                      Business Settings
                    </button>
                    <button
                      type="button"
                      onClick={signOut}
                      className="w-full text-left px-3 py-2 text-xs font-semibold text-rose-600 dark:text-rose-400 rounded-lg hover:bg-rose-500/10"
                    >
                      Sign Out
                    </button>
                  </div>
                )}
              </div>
            </div>
          </div>
        </header>

        <main className="flex-1 p-4 sm:p-6 lg:p-8 max-w-[1440px] w-full mx-auto admin-page-enter">
          <Outlet />
        </main>
      </div>

      {/* Ctrl+K Quick Command Palette */}
      {cmdOpen && (
        <div
          className="fixed inset-0 z-50 flex items-start justify-center pt-20 p-4 bg-slate-950/60 backdrop-blur-xs"
          role="dialog"
          aria-modal="true"
        >
          <div className="w-full max-w-lg admin-glass p-4 shadow-2xl">
            <div className="flex items-center gap-2 border-b border-slate-200/70 dark:border-slate-700 pb-3">
              <Search className="w-4 h-4 text-orange-500" />
              <input
                type="text"
                autoFocus
                value={cmdQuery}
                onChange={(e) => setCmdQuery(e.target.value)}
                placeholder="Type a module name (Products, Orders, Coupons...)"
                className="flex-1 bg-transparent text-sm outline-none text-slate-900 dark:text-white"
              />
              <button
                type="button"
                onClick={() => setCmdOpen(false)}
                className="text-xs text-slate-400 hover:text-slate-600"
              >
                ESC
              </button>
            </div>
            <ul className="mt-3 max-h-72 overflow-y-auto space-y-1">
              {cmdMatches.map((item) => {
                const Icon = item.icon;
                return (
                  <li key={item.to}>
                    <button
                      type="button"
                      onClick={() => {
                        setCmdOpen(false);
                        navigate(item.to);
                      }}
                      className="w-full flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm font-semibold hover:bg-orange-500/10 hover:text-orange-600 dark:hover:text-orange-300 transition-colors"
                    >
                      <Icon className="w-4 h-4" />
                      <span>{item.label}</span>
                    </button>
                  </li>
                );
              })}
              {cmdMatches.length === 0 && (
                <li className="py-6 text-center text-xs text-slate-500">No matching admin pages.</li>
              )}
            </ul>
          </div>
        </div>
      )}
    </div>
  );
}

export function AdminShell() {
  return (
    <AdminThemeProvider>
      <AdminShellInner />
    </AdminThemeProvider>
  );
}
