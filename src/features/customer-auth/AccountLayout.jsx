import { NavLink, Outlet, useNavigate } from 'react-router-dom';
import {
  FileText,
  Heart,
  LayoutDashboard,
  LogOut,
  MapPin,
  ShoppingBag,
  User,
} from 'lucide-react';
import { useCustomerAuth } from './CustomerAuthContext';

const ACCOUNT_NAV = [
  { to: '/customer', label: 'Overview', icon: LayoutDashboard, end: true },
  { to: '/customer/orders', label: 'Orders', icon: ShoppingBag },
  { to: '/customer/addresses', label: 'Addresses', icon: MapPin },
  { to: '/customer/wishlist', label: 'Wishlist', icon: Heart },
  { to: '/customer/invoices', label: 'Invoices', icon: FileText },
  { to: '/customer/profile', label: 'Profile', icon: User },
];

export function AccountLayout() {
  const { profile, signOut } = useCustomerAuth();
  const navigate = useNavigate();

  const handleSignOut = async () => {
    await signOut();
    navigate('/', { replace: true });
  };

  return (
    <div className="max-w-[1200px] mx-auto px-4 sm:px-6 lg:px-8 py-8">
      <div className="grid grid-cols-1 min-[820px]:grid-cols-[240px_minmax(0,1fr)] gap-6 items-start">
        <aside
          aria-label="Customer account navigation"
          className="rounded-3xl bg-white border border-beige shadow-sm p-4"
        >
          <div className="px-2 pb-3 mb-3 border-b border-beige">
            <p className="text-[11px] font-bold uppercase tracking-wider text-muted">
              Customer account
            </p>
            <p className="font-heading text-base font-extrabold text-[#12365C] truncate mt-0.5">
              {profile?.full_name || profile?.email || 'Customer'}
            </p>
          </div>

          <nav className="flex min-[820px]:flex-col gap-1.5 overflow-x-auto pb-1 min-[820px]:pb-0">
            {ACCOUNT_NAV.map((item) => {
              const Icon = item.icon;
              return (
                <NavLink
                  key={item.to}
                  to={item.to}
                  end={item.end}
                  aria-current={undefined}
                  className={({ isActive }) =>
                    `shrink-0 flex items-center gap-2.5 rounded-xl px-3.5 py-2.5 text-sm font-bold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#F6A81C] ${
                      isActive
                        ? 'bg-[#F6A81C]/15 text-[#B47106]'
                        : 'text-[#12365C]/80 hover:bg-cream hover:text-[#12365C]'
                    }`
                  }
                >
                  {({ isActive }) => (
                    <>
                      <Icon className="h-4 w-4 shrink-0" aria-hidden="true" />
                      <span aria-current={isActive ? 'page' : undefined}>{item.label}</span>
                    </>
                  )}
                </NavLink>
              );
            })}

            <button
              type="button"
              onClick={handleSignOut}
              className="shrink-0 flex items-center gap-2.5 rounded-xl px-3.5 py-2.5 text-sm font-bold text-rose-600 hover:bg-rose-50 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-rose-500 min-[820px]:mt-2"
            >
              <LogOut className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span>Sign Out</span>
            </button>
          </nav>
        </aside>

        <main className="min-w-0">
          <Outlet />
        </main>
      </div>
    </div>
  );
}
