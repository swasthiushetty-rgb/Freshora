# DESIGN.md --- FreshBox-Inspired Premium E-commerce Design System

> **Reference:** Uploaded FreshBox restaurant e-commerce screenshot\
> **Reference dimensions:** 735 × 919 px\
> **Design direction:** Fresh, friendly, premium food-commerce
> experience\
> **Status:** Design specification only --- no website code or
> development instructions are included.

## 1. Reference analysis and design philosophy

### 1.1 Overall visual identity

The reference presents a fresh, friendly, premium restaurant-shopping
experience. Its visual language combines warm cream backgrounds, deep
navy typography, golden-yellow actions, realistic food photography,
rounded cards, compact navigation, category browsing, product lists, a
customizable-bowl promotion, signature dishes and a distinctive curved
footer.

It avoids the appearance of a crowded traditional restaurant menu.
Instead, it presents the menu as a modern online shopping experience.

### 1.2 Design philosophy

The website should communicate five qualities:

  Quality       Design interpretation
  ------------- -------------------------------------------------------
  Freshness     Bright food photography and light backgrounds
  Trust         Consistent layouts, readable text and clear pricing
  Premium       Carefully balanced spacing and polished details
  Simplicity    Easy navigation and understandable categories
  Convenience   Visible prices, quick shopping actions and clear CTAs

**Core principle:** Make products visually attractive while allowing
customers to find, understand and purchase them with minimal effort.

### 1.3 Preserve and improve

  Preserve from reference       Recommended improvement
  ----------------------------- ----------------------------------------------
  Cream background              Define consistent surface tokens
  Navy and yellow identity      Use semantic color tokens
  Large food hero               Define responsive image positioning
  Category thumbnails           Add clear active and focus states
  Two-column popular products   Improve tablet and mobile behavior
  Custom bowl banner            Give it a dedicated customization experience
  Signature dish cards          Standardize image ratios and card heights
  Curved navy footer            Improve footer navigation and mobile layout

The screenshot is inspiration, not a template to duplicate. The
resulting brand should have its own logo, product photography, copy,
category structure and recognizable visual details.

### 1.4 Evidence classification

  -----------------------------------------------------------------------
  Classification                      Details
  ----------------------------------- -----------------------------------
  **Directly visible**                Cream background, navy headings,
                                      yellow buttons, FreshBox branding,
                                      food imagery, horizontal
                                      navigation, category row, popular
                                      products, promotional bowl section,
                                      signature dishes and curved footer

  **Estimated**                       HEX values, font family, font
                                      sizes, card dimensions, spacing,
                                      radii, image ratios and shadow
                                      strength

  **Inferred / recommended**          Hover effects, category filtering
                                      behavior, responsive breakpoints,
                                      cart interactions, image zoom,
                                      keyboard behavior and animations
  -----------------------------------------------------------------------

The screenshot is static. It cannot establish actual hover behavior,
loading performance, source fonts, source component technology, exact
spacing tokens or mobile breakpoints. Recommendations below are design
decisions, not claims about the original website's implementation.

------------------------------------------------------------------------

## 2. Complete color system

### 2.1 Primary palette

The following HEX values are **visual estimates** based on the
screenshot. They are not extracted from the original website's source
code.

  Token           Estimated HEX   Usage
  --------------- --------------- ----------------------------------------
  Primary Navy    `#142D4B`       Main headings, footer, primary buttons
  Accent Yellow   `#F5B51B`       CTAs, highlights, active tabs
  Warm Cream      `#FFF9F0`       Main website background
  Soft Peach      `#FBE8DF`       Product cards and promotional surfaces
  Pure White      `#FFFFFF`       Product image surfaces
  Body Text       `#252B35`       Paragraphs and product details
  Muted Text      `#77736D`       Descriptions and secondary information
  Pale Yellow     `#FFF0C5`       Subtle highlights
  Border Beige    `#EDE4D6`       Borders and separators
  Leaf Green      `#57864D`       Freshness and food-related accents
  Success Green   `#27834E`       Successful cart actions
  Error Red       `#C94D43`       Errors and unavailable states

### 2.2 Color usage hierarchy

Suggested overall visual balance (approximate, not measured): 60% cream
and white surfaces, 25% food imagery, 10% navy typography and structural
elements, and 5% yellow/green accents.

Do not use yellow for every interactive element. Reserve it for
important actions, selected filters, prices and highlights.

### 2.3 Semantic color rules

-   Primary action: yellow surface with dark navy text.
-   Secondary action: navy surface with white text.
-   Main page: warm cream.
-   Product surface: white or very pale peach.
-   Main text: deep navy or charcoal.
-   Supporting text: muted charcoal with adequate contrast.
-   Success and error: use both color and an explanatory label or icon.
-   Focus: a clearly visible outline that contrasts with the component
    and background.

Avoid small white text on yellow. Do not communicate availability,
errors or selection through color alone.

------------------------------------------------------------------------

## 3. Typography system

### 3.1 Recommended typography

The screenshot uses a rounded, bold sans-serif appearance. The exact
font cannot be identified from the image.

  Role               Recommended font   Weight
  ------------------ ------------------ ----------
  Main headings      Nunito Sans        800
  Section headings   Nunito Sans        750--800
  Body text          Inter              400--500
  Product names      Inter              600--700
  Prices             Inter              700--800
  Buttons            Inter              600--700
  Navigation         Inter              500--600

A simpler alternative is Nunito Sans throughout for a consistent rounded
personality. Limit the system to two font families.

### 3.2 Recommended desktop type scale

These values are estimates/recommendations, not measured source values.

  Element                 Suggested size     Weight
  --------------------- ---------------- ----------
  Hero heading                 46--52 px        800
  Section heading              28--32 px        800
  Promotional heading          26--30 px        800
  Product name                 14--16 px   600--700
  Product description          12--14 px        400
  Product price                14--16 px   700--800
  Navigation                   13--15 px   500--600
  Button                       13--15 px   600--700
  Footer text                  11--13 px   400--600

### 3.3 Text hierarchy

The intended reading order is: brand identity; hero heading; hero
description; primary shopping action; category heading; product section
titles; product names and descriptions; prices; secondary promotional
content.

Use consistent line heights. Body copy should generally use 1.45--1.65
line-height; headings should use approximately 1.05--1.2. Avoid long
all-caps paragraphs and excessive font-weight variation.

------------------------------------------------------------------------

## 4. Spacing and layout system

### 4.1 Spacing tokens

Use an 8-point spacing system, with 4 px available for
micro-adjustments.

  Token        Value Purpose
  ---------- ------- ----------------------------
  space-1       4 px Small icon gaps
  space-2       8 px Tight internal spacing
  space-3      12 px Product card details
  space-4      16 px Standard component spacing
  space-5      20 px Medium spacing
  space-6      24 px Card padding
  space-8      32 px Section spacing
  space-10     40 px Large spacing
  space-12     48 px Section separation
  space-16     64 px Major section separation
  space-20     80 px Hero and footer spacing

### 4.2 Main content dimensions

Recommended targets, not screenshot measurements:

-   Maximum desktop content width: 1200 px.
-   Desktop horizontal padding: 40--56 px.
-   Tablet horizontal padding: 24--32 px.
-   Mobile horizontal padding: 16--20 px.
-   Desktop section separation: 48--72 px.
-   Product grid gap: 16--24 px.
-   Card internal padding: 12--20 px.

### 4.3 Alignment rules

-   Keep the navigation and main content aligned to a common container.
-   Align section headings to a consistent left edge.
-   Keep product names, descriptions and prices consistently positioned.
-   Use equal gaps between repeated cards.
-   Avoid unnecessary horizontal scrolling.
-   Maintain consistent vertical spacing between sections.
-   Use a predictable grid rather than manually positioning every
    product.

------------------------------------------------------------------------

## 5. Page structure and section layouts

The screenshot shows a single-page restaurant menu storefront. The
following structure documents the visible composition and recommends a
complete shopping experience around it.

### 5.1 Announcement bar (optional addition)

An announcement bar is not clearly visible in the reference. If needed,
place a slim strip above the main navigation for delivery information,
opening hours, a limited offer or a service message. Keep it short and
dismissible when appropriate. Do not let it compete with the hero.

### 5.2 Header and navigation

A horizontal header appears at the top of the screenshot. It contains
the FreshBox logo at left, navigation links around the center, search
and cart icons, and a yellow "Order Now" action at right.

Recommended structure: - Brand logo and wordmark. - Primary navigation:
Our Menu, Our Story, Nutrition, Blog, Contact. - Search control. - Cart
control with a visible item-count badge. - Primary order CTA.

Keep the header clean, compact and visually separated from the hero. A
sticky header on scroll is a recommendation, not a behavior proven by
the screenshot.

### 5.3 Hero section

The hero is the primary visual anchor. The screenshot uses a split
composition: large headline and supporting text on the left; a large,
realistic salad image on the right. The headline uses navy for the first
line and yellow for the second. A dark navy "Explore Menu" CTA sits
below.

Design specifications: - Desktop: two-column composition, approximately
40% text and 60% image. - Left: eyebrow or short headline if needed,
large two-line heading, concise supporting copy, primary CTA. - Right:
large appetizing hero image with natural cropping. - Use a soft cream
backdrop. - Keep the hero image visually dominant without obscuring
text. - Use a consistent maximum hero height and avoid excessive empty
space. - On mobile, stack the text before the image or use a compact
image-led layout; keep the CTA visible without requiring a long scroll.

### 5.4 Category navigation

A category row appears immediately after the hero. It includes a heading
and small circular/rounded food thumbnails with labels: Salads, Bowls,
Smoothies, Wraps, Soups and Fresh Juices.

Design specifications: - Use evenly spaced category items. - Use a
consistent thumbnail size and crop. - Labels should be short and
readable. - Make each category a clear interactive target. - Show
selected state using a yellow accent, underline or subtle background. -
On small screens, use a horizontally scrollable row with clear
affordance; do not shrink labels until they become unreadable. - Provide
a text-based accessible name even when an image is present.

### 5.5 Popular picks / featured products

The screenshot presents "Our Popular Picks" with a short supporting
line, category filter pills and a two-column list of products. Each
product row contains a food thumbnail, product name, brief description,
price and circular cart action.

Design specifications: - Desktop: two-column product list. - Each
product row: thumbnail, text block, price, cart action. - Keep price and
cart action aligned consistently. - Use concise product descriptions,
ideally one line on desktop and up to two on narrow screens. - Filter
pills should clearly distinguish selected and unselected states. - Keep
the product row compact but ensure touch targets are large enough. -
Provide loading, empty and error states for filtering. - On mobile,
convert to one column or a carefully sized card list.

### 5.6 Customizable product promotion

The screenshot includes a wide pale-peach promotional banner. It
combines a bowl image, the heading "Build Your Own Bowl," explanatory
text, starting price and a navy "Customize Now" CTA. Thin vertical
dividers structure the content.

Design specifications: - Treat this as a featured conversion section,
not an ordinary product card. - Desktop: image, message and action/price
areas arranged horizontally. - Use a soft peach background and subtle
rounded corners. - Keep the CTA visually prominent. - Mobile: stack
image, heading, description, price and action in a clear order. - If
customization is offered, show the available choices, price changes and
final selection clearly in the actual customization experience.

### 5.7 Signature dishes

The screenshot shows "Our Signature Dishes" followed by a large featured
dish image and a horizontal set of smaller product cards.

Design specifications: - Use one large featured visual with smaller
supporting cards. - Keep card image treatments consistent. - Product
name and price should be visible without hover. - Add a cart action with
a clear accessible label. - On mobile, use a vertical grid or horizontal
carousel with visible partial next-card affordance. - Do not make the
section dependent on hover to reveal essential information.

### 5.8 Footer

The footer uses a deep navy background with a curved, wave-like top edge
and a narrow yellow accent following the curve. It includes the brand,
navigation links, social icons and copyright information.

Design specifications: - Preserve the navy-and-yellow brand signature. -
Keep the curve decorative and avoid complex shapes that impair
responsiveness. - Include links to menu, story, nutrition, blog and
contact. - Add policy links as required: privacy, terms,
refund/cancellation and delivery information. - Social icons need
accessible names. - Maintain sufficient contrast and comfortable mobile
spacing. - The footer curve may simplify to a shallow wave or straight
edge on small screens if needed.

------------------------------------------------------------------------

## 6. Navigation and header behavior

### 6.1 Desktop

-   Logo at the left.
-   Main links in a single horizontal row.
-   Search and cart utilities grouped on the right.
-   Yellow order CTA at the far right.
-   Current section can use a thin yellow underline, matching the
    reference.
-   Avoid crowding; collapse navigation before links collide.

### 6.2 Interaction recommendations

-   Navigation links have a clear hover and keyboard-focus state.
-   Search opens a visible search field or search panel.
-   Cart opens a cart drawer or cart page; the chosen behavior must be
    consistent.
-   Cart badge reflects the actual cart quantity and is not decorative.
-   Order CTA takes the customer to the menu or ordering flow.
-   Sticky header may gain a subtle shadow after scrolling, but should
    not jump or obscure anchor targets.

### 6.3 Mobile navigation

-   Use a compact header with logo and cart visible.
-   Provide a clearly labeled menu button.
-   Open navigation in an accessible drawer or panel.
-   Keep the cart count visible.
-   Ensure the menu can be closed with an explicit control and Escape
    key.
-   Prevent background content from being keyboard-accessible while a
    modal drawer is open.
-   Avoid placing too many icons in a narrow header.

------------------------------------------------------------------------

## 7. Product cards and product display system

### 7.1 Product list row

The popular-picks section uses compact horizontal product rows rather
than large boxed cards.

Recommended anatomy: 1. Product thumbnail. 2. Product name. 3. Short
description. 4. Price. 5. Add-to-cart action.

Keep the row background transparent or subtly tinted. Use a small
separator or generous vertical spacing rather than heavy borders.

### 7.2 Product tile

The signature section uses soft peach rounded cards with food imagery,
product name, price and a yellow cart control.

Recommended card properties: - Consistent card height within a row. -
Consistent image region and crop. - Product title limited to two
lines. - Price clearly differentiated from descriptive text. - Cart
action aligned consistently. - Subtle hover elevation on pointer
devices. - No essential content hidden on hover.

### 7.3 Image ratios

Estimated/recommended ratios: - Hero food image: approximately 4:3 or
3:2, depending on composition. - Category thumbnails: 1:1. - Product
thumbnails: 1:1. - Product tile images: approximately 4:3 or 1:1. -
Featured promotional image: approximately 1:1. - Editorial/story
imagery: 4:3 or 16:9.

Use `object-fit: cover` for lifestyle photography and `contain` when the
complete plated product must remain visible. Keep focal points centered
or deliberately positioned. Do not stretch images.

### 7.4 Product information

Each product should communicate: - Clear name. - Short ingredient or
benefit description. - Price and currency. - Relevant dietary/allergen
labels where applicable. - Availability state. - Add-to-cart action. -
Optional customization indicator.

Do not invent nutrition, allergen or dietary claims. Such information
must come from verified product data.

------------------------------------------------------------------------

## 8. Buttons, badges, icons and UI components

### 8.1 Button hierarchy

**Primary button** - Estimated background: `#F5B51B`. - Text:
`#142D4B`. - Rounded pill shape. - Medium-to-bold text. - Used for
"Order Now", key category actions and important conversions.

**Secondary button** - Navy background with white text. - Rounded pill
shape. - Used for "Explore Menu" and "Customize Now" in the reference.

**Tertiary action** - Text or icon button. - Used for low-priority
actions such as view details or close. - Must still have visible hover
and focus states.

### 8.2 Button dimensions

Recommended: - Standard height: 42--48 px. - Compact control height:
36--40 px. - Mobile primary CTA: at least 44 px high. - Horizontal
padding: 18--24 px. - Pill radius: 999 px.

All interactive touch targets should meet at least 44 × 44 CSS px where
practical.

### 8.3 Badges

-   Cart count: small circular yellow badge with dark text.
-   Product labels: restrained pill badges for genuinely useful
    attributes.
-   Active filter: yellow fill with dark text.
-   Avoid decorative badges that compete with the product name or price.

### 8.4 Icons

Use a consistent outline icon family. Icons should have consistent
stroke weight, optical size and alignment. The screenshot visibly uses
search, cart and social icons, but does not establish which icon library
was used.

-   Search: provide accessible label "Search".
-   Cart: accessible label "Shopping cart".
-   Add action: accessible label including product name where possible.
-   Social links: accessible network names.
-   Decorative icons: hide from assistive technology when adjacent text
    already communicates their meaning.

------------------------------------------------------------------------

## 9. Backgrounds, gradients, shadows and depth

### 9.1 Background system

The reference relies primarily on a warm cream background rather than
dramatic gradients or dark sections.

Recommended surfaces: - Main page: warm cream. - Product tiles: pale
peach. - Product image backgrounds: white or natural food photography. -
Promotional banner: pale peach. - Footer: deep navy.

### 9.2 Gradients

No strong gradient is clearly visible. Avoid introducing large glossy
gradients that change the reference's warm, natural character. If a
gradient is used, keep it subtle, for example a barely perceptible
cream-to-peach transition in a promotional surface.

### 9.3 Shadows

The screenshot suggests soft separation around some food imagery and
cards, but exact shadow properties cannot be determined.

Recommended shadow behavior: - Default cards: very subtle shadow or no
shadow. - Hover cards: slightly increased elevation. - Floating
cart/drawer: stronger shadow for separation. - Avoid dark, hard-edged
shadows. - Do not use glow effects as a dominant visual feature.

### 9.4 Glassmorphism and blur

Glassmorphism is not a defining feature of the reference. Do not add
frosted-glass panels across the page. If a floating overlay is used,
prioritize readability, solid surface contrast and a restrained shadow.

### 9.5 Decorative elements

Small yellow decorative marks appear around section headings. They can
become a restrained brand motif. Use them consistently and sparingly;
they should never resemble unreadable text or interfere with heading
alignment.

------------------------------------------------------------------------

## 10. Animation and interaction specifications

The screenshot does not reveal actual motion. All behaviors in this
section are recommendations for a polished implementation.

### 10.1 Motion principles

-   Motion should communicate state or hierarchy.
-   Keep animations quick and subtle.
-   Do not delay shopping actions.
-   Respect reduced-motion preferences.
-   Avoid continuous decorative movement.
-   Avoid parallax that makes text or product controls difficult to use.

### 10.2 Suggested motion timings

  Interaction           Suggested duration Behavior
  ------------------- -------------------- -------------------------------------
  Button hover                 140--180 ms Color/elevation transition
  Product hover                180--240 ms Slight lift or image scale
  Filter selection             160--220 ms Background and indicator transition
  Cart confirmation            180--260 ms Badge update and concise feedback
  Drawer opening               220--280 ms Short slide and fade
  Scroll reveal                300--450 ms Subtle fade/translate
  Accordion                    180--240 ms Height and icon transition

These are proposed values, not measured from the reference.

### 10.3 Recommended micro-interactions

-   Button hover: slight darkening or elevation.
-   Product hover: subtle image zoom, approximately 1.02--1.04 scale.
-   Category selection: clear selected indicator.
-   Add to cart: immediate confirmation and updated cart count.
-   Search: clear focus state and useful empty state.
-   Filter: update visible products and announce result count to
    assistive technology.
-   Customize: show selected ingredients/options and price changes
    clearly.
-   Loading: use restrained skeletons that match final content geometry.

### 10.4 Motion accessibility

-   Honor `prefers-reduced-motion`.
-   Avoid flashing, bouncing or rapidly repeating effects.
-   Never use motion as the only way to communicate a state.
-   Keep focus stable when panels open and close.
-   Ensure animations do not block pointer or keyboard interaction.

------------------------------------------------------------------------

## 11. Responsive design rules and breakpoints

The screenshot is a portrait-format reference image, not proof of a
specific device breakpoint. The following breakpoints are recommended
starting points and should be tested with real content.

  Viewport       Suggested behavior
  -------------- --------------------
  Small mobile   320--479 px
  Large mobile   480--767 px
  Tablet         768--1023 px
  Desktop        1024--1439 px
  Wide desktop   1440 px and above

### 11.1 Desktop

-   Full horizontal navigation.
-   Split hero with text and image.
-   Category items in one row.
-   Popular products in two columns.
-   Promotional banner arranged horizontally.
-   Signature products in a featured layout.

### 11.2 Tablet

-   Reduce horizontal padding.
-   Keep the hero split if both columns remain readable; otherwise
    stack.
-   Allow category row to scroll horizontally.
-   Use two product columns only when each product retains enough room.
-   Reflow promotional banner when necessary.
-   Prevent footer links from becoming cramped.

### 11.3 Mobile

-   Stack hero content and image.
-   Use compact navigation or drawer.
-   Keep category row swipeable.
-   Use a single product column or mobile-friendly compact cards.
-   Stack promotional banner content.
-   Keep prices and add actions visible.
-   Avoid tiny product thumbnails and cramped cart controls.
-   Use a mobile-friendly footer.
-   Do not force desktop-sized headings onto narrow screens.

### 11.4 Responsive quality requirements

-   No horizontal page overflow.
-   No clipped product names or prices.
-   No overlapping hero text and imagery.
-   Touch targets remain usable.
-   Images preserve their focal points.
-   Navigation remains keyboard and screen-reader accessible.
-   Test at 320 px, 375 px, 768 px, 1024 px, 1280 px and 1440 px widths.

------------------------------------------------------------------------

## 12. Mobile-specific UI/UX behavior

Mobile shopping should be treated as a first-class experience, not
simply a compressed desktop page.

Recommended behavior: - Keep logo and cart access near the top. - Use a
menu drawer for secondary navigation. - Provide a visible search entry
point. - Make categories horizontally browsable. - Prioritize product
name, price and add action. - Use large enough food imagery to identify
products. - Keep product filters accessible without taking over the
viewport. - If using a bottom cart summary, ensure it does not cover
product actions or system navigation. - Use clear back navigation in
customization and checkout flows. - Keep form labels visible; do not
rely only on placeholders. - Avoid hover-only affordances.

------------------------------------------------------------------------

## 13. Image and asset guidelines

### 13.1 Photography direction

Food imagery is the most important visual asset in this design. The
reference uses bright, realistic photographs of colorful dishes, bowls,
salads, wraps, soups and drinks.

Recommended photography: - Natural-looking food styling. - Fresh
ingredients with visible texture. - Soft, bright lighting. - Realistic
shadows. - Clean plating. - Warm, appetizing color. - Consistent
photographic treatment across products. - Images that accurately
represent the item customers receive.

### 13.2 Image consistency

-   Use consistent crops within each component type.
-   Avoid mixing illustration, low-quality cutouts and professional
    photography in the same product grid.
-   Use high-resolution source assets and appropriately sized responsive
    variants.
-   Compress images without visible quality loss.
-   Use modern formats such as WebP or AVIF where supported.
-   Provide descriptive alternative text for meaningful images.
-   Use empty alternative text for purely decorative images.
-   Reserve stable image dimensions to avoid layout shift.
-   Lazy-load below-the-fold images; do not unnecessarily delay the hero
    image.

### 13.3 Hero image composition

The hero image should show a complete, recognizable meal. Leave visual
breathing room around the subject. Position the main food subject so it
does not collide with headline or CTA content at intermediate viewport
sizes.

### 13.4 Asset authenticity

Product imagery must accurately represent the actual product. Do not use
a visually attractive image that materially misrepresents portion size,
ingredients or presentation.

------------------------------------------------------------------------

## 14. Component design specifications

The following component inventory defines the intended visual system. It
is a design specification, not source code.

  -----------------------------------------------------------------------
  Component               Visual structure        Important states
  ----------------------- ----------------------- -----------------------
  Announcement bar        Slim optional strip     Default, dismissed

  Header                  Logo, links, search,    Default, sticky, mobile
                          cart, CTA               

  Navigation link         Text with restrained    Default, hover, active,
                          underline               focus

  Hero                    Heading, copy, CTA,     Responsive
                          food image              

  Category item           Thumbnail and label     Default, hover,
                                                  selected, focus

  Section heading         Bold title and optional Default
                          accent                  

  Filter pill             Rounded compact control Default, selected,
                                                  focus, disabled

  Product row             Thumbnail, details,     Default, loading,
                          price, cart action      unavailable

  Product card            Image, name, price,     Default, hover, focus
                          action                  

  Cart button             Circular or pill action Default, loading,
                                                  added, disabled

  Promotion banner        Image, copy, price, CTA Default, responsive

  Customization panel     Options, selections,    Default, selected,
                          price summary           validation error

  Search panel            Input and result list   Empty, loading,
                                                  results, no results

  Cart drawer             Items, quantities,      Open, empty, loading
                          subtotal, CTA           

  Footer                  Brand, links, social,   Desktop, mobile
                          legal                   
  -----------------------------------------------------------------------

### 14.1 Product availability states

Provide explicit states: - Available. - Temporarily unavailable. - Sold
out. - Customization required. - Loading.

Use text labels and appropriate control behavior. A disabled action
should explain why it is unavailable where possible.

### 14.2 Cart feedback

When a customer adds an item: - Confirm the selected item. - Update the
cart count. - Provide a visible success message. - Avoid duplicate
submissions while a request is pending. - Preserve the user's current
shopping context.

### 14.3 Empty and error states

Design these states before implementation: - No products in selected
category. - Search returned no results. - Empty cart. - Product
temporarily unavailable. - Network or loading error. - Invalid
customization. - Checkout validation error.

Use friendly, actionable messages rather than blank areas.

------------------------------------------------------------------------

## 15. Accessibility and usability guidelines

Target WCAG 2.2 AA as the accessibility baseline.

### 15.1 Visual accessibility

-   Maintain at least 4.5:1 contrast for normal text and 3:1 for large
    text, subject to WCAG definitions.
-   Ensure focus indicators are visible.
-   Do not communicate state by color alone.
-   Allow text resizing and browser zoom.
-   Keep text over imagery on a sufficiently opaque or solid background.
-   Avoid overly small secondary text.

### 15.2 Keyboard accessibility

-   All links, buttons, filters and cart actions must be keyboard
    operable.
-   Provide logical focus order.
-   Use visible focus states.
-   Support Escape to close drawers and dialogs.
-   Return focus to the control that opened a modal.
-   Do not create keyboard traps except within correctly implemented
    modal dialogs.

### 15.3 Screen reader accessibility

-   Use semantic headings in a logical order.
-   Use actual buttons for actions and links for navigation.
-   Label search and form fields.
-   Give icon-only controls accessible names.
-   Announce cart updates and filter result changes appropriately.
-   Provide meaningful alternative text for product images.
-   Identify required fields and validation errors clearly.

### 15.4 Usability

-   Make the product price easy to locate.
-   Keep important shopping actions visible.
-   Avoid unnecessary steps between browsing and cart.
-   Keep product descriptions concise but informative.
-   Make category and filter states obvious.
-   Provide clear feedback after every important action.
-   Ensure checkout totals and fees are understandable.

------------------------------------------------------------------------

## 16. Frontend implementation recommendations

This section records design-system and architecture expectations without
prescribing or generating website code.

### 16.1 Design token organization

Maintain one consistent source of truth for: - Brand colors. - Semantic
colors. - Typography families and scale. - Spacing. - Border radii. -
Shadows. - Content widths. - Breakpoints. - Motion durations. - Layering
and z-index conventions.

Avoid scattering one-off values across individual components.

### 16.2 Component architecture

Organize the visual experience around reusable design components: -
Global header and footer. - Hero. - Category navigation. - Product
collection. - Product card and product row. - Filter controls. -
Promotional banner. - Customization experience. - Search. - Cart summary
and drawer. - Feedback, loading and empty states.

Repeated components should look and behave consistently across pages.

### 16.3 Responsive implementation

-   Prefer fluid sizing and responsive grid behavior.
-   Use the defined breakpoints as starting points, not rigid
    assumptions.
-   Avoid fixed widths that overflow small screens.
-   Reserve image aspect ratios.
-   Test actual content lengths, not only placeholder text.
-   Validate navigation and drawers on touch and keyboard devices.

### 16.4 Performance and stability

-   Optimize hero and product image delivery.
-   Lazy-load images outside the initial viewport.
-   Prevent layout shifts.
-   Keep animation lightweight.
-   Avoid loading large animation assets for simple interactions.
-   Provide useful loading states.
-   Preserve usability when network responses are slow.

### 16.5 SEO and content structure

-   Use descriptive page titles and metadata.
-   Use semantic heading hierarchy.
-   Give products descriptive names and useful descriptions.
-   Provide meaningful internal navigation.
-   Ensure important product content is available to search engines.
-   Use appropriate structured data only when supported by accurate
    product/business information.
-   Do not sacrifice accessible text content for image-only text.

### 16.6 Design fidelity

The reference's character depends on the combination of food
photography, cream surfaces, navy typography, yellow highlights and
compact shopping interactions. Keep those elements coherent across the
storefront. Avoid introducing unrelated visual styles on individual
pages.

------------------------------------------------------------------------

## 17. Design quality checklist

### Brand and visual identity

-   [ ] Brand colors are consistent.
-   [ ] Typography is limited to a coherent font system.
-   [ ] Food photography has a consistent treatment.
-   [ ] The visual identity is inspired by, but not copied from, the
    reference.
-   [ ] Decorative accents are restrained.

### Layout

-   [ ] Header and sections share a consistent content width.
-   [ ] Hero text and image are balanced.
-   [ ] Category navigation is easy to scan.
-   [ ] Product rows and cards align consistently.
-   [ ] Promotional content has a clear visual hierarchy.
-   [ ] Footer works at all screen sizes.

### Product shopping

-   [ ] Product name and price are immediately visible.
-   [ ] Product image crop is consistent.
-   [ ] Add-to-cart action is obvious.
-   [ ] Filters show their selected state.
-   [ ] Unavailable products have a clear state.
-   [ ] Empty, loading and error states are designed.

### Interactions

-   [ ] Hover, focus, active and disabled states are defined.
-   [ ] Cart feedback is clear.
-   [ ] Search has useful empty and result states.
-   [ ] Drawers and dialogs have accessible behavior.
-   [ ] Reduced motion is respected.

### Responsive behavior

-   [ ] Mobile navigation is usable.
-   [ ] Category browsing works on touch screens.
-   [ ] Product cards remain readable.
-   [ ] No horizontal overflow occurs.
-   [ ] Hero content does not overlap.
-   [ ] Footer content does not become cramped.

### Accessibility and performance

-   [ ] Text contrast meets WCAG AA targets.
-   [ ] Keyboard navigation works.
-   [ ] Focus indicators are visible.
-   [ ] Images have appropriate alternative text.
-   [ ] Images are optimized.
-   [ ] Layout shifts are minimized.
-   [ ] The interface remains usable under slow network conditions.

------------------------------------------------------------------------

## 18. Implementation priorities

Priorities below are design and planning priorities, not a development
task list.

### Priority 1 --- Establish the visual foundation

Finalize the brand palette, typography, spacing, content width, button
styles, card surfaces, radii and image treatment. These choices should
be consistent before designing individual pages.

### Priority 2 --- Define the storefront's key composition

Finalize the header, hero, category row, popular-picks section,
customization promotion, signature dishes and footer. These are the
defining visual sections visible in the reference.

### Priority 3 --- Define product browsing and purchase states

Specify product rows, product cards, filters, prices, availability
labels, cart feedback, search and empty states. Shopping actions must be
understandable without relying on animation.

### Priority 4 --- Finalize responsive behavior

Document the desktop, tablet and mobile arrangements for every major
section. Validate real content and touch-target sizes.

### Priority 5 --- Specify interaction and accessibility behavior

Finalize hover, focus, selected, disabled, loading and error states.
Confirm keyboard, screen-reader and reduced-motion behavior.

### Priority 6 --- Visual quality review

Compare the finished visual design against this document. Check spacing
consistency, image quality, typography, contrast, responsive composition
and the overall freshness/premium character.

------------------------------------------------------------------------

## Final design direction

The recommended direction is a **Fresh, Modern, Premium Food-Commerce
Design System**.

Its defining characteristics are:

1.  Warm cream as the main canvas.
2.  Deep navy as the primary text and structural color.
3.  Golden yellow as the signature action color.
4.  Bright, authentic food photography as the primary visual
    storytelling device.
5.  Rounded product surfaces with restrained peach accents.
6.  A bold, friendly sans-serif typography system.
7.  Clear category browsing and compact product shopping layouts.
8.  A prominent customizable-product promotion.
9.  Subtle, purposeful interaction feedback.
10. A distinctive navy footer with a yellow wave accent.

The strongest parts of the uploaded reference are its food imagery, warm
palette, readable hierarchy, clear product pricing and approachable
shopping layout. Preserve those strengths while improving responsive
behavior, accessibility, consistency and shopping feedback.

**Design acceptance principle:** Every page should feel like part of the
same fresh, welcoming brand. Customers should recognize products
quickly, understand prices and options, and always know what action to
take next.

------------------------------------------------------------------------

## Reference and measurement note

This specification is based on the uploaded FreshBox screenshot only. No
original website URL, design file, source code, font files, color
tokens, interaction recording or responsive screenshots were provided.
Consequently, all exact source measurements and original interactive
behaviors remain unverified. Values marked estimated or recommended
should be reviewed against the actual brand, product catalog and
viewport requirements before being treated as final design tokens.
