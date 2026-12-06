# PROJECT_OVERVIEW.md

# Freshora --- E-commerce Website Project Overview

**Document status:** Initial project requirements and scope\
**Project name:** Freshora\
**Business type:** Single-brand healthy food e-commerce and local
delivery\
**Initial operating region:** Mangaluru, Dakshina Kannada, Karnataka,
India\
**Currency:** Indian Rupee (₹)\
**Primary platform:** Responsive website for mobile, tablet and desktop\
**Document purpose:** Record the business concept, confirmed
requirements, recommendations, assumptions and open decisions before
development planning.

------------------------------------------------------------------------

## 1. Executive Summary

Freshora is a single-brand online store for freshly prepared healthy
meals and beverages. The business will sell salads, bowls, wraps, soups,
smoothies and fresh juices through a responsive e-commerce website.

The initial service area is planned around a kitchen in Mangaluru,
Dakshina Kannada, Karnataka, with delivery intended within approximately
5 km of the kitchen. Hampankatta, Kadri, Bejai and Kankanady are
examples of potential delivery locations, subject to the kitchen's final
address and actual delivery feasibility.

Freshora will use a direct online selling model. Customers will discover
products, customize selected meals, place orders, pay online or choose
Cash on Delivery where enabled, and follow order progress. The business
team will manage products, categories, inventory, orders, delivery
operations, offers, homepage content, customers and reports through an
administrative interface.

The intended brand experience is fresh, premium, modern, clean and
visually attractive. The website will be mobile-first, fast-loading and
designed around clear product photography, straightforward navigation
and convenient ordering.

The preferred technical direction is React with Vite for the frontend,
Node.js with Express for backend services, and Supabase for the
application data platform. Razorpay is the preferred payment gateway,
but the final gateway and configuration remain subject to confirmation.

This document records the project idea and initial requirements. It is
not a technical implementation specification, coding prompt or guarantee
of regulatory compliance.

------------------------------------------------------------------------

## 2. Project Identity

  Item                        Requirement
  --------------------------- ----------------------------------------------
  Brand name                  Freshora
  Website type                E-commerce food ordering website
  Store model                 Single-brand store
  Business model              Direct online selling
  Business stage              Small business / startup
  Product focus               Freshly prepared healthy meals and juices
  Primary market              Karnataka, India
  Initial city                Mangaluru, Dakshina Kannada
  Currency                    Indian Rupee (₹)
  Website experience          Responsive, mobile-first
  Design direction            FreshBox-inspired, premium, modern and clean
  Preferred frontend          React + Vite
  Preferred backend           Node.js + Express
  Preferred data platform     Supabase
  Preferred payment gateway   Razorpay, pending final decision

### 2.1 Brand positioning

Freshora should be presented as a convenient destination for freshly
prepared, appealing and health-conscious food.

The brand should communicate freshness and quality, convenience for
everyday customers, clear product information, choice and customization,
reliable local delivery, and a premium but approachable food experience.

The business should avoid unsupported health, nutrition or medical
claims. Product descriptions and dietary information should be based on
verified ingredients and business-approved product data.

------------------------------------------------------------------------

## 3. Business Model

### 3.1 Confirmed business model

Freshora will operate as a **single-brand, direct-to-customer online
store**.

Customers order products directly from Freshora. Freshora manages its
own product catalog, pricing, order acceptance, preparation, inventory
and delivery arrangements.

The initial model is not a multi-vendor marketplace. Third-party seller
registration, seller storefronts, marketplace commissions and seller
settlements are outside the confirmed initial scope.

### 3.2 Selling approach

The store will offer ready-to-order food and beverage products,
customizable Build Your Own Bowl options, scheduled pre-orders, home
delivery within the approved service area, one-click reorder for
suitable previous orders, and offers and coupons managed by the
business.

### 3.3 Recommended operating flow

1.  Customer visits the Freshora website.
2.  Customer browses categories or searches for a product.
3.  Customer checks product details, price, dietary labels and
    availability.
4.  Customer adds products to the cart.
5.  Customer customizes eligible products, where applicable.
6.  Customer chooses an available delivery address and order time.
7.  Customer selects an available payment method.
8.  The system validates the order and payment status.
9.  Freshora accepts and prepares the order.
10. The order is handed over for delivery.
11. Customer receives order updates and can review the order status.
12. The order is completed and retained in order history.

The exact order states, acceptance rules, delivery process and timing
policy must be finalized with the operating team.

------------------------------------------------------------------------

## 4. Target Customers and Market

### 4.1 Target customers

**Confirmed:** General customers.

The initial website should be simple and accessible to a broad customer
base rather than designed exclusively for a narrow age group or
profession.

### 4.2 Operating region

  Location detail            Current requirement
  -------------------------- -----------------------------------------
  Country                    India
  State                      Karnataka
  District                   Dakshina Kannada
  Initial city               Mangaluru
  Kitchen location           Not finalized
  Intended delivery radius   Approximately 5 km from kitchen
  Example areas              Hampankatta, Kadri, Bejai and Kankanady
  Delivery type              Home delivery

The named areas are examples, not a guarantee that every address in each
area will be serviceable. Actual coverage must be calculated after the
kitchen address is confirmed.

### 4.3 Recommended serviceability approach

-   Define the kitchen's final address before publishing a delivery map.
-   Validate a customer's delivery address against the actual service
    area.
-   Prefer an approved delivery-zone or distance-based check over
    relying only on a city or PIN code name.
-   Display a clear message when an address is outside the service area.
-   Allow the business to pause orders or temporarily disable service in
    affected areas.
-   Keep delivery estimates and charges transparent before checkout.

**Open decision:** Whether the 5 km service area will be a strict
radius, a list of supported localities/PIN codes, or a practical
delivery zone based on road travel and delivery capacity.

------------------------------------------------------------------------

## 5. Product Catalog and Categories

Freshora will initially focus on six main categories.

### 5.1 Confirmed categories and subcategories

  Main category   Subcategories / product types
  --------------- -------------------------------
  Salads          Veg, Chicken, Protein
  Bowls           Rice, Millet, Build Your Own
  Wraps           Falafel, Paneer, Chicken
  Soups           Veg, Chicken
  Smoothies       Fruit, Yogurt, Protein
  Fresh Juices    Fruit, Vegetable, Mixed

### 5.2 Category descriptions

-   **Salads:** Freshly prepared salad options organized into
    vegetarian, chicken and protein-focused selections.
-   **Bowls:** Meal bowls organized around rice, millet and a
    customizable Build Your Own Bowl experience.
-   **Wraps:** Wrap options including falafel, paneer and chicken.
-   **Soups:** Vegetarian and chicken soup options.
-   **Smoothies:** Fruit, yogurt and protein smoothie options.
-   **Fresh Juices:** Fruit, vegetable and mixed juice options.

### 5.3 Recommended product information

Each product record should have a consistent set of business-managed
information:

-   Product name.
-   Main category and subcategory.
-   Product description.
-   Product image and optional gallery.
-   Price in ₹.
-   Current availability / sold-out status.
-   Veg or non-veg classification, where applicable.
-   Ingredient information.
-   Allergen information, based on verified ingredient data.
-   Portion or serving information, where applicable.
-   Preparation or customization information, where applicable.
-   Display status (published or hidden).
-   Optional featured, popular or promotional status.

Nutrition values should only be displayed if the business has reliable
and appropriately verified data.

### 5.4 Product availability

The business requires sold-out controls. Authorized staff should be able
to mark a product unavailable when ingredients or preparation capacity
are insufficient.

Recommended behavior: - Clearly identify sold-out products. - Prevent
unavailable products from being newly ordered. - Keep the product
visible if useful, with a sold-out label, rather than silently removing
it. - Revalidate availability when a customer checks out. - Avoid
accepting orders based on stale product availability. - Allow authorized
staff to restore availability.

Whether stock is tracked as exact quantities, ingredient-level inventory
or a simpler available/sold-out state remains to be decided.

------------------------------------------------------------------------

## 6. Design Direction and User Experience

### 6.1 Confirmed design preference

Freshora will use a design direction inspired by the uploaded FreshBox
reference: premium, modern, clean, fresh and visually attractive.

The reference is inspiration only. Freshora should have its own brand
identity, logo, product photography, wording and visual details.

### 6.2 Visual direction

The recommended visual system is: - Warm cream or off-white page
backgrounds. - Deep navy headings and primary structural elements. -
Golden-yellow accent for important actions. - Soft peach product and
promotional surfaces. - Bright, realistic food photography. - Rounded
product cards and pill-shaped buttons. - Bold, friendly sans-serif
typography. - Clear pricing and product information. - Subtle,
purposeful animations. - A distinctive, polished footer.

The exact design tokens should be finalized in the separate `DESIGN.md`
document.

### 6.3 Key homepage sections

Recommended homepage composition: 1. Header with Freshora logo,
navigation, search, cart and order action. 2. Hero section introducing
Freshora and its food offering. 3. Category navigation for the six main
product categories. 4. Popular or featured products. 5. Build Your Own
Bowl promotional section. 6. Signature dishes or bestsellers. 7.
Freshness, ingredient or brand-story content, where supported by genuine
business information. 8. Customer reviews or testimonials, when genuine
reviews are available. 9. Delivery/service-area information. 10. Footer
with contact, policy and FSSAI information as applicable.

### 6.4 Design and usability priorities

-   Mobile-first layouts.
-   Fast initial page loading.
-   Readable typography and sufficient contrast.
-   Clear category navigation.
-   Prominent product prices.
-   Easy-to-use cart and checkout.
-   Clear product customization and dietary labels.
-   Responsive layouts for desktop, tablet and mobile.
-   Accessible keyboard focus and touch targets.
-   Useful loading, empty, unavailable and error states.

------------------------------------------------------------------------

## 7. Customer Features

The following customer features were explicitly requested.

### 7.1 Customer registration and login

-   Customer account registration.
-   Customer login and logout.
-   Appropriate account/session handling.
-   Customer profile management.

The exact authentication method, such as email/password, phone OTP or a
combination, is not yet finalized.

### 7.2 Guest checkout

Customers should be able to place orders without first creating a
permanent account.

Recommended requirements: - Collect the minimum information needed to
process and deliver the order. - Clearly explain how guest order
tracking will work. - Offer account creation after an order without
making it a condition of checkout. - Protect guest order information
from unauthorized access.

### 7.3 Product browsing

-   Browse all published categories and products.
-   View product details.
-   View prices in ₹.
-   See product availability.
-   See applicable veg/non-veg and allergen labels.
-   Browse featured and popular products.

### 7.4 Search and filters

Search should help customers find products by relevant names and terms.

Recommended filters: - Main category and subcategory. - Veg / non-veg. -
Product availability. - Price range, if useful. - Relevant verified
dietary attributes.

Do not introduce health or nutrition filters unless product data can
reliably support them.

### 7.5 Wishlist

-   Add products to wishlist.
-   Remove products from wishlist.
-   View saved products.
-   Handle guest wishlist behavior consistently if guest browsing is
    supported.

Whether guest wishlists persist after login is an open product decision.

### 7.6 Cart

-   Add and remove products.
-   Update quantities.
-   Display item prices and line totals.
-   Display subtotal.
-   Display delivery charges and applicable taxes when calculated.
-   Display discounts and final payable total.
-   Revalidate product availability and pricing before order placement.

### 7.7 Checkout

-   Select or enter delivery address.
-   Confirm contact information.
-   Select available delivery time or schedule where supported.
-   Apply eligible coupon codes.
-   Choose an available payment method.
-   Review the complete order summary.
-   Confirm the order.
-   Display a clear confirmation and order reference.

The final checkout fields, delivery-slot rules and cancellation cutoff
must be agreed before implementation.

### 7.8 Order tracking

Customers should be able to see the current order status.

Recommended order lifecycle for discussion: - Order placed. - Payment
pending / payment confirmed, as applicable. - Order accepted. -
Preparing. - Ready for dispatch. - Out for delivery. - Delivered. -
Cancelled or refunded, where applicable.

These are recommended states, not yet an approved operational workflow.
The business must define which staff member or system event moves an
order between states.

### 7.9 Order history and one-click reorder

-   Display previous orders.
-   Show ordered products, quantities, prices and order status.
-   Allow customers to start a reorder from a previous order.
-   Recheck current price, product availability and customization
    options before adding previous items to a new cart.

One-click reorder should not silently submit or pay for a new order. The
customer should be able to review the updated cart before confirming.

### 7.10 Profile and saved addresses

-   View and update profile information.
-   Add, edit and delete saved delivery addresses.
-   Select a default address.
-   Validate address serviceability before checkout.

### 7.11 Coupons and offers

-   Enter a coupon code.
-   Validate eligibility and expiry.
-   Show the discount before order confirmation.
-   Prevent invalid, expired or ineligible coupons from being applied.
-   Allow administrators to configure offers and discount conditions.

### 7.12 Ratings and reviews

-   Customers can submit ratings and reviews for eligible
    orders/products.
-   Administrators can review and moderate feedback.
-   Display genuine reviews with suitable moderation controls.

The business should decide whether reviews are limited to verified
purchasers and whether photo reviews are needed.

### 7.13 Returns and refunds

Returns and refunds are requested customer features. Their exact policy
must reflect the nature of freshly prepared food and applicable consumer
requirements.

The business must define: - Eligible complaint and refund reasons. -
Whether replacement, refund or another resolution is offered. -
Reporting time limits. - Evidence required, if any. - Approval
authority. - Refund method and expected processing communication.

Do not promise ordinary physical returns for perishable prepared food
unless the business has explicitly approved such a policy.

### 7.14 Chat support

Provide a customer support entry point for order and product questions.

The implementation method remains open: website chat, WhatsApp handoff,
or another support channel. Support hours, response expectations and
escalation handling must be defined.

------------------------------------------------------------------------

## 8. Admin Dashboard Features

A comprehensive admin dashboard is required to manage Freshora's
day-to-day business.

### 8.1 Dashboard overview

Recommended dashboard information: - Orders received today. - Orders
awaiting acceptance or action. - Orders being prepared. - Orders out for
delivery. - Completed and cancelled orders. - Sales summary. - Payment
summary. - Low-stock alerts, if quantity-based inventory is
implemented. - Sold-out product count. - Active offers.

Dashboard figures should be based on clearly defined business metrics
and order/payment states.

### 8.2 Product management

-   Add products.
-   Edit product details.
-   Upload or change product images.
-   Set prices.
-   Assign categories and subcategories.
-   Manage ingredient and allergen information.
-   Set veg/non-veg labels.
-   Publish or hide products.
-   Mark products sold out or available.
-   Manage customization options for eligible products.

### 8.3 Category management

-   Add, edit and remove categories and subcategories.
-   Set display order.
-   Set category images.
-   Enable or disable categories.
-   Control which categories appear on the homepage.

### 8.4 Inventory management and low-stock alerts

Inventory management and low-stock alerts are confirmed requirements.
The exact inventory model is not yet decided.

Recommended approach for a fresh-food business: - Start by defining
which ingredients and finished products need tracking. - Support stock
updates by authorized staff. - Configure low-stock thresholds for
tracked items. - Provide alerts when thresholds are reached. - Support
sold-out controls. - Recheck availability when orders are accepted.

Ingredient-level inventory and automatic deduction based on recipes may
be useful, but they are additional complexity and should be treated as a
later enhancement unless the operating model requires them from launch.

### 8.5 Order management

-   View orders.
-   Search and filter orders.
-   View customer and delivery details.
-   Review ordered products and customization.
-   Confirm or reject orders according to business rules.
-   Update preparation and delivery statuses.
-   Handle cancellations and approved resolutions.
-   View payment status.
-   View order history.

### 8.6 Delivery management

-   View orders requiring delivery.
-   View delivery address and contact details.
-   Assign or record delivery responsibility.
-   Update dispatch and delivery statuses.
-   Identify addresses outside the service area.
-   Pause delivery when operations are unavailable.

Whether delivery assignment will be handled by Freshora staff or an
external delivery provider is undecided.

### 8.7 Customer management

-   View customer records.
-   View customer order history.
-   Manage appropriate customer support cases.
-   Handle account-related requests according to policy.
-   Apply appropriate access restrictions to personal information.

### 8.8 Payment management

-   View payment status.
-   Identify pending, successful and failed payments.
-   Reconcile orders against verified payment records.
-   Track refunds.
-   Review payment references and gateway responses where authorized.

Payment success must be determined using trusted server-side gateway
verification, not merely a browser redirect or client-side message.

### 8.9 Offers and discounts

-   Create and edit coupons.
-   Set validity periods.
-   Configure discount type and value.
-   Define eligibility conditions.
-   Set usage limits where required.
-   Enable or disable campaigns.

### 8.10 Banner and homepage content management

-   Manage homepage banners.
-   Select featured products.
-   Manage promotional content.
-   Control category display order.
-   Update approved homepage text and images.

Content should be previewed and checked before publication.

### 8.11 Customer feedback

-   View ratings and reviews.
-   Moderate inappropriate or invalid submissions.
-   Respond to customer feedback where supported.
-   Track unresolved customer complaints.

### 8.12 Sales and tax reports

Requested reporting includes sales reports and tax reports.

Recommended report dimensions: - Date range. - Order status. - Product
and category. - Gross sales. - Discounts. - Delivery charges. - Tax
amounts, where applicable. - Refunds and cancellations. - Payment
method. - Net collected amount.

Definitions for gross sales, net sales, tax, refund and payment
reconciliation must be consistent. Tax reports should be based on
finalized tax configuration and reviewed accounting requirements.

------------------------------------------------------------------------

## 9. Staff Management and Access Control

### 9.1 Confirmed requirement

Freshora requires administrator and staff accounts with role-based
permissions.

### 9.2 Recommended initial roles

  -----------------------------------------------------------------------
  Role                                Suggested responsibility
  ----------------------------------- -----------------------------------
  Super Admin / Owner                 Full business and system
                                      administration

  Store Manager                       Daily operations and order
                                      oversight

  Kitchen / Order Staff               View accepted orders and update
                                      preparation status

  Inventory Staff                     Update stock and sold-out status

  Delivery Staff                      Access assigned delivery
                                      information and update delivery
                                      status

  Customer Support                    Handle customer questions and
                                      eligible support cases
  -----------------------------------------------------------------------

These are recommendations. The final roles, number of staff accounts and
permission boundaries require confirmation.

### 9.3 Permission principles

-   Give each staff member only the access required for their work.
-   Restrict sensitive customer, payment and business settings.
-   Restrict role creation and permission changes to authorized
    administrators.
-   Record important administrative actions where practical.
-   Disable access promptly when a staff member leaves.
-   Do not share administrator accounts between staff.

------------------------------------------------------------------------

## 10. Payments

### 10.1 Confirmed payment preferences

Freshora intends to support: - UPI. - Credit cards. - Debit cards. - Net
banking. - Wallets. - Cash on Delivery (COD).

**Preferred payment gateway:** Razorpay, subject to final selection and
account onboarding.

Actual payment methods depend on gateway support, merchant account
activation, configuration and applicable terms.

### 10.2 Payment requirements

-   Clearly show available payment methods at checkout.
-   Create an order/payment record with an appropriate pending state.
-   Verify online payment status on the server using trusted gateway
    mechanisms.
-   Verify payment notifications/webhooks according to gateway
    requirements.
-   Prevent duplicate order fulfillment caused by repeated callbacks or
    refreshes.
-   Record payment references and status changes.
-   Handle failed, pending and cancelled payments clearly.
-   Support refunds through the approved operational process.
-   Keep secret gateway credentials out of browser-accessible code.

### 10.3 Cash on Delivery

COD is requested but should be configurable.

The business should decide: - Whether COD is available for all
serviceable addresses. - Whether there is a COD order limit. - Whether
COD orders require staff confirmation. - How cancelled or refused COD
deliveries are handled.

------------------------------------------------------------------------

## 11. Delivery and Order Operations

### 11.1 Confirmed delivery approach

-   Home delivery.
-   Initial intended coverage of approximately 5 km from the kitchen.
-   Initial market around Mangaluru.
-   WhatsApp order updates.
-   Ability to pause orders.
-   Scheduled pre-orders.

### 11.2 Scheduled pre-orders

Customers should be able to choose an available future ordering or
delivery/preparation slot, subject to business rules.

The business must define: - Available days and time windows. - Minimum
advance notice. - Maximum scheduling horizon. - Order cutoff times. -
Daily preparation capacity. - Whether customers can edit or cancel
scheduled orders. - What happens when the kitchen pauses orders or
reaches capacity.

### 11.3 Order pausing

Authorized staff should be able to pause new orders when the kitchen is
closed, overloaded or temporarily unavailable.

Recommended controls: - Pause all new orders. - Resume ordering. -
Optionally pause selected categories or products. - Display a clear
customer-facing message. - Preserve already accepted orders and their
operational status. - Define whether scheduled orders remain active
during a pause.

### 11.4 WhatsApp order updates

WhatsApp updates are a confirmed operational preference.

The delivery method is not yet selected. A compliant WhatsApp Business
integration or approved provider may be required.

Potential messages: - Order confirmation. - Order accepted. -
Preparation update. - Out for delivery. - Delivered. - Cancellation or
refund update.

The business should define customer consent, message templates, delivery
failure handling and whether replies are monitored. Do not assume that
ordinary personal WhatsApp messaging is an automated integration.

### 11.5 Delivery charges and estimates

Not yet specified.

Recommended decisions: - Flat delivery charge, distance-based charge or
free-delivery threshold. - Minimum order amount, if any. - Estimated
delivery time presentation. - Whether charges vary by locality or
time. - How serviceability and delivery capacity affect checkout.

All charges should be visible before the customer confirms payment.

------------------------------------------------------------------------

## 12. GST, Invoices and Business Compliance

### 12.1 Current status

**GST requirements are undecided.**

The project must not assume a GST registration status, tax rate, tax
treatment or invoice format.

### 12.2 Decisions required

Before tax calculation and invoice behavior are finalized, confirm: -
Whether Freshora is GST-registered. - Applicable business and product
tax treatment. - Whether prices are tax-inclusive or tax-exclusive. -
Required invoice fields and numbering approach. - How discounts affect
taxable values. - How refunds and cancellations affect tax records. -
Whether any accounting or filing integration is needed.

Obtain advice from a qualified Indian tax professional for the actual
business circumstances. The website's tax configuration should follow
confirmed requirements rather than hardcoded assumptions.

### 12.3 FSSAI and food-business information

The user requires FSSAI details to be included.

Recommended requirements: - Display the applicable FSSAI
registration/licence information where required. - Ensure displayed
information matches the business's actual approval and operating
details. - Maintain accurate product descriptions and ingredient
information. - Provide appropriate allergen information based on
verified ingredients and handling practices. - Avoid unsupported
nutrition, health or dietary claims.

The applicable FSSAI registration/licence category and legal obligations
must be confirmed for the actual food business before launch.

### 12.4 Website policies

The website should include appropriate versions of: - Privacy Policy. -
Terms and Conditions. - Cancellation, Returns and Refund Policy. -
Delivery Policy. - Contact and customer support information.

These policies must reflect the real business practices and applicable
Indian requirements. They should be reviewed before launch rather than
copied from another website.

------------------------------------------------------------------------

## 13. Technical Preferences and Quality Requirements

These are the user's preferred technologies and product-quality
requirements, not a completed technical architecture.

### 13.1 Preferred technology stack

  Layer               Preferred technology
  ------------------- --------------------------------
  Frontend            React
  Frontend tooling    Vite
  Backend             Node.js
  Backend framework   Express
  Data platform       Supabase
  Payment gateway     Razorpay, pending finalization

The exact division of responsibilities between Express and Supabase
remains to be designed. Authentication, database access, storage,
server-side operations and deployment arrangements must be finalized in
the technical architecture stage.

### 13.2 Responsive design

The website must support mobile phones, tablets and desktop computers.
The design and shopping journey should be mobile-first, with desktop
layouts adapted to the same visual system.

### 13.3 Performance

The website should: - Load quickly on common mobile connections. -
Optimize product and hero images. - Avoid unnecessary scripts and heavy
animations. - Minimize layout shifts. - Provide clear loading states. -
Keep browsing and checkout responsive.

Specific performance targets and testing tools remain to be decided.

### 13.4 SEO

Basic SEO is required.

Recommended initial scope: - Descriptive page titles and meta
descriptions. - Search-friendly product and category content. - Semantic
headings. - Descriptive image alternative text. - Shareable page
metadata. - Search-engine-accessible public product/category pages where
appropriate. - Local business information consistent with the real
business.

The exact SEO strategy, sitemap, structured data and local listing setup
can be finalized later.

### 13.5 Currency and localization

-   Display prices in Indian Rupees (₹).
-   Use Indian number and currency formatting consistently.
-   Use clear date and time presentation appropriate for the India
    operating region.
-   English is the initial assumed website language; additional language
    support is not yet confirmed.

### 13.6 Security

Confirmed requirements: - Server-side payment verification. - Role-based
access control.

Recommended additional requirements: - Validate important input on the
server. - Enforce authorization for every protected administrative
action. - Keep service-role and payment secrets server-side. - Use
secure session/token handling. - Apply rate limits to sensitive
endpoints. - Protect against common web application vulnerabilities. -
Validate uploaded file types and sizes. - Log important administrative
and payment events. - Restrict access to customer personal
information. - Back up important business data and define recovery
procedures. - Use secure transport for production traffic.

Security must be enforced by backend/database authorization, not just by
hiding buttons in the interface.

------------------------------------------------------------------------

## 14. Special Features

### 14.1 Build Your Own Bowl

**Confirmed special feature.**

Customers should be able to assemble a bowl from available choices.

The detailed selection structure is not yet supplied. A recommended
model for discussion is: - Base selection, such as rice or millet. -
Protein selection, if offered. - Vegetables and toppings. - Sauces or
dressings. - Optional extras. - Clear additional prices. - Final
customized item summary.

The business must define valid combinations, required selections,
ingredient availability, portion options, pricing and allergen display.
The customization interface should show the final price before adding
the bowl to the cart.

### 14.2 Scheduled pre-orders

**Confirmed special feature.**

Support advance ordering with available time slots and business-defined
cutoff/capacity rules.

### 14.3 Veg / non-veg and allergen labels

**Confirmed special feature.**

-   Display clear veg/non-veg labels based on verified product
    classification.
-   Display relevant allergen information based on ingredients and
    preparation practices.
-   Do not infer allergen safety from a product name.
-   Define cross-contact wording and operational responsibility with the
    food business.

### 14.4 One-click reorder

**Confirmed special feature.**

Customers can initiate a new cart from a previous order. The system
should revalidate current prices, availability and customization
choices. The customer must review and confirm the new order.

### 14.5 Additional operational controls

**Confirmed requirements:** - WhatsApp order updates. - Sold-out
controls. - Order pausing.

These should be treated as core operational requirements rather than
decorative website features.

------------------------------------------------------------------------

## 15. Recommended Initial Scope (MVP)

The initial release should focus on the smallest complete experience
that allows Freshora to operate online safely and reliably.

### 15.1 Recommended launch scope

**Customer storefront** - Responsive homepage. - Six product categories
and subcategories. - Product listing and product details. - Search and
essential filters. - Product availability and dietary labels. - Customer
registration/login. - Guest checkout. - Cart and checkout. - Saved
delivery addresses for registered users. - Online payment integration
and COD if approved. - Order confirmation and order status. - Order
history for registered users. - Basic support/contact channel.

**Core business operations** - Admin authentication. - Role-based staff
access. - Product and category management. - Sold-out controls. - Basic
inventory tracking and low-stock alerts, based on the selected inventory
model. - Order management and status updates. - Delivery status
management. - Order pausing. - Scheduled pre-order rules. - Basic
customer management. - Basic sales and payment reports. - Policy,
contact and FSSAI information pages.

**Important differentiators** - Build Your Own Bowl. - Veg/non-veg and
allergen labels. - WhatsApp order notifications, subject to integration
setup.

### 15.2 Features to consider after launch

The following features are requested or useful but can be phased
depending on time, budget and operational readiness: - Wishlist. -
Advanced coupons and campaign management. - Ratings and reviews. - Full
returns/refunds workflow. - Rich customer support chat. - Advanced sales
and tax reporting. - Homepage content management. - One-click reorder. -
Advanced inventory and ingredient-level deduction. - Detailed analytics
and customer segmentation.

This is a recommended phasing approach, not a removal of the user's
requested features. The final MVP boundary should be explicitly
approved.

------------------------------------------------------------------------

## 16. Assumptions and Recommendations

### 16.1 Confirmed by the user

-   Brand name: Freshora.
-   Single-brand store.
-   Freshly prepared healthy meals and juices.
-   Six main categories and the supplied subcategories.
-   General customers.
-   Karnataka, India.
-   Initial service area around Mangaluru.
-   Approximately 5 km intended delivery radius from the kitchen.
-   FreshBox-inspired premium, modern and clean design.
-   Direct online selling.
-   Small business/startup scale.
-   Requested customer and admin features listed in this document.
-   Admin and staff accounts with role-based permissions.
-   UPI, cards, net banking, wallets and COD as desired payment methods.
-   Razorpay as preferred gateway, not yet final.
-   Home delivery.
-   GST requirements undecided.
-   Build Your Own Bowl, scheduled pre-orders, dietary/allergen labels
    and one-click reorder.
-   React + Vite, Node.js + Express and Supabase as technical
    preferences.
-   Mobile-first, fast loading, ₹ pricing and basic SEO.
-   Server-side payment verification and role-based access.
-   WhatsApp order updates, sold-out controls and order pausing.
-   Privacy, terms, refund and delivery policies, plus FSSAI details.
-   Responsive website for desktop, tablet and mobile.

### 16.2 Recommendations

1.  Confirm the kitchen address before finalizing the delivery boundary.
2.  Make delivery serviceability an explicit checkout validation.
3.  Keep product availability and order acceptance under authorized
    operational control.
4.  Define a small, clear order lifecycle before building tracking.
5.  Treat Build Your Own Bowl as a configurable product with transparent
    price calculation.
6.  Use verified ingredient and allergen data.
7.  Make guest checkout straightforward while keeping guest order access
    secure.
8.  Revalidate price, availability, coupon eligibility and customization
    at checkout.
9.  Use server-verified payment status and idempotent payment/order
    processing.
10. Start inventory with a practical model that the kitchen can maintain
    consistently.
11. Define staff roles by actual job responsibilities and
    least-privilege access.
12. Use genuine customer reviews and approved product photography.
13. Keep policy and compliance content consistent with real business
    operations.
14. Design for mobile ordering first, then adapt the same design system
    to larger screens.
15. Phase advanced features only after agreeing on the launch scope.

### 16.3 Assumptions that must not be treated as confirmed

-   The kitchen is not yet located at a confirmed address.
-   A 5 km radius does not automatically guarantee delivery to every
    nearby locality.
-   The final product list, recipes, prices and portion sizes have not
    been supplied.
-   GST registration and product tax treatment are unknown.
-   Razorpay onboarding and supported payment methods are not confirmed.
-   Delivery charges, minimum order value and delivery estimates are
    unknown.
-   Staff roles are not finalized.
-   The exact authentication method is unknown.
-   The final inventory model is unknown.
-   WhatsApp integration provider and customer consent workflow are
    unknown.
-   The customer support chat implementation is unknown.
-   The exact return, cancellation and refund rules are unknown.
-   The exact FSSAI licence/registration details are unknown.
-   The final language(s) and localization requirements are unknown.
-   Hosting, domain, deployment and backup arrangements are not yet
    selected.

------------------------------------------------------------------------

## 17. Open Decisions and Information Required

  -----------------------------------------------------------------------------------
                    No. Open decision         Why it matters   Suggested next action
  --------------------- --------------------- ---------------- ----------------------
                      1 Final kitchen address Defines          Confirm full business
                                              serviceability   address
                                              and delivery     
                                              operations       

                      2 Delivery-zone model   Determines how   Choose radius, PIN
                                              addresses are    codes or mapped
                                              accepted         delivery zones

                      3 Delivery fee          Affects checkout Define flat,
                                              total            distance-based or
                                                               threshold-based fee

                      4 Minimum order value   Affects order    Confirm whether a
                                              acceptance       minimum is required

                      5 Delivery time         Sets customer    Define operational
                        estimates             expectations     time windows

                      6 Operating days and    Controls order   Confirm business
                        hours                 availability     schedule

                      7 Product catalog and   Required for     Finalize recipes,
                        prices                launch           names, sizes, prices
                                                               and images

                      8 Build Your Own Bowl   Required for     Define choices,
                        rules                 correct          required options and
                                              customization    add-on prices
                                              and pricing      

                      9 Ingredient inventory  Determines stock Choose
                                              accuracy         finished-product or
                                                               ingredient-level
                                                               tracking

                     10 Authentication method Affects          Choose email, phone
                                              registration and OTP or both
                                              account recovery 

                     11 Razorpay setup        Required for     Confirm merchant
                                              online payments  onboarding and gateway
                                                               configuration

                     12 COD rules             Affects payment  Define eligibility and
                                              and delivery     order confirmation
                                              workflow         

                     13 GST status and tax    Required for     Confirm with qualified
                        treatment             correct tax      tax professional
                                              calculation and  
                                              invoices         

                     14 Invoice requirements  Determines       Confirm required
                                              invoice content  fields and process
                                              and numbering    

                     15 FSSAI details         Required for     Confirm applicable
                                              accurate         registration/licence
                                              business         details
                                              information      

                     16 Staff roles           Defines admin    Approve role list and
                                              permissions      access matrix

                     17 Delivery assignment   Determines       Decide own staff or
                                              operational      external delivery
                                              workflow         provider

                     18 WhatsApp provider     Needed for       Select an approved
                                              automated order  Business API/provider
                                              updates          approach

                     19 Customer support      Defines support  Choose chat, WhatsApp
                        channel               experience       or other channel

                     20 Cancellation/refund   Needed for       Define
                        rules                 customer         food-order-specific
                                              policies and     policy
                                              admin workflow   

                     21 Reviews policy        Controls review  Decide
                                              authenticity     verified-purchase and
                                                               moderation rules

                     22 Website language      Affects content  Confirm English only
                                              and UI           or additional
                                                               languages

                     23 Domain and hosting    Needed for       Select domain and
                                              launch planning  hosting after
                                                               architecture review

                     24 MVP feature boundary  Controls initial Approve launch versus
                                              project size     later-phase features
  -----------------------------------------------------------------------------------

------------------------------------------------------------------------

## 18. Initial Success Criteria

### Customer experience

-   Customers can browse all approved products and categories.
-   Product prices and availability are clear.
-   Customers can build a valid cart.
-   Guest and registered checkout behave as specified.
-   Customers cannot place orders for unsupported delivery addresses.
-   Customers can select an allowed delivery/pre-order option.
-   Payment status is correctly verified.
-   Customers receive clear order confirmation and status information.
-   The website works across mobile, tablet and desktop.

### Admin and operations

-   Authorized staff can sign in and access only permitted features.
-   Administrators can manage products and categories.
-   Staff can update sold-out and availability states.
-   Orders can be reviewed and processed through the agreed lifecycle.
-   Order pausing works without corrupting accepted orders.
-   Inventory alerts work according to the chosen inventory model.
-   Payment and order records can be reconciled.
-   Basic business reports are understandable and accurate.

### Trust, security and compliance

-   Payment verification is performed server-side.
-   Administrative permissions are enforced beyond the user interface.
-   Customer information is protected.
-   Privacy, terms, delivery and refund policies are published and
    accurate.
-   GST and invoice behavior matches the confirmed business
    requirements.
-   Applicable FSSAI details are displayed accurately.
-   Product ingredient and allergen information is verified.

### Quality

-   The interface follows the approved Freshora design system.
-   Important pages load efficiently.
-   Images do not cause major layout shifts.
-   Forms and shopping actions provide clear feedback.
-   Keyboard navigation and readable contrast are supported.
-   No critical checkout, payment or order-management issues remain.

------------------------------------------------------------------------

## 19. Project Scope Summary

  -----------------------------------------------------------------------
  Area                                Initial requirement
  ----------------------------------- -----------------------------------
  Brand                               Freshora

  Business                            Single-brand healthy food store

  Selling model                       Direct online selling

  Products                            Freshly prepared meals and
                                      beverages

  Main categories                     Salads, Bowls, Wraps, Soups,
                                      Smoothies, Fresh Juices

  Market                              Mangaluru, Karnataka, India

  Delivery                            Home delivery, approximately 5 km
                                      intended coverage

  Website design                      Premium, modern, clean,
                                      FreshBox-inspired

  Customer experience                 Browse, search, cart, checkout,
                                      payments, tracking and account
                                      features

  Special features                    Build Your Own Bowl, scheduled
                                      pre-orders, dietary/allergen
                                      labels, one-click reorder

  Admin                               Products, categories, inventory,
                                      orders, delivery, customers,
                                      payments, promotions, content and
                                      reports

  Staff                               Role-based accounts and permissions

  Payments                            UPI, cards, net banking, wallets
                                      and COD desired

  Preferred gateway                   Razorpay, pending finalization

  Tax                                 GST requirements undecided

  Technical preference                React + Vite, Node.js + Express,
                                      Supabase

  Quality                             Mobile-first, fast, secure and
                                      SEO-friendly

  Compliance                          Policies and applicable FSSAI
                                      information
  -----------------------------------------------------------------------

------------------------------------------------------------------------

## 20. Conclusion

Freshora is planned as a premium, mobile-first healthy food e-commerce
website serving a local customer base in Mangaluru. Its core offering
consists of freshly prepared salads, bowls, wraps, soups, smoothies and
fresh juices.

The website's central experience will combine appealing food
presentation with convenient product discovery, customization, scheduled
pre-orders, secure checkout and reliable order updates. The
administrative experience will support product, inventory, order,
delivery, customer, payment, promotion and reporting operations, with
role-based staff access.

The FreshBox-inspired visual direction provides a clear starting point
for the brand experience. The preferred technology stack is React +
Vite, Node.js + Express and Supabase, with Razorpay as the preferred but
unconfirmed payment gateway.

Before development planning begins, the most important outstanding
decisions are the kitchen address and delivery zones, product catalog
and pricing, customization rules, delivery charges and schedule, payment
setup, GST/invoice requirements, FSSAI details, staff permissions and
final launch scope.

**Project principle:** Freshora should make healthy food ordering feel
fresh, simple, trustworthy and convenient---from discovering a meal to
receiving it at the customer's door.

------------------------------------------------------------------------

## Document Notes

-   This document is based on the requirements supplied by the project
    owner.
-   Confirmed requirements, recommendations, assumptions and undecided
    items are deliberately separated.
-   Recommendations are not automatically approved business decisions.
-   Regulatory, tax, food-safety and payment obligations must be
    confirmed against the actual business and applicable requirements.
-   This document is a project overview and requirements baseline. It
    does not contain website code, a master development prompt, detailed
    database schema, API contracts or a finalized technical
    architecture.
