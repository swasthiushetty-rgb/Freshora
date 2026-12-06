# FILE_MAP.md

> Updated whenever files or directories are created, moved, renamed, or removed.

---

```text
FRESHORA/
├── .ai/                                             # Project memory & handoff docs (13 files)
├── docs/
│   ├── ADMIN_USER_GUIDE.md                          # Admin Panel operations guide (/admin/login)
│   └── SUPABASE_MANUAL_SETUP.md                     # Phase 1 & Phase 2 SQL execution & bootstrap guide
├── public/
│   └── freshora-logo.png                            # Unmodified brand logo from ref/
├── ref/                                             # Authoritative reference docs & logo
│   ├── DESIGN.md
│   ├── Freshora_ Eat Fresh, Live Healthy.png
│   └── PROJECT_OVERVIEW.md
├── src/
│   ├── App.jsx                                      # Lazy-split Customer (/), Admin (/admin/*) & Staff (/staff/*) routes
│   ├── main.jsx                                     # React root mount
│   ├── styles/index.css                             # Tailwind base + Cream/Navy/Reduced-Motion rules
│   ├── routes/
│   │   ├── ProtectedRoute.jsx                       # Admin RBAC route guard (/admin/login)
│   │   ├── StaffProtectedRoute.jsx                  # Staff RBAC route guard (/staff/login)
│   │   └── CustomerProtectedRoute.jsx               # Customer Auth route guard (/login)
│   ├── services/
│   │   └── catalogService.js                        # Public storefront config, banners, categories, products, offers, reviews
│   ├── lib/
│   │   ├── activityLog.js                           # Admin activity_logs helper
│   │   ├── __tests__/
│   │   │   ├── formattersAndValidators.test.js      # Phase 1 money/validation/RBAC tests
│   │   │   ├── pricingHelpers.test.js               # Phase 2 & 4 promo/BYOB/free-option/combo tests
│   │   │   └── staffPermissions.test.js             # Phase 3 staff permission & workspace boundary tests
│   │   ├── formatting/formatters.js                 # Paise <-> INR, IST dates, slugify
│   │   ├── permissions/permissions.js               # Admin & Staff RBAC permission constants & helpers
│   │   ├── pricing/
│   │   │   ├── pricingHelpers.js                    # Promo window, free option delta, combo & availability helpers
│   │   │   └── storefrontState.js                   # Client-safe Recently Viewed localStorage helper
│   │   ├── seo/useDocumentMeta.js                   # Dynamic document title, meta description & JSON-LD
│   │   ├── supabase/client.js                       # Singleton Supabase client (publishable/anon key)
│   │   └── validation/validators.js                 # Pricing, coupon, image & order state validators
│   ├── components/
│   │   ├── customer/
│   │   │   ├── CustomerLayout.jsx                   # Storefront header, search bar, mobile drawer, curved navy footer
│   │   │   ├── CustomerSkeletons.jsx                # Loading skeletons
│   │   │   ├── OptionGroupSelector.jsx              # Food options / BYOB selector w/ free allowance & option images
│   │   │   ├── ProductCard.jsx                      # Product tile/row, DietaryBadge, PriceDisplay, AllergenNotice, QuickView/Compare actions
│   │   │   └── StorefrontWidgets.jsx                # QuickViewModal, ComboCard, NutritionSummary, CompareModal & CompareTrayBar
│   │   ├── forms/                                   # FormFields.jsx, ImageUploader.jsx
│   │   ├── layout/AdminShell.jsx                    # Admin sidebar, drawer & topbar (/admin/*)
│   │   ├── staff/StaffShell.jsx                     # Staff sidebar, drawer & topbar (/staff/*)
│   │   ├── tables/DataTable.jsx                     # Admin/Staff responsive data table
│   │   └── ui/                                      # Primitives.jsx, ToastContext.jsx
│   └── features/
│       ├── (Admin Phase 1 modules under /admin/*)   # auth, dashboard, products, categories, banners, suppliers, inventory, orders, customers, coupons, delivery, finance, staff-management, notifications, activity-logs, settings
│       ├── (Staff Phase 3 modules under /staff/*)   # staff-auth, staff-dashboard, staff-orders, kitchen-operations, staff-inventory, staff-deliveries, staff-support, staff-notifications, staff-activity, staff-performance, staff-profile
│       ├── cart/                                    # CartContext.jsx (guest + auth merge + RPC revalidation), CartPage.jsx
│       ├── catalog/MenuPage.jsx                     # /menu, /category/:slug, /search with filters & pagination
│       ├── checkout/                                # CheckoutPage.jsx, OrderConfirmationPage.jsx
│       ├── customer-auth/                           # CustomerAuthContext.jsx, CustomerAuthPages.jsx, AccountPages.jsx
│       ├── customer-orders/CustomerOrdersPages.jsx  # OrderHistoryPage, OrderDetailTrackingPage, GuestTrackOrderPage, Reorder & Reviews
│       ├── home/HomePage.jsx                        # Storefront homepage (/)
│       ├── offers/OffersPage.jsx                    # Public active coupons (/offers)
│       ├── policies/PolicyPage.jsx                  # Placeholder policy pages & ContactPage
│       ├── product-detail/ProductDetailPage.jsx     # /product/:slug gallery, BYOB options, verified nutrition, reviews
│       └── wishlist/                                # WishlistContext.jsx, WishlistPage.jsx
├── .env                                             # Local public Supabase env vars (gitignored)
├── .env.example                                     # Safe env variable template
├── .gitignore
├── database_setup.sql                               # Phase 1 consolidated Supabase setup script
├── phase2_customer_migration.sql                    # Phase 2 additive customer tables, RLS & RPC migration
├── phase3_staff_migration.sql                       # Phase 3 additive staff RBAC, overrides, support, delivery & RPC migration
├── phase4_ecommerce_expansion_migration.sql         # Phase 4 additive combos, product_relations, allergen verification & banners migration
├── eslint.config.js
├── index.html
├── package.json
├── package-lock.json
├── postcss.config.js
├── tailwind.config.js
└── vite.config.js
```
