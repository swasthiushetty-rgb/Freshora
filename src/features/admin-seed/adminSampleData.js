// Centralized realistic sample data for Freshora Admin SaaS preview.
// Live Supabase data always takes priority whenever records exist.

export const ADMIN_DASHBOARD_SAMPLE = {
  summary: {
    total_sales_paise: 14892000,
    paid_revenue_paise: 12465000,
    total_orders: 486,
    pending_orders: 14,
    total_customers: 312,
    low_stock_count: 4,
    growth: {
      sales: '+18.4%',
      orders: '+12.1%',
      customers: '+24.0%',
      revenue: '+16.8%',
      low_stock: '-2 items',
      pending: '4 urgent',
    },
  },
  salesSeries: [
    { label: 'Mon', salesRupees: 16400, orders: 52 },
    { label: 'Tue', salesRupees: 19200, orders: 61 },
    { label: 'Wed', salesRupees: 17850, orders: 57 },
    { label: 'Thu', salesRupees: 23400, orders: 74 },
    { label: 'Fri', salesRupees: 26900, orders: 86 },
    { label: 'Sat', salesRupees: 29800, orders: 96 },
    { label: 'Sun', salesRupees: 25370, orders: 80 },
  ],
  categoryShares: [
    { name: 'Bowls', count: 168, color: '#F97316' },
    { name: 'Salads', count: 124, color: '#10B981' },
    { name: 'Wraps', count: 78, color: '#E11D48' },
    { name: 'Smoothies', count: 64, color: '#F59E0B' },
    { name: 'Fresh Juices', count: 52, color: '#3B82F6' },
  ],
  weeklyRevenue: [
    { label: 'W1', amount: 28400 },
    { label: 'W2', amount: 34200 },
    { label: 'W3', amount: 39600 },
    { label: 'W4', amount: 46720 },
  ],
  topProducts: [
    {
      id: 'sample-p1',
      name: 'Avocado Quinoa Harvest Bowl',
      category: 'Bowls',
      sold: 142,
      revenuePaise: 4245800,
      image: '/images/hero-fresh-bowls.jpg',
    },
    {
      id: 'sample-p2',
      name: 'Cold-Pressed Kale Glow Juice',
      category: 'Fresh Juices',
      sold: 118,
      revenuePaise: 1758200,
      image: '/images/kitchen-craft-juices.jpg',
    },
    {
      id: 'sample-p3',
      name: 'Build Your Own Millet Bowl',
      category: 'Bowls',
      sold: 96,
      revenuePaise: 3158400,
      image: '/images/byob-harvest-spread.jpg',
    },
    {
      id: 'sample-p4',
      name: 'Sourdough Herb Crunch Wrap',
      category: 'Wraps',
      sold: 84,
      revenuePaise: 1923600,
      image: '/images/kitchen-craft-juices.jpg',
    },
  ],
  recentOrders: [
    {
      id: 'ord-s1',
      order_number: 'FRS-20261205-A91C',
      customer_name: 'Asha Shetty',
      status: 'preparing',
      payment_status: 'paid',
      total_paise: 64800,
      created_at: new Date(Date.now() - 12 * 60 * 1000).toISOString(),
    },
    {
      id: 'ord-s2',
      order_number: 'FRS-20261205-B40E',
      customer_name: 'Rohan Kamath',
      status: 'pending',
      payment_status: 'unpaid',
      total_paise: 42900,
      created_at: new Date(Date.now() - 28 * 60 * 1000).toISOString(),
    },
    {
      id: 'ord-s3',
      order_number: 'FRS-20261205-C18F',
      customer_name: 'Neha Pai',
      status: 'out_for_delivery',
      payment_status: 'paid',
      total_paise: 89500,
      created_at: new Date(Date.now() - 55 * 60 * 1000).toISOString(),
    },
    {
      id: 'ord-s4',
      order_number: 'FRS-20261205-D72A',
      customer_name: 'Vikram Alva',
      status: 'delivered',
      payment_status: 'paid',
      total_paise: 51200,
      created_at: new Date(Date.now() - 110 * 60 * 1000).toISOString(),
    },
    {
      id: 'ord-s5',
      order_number: 'FRS-20261205-E04B',
      customer_name: 'Meera Rao',
      status: 'accepted',
      payment_status: 'cod_pending',
      total_paise: 34900,
      created_at: new Date(Date.now() - 145 * 60 * 1000).toISOString(),
    },
  ],
  lowStockItems: [
    { id: 'inv-s1', name: 'Hass Avocado (Ripe)', quantity: 4, low_stock_threshold: 10, units_of_measure: { code: 'kg' } },
    { id: 'inv-s2', name: 'Organic Baby Spinach', quantity: 2.5, low_stock_threshold: 6, units_of_measure: { code: 'kg' } },
    { id: 'inv-s3', name: 'Tricolor Quinoa', quantity: 5, low_stock_threshold: 12, units_of_measure: { code: 'kg' } },
    { id: 'inv-s4', name: 'Cold-Press Glass Bottles (300ml)', quantity: 18, low_stock_threshold: 50, units_of_measure: { code: 'pcs' } },
  ],
  recentLogs: [
    {
      id: 'log-s1',
      actor_email_snapshot: 'owner@freshora.in',
      action: 'update_product',
      entity_type: 'product',
      created_at: new Date(Date.now() - 18 * 60 * 1000).toISOString(),
    },
    {
      id: 'log-s2',
      actor_email_snapshot: 'kitchen@freshora.in',
      action: 'staff_order_transition',
      entity_type: 'orders',
      created_at: new Date(Date.now() - 42 * 60 * 1000).toISOString(),
    },
    {
      id: 'log-s3',
      actor_email_snapshot: 'inventory@freshora.in',
      action: 'adjust_inventory_stock',
      entity_type: 'inventory_items',
      created_at: new Date(Date.now() - 75 * 60 * 1000).toISOString(),
    },
    {
      id: 'log-s4',
      actor_email_snapshot: 'owner@freshora.in',
      action: 'create_coupon',
      entity_type: 'coupon',
      created_at: new Date(Date.now() - 190 * 60 * 1000).toISOString(),
    },
  ],
};

function makePurchaseHistory(supplierName, baseAmount) {
  return Array.from({ length: 8 }).map((_, idx) => ({
    po_number: `PO-${supplierName.slice(0, 3).toUpperCase()}-240${8 - idx}`,
    date: new Date(Date.now() - (idx * 6 + 2) * 86400000).toISOString(),
    items: idx % 2 === 0 ? 'Weekly Kitchen Replenishment' : 'Bulk Pantry & Prep Restock',
    amount_paise: baseAmount + idx * 145000,
    status: idx === 0 ? 'pending' : 'received',
  }));
}

export const SAMPLE_SUPPLIERS = [
  { id: 'sup-1', name: 'Fresh Farms Pvt Ltd', contact_person: 'Raghavendra Hegde', phone: '+91 98450 11223', email: 'orders@freshfarms.in', address: 'APMC Yard, Baikampady, Mangaluru', supplier_type: 'produce', products_supplied: 'Hydroponic Greens, Broccoli, Cherry Tomatoes, Avocados', rating: 4.9, payment_terms: 'Net 15', is_active: true, last_order_date: '2026-12-03', total_spend_paise: 18450000, purchase_history: makePurchaseHistory('FreshFarms', 1850000) },
  { id: 'sup-2', name: 'Daily Dairy Co', contact_person: 'Sunita Nayak', phone: '+91 98451 22334', email: 'supply@dailydairy.co.in', address: 'Kulshekar Dairy Road, Mangaluru', supplier_type: 'dairy', products_supplied: 'A2 Milk, Fresh Paneer, Greek Yogurt, Cultured Butter', rating: 4.8, payment_terms: 'Net 15', is_active: true, last_order_date: '2026-12-04', total_spend_paise: 14200000, purchase_history: makePurchaseHistory('DailyDairy', 1520000) },
  { id: 'sup-3', name: 'Spice Route Traders', contact_person: 'Arvind Shenoy', phone: '+91 98452 33445', email: 'trade@spiceroute.in', address: 'Bunder Market, Mangaluru', supplier_type: 'spices', products_supplied: 'Tellicherry Pepper, Turmeric, Sumac, Oregano, Chili Flakes', rating: 4.7, payment_terms: 'Net 30', is_active: true, last_order_date: '2026-11-28', total_spend_paise: 6850000, purchase_history: makePurchaseHistory('SpiceRoute', 720000) },
  { id: 'sup-4', name: 'Golden Grain Mills', contact_person: 'Prakash Bhat', phone: '+91 98453 44556', email: 'sales@goldengrain.in', address: 'Industrial Estate, Yeyyadi, Mangaluru', supplier_type: 'grains', products_supplied: 'Tricolor Quinoa, Foxtail Millet, Sourdough Flour, Rolled Oats', rating: 4.9, payment_terms: 'Net 30', is_active: true, last_order_date: '2026-12-01', total_spend_paise: 11240000, purchase_history: makePurchaseHistory('GoldenGrain', 1240000) },
  { id: 'sup-5', name: 'Ocean Catch Seafoods', contact_person: 'stanley Dsouza', phone: '+91 98454 55667', email: 'dock@oceancatch.in', address: 'Mangaladevi Dock Road, Mangaluru', supplier_type: 'seafood', products_supplied: 'Wild Caught Salmon, Prawns, Seer Fish Fillets', rating: 4.6, payment_terms: 'Net 15', is_active: true, last_order_date: '2026-12-02', total_spend_paise: 9650000, purchase_history: makePurchaseHistory('OceanCatch', 1100000) },
  { id: 'sup-6', name: 'Prime Poultry', contact_person: 'Imran Khan', phone: '+91 98455 66778', email: 'dispatch@primepoultry.in', address: 'Derebail Main Road, Mangaluru', supplier_type: 'poultry', products_supplied: 'Antibiotic-Free Chicken Breast, Farm Eggs', rating: 4.8, payment_terms: 'Net 15', is_active: true, last_order_date: '2026-12-04', total_spend_paise: 12900000, purchase_history: makePurchaseHistory('PrimePoultry', 1420000) },
  { id: 'sup-7', name: 'Sweet Treat Bakers', contact_person: 'Clara Fernandes', phone: '+91 98456 77889', email: 'bakehouse@sweettreat.in', address: 'Balmatta Road, Mangaluru', supplier_type: 'bakery', products_supplied: 'Multigrain Sourdough, Tortilla Wraps, Brioche Buns', rating: 4.7, payment_terms: 'Net 15', is_active: true, last_order_date: '2026-12-03', total_spend_paise: 7840000, purchase_history: makePurchaseHistory('SweetTreat', 840000) },
  { id: 'sup-8', name: 'Aqua Pure Beverages', contact_person: 'Deepak Alva', phone: '+91 98457 88990', email: 'hello@aquapure.co.in', address: 'Kadri Kambla, Mangaluru', supplier_type: 'beverages', products_supplied: 'Spring Water, Sparkling Infusions, Coconut Water Base', rating: 4.5, payment_terms: 'Net 30', is_active: true, last_order_date: '2026-11-29', total_spend_paise: 5400000, purchase_history: makePurchaseHistory('AquaPure', 610000) },
  { id: 'sup-9', name: 'Green Pack Packaging', contact_person: 'Nidhi Kulkarni', phone: '+91 98458 99001', email: 'eco@greenpack.in', address: 'Padil Industrial Area, Mangaluru', supplier_type: 'packaging', products_supplied: 'Bagasse Bowl Lids, Kraft Carry Bags, Glass Juice Bottles', rating: 4.9, payment_terms: 'Net 30', is_active: true, last_order_date: '2026-12-01', total_spend_paise: 8920000, purchase_history: makePurchaseHistory('GreenPack', 950000) },
  { id: 'sup-10', name: 'Royal Oils and Condiments', contact_person: 'Harish Shetty', phone: '+91 98459 00112', email: 'orders@royaloils.in', address: 'Bejai Church Road, Mangaluru', supplier_type: 'condiments', products_supplied: 'Extra Virgin Olive Oil, Cold-Pressed Sesame Oil, Balsamic', rating: 4.4, payment_terms: 'Net 30', is_active: false, last_order_date: '2026-10-18', total_spend_paise: 4320000, purchase_history: makePurchaseHistory('RoyalOils', 490000) },
];

export const SAMPLE_OPTION_GROUPS = [
  {
    id: 'og-1',
    name: 'Size',
    code: 'size',
    description: 'Choose your portion size',
    selection_type: 'single',
    is_required: true,
    min_selections: 1,
    max_selections: 1,
    free_selections_count: 0,
    is_active: true,
    used_by: ['Avocado Quinoa Harvest Bowl', 'Mediterranean Chickpea Salad', 'Build Your Own Millet Bowl'],
    product_options: [
      { id: 'opt-s1', name: 'Small', price_delta_paise: 0, is_default: true, is_active: true, is_sold_out: false, dietary_type: 'veg', display_order: 1 },
      { id: 'opt-s2', name: 'Medium', price_delta_paise: 3000, is_default: false, is_active: true, is_sold_out: false, dietary_type: 'veg', display_order: 2 },
      { id: 'opt-s3', name: 'Large', price_delta_paise: 6000, is_default: false, is_active: true, is_sold_out: false, dietary_type: 'veg', display_order: 3 },
    ],
  },
  {
    id: 'og-2',
    name: 'Spice Level',
    code: 'spice-level',
    description: 'Customize heat intensity',
    selection_type: 'single',
    is_required: true,
    min_selections: 1,
    max_selections: 1,
    free_selections_count: 0,
    is_active: true,
    used_by: ['Peri-Peri Grilled Chicken Bowl', 'Sourdough Herb Crunch Wrap'],
    product_options: [
      { id: 'opt-sp1', name: 'Mild', price_delta_paise: 0, is_default: true, is_active: true, is_sold_out: false, dietary_type: 'veg', display_order: 1 },
      { id: 'opt-sp2', name: 'Medium', price_delta_paise: 0, is_default: false, is_active: true, is_sold_out: false, dietary_type: 'veg', display_order: 2 },
      { id: 'opt-sp3', name: 'Hot', price_delta_paise: 0, is_default: false, is_active: true, is_sold_out: false, dietary_type: 'veg', display_order: 3 },
      { id: 'opt-sp4', name: 'Extra Hot', price_delta_paise: 0, is_default: false, is_active: true, is_sold_out: false, dietary_type: 'veg', display_order: 4 },
    ],
  },
  {
    id: 'og-3',
    name: 'Add-ons',
    code: 'add-ons',
    description: 'Optional extra sides & boosters',
    selection_type: 'multiple',
    is_required: false,
    min_selections: 0,
    max_selections: 3,
    free_selections_count: 0,
    is_active: true,
    used_by: ['Build Your Own Millet Bowl', 'Sourdough Herb Crunch Wrap'],
    product_options: [
      { id: 'opt-ad1', name: 'Extra Cheese', price_delta_paise: 3000, is_default: false, is_active: true, is_sold_out: false, dietary_type: 'veg', display_order: 1 },
      { id: 'opt-ad2', name: 'Extra Sauce', price_delta_paise: 1500, is_default: false, is_active: true, is_sold_out: false, dietary_type: 'veg', display_order: 2 },
      { id: 'opt-ad3', name: 'Baked Sweet Potato Fries', price_delta_paise: 6000, is_default: false, is_active: true, is_sold_out: false, dietary_type: 'vegan', display_order: 3 },
    ],
  },
  {
    id: 'og-4',
    name: 'Toppings',
    code: 'toppings',
    description: 'Pick up to 4 crisp toppings',
    selection_type: 'multiple',
    is_required: false,
    min_selections: 0,
    max_selections: 4,
    free_selections_count: 2,
    is_active: true,
    used_by: ['Build Your Own Millet Bowl', 'Mediterranean Chickpea Salad'],
    product_options: [
      { id: 'opt-tp1', name: 'Onion', price_delta_paise: 1000, is_default: true, is_active: true, is_sold_out: false, dietary_type: 'vegan', display_order: 1 },
      { id: 'opt-tp2', name: 'Jalapeno', price_delta_paise: 1500, is_default: false, is_active: true, is_sold_out: false, dietary_type: 'vegan', display_order: 2 },
      { id: 'opt-tp3', name: 'Olives', price_delta_paise: 2000, is_default: false, is_active: true, is_sold_out: false, dietary_type: 'vegan', display_order: 3 },
      { id: 'opt-tp4', name: 'Mushroom', price_delta_paise: 2500, is_default: false, is_active: true, is_sold_out: false, dietary_type: 'vegan', display_order: 4 },
    ],
  },
  {
    id: 'og-5',
    name: 'Crust Type',
    code: 'crust-type',
    description: 'Select flatbread or crust style',
    selection_type: 'single',
    is_required: true,
    min_selections: 1,
    max_selections: 1,
    free_selections_count: 0,
    is_active: true,
    used_by: ['Artisanal Millet Flatbread'],
    product_options: [
      { id: 'opt-cr1', name: 'Thin', price_delta_paise: 0, is_default: true, is_active: true, is_sold_out: false, dietary_type: 'veg', display_order: 1 },
      { id: 'opt-cr2', name: 'Cheese Burst', price_delta_paise: 4500, is_default: false, is_active: true, is_sold_out: false, dietary_type: 'veg', display_order: 2 },
      { id: 'opt-cr3', name: 'Pan', price_delta_paise: 2000, is_default: false, is_active: true, is_sold_out: false, dietary_type: 'veg', display_order: 3 },
    ],
  },
  {
    id: 'og-6',
    name: 'Drinks',
    code: 'drinks',
    description: 'Pair a refreshing beverage',
    selection_type: 'single',
    is_required: false,
    min_selections: 0,
    max_selections: 1,
    free_selections_count: 0,
    is_active: true,
    used_by: ['Office Lunch Box Combo', 'Healthy Lunch Bundle'],
    product_options: [
      { id: 'opt-dr1', name: 'Cola', price_delta_paise: 4000, is_default: false, is_active: true, is_sold_out: false, dietary_type: 'vegan', display_order: 1 },
      { id: 'opt-dr2', name: 'Lemonade', price_delta_paise: 5500, is_default: true, is_active: true, is_sold_out: false, dietary_type: 'vegan', display_order: 2 },
      { id: 'opt-dr3', name: 'Cold Coffee', price_delta_paise: 7500, is_default: false, is_active: true, is_sold_out: false, dietary_type: 'veg', display_order: 3 },
    ],
  },
  {
    id: 'og-7',
    name: 'Bread Type',
    code: 'bread-type',
    description: 'Choose freshly baked bread',
    selection_type: 'single',
    is_required: true,
    min_selections: 1,
    max_selections: 1,
    free_selections_count: 0,
    is_active: true,
    used_by: ['Roasted Veggie Sourdough Sandwich'],
    product_options: [
      { id: 'opt-br1', name: 'White', price_delta_paise: 0, is_default: false, is_active: true, is_sold_out: false, dietary_type: 'veg', display_order: 1 },
      { id: 'opt-br2', name: 'Brown', price_delta_paise: 1000, is_default: true, is_active: true, is_sold_out: false, dietary_type: 'vegan', display_order: 2 },
      { id: 'opt-br3', name: 'Multigrain', price_delta_paise: 2000, is_default: false, is_active: true, is_sold_out: false, dietary_type: 'vegan', display_order: 3 },
    ],
  },
  {
    id: 'og-8',
    name: 'Dips',
    code: 'dips',
    description: 'House-crafted dipping sauces',
    selection_type: 'multiple',
    is_required: false,
    min_selections: 0,
    max_selections: 2,
    free_selections_count: 1,
    is_active: true,
    used_by: ['Sourdough Herb Crunch Wrap', 'Crispy Falafel Platter'],
    product_options: [
      { id: 'opt-dp1', name: 'Mayo', price_delta_paise: 1500, is_default: false, is_active: true, is_sold_out: false, dietary_type: 'egg', display_order: 1 },
      { id: 'opt-dp2', name: 'Mint', price_delta_paise: 1500, is_default: true, is_active: true, is_sold_out: false, dietary_type: 'vegan', display_order: 2 },
      { id: 'opt-dp3', name: 'Peri Peri', price_delta_paise: 2000, is_default: false, is_active: true, is_sold_out: false, dietary_type: 'vegan', display_order: 3 },
      { id: 'opt-dp4', name: 'BBQ', price_delta_paise: 2000, is_default: false, is_active: true, is_sold_out: false, dietary_type: 'vegan', display_order: 4 },
    ],
  },
];

export const SAMPLE_BANNERS = [
  { id: 'ban-1', title: 'Eat Fresh. Live Healthy.', subtitle: 'Wholesome grain bowls & cold-pressed juices prepared daily in Mangaluru.', image_url: '/images/hero-fresh-bowls.jpg', cta_label: 'Explore Menu', cta_link: '/menu', placement: 'home_hero', display_order: 1, is_active: true, starts_at: '2026-12-01T00:00:00Z', ends_at: '2027-01-31T23:59:59Z' },
  { id: 'ban-2', title: 'Build Your Own Harvest Bowl', subtitle: 'Pick your grain base, lean protein, crisp toppings & house dressing.', image_url: '/images/byob-harvest-spread.jpg', cta_label: 'Start Building', cta_link: '/menu', placement: 'home_promo', display_order: 2, is_active: true, starts_at: '2026-12-01T00:00:00Z', ends_at: null },
  { id: 'ban-3', title: 'Cold-Pressed Morning Trio', subtitle: 'Kale Glow, Citrus Boost & Berry Restore bottled every morning.', image_url: '/images/kitchen-craft-juices.jpg', cta_label: 'Shop Juices', cta_link: '/category/fresh-juices', placement: 'home_promo', display_order: 3, is_active: true, starts_at: null, ends_at: null },
  { id: 'ban-4', title: 'Free Delivery Over ₹499 in Mangaluru', subtitle: 'Applies automatically on eligible local orders.', image_url: '/images/fresh-kitchen-bg.jpg', cta_label: 'View Offers', cta_link: '/offers', placement: 'announcement', display_order: 4, is_active: true, starts_at: null, ends_at: null },
  { id: 'ban-5', title: 'Corporate Lunch Subscriptions', subtitle: 'Curated office lunch boxes with scheduled delivery slots.', image_url: '/images/hero-fresh-bowls.jpg', cta_label: 'Contact Us', cta_link: '/contact', placement: 'home_promo', display_order: 5, is_active: false, starts_at: null, ends_at: null },
];

export const SAMPLE_COUPONS = [
  { id: 'cp-1', code: 'FRESH20', description: '20% off on your first healthy bowl order', discount_type: 'percentage', discount_value: 20, max_discount_paise: 15000, min_order_paise: 29900, usage_limit_total: 500, used_count: 142, usage_limit_per_customer: 1, applies_to_all: true, is_active: true, ends_at: '2026-12-31T23:59:59Z' },
  { id: 'cp-2', code: 'BOWL100', description: 'Flat ₹100 off on orders above ₹599', discount_type: 'fixed_paise', discount_value: 10000, max_discount_paise: null, min_order_paise: 59900, usage_limit_total: 300, used_count: 89, usage_limit_per_customer: 2, applies_to_all: true, is_active: true, ends_at: '2026-12-31T23:59:59Z' },
  { id: 'cp-3', code: 'FREEDEL', description: 'Zero delivery fee on orders above ₹249', discount_type: 'fixed_paise', discount_value: 4000, max_discount_paise: 4000, min_order_paise: 24900, usage_limit_total: 1000, used_count: 310, usage_limit_per_customer: 5, applies_to_all: true, is_active: true, ends_at: '2027-01-15T23:59:59Z' },
  { id: 'cp-4', code: 'GREEN15', description: '15% off all Fresh Salads & Juices', discount_type: 'percentage', discount_value: 15, max_discount_paise: 12000, min_order_paise: 19900, usage_limit_total: 400, used_count: 67, usage_limit_per_customer: 3, applies_to_all: false, is_active: true, ends_at: '2026-12-25T23:59:59Z' },
  { id: 'cp-5', code: 'WELCOME50', description: 'Flat ₹50 off for newly registered customers', discount_type: 'fixed_paise', discount_value: 5000, max_discount_paise: null, min_order_paise: 19900, usage_limit_total: 800, used_count: 254, usage_limit_per_customer: 1, applies_to_all: true, is_active: true, ends_at: '2027-03-31T23:59:59Z' },
  { id: 'cp-6', code: 'LUNCH75', description: 'Flat ₹75 off weekday lunch orders (12–3 PM)', discount_type: 'fixed_paise', discount_value: 7500, max_discount_paise: null, min_order_paise: 39900, usage_limit_total: 250, used_count: 44, usage_limit_per_customer: 2, applies_to_all: true, is_active: true, ends_at: '2026-12-30T23:59:59Z' },
  { id: 'cp-7', code: 'COMBO25', description: '25% off Meal Combos & Value Bundles', discount_type: 'percentage', discount_value: 25, max_discount_paise: 20000, min_order_paise: 49900, usage_limit_total: 150, used_count: 38, usage_limit_per_customer: 1, applies_to_all: true, is_active: true, ends_at: '2026-12-28T23:59:59Z' },
  { id: 'cp-8', code: 'MANGALURU10', description: '10% local launch appreciation discount', discount_type: 'percentage', discount_value: 10, max_discount_paise: 10000, min_order_paise: 14900, usage_limit_total: null, used_count: 512, usage_limit_per_customer: 5, applies_to_all: true, is_active: true, ends_at: null },
  { id: 'cp-9', code: 'JUICE30', description: 'Flat ₹30 off cold-pressed juices', discount_type: 'fixed_paise', discount_value: 3000, max_discount_paise: null, min_order_paise: 15000, usage_limit_total: 200, used_count: 19, usage_limit_per_customer: 2, applies_to_all: false, is_active: true, ends_at: '2026-12-20T23:59:59Z' },
  { id: 'cp-10', code: 'SUMMER15', description: 'Seasonal smoothie promo (archived)', discount_type: 'percentage', discount_value: 15, max_discount_paise: 10000, min_order_paise: 25000, usage_limit_total: 100, used_count: 100, usage_limit_per_customer: 1, applies_to_all: true, is_active: false, ends_at: '2026-11-01T23:59:59Z' },
];

export const SAMPLE_INVENTORY = Array.from({ length: 20 }).map((_, i) => {
  const names = [
    ['Hass Avocado (Ripe)', 'INV-AVO-01', 4, 10, 'kg'],
    ['Organic Baby Spinach', 'INV-SPN-02', 2.5, 6, 'kg'],
    ['Tricolor Quinoa', 'INV-QNO-03', 5, 12, 'kg'],
    ['Cold-Press Glass Bottles (300ml)', 'INV-BTL-04', 18, 50, 'pcs'],
    ['Grilled Chicken Breast', 'INV-CHK-05', 14, 8, 'kg'],
    ['Fresh Paneer Cubes', 'INV-PNR-06', 11, 5, 'kg'],
    ['Cherry Tomatoes', 'INV-TOM-07', 9, 4, 'kg'],
    ['Foxtail Millet', 'INV-MLT-08', 22, 10, 'kg'],
    ['Sourdough Tortilla Wraps', 'INV-WRP-09', 85, 30, 'pcs'],
    ['Extra Virgin Olive Oil', 'INV-OIL-10', 12, 4, 'L'],
    ['Roasted Chickpeas', 'INV-CHP-11', 16, 5, 'kg'],
    ['Pumpkin & Sunflower Seeds', 'INV-SED-12', 7, 3, 'kg'],
    ['Pomegranate Pearls', 'INV-POM-13', 0, 5, 'kg'],
    ['Sweet Potato', 'INV-SWP-14', 28, 10, 'kg'],
    ['Greek Yogurt', 'INV-YOG-15', 15, 6, 'kg'],
    ['Valencia Oranges', 'INV-ORG-16', 32, 12, 'kg'],
    ['Fresh Mint & Coriander', 'INV-HRB-17', 6, 3, 'kg'],
    ['Bagasse Bowl Containers', 'INV-BAG-18', 240, 80, 'pcs'],
    ['Tahini Paste', 'INV-TAH-19', 4.5, 2, 'kg'],
    ['Wild Salmon Fillets', 'INV-SLM-20', 0, 4, 'kg'],
  ][i];
  return {
    id: `inv-item-${i + 1}`,
    name: names[0],
    sku: names[1],
    quantity: names[2],
    low_stock_threshold: names[3],
    units_of_measure: { code: names[4] },
    is_active: true,
    updated_at: new Date(Date.now() - i * 3600000).toISOString(),
  };
});

export const SAMPLE_DELIVERY = {
  zones: [
    { id: 'dz-1', name: 'Kadri & Bejai', zone_type: 'locality', delivery_fee_paise: 3000, min_order_paise: 19900, free_delivery_above_paise: 49900, estimated_minutes_text: '25–35 mins', is_active: true },
    { id: 'dz-2', name: 'Hampankatta & Balmatta', zone_type: 'locality', delivery_fee_paise: 3500, min_order_paise: 19900, free_delivery_above_paise: 49900, estimated_minutes_text: '30–40 mins', is_active: true },
    { id: 'dz-3', name: 'Kankanady & Valencia', zone_type: 'locality', delivery_fee_paise: 4000, min_order_paise: 24900, free_delivery_above_paise: 59900, estimated_minutes_text: '35–45 mins', is_active: true },
    { id: 'dz-4', name: 'Derebail & Urwa', zone_type: 'locality', delivery_fee_paise: 4500, min_order_paise: 29900, free_delivery_above_paise: 69900, estimated_minutes_text: '40–50 mins', is_active: true },
  ],
  drivers: [
    { id: 'drv-1', name: 'Karthik Poojary', phone: '+91 98801 11220', vehicle: 'EV Scooter • KA-19-E-4421', status: 'active', active_drops: 2 },
    { id: 'drv-2', name: 'Suresh Salian', phone: '+91 98801 22331', vehicle: 'Bike • KA-19-H-8892', status: 'on_delivery', active_drops: 1 },
    { id: 'drv-3', name: 'Rakesh Naik', phone: '+91 98801 33442', vehicle: 'EV Scooter • KA-19-E-7710', status: 'offline', active_drops: 0 },
  ],
  slots: [
    { id: 'sl-1', label: 'Breakfast Fresh (8:00 – 10:00 AM)', start_time: '08:00', end_time: '10:00', cutoff_minutes_before: 60, max_capacity: 25, is_active: true },
    { id: 'sl-2', label: 'Lunch Express (12:00 – 2:00 PM)', start_time: '12:00', end_time: '14:00', cutoff_minutes_before: 45, max_capacity: 50, is_active: true },
    { id: 'sl-3', label: 'Evening Wellness (5:00 – 7:30 PM)', start_time: '17:00', end_time: '19:30', cutoff_minutes_before: 60, max_capacity: 35, is_active: true },
  ],
};

export const SAMPLE_NOTIFICATIONS = Array.from({ length: 15 }).map((_, i) => {
  const types = ['order', 'stock', 'system', 'promotion'];
  const type = types[i % types.length];
  const titles = {
    order: `New order #FRS-20261205-${100 + i} received`,
    stock: `Low stock warning: ${SAMPLE_INVENTORY[i % 4].name}`,
    system: `Daily kitchen prep checklist synced`,
    promotion: `Coupon FRESH20 crossed ${120 + i} redemptions`,
  };
  return {
    id: `notif-s-${i + 1}`,
    type,
    title: titles[type],
    body: `Automated operational alert #${i + 1} for Freshora Mangaluru store.`,
    is_read: i >= 5,
    created_at: new Date(Date.now() - i * 42 * 60000).toISOString(),
  };
});

export const SAMPLE_ACTIVITY_LOGS = Array.from({ length: 30 }).map((_, i) => {
  const actions = ['update_product', 'create_coupon', 'adjust_inventory_stock', 'transition_order_status', 'update_settings', 'assign_user_role'];
  const actors = ['owner@freshora.in', 'ops@freshora.in', 'kitchen@freshora.in', 'inventory@freshora.in'];
  return {
    id: `act-s-${i + 1}`,
    actor_email_snapshot: actors[i % actors.length],
    action: actions[i % actions.length],
    entity_type: ['product', 'coupon', 'inventory_items', 'orders', 'business_settings', 'user_roles'][i % 6],
    entity_id: `ref-${1000 + i}`,
    ip_address: `103.42.18.${10 + (i % 40)}`,
    created_at: new Date(Date.now() - i * 55 * 60000).toISOString(),
  };
});

export const SAMPLE_BUSINESS_SETTINGS = {
  general: {
    brand_name: 'Freshora',
    tagline: 'Eat Fresh. Live Healthy.',
    support_email: 'hello@freshora.in',
    support_phone: '+91 824 245 8899',
    city: 'Mangaluru',
    state: 'Karnataka',
    fssai_number: '11226334000912',
  },
  tax_currency: {
    currency: 'INR (₹)',
    timezone: 'Asia/Kolkata',
    gst_enabled: false,
    gstin: '',
  },
  opening_hours: {
    monday_saturday: '08:00 AM – 09:30 PM',
    sunday: '09:00 AM – 09:00 PM',
  },
  payment_methods: {
    cod_enabled: false,
    online_gateway: 'Excluded in current phase',
  },
  social_links: {
    instagram: 'https://instagram.com/freshora.in',
    facebook: 'https://facebook.com/freshora.in',
  },
  seo: {
    meta_title: 'Freshora — Freshly Prepared Healthy Meals & Juices in Mangaluru',
    meta_description: 'Salads, millet bowls, wraps, soups, smoothies & cold-pressed juices.',
  },
  notifications: {
    order_email_alerts: true,
    low_stock_alerts: true,
  },
};
