import { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { Link, NavLink, Outlet, useNavigate } from 'react-router-dom';
import {
  Heart,
  Menu,
  Moon,
  PauseCircle,
  Search,
  ShoppingBag,
  Sun,
  User,
  X,
} from 'lucide-react';
import { fetchActiveBanners, fetchStorefrontConfig } from '../../services/catalogService';
import { useCustomerAuth } from '../../features/customer-auth/CustomerAuthContext';
import { useCart } from '../../features/cart/CartContext';
import { useWishlist } from '../../features/wishlist/WishlistContext';
import { useTheme } from '../../context/ThemeContext';
import { resolveContact } from '../../config/storefront';

const StorefrontConfigContext = createContext({
  config: null,
  banners: [],
  loading: true,
  error: null,
  reloadConfig: () => {},
});

export function useStorefrontConfig() {
  return useContext(StorefrontConfigContext);
}

export function CustomerLayout() {
  const navigate = useNavigate();
  const { isAuthenticated, profile } = useCustomerAuth();
  const { itemCount } = useCart();
  const { productIds: wishlistIds } = useWishlist();

  const [config, setConfig] = useState(null);
  const [banners, setBanners] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  const [mobileOpen, setMobileOpen] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [dismissAnnouncement, setDismissAnnouncement] = useState(false);
  const { theme, toggleTheme } = useTheme();

  // Keep .sf-dark synced on <html> while on the storefront so existing
  // storefront dark styles apply alongside the global .dark class.
  useEffect(() => {
    const root = document.documentElement;
    root.classList.toggle('sf-dark', theme === 'dark');
    return () => root.classList.remove('sf-dark');
  }, [theme]);

  const loadConfig = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [cfg, ban] = await Promise.all([
        fetchStorefrontConfig().catch(() => null),
        fetchActiveBanners().catch(() => []),
      ]);
      setConfig(cfg);
      setBanners(ban || []);
    } catch (err) {
      setError(err.message || 'Unable to load store configuration.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadConfig();
  }, [loadConfig]);

  useEffect(() => {
    const onKey = (e) => {
      if (e.key === 'Escape') {
        setMobileOpen(false);
        setSearchOpen(false);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  const handleSearchSubmit = (e) => {
    e.preventDefault();
    const q = searchQuery.trim();
    setSearchOpen(false);
    setMobileOpen(false);
    navigate(q ? `/search?q=${encodeURIComponent(q)}` : '/menu');
  };

  const isPaused = Boolean(config?.order_pause?.is_paused);
  const pauseMessage = config?.order_pause?.pause_message;
  const announcementBanner = banners.find((b) => b.placement === 'announcement');
  const brand = config?.brand_profile || {};
  const contact = resolveContact(brand);

  const navLinks = [
    { to: '/menu', label: 'Our Menu' },
    { to: '/offers', label: 'Offers' },
    { to: '/track-order', label: 'Track Order' },
    { to: '/contact', label: 'Contact' },
  ];

  return (
    <StorefrontConfigContext.Provider
      value={{ config, banners, loading, error, reloadConfig: loadConfig }}
    >
      <div className="min-h-screen flex flex-col bg-cream text-body overflow-x-hidden">
        {/* Global Pause or Admin-Managed Announcement Strip */}
        {isPaused ? (
          <div
            role="status"
            className="bg-status-error text-white px-4 py-2 text-xs sm:text-sm font-semibold text-center flex items-center justify-center gap-2"
          >
            <PauseCircle className="w-4 h-4 shrink-0" aria-hidden="true" />
            <span>
              {pauseMessage ||
                'Freshora is temporarily pausing new orders. Please check back shortly.'}
            </span>
          </div>
        ) : (
          announcementBanner &&
          !dismissAnnouncement && (
            <div className="bg-navy text-white px-4 py-2 text-xs sm:text-sm flex items-center justify-center gap-3 relative">
              <p className="text-center font-medium">
                <strong className="text-yellow">{announcementBanner.title}</strong>
                {announcementBanner.subtitle ? ` — ${announcementBanner.subtitle}` : ''}
              </p>
              <button
                type="button"
                onClick={() => setDismissAnnouncement(true)}
                aria-label="Dismiss announcement"
                className="text-white/80 hover:text-white p-0.5"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          )
        )}

        {/* Header */}
        <header className="sticky top-0 z-30 border-b border-beige bg-cream/95 backdrop-blur-sm">
          <div className="max-w-[1200px] mx-auto px-4 sm:px-6 lg:px-8 h-16 sm:h-20 flex items-center justify-between gap-3">
            <div className="flex items-center gap-3 min-w-0">
              <button
                type="button"
                onClick={() => setMobileOpen(true)}
                aria-label="Open navigation menu"
                className="md:hidden rounded-xl border border-beige bg-white p-2 text-navy hover:bg-peach/40"
              >
                <Menu className="w-5 h-5" />
              </button>
              <Link to="/" className="flex items-center gap-2 shrink-0" aria-label="Freshora Home">
                <img
                  src="/freshora-logo.png"
                  alt="Freshora — Eat Fresh. Live Healthy."
                  className="h-10 sm:h-12 w-auto object-contain"
                />
              </Link>
            </div>

            <nav
              aria-label="Primary Navigation"
              className="hidden md:flex items-center gap-1.5 rounded-full border border-beige bg-white/85 px-3 py-1.5 shadow-2xs"
            >
              {navLinks.map((item) => (
                <NavLink
                  key={item.to}
                  to={item.to}
                  className={({ isActive }) =>
                    `rounded-full px-3.5 py-1 text-sm font-semibold transition-all ${
                      isActive
                        ? 'bg-navy text-white shadow-2xs'
                        : 'text-body hover:text-navy hover:bg-cream'
                    }`
                  }
                >
                  {item.label}
                </NavLink>
              ))}
            </nav>

            <div className="flex items-center gap-2 sm:gap-3">
              <button
                type="button"
                onClick={toggleTheme}
                aria-label={theme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'}
                aria-pressed={theme === 'dark'}
                title={theme === 'dark' ? 'Light mode' : 'Dark mode'}
                className="rounded-full border border-beige bg-white p-2.5 text-navy hover:bg-peach/40 transition-colors"
              >
                {theme === 'dark' ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
              </button>

              <button
                type="button"
                onClick={() => setSearchOpen((s) => !s)}
                aria-label="Search menu"
                aria-expanded={searchOpen}
                className="rounded-full border border-beige bg-white p-2.5 text-navy hover:bg-peach/40 transition-colors"
              >
                <Search className="w-4 h-4" />
              </button>

              <Link
                to="/wishlist"
                aria-label={`Wishlist (${wishlistIds.length} saved)`}
                className="hidden sm:inline-flex relative rounded-full border border-beige bg-white p-2.5 text-navy hover:bg-peach/40 transition-colors"
              >
                <Heart className="w-4 h-4" />
                {wishlistIds.length > 0 && (
                  <span className="absolute -top-1 -right-1 rounded-full bg-brand-orange text-white px-1.5 text-[10px] font-bold">
                    {wishlistIds.length}
                  </span>
                )}
              </Link>

              <Link
                to={isAuthenticated ? '/account' : '/login'}
                aria-label={isAuthenticated ? 'My Account' : 'Sign In'}
                className="inline-flex items-center gap-1.5 rounded-full border border-beige bg-white px-3 py-2 text-xs sm:text-sm font-semibold text-navy hover:bg-peach/40 transition-colors"
              >
                <User className="w-4 h-4" aria-hidden="true" />
                <span className="hidden sm:inline max-w-[96px] truncate">
                  {isAuthenticated ? profile?.full_name?.split(' ')[0] || 'Account' : 'Sign In'}
                </span>
              </Link>

              <Link
                to="/cart"
                aria-label={`Shopping cart (${itemCount} items)`}
                className="relative inline-flex items-center gap-2 rounded-full border border-beige bg-white px-3 py-2 text-navy hover:bg-peach/40 transition-colors"
              >
                <ShoppingBag className="w-4 h-4" aria-hidden="true" />
                <span className="rounded-full bg-yellow px-2 py-0.5 text-xs font-extrabold text-navy">
                  {itemCount}
                </span>
              </Link>

              <Link
                to="/menu"
                className="hidden lg:inline-flex items-center justify-center rounded-full bg-yellow px-5 py-2.5 text-sm font-bold text-navy hover:bg-yellow/90 transition-colors"
              >
                Order Now
              </Link>
            </div>
          </div>

          {searchOpen && (
            <div className="border-t border-beige bg-white px-4 py-3">
              <form
                onSubmit={handleSearchSubmit}
                className="max-w-[720px] mx-auto flex items-center gap-2"
              >
                <input
                  type="search"
                  autoFocus
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Search salads, millet bowls, wraps, smoothies..."
                  aria-label="Search products"
                  className="flex-1 rounded-full border border-beige bg-cream px-4 py-2 text-sm text-body focus:border-navy focus:outline-none"
                />
                <button
                  type="submit"
                  className="rounded-full bg-navy px-5 py-2 text-sm font-bold text-white hover:bg-navy/90"
                >
                  Search
                </button>
              </form>
            </div>
          )}
        </header>

        {/* Mobile Navigation Drawer */}
        {mobileOpen && (
          <div className="fixed inset-0 z-50 md:hidden flex" role="dialog" aria-modal="true" aria-label="Mobile Navigation">
            <div
              className="fixed inset-0 bg-navy/40"
              onClick={() => setMobileOpen(false)}
              aria-hidden="true"
            />
            <div className="relative z-10 w-72 max-w-[85vw] h-full bg-white border-r border-beige flex flex-col p-5">
              <div className="flex items-center justify-between pb-4 border-b border-beige">
                <img
                  src="/freshora-logo.png"
                  alt="Freshora"
                  className="h-10 w-auto object-contain"
                />
                <button
                  type="button"
                  onClick={() => setMobileOpen(false)}
                  aria-label="Close navigation menu"
                  className="rounded-lg p-1.5 text-muted hover:text-navy"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>
              <nav className="flex-1 py-5 space-y-2">
                {[
                  { to: '/', label: 'Home' },
                  ...navLinks,
                  { to: '/wishlist', label: `Wishlist (${wishlistIds.length})` },
                  { to: '/cart', label: `Cart (${itemCount})` },
                  { to: isAuthenticated ? '/account' : '/login', label: isAuthenticated ? 'My Account' : 'Sign In / Register' },
                ].map((link) => (
                  <NavLink
                    key={link.to}
                    to={link.to}
                    onClick={() => setMobileOpen(false)}
                    className={({ isActive }) =>
                      `block rounded-xl px-3.5 py-2.5 text-sm font-semibold ${
                        isActive ? 'bg-navy text-white' : 'text-navy hover:bg-cream'
                      }`
                    }
                  >
                    {link.label}
                  </NavLink>
                ))}
              </nav>
              <button
                type="button"
                onClick={toggleTheme}
                className="mb-3 w-full inline-flex items-center justify-center gap-2 rounded-full border border-beige py-2.5 text-sm font-bold text-navy"
              >
                {theme === 'dark' ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
                {theme === 'dark' ? 'Light mode' : 'Dark mode'}
              </button>
              <Link
                to="/menu"
                onClick={() => setMobileOpen(false)}
                className="w-full text-center rounded-full bg-yellow py-3 text-sm font-extrabold text-navy"
              >
                Explore Menu
              </Link>
            </div>
          </div>
        )}

        {/* Main Content */}
        <main className="flex-1">
          <Outlet />
        </main>

        {/* Curved Navy Footer */}
        <footer className="mt-16 relative bg-navy text-white">
          <div className="overflow-hidden leading-none bg-cream" aria-hidden="true">
            <svg
              viewBox="0 0 1440 70"
              className="w-full h-10 sm:h-14 block"
              preserveAspectRatio="none"
            >
              <path
                d="M0,45 C360,0 1080,85 1440,25 L1440,70 L0,70 Z"
                fill="#F5B51B"
              />
              <path
                d="M0,52 C360,8 1080,92 1440,34 L1440,70 L0,70 Z"
                fill="#142D4B"
              />
            </svg>
          </div>

          <div className="max-w-[1200px] mx-auto px-4 sm:px-6 lg:px-8 py-12 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-8 text-sm">
            <div className="space-y-3">
              <div className="inline-block rounded-2xl bg-cream px-3 py-2">
                <img
                  src="/freshora-logo.png"
                  alt="Freshora"
                  className="h-10 w-auto object-contain"
                />
              </div>
              <p className="text-white/80 text-xs leading-relaxed">
                Freshly prepared salads, bowls, wraps, soups, smoothies, and fresh juices in{' '}
                {brand.city || 'Mangaluru'}, {brand.state || 'Karnataka'}.
              </p>
              {brand.fssai_number && (
                <p className="text-xs text-yellow font-semibold">
                  FSSAI Licence: {brand.fssai_number}
                </p>
              )}
            </div>

            <div>
              <h3 className="font-heading font-bold text-white mb-3 text-sm uppercase tracking-wider">
                Explore
              </h3>
              <ul className="space-y-2 text-white/80">
                <li>
                  <Link to="/menu" className="hover:text-yellow">
                    Full Menu
                  </Link>
                </li>
                <li>
                  <Link to="/offers" className="hover:text-yellow">
                    Active Offers
                  </Link>
                </li>
                <li>
                  <Link to="/track-order" className="hover:text-yellow">
                    Track Order
                  </Link>
                </li>
                <li>
                  <Link to="/contact" className="hover:text-yellow">
                    Contact &amp; Support
                  </Link>
                </li>
              </ul>
            </div>

            <div>
              <h3 className="font-heading font-bold text-white mb-3 text-sm uppercase tracking-wider">
                Policies
              </h3>
              <ul className="space-y-2 text-white/80">
                <li>
                  <Link to="/policies/privacy" className="hover:text-yellow">
                    Privacy Policy
                  </Link>
                </li>
                <li>
                  <Link to="/policies/terms" className="hover:text-yellow">
                    Terms &amp; Conditions
                  </Link>
                </li>
                <li>
                  <Link to="/policies/delivery" className="hover:text-yellow">
                    Delivery Policy
                  </Link>
                </li>
                <li>
                  <Link to="/policies/refunds" className="hover:text-yellow">
                    Cancellation &amp; Refund Policy
                  </Link>
                </li>
              </ul>
            </div>

            <div className="space-y-2 text-white/80 text-xs">
              <h3 className="font-heading font-bold text-white mb-3 text-sm uppercase tracking-wider">
                Store Info
              </h3>
              <p>{contact.address}</p>
              {contact.hours && <p>Hours: {contact.hours}</p>}
              {contact.email && (
                <p>
                  Email:{' '}
                  <a href={`mailto:${contact.email}`} className="hover:text-yellow">
                    {contact.email}
                  </a>
                </p>
              )}
              {contact.phone && (
                <p>
                  Phone:{' '}
                  <a href={`tel:${contact.phone.replace(/\s+/g, '')}`} className="hover:text-yellow">
                    {contact.phone}
                  </a>
                </p>
              )}
              {contact.whatsapp && (
                <p>
                  <a
                    href={`https://wa.me/${contact.whatsapp}`}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="hover:text-yellow"
                  >
                    WhatsApp us
                  </a>
                </p>
              )}
              <p>Currency: INR (₹) • Asia/Kolkata</p>
            </div>
          </div>

          <div className="border-t border-white/15 py-4 px-4 text-center text-xs text-white/70">
            &copy; {new Date().getFullYear()} Freshora. All rights reserved.
          </div>
        </footer>
      </div>
    </StorefrontConfigContext.Provider>
  );
}