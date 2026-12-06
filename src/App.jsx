import { lazy, Suspense } from 'react';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { ToastProvider } from './components/ui/ToastContext';
import { ThemeProvider } from './context/ThemeContext';
import { DesignPreviewPage } from './features/design-preview/DesignPreviewPage';
import { LoadingState } from './components/ui/Primitives';
import { PERMISSIONS } from './lib/permissions/permissions';

// Customer contexts & layout
import { CustomerAuthProvider } from './features/customer-auth/CustomerAuthContext';
import { CartProvider } from './features/cart/CartContext';
import { WishlistProvider } from './features/wishlist/WishlistContext';
import { CustomerLayout } from './components/customer/CustomerLayout';
import { CustomerProtectedRoute } from './routes/CustomerProtectedRoute';

// Customer pages (lazy-loaded for fast initial load)
const HomePage = lazy(() =>
  import('./features/home/HomePage').then((m) => ({ default: m.HomePage }))
);
const MenuPage = lazy(() =>
  import('./features/catalog/MenuPage').then((m) => ({ default: m.MenuPage }))
);
const ProductDetailPage = lazy(() =>
  import('./features/product-detail/ProductDetailPage').then((m) => ({
    default: m.ProductDetailPage,
  }))
);
const OffersNew = lazy(() => import('./pages/OffersNew'));
const CartPage = lazy(() =>
  import('./features/cart/CartPage').then((m) => ({ default: m.CartPage }))
);
const WishlistPage = lazy(() =>
  import('./features/wishlist/WishlistPage').then((m) => ({ default: m.WishlistPage }))
);
const CheckoutPage = lazy(() =>
  import('./features/checkout/CheckoutPage').then((m) => ({ default: m.CheckoutPage }))
);
const OrderConfirmationPage = lazy(() =>
  import('./features/checkout/OrderConfirmationPage').then((m) => ({
    default: m.OrderConfirmationPage,
  }))
);
const CustomerLoginPage = lazy(() =>
  import('./features/customer-auth/CustomerAuthPages').then((m) => ({
    default: m.CustomerLoginPage,
  }))
);
const CustomerRegisterPage = lazy(() =>
  import('./features/customer-auth/CustomerAuthPages').then((m) => ({
    default: m.CustomerRegisterPage,
  }))
);
const ResetPasswordPage = lazy(() =>
  import('./features/customer-auth/CustomerAuthPages').then((m) => ({
    default: m.ResetPasswordPage,
  }))
);
const AuthCallbackPage = lazy(() =>
  import('./features/customer-auth/CustomerAuthPages').then((m) => ({
    default: m.AuthCallbackPage,
  }))
);
const AccountLayout = lazy(() =>
  import('./features/customer-auth/AccountLayout').then((m) => ({
    default: m.AccountLayout,
  }))
);
const CustomerInvoicesPage = lazy(() =>
  import('./features/customer-auth/CustomerInvoicesPage').then((m) => ({
    default: m.CustomerInvoicesPage,
  }))
);
const ForgotPasswordPage = lazy(() =>
  import('./features/customer-auth/CustomerAuthPages').then((m) => ({
    default: m.ForgotPasswordPage,
  }))
);
const AccountOverviewPage = lazy(() =>
  import('./features/customer-auth/AccountPages').then((m) => ({
    default: m.AccountOverviewPage,
  }))
);
const AccountProfilePage = lazy(() =>
  import('./features/customer-auth/AccountPages').then((m) => ({
    default: m.AccountProfilePage,
  }))
);
const SavedAddressesPage = lazy(() =>
  import('./features/customer-auth/AccountPages').then((m) => ({
    default: m.SavedAddressesPage,
  }))
);
const OrderHistoryPage = lazy(() =>
  import('./features/customer-orders/CustomerOrdersPages').then((m) => ({
    default: m.OrderHistoryPage,
  }))
);
const OrderDetailTrackingPage = lazy(() =>
  import('./features/customer-orders/CustomerOrdersPages').then((m) => ({
    default: m.OrderDetailTrackingPage,
  }))
);
const GuestTrackOrderPage = lazy(() =>
  import('./features/customer-orders/CustomerOrdersPages').then((m) => ({
    default: m.GuestTrackOrderPage,
  }))
);
const PolicyPage = lazy(() =>
  import('./features/policies/PolicyPage').then((m) => ({ default: m.PolicyPage }))
);
const ContactPage = lazy(() =>
  import('./features/policies/PolicyPage').then((m) => ({ default: m.ContactPage }))
);

// Phase 1 Admin Panel (lazy-loaded & strictly isolated under /admin/*)
const AuthProvider = lazy(() =>
  import('./features/auth/AuthContext').then((m) => ({ default: m.AuthProvider }))
);
const AdminLoginPage = lazy(() =>
  import('./features/auth/LoginPage').then((m) => ({ default: m.LoginPage }))
);
const AdminShell = lazy(() =>
  import('./components/layout/AdminShell').then((m) => ({ default: m.AdminShell }))
);
const ProtectedRoute = lazy(() =>
  import('./routes/ProtectedRoute').then((m) => ({ default: m.ProtectedRoute }))
);
const DashboardPage = lazy(() =>
  import('./features/dashboard/DashboardPage').then((m) => ({ default: m.DashboardPage }))
);
const ProductsPage = lazy(() =>
  import('./features/products/ProductsPage').then((m) => ({ default: m.ProductsPage }))
);
const CategoriesPage = lazy(() =>
  import('./features/categories/CategoriesPage').then((m) => ({ default: m.CategoriesPage }))
);
const ProductOptionsPage = lazy(() =>
  import('./features/products/ProductOptionsPage').then((m) => ({
    default: m.ProductOptionsPage,
  }))
);
const BannersPage = lazy(() =>
  import('./features/banners/BannersPage').then((m) => ({ default: m.BannersPage }))
);
const SuppliersPage = lazy(() =>
  import('./features/suppliers/SuppliersPage').then((m) => ({ default: m.SuppliersPage }))
);
const InventoryPage = lazy(() =>
  import('./features/inventory/InventoryPage').then((m) => ({ default: m.InventoryPage }))
);
const OrdersPage = lazy(() =>
  import('./features/orders/OrdersPage').then((m) => ({ default: m.OrdersPage }))
);
const CustomersPage = lazy(() =>
  import('./features/customers/CustomersPage').then((m) => ({ default: m.CustomersPage }))
);
const CouponsPage = lazy(() =>
  import('./features/coupons/CouponsPage').then((m) => ({ default: m.CouponsPage }))
);
const DeliveryPage = lazy(() =>
  import('./features/delivery/DeliveryPage').then((m) => ({ default: m.DeliveryPage }))
);
const FinancePage = lazy(() =>
  import('./features/finance/FinancePage').then((m) => ({ default: m.FinancePage }))
);
const StaffRolesPage = lazy(() =>
  import('./features/staff-management/StaffRolesPage').then((m) => ({
    default: m.StaffRolesPage,
  }))
);
const NotificationsPage = lazy(() =>
  import('./features/notifications/NotificationsPage').then((m) => ({
    default: m.NotificationsPage,
  }))
);
const ActivityLogsPage = lazy(() =>
  import('./features/activity-logs/ActivityLogsPage').then((m) => ({
    default: m.ActivityLogsPage,
  }))
);
const SettingsPage = lazy(() =>
  import('./features/settings/SettingsPage').then((m) => ({ default: m.SettingsPage }))
);

// Phase 3 Staff Panel (lazy-loaded & strictly isolated under /staff/*)
const StaffAuthProvider = lazy(() =>
  import('./features/staff-auth/StaffAuthContext').then((m) => ({
    default: m.StaffAuthProvider,
  }))
);
const StaffLoginPage = lazy(() =>
  import('./features/staff-auth/StaffLoginPage').then((m) => ({
    default: m.StaffLoginPage,
  }))
);
const StaffShell = lazy(() =>
  import('./components/staff/StaffShell').then((m) => ({ default: m.StaffShell }))
);
const StaffProtectedRoute = lazy(() =>
  import('./routes/StaffProtectedRoute').then((m) => ({
    default: m.StaffProtectedRoute,
  }))
);
const StaffDashboardPage = lazy(() =>
  import('./features/staff-dashboard/StaffDashboardPage').then((m) => ({
    default: m.StaffDashboardPage,
  }))
);
const StaffOrdersPage = lazy(() =>
  import('./features/staff-orders/StaffOrdersPages').then((m) => ({
    default: m.StaffOrdersPage,
  }))
);
const StaffOrderDetailPage = lazy(() =>
  import('./features/staff-orders/StaffOrdersPages').then((m) => ({
    default: m.StaffOrderDetailPage,
  }))
);
const KitchenQueuePage = lazy(() =>
  import('./features/kitchen-operations/KitchenQueuePage').then((m) => ({
    default: m.KitchenQueuePage,
  }))
);
const StaffInventoryPage = lazy(() =>
  import('./features/staff-inventory/StaffInventoryPage').then((m) => ({
    default: m.StaffInventoryPage,
  }))
);
const StaffDeliveriesPage = lazy(() =>
  import('./features/staff-deliveries/StaffDeliveriesPage').then((m) => ({
    default: m.StaffDeliveriesPage,
  }))
);
const StaffSupportPage = lazy(() =>
  import('./features/staff-support/StaffSupportPage').then((m) => ({
    default: m.StaffSupportPage,
  }))
);
const StaffNotificationsPage = lazy(() =>
  import('./features/staff-notifications/StaffNotificationsPage').then((m) => ({
    default: m.StaffNotificationsPage,
  }))
);
const StaffActivityPage = lazy(() =>
  import('./features/staff-activity/StaffActivityPage').then((m) => ({
    default: m.StaffActivityPage,
  }))
);
const StaffPerformancePage = lazy(() =>
  import('./features/staff-performance/StaffPerformancePage').then((m) => ({
    default: m.StaffPerformancePage,
  }))
);
const StaffProfilePage = lazy(() =>
  import('./features/staff-profile/StaffProfilePage').then((m) => ({
    default: m.StaffProfilePage,
  }))
);

function CustomerTree() {
  return (
    <CustomerAuthProvider>
      <CartProvider>
        <WishlistProvider>
          <Routes>
            <Route element={<CustomerLayout />}>
              <Route index element={<HomePage />} />
              <Route path="menu" element={<MenuPage mode="menu" />} />
              <Route path="category/:slug" element={<MenuPage mode="category" />} />
              <Route path="search" element={<MenuPage mode="search" />} />
              <Route path="product/:slug" element={<ProductDetailPage />} />
              <Route path="offers" element={<OffersNew />} />
              <Route path="cart" element={<CartPage />} />
              <Route path="wishlist" element={<WishlistPage />} />
              <Route path="checkout" element={<CheckoutPage />} />
              <Route
                path="checkout/confirmation/:orderRef"
                element={<OrderConfirmationPage />}
              />
              <Route path="track-order" element={<GuestTrackOrderPage />} />
              <Route path="login" element={<CustomerLoginPage />} />
              <Route path="register" element={<CustomerRegisterPage />} />
              <Route path="forgot-password" element={<ForgotPasswordPage />} />
              <Route path="reset-password" element={<ResetPasswordPage />} />
              <Route path="auth/callback" element={<AuthCallbackPage />} />
              <Route path="contact" element={<ContactPage />} />
              <Route path="policies/:policySlug" element={<PolicyPage />} />
              <Route
                path="customer"
                element={
                  <CustomerProtectedRoute>
                    <AccountLayout />
                  </CustomerProtectedRoute>
                }
              >
                <Route index element={<AccountOverviewPage />} />
                <Route path="profile" element={<AccountProfilePage />} />
                <Route path="addresses" element={<SavedAddressesPage />} />
                <Route path="orders" element={<OrderHistoryPage />} />
                <Route path="orders/:orderRef" element={<OrderDetailTrackingPage />} />
                <Route path="wishlist" element={<WishlistPage />} />
                <Route path="invoices" element={<CustomerInvoicesPage />} />
              </Route>
              <Route path="account" element={<Navigate to="/customer" replace />} />
              <Route path="account/*" element={<Navigate to="/customer" replace />} />
              <Route path="*" element={<Navigate to="/" replace />} />
            </Route>
          </Routes>
        </WishlistProvider>
      </CartProvider>
    </CustomerAuthProvider>
  );
}

function AdminTree() {
  return (
    <AuthProvider>
      <Routes>
        <Route path="login" element={<AdminLoginPage />} />
        <Route
          path="/"
          element={
            <ProtectedRoute>
              <AdminShell />
            </ProtectedRoute>
          }
        >
          <Route
            index
            element={
              <ProtectedRoute requiredAnyPermissions={[PERMISSIONS.DASHBOARD_VIEW]}>
                <DashboardPage />
              </ProtectedRoute>
            }
          />
          <Route
            path="products"
            element={
              <ProtectedRoute
                requiredAnyPermissions={[
                  PERMISSIONS.PRODUCTS_VIEW,
                  PERMISSIONS.PRODUCTS_MANAGE,
                  PERMISSIONS.INVENTORY_ADJUST,
                ]}
              >
                <ProductsPage />
              </ProtectedRoute>
            }
          />
          <Route
            path="categories"
            element={
              <ProtectedRoute
                requiredAnyPermissions={[
                  PERMISSIONS.CATEGORIES_MANAGE,
                  PERMISSIONS.PRODUCTS_VIEW,
                ]}
              >
                <CategoriesPage />
              </ProtectedRoute>
            }
          />
          <Route
            path="options"
            element={
              <ProtectedRoute
                requiredAnyPermissions={[
                  PERMISSIONS.PRODUCTS_MANAGE,
                  PERMISSIONS.PRODUCTS_VIEW,
                ]}
              >
                <ProductOptionsPage />
              </ProtectedRoute>
            }
          />
          <Route
            path="banners"
            element={
              <ProtectedRoute requiredAnyPermissions={[PERMISSIONS.BANNERS_MANAGE]}>
                <BannersPage />
              </ProtectedRoute>
            }
          />
          <Route
            path="suppliers"
            element={
              <ProtectedRoute
                requiredAnyPermissions={[
                  PERMISSIONS.SUPPLIERS_MANAGE,
                  PERMISSIONS.INVENTORY_VIEW,
                ]}
              >
                <SuppliersPage />
              </ProtectedRoute>
            }
          />
          <Route
            path="inventory"
            element={
              <ProtectedRoute
                requiredAnyPermissions={[
                  PERMISSIONS.INVENTORY_VIEW,
                  PERMISSIONS.INVENTORY_ADJUST,
                ]}
              >
                <InventoryPage />
              </ProtectedRoute>
            }
          />
          <Route
            path="orders"
            element={
              <ProtectedRoute
                requiredAnyPermissions={[PERMISSIONS.ORDERS_VIEW, PERMISSIONS.ORDERS_MANAGE]}
              >
                <OrdersPage />
              </ProtectedRoute>
            }
          />
          <Route
            path="customers"
            element={
              <ProtectedRoute requiredAnyPermissions={[PERMISSIONS.CUSTOMERS_VIEW]}>
                <CustomersPage />
              </ProtectedRoute>
            }
          />
          <Route
            path="coupons"
            element={
              <ProtectedRoute
                requiredAnyPermissions={[PERMISSIONS.COUPONS_MANAGE, PERMISSIONS.ORDERS_VIEW]}
              >
                <CouponsPage />
              </ProtectedRoute>
            }
          />
          <Route
            path="delivery"
            element={
              <ProtectedRoute
                requiredAnyPermissions={[
                  PERMISSIONS.DELIVERY_MANAGE,
                  PERMISSIONS.DELIVERY_PAUSE,
                  PERMISSIONS.SETTINGS_VIEW,
                ]}
              >
                <DeliveryPage />
              </ProtectedRoute>
            }
          />
          <Route
            path="finance"
            element={
              <ProtectedRoute
                requiredAnyPermissions={[PERMISSIONS.TAX_VIEW, PERMISSIONS.TAX_MANAGE]}
              >
                <FinancePage />
              </ProtectedRoute>
            }
          />
          <Route
            path="staff"
            element={
              <ProtectedRoute requiredAnyPermissions={[PERMISSIONS.ROLES_MANAGE]}>
                <StaffRolesPage />
              </ProtectedRoute>
            }
          />
          <Route
            path="notifications"
            element={
              <ProtectedRoute requiredAnyPermissions={[PERMISSIONS.NOTIFICATIONS_VIEW]}>
                <NotificationsPage />
              </ProtectedRoute>
            }
          />
          <Route
            path="activity-logs"
            element={
              <ProtectedRoute requiredAnyPermissions={[PERMISSIONS.LOGS_VIEW]}>
                <ActivityLogsPage />
              </ProtectedRoute>
            }
          />
          <Route
            path="settings"
            element={
              <ProtectedRoute
                requiredAnyPermissions={[
                  PERMISSIONS.SETTINGS_VIEW,
                  PERMISSIONS.SETTINGS_MANAGE,
                ]}
              >
                <SettingsPage />
              </ProtectedRoute>
            }
          />
          <Route path="*" element={<Navigate to="/admin" replace />} />
        </Route>
      </Routes>
    </AuthProvider>
  );
}

function StaffTree() {
  return (
    <StaffAuthProvider>
      <Routes>
        <Route path="login" element={<StaffLoginPage />} />
        <Route
          path="/"
          element={
            <StaffProtectedRoute>
              <StaffShell />
            </StaffProtectedRoute>
          }
        >
          <Route
            index
            element={
              <StaffProtectedRoute
                requiredAnyPermissions={[
                  PERMISSIONS.STAFF_DASHBOARD_VIEW,
                  PERMISSIONS.STAFF_PANEL_ACCESS,
                ]}
              >
                <StaffDashboardPage />
              </StaffProtectedRoute>
            }
          />
          <Route
            path="orders"
            element={
              <StaffProtectedRoute
                requiredAnyPermissions={[
                  PERMISSIONS.ORDERS_VIEW_QUEUE,
                  PERMISSIONS.ORDERS_VIEW_ASSIGNED,
                ]}
              >
                <StaffOrdersPage />
              </StaffProtectedRoute>
            }
          />
          <Route
            path="orders/:orderId"
            element={
              <StaffProtectedRoute
                requiredAnyPermissions={[
                  PERMISSIONS.ORDERS_VIEW_QUEUE,
                  PERMISSIONS.ORDERS_VIEW_ASSIGNED,
                  PERMISSIONS.KITCHEN_QUEUE_VIEW,
                ]}
              >
                <StaffOrderDetailPage />
              </StaffProtectedRoute>
            }
          />
          <Route
            path="kitchen"
            element={
              <StaffProtectedRoute requiredAnyPermissions={[PERMISSIONS.KITCHEN_QUEUE_VIEW]}>
                <KitchenQueuePage />
              </StaffProtectedRoute>
            }
          />
          <Route
            path="inventory"
            element={
              <StaffProtectedRoute
                requiredAnyPermissions={[
                  PERMISSIONS.INVENTORY_VIEW,
                  PERMISSIONS.INVENTORY_ADJUST,
                  PERMISSIONS.INVENTORY_RECORD_WASTE,
                  PERMISSIONS.PRODUCTS_UPDATE_SOLD_OUT,
                  PERMISSIONS.PRODUCTS_VIEW_OPERATIONAL,
                ]}
              >
                <StaffInventoryPage />
              </StaffProtectedRoute>
            }
          />
          <Route
            path="deliveries"
            element={
              <StaffProtectedRoute
                requiredAnyPermissions={[
                  PERMISSIONS.DELIVERY_VIEW_ASSIGNED,
                  PERMISSIONS.ORDERS_ASSIGN,
                ]}
              >
                <StaffDeliveriesPage />
              </StaffProtectedRoute>
            }
          />
          <Route
            path="support"
            element={
              <StaffProtectedRoute
                requiredAnyPermissions={[
                  PERMISSIONS.SUPPORT_VIEW_ASSIGNED,
                  PERMISSIONS.ORDERS_ASSIGN,
                ]}
              >
                <StaffSupportPage />
              </StaffProtectedRoute>
            }
          />
          <Route
            path="notifications"
            element={
              <StaffProtectedRoute
                requiredAnyPermissions={[
                  PERMISSIONS.STAFF_NOTIFICATIONS_VIEW_OWN,
                  PERMISSIONS.STAFF_PANEL_ACCESS,
                ]}
              >
                <StaffNotificationsPage />
              </StaffProtectedRoute>
            }
          />
          <Route
            path="activity"
            element={
              <StaffProtectedRoute requiredAnyPermissions={[PERMISSIONS.ACTIVITY_VIEW_OWN]}>
                <StaffActivityPage />
              </StaffProtectedRoute>
            }
          />
          <Route
            path="performance"
            element={
              <StaffProtectedRoute
                requiredAnyPermissions={[
                  PERMISSIONS.REPORTS_VIEW_OWN_PERFORMANCE,
                  PERMISSIONS.REPORTS_VIEW_TEAM_PERFORMANCE,
                ]}
              >
                <StaffPerformancePage />
              </StaffProtectedRoute>
            }
          />
          <Route path="profile" element={<StaffProfilePage />} />
          <Route path="*" element={<Navigate to="/staff" replace />} />
        </Route>
      </Routes>
    </StaffAuthProvider>
  );
}

export function App() {
  return (
    <ThemeProvider>
      <ToastProvider>
        <BrowserRouter>
          <Suspense
            fallback={
              <div className="min-h-screen bg-cream dark:bg-[#0B1220] flex items-center justify-center">
                <LoadingState message="Loading Freshora..." />
              </div>
            }
          >
            <Routes>
              {import.meta.env.DEV && (
                <Route path="/design-preview" element={<DesignPreviewPage />} />
              )}
              <Route path="/admin/*" element={<AdminTree />} />
              <Route path="/staff/*" element={<StaffTree />} />
              <Route path="/*" element={<CustomerTree />} />
            </Routes>
          </Suspense>
        </BrowserRouter>
      </ToastProvider>
    </ThemeProvider>
  );
}

export default App;