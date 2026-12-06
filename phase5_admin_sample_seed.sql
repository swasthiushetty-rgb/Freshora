-- ============================================================================
-- FRESHORA — IDEMPOTENT ADMIN SAMPLE DATA SEED (OPTIONAL FOR DEV/STAGING)
-- ============================================================================
-- Safe to run multiple times without creating duplicate rows.
-- Execute manually in Supabase SQL Editor if you want sample records stored
-- directly in your PostgreSQL tables.
-- ============================================================================

BEGIN;

-- 1. Suppliers (10)
INSERT INTO public.suppliers (name, contact_person, phone, email, address, supplier_type, notes, is_active)
SELECT v.name, v.contact_person, v.phone, v.email, v.address, v.supplier_type, v.notes, v.is_active
FROM (VALUES
  ('Fresh Farms Pvt Ltd', 'Raghavendra Hegde', '+91 98450 11223', 'orders@freshfarms.in', 'APMC Yard, Baikampady, Mangaluru', 'ingredients', 'Hydroponic Greens, Broccoli, Cherry Tomatoes, Avocados | Net 15', TRUE),
  ('Daily Dairy Co', 'Sunita Nayak', '+91 98451 22334', 'supply@dailydairy.co.in', 'Kulshekar Dairy Road, Mangaluru', 'ingredients', 'A2 Milk, Fresh Paneer, Greek Yogurt, Cultured Butter | Net 15', TRUE),
  ('Spice Route Traders', 'Arvind Shenoy', '+91 98452 33445', 'trade@spiceroute.in', 'Bunder Market, Mangaluru', 'ingredients', 'Tellicherry Pepper, Turmeric, Sumac, Oregano | Net 30', TRUE),
  ('Golden Grain Mills', 'Prakash Bhat', '+91 98453 44556', 'sales@goldengrain.in', 'Industrial Estate, Yeyyadi, Mangaluru', 'ingredients', 'Tricolor Quinoa, Foxtail Millet, Sourdough Flour | Net 30', TRUE),
  ('Ocean Catch Seafoods', 'Stanley Dsouza', '+91 98454 55667', 'dock@oceancatch.in', 'Mangaladevi Dock Road, Mangaluru', 'ingredients', 'Wild Caught Salmon, Prawns, Seer Fish Fillets | Net 15', TRUE),
  ('Prime Poultry', 'Imran Khan', '+91 98455 66778', 'dispatch@primepoultry.in', 'Derebail Main Road, Mangaluru', 'ingredients', 'Antibiotic-Free Chicken Breast, Farm Eggs | Net 15', TRUE),
  ('Sweet Treat Bakers', 'Clara Fernandes', '+91 98456 77889', 'bakehouse@sweettreat.in', 'Balmatta Road, Mangaluru', 'ingredients', 'Multigrain Sourdough, Tortilla Wraps | Net 15', TRUE),
  ('Aqua Pure Beverages', 'Deepak Alva', '+91 98457 88990', 'hello@aquapure.co.in', 'Kadri Kambla, Mangaluru', 'ingredients', 'Spring Water, Sparkling Infusions | Net 30', TRUE),
  ('Green Pack Packaging', 'Nidhi Kulkarni', '+91 98458 99001', 'eco@greenpack.in', 'Padil Industrial Area, Mangaluru', 'packaging', 'Bagasse Bowl Lids, Kraft Carry Bags, Glass Bottles | Net 30', TRUE),
  ('Royal Oils and Condiments', 'Harish Shetty', '+91 98459 00112', 'orders@royaloils.in', 'Bejai Church Road, Mangaluru', 'ingredients', 'Extra Virgin Olive Oil, Sesame Oil, Balsamic | Net 30', FALSE)
) AS v(name, contact_person, phone, email, address, supplier_type, notes, is_active)
WHERE NOT EXISTS (
  SELECT 1 FROM public.suppliers s WHERE s.name = v.name
);

-- 2. Product Option Groups (8)
INSERT INTO public.product_option_groups (name, code, description, selection_type, is_required, min_selections, max_selections, display_order, is_active)
VALUES
  ('Size', 'size', 'Choose your portion size', 'single', TRUE, 1, 1, 1, TRUE),
  ('Spice Level', 'spice-level', 'Customize heat intensity', 'single', TRUE, 1, 1, 2, TRUE),
  ('Add-ons', 'add-ons', 'Optional extra sides & boosters', 'multiple', FALSE, 0, 3, 3, TRUE),
  ('Toppings', 'toppings', 'Pick up to 4 crisp toppings', 'multiple', FALSE, 0, 4, 4, TRUE),
  ('Crust Type', 'crust-type', 'Select flatbread or crust style', 'single', TRUE, 1, 1, 5, TRUE),
  ('Drinks', 'drinks', 'Pair a refreshing beverage', 'single', FALSE, 0, 1, 6, TRUE),
  ('Bread Type', 'bread-type', 'Choose freshly baked bread', 'single', TRUE, 1, 1, 7, TRUE),
  ('Dips', 'dips', 'House-crafted dipping sauces', 'multiple', FALSE, 0, 2, 8, TRUE)
ON CONFLICT (code) DO NOTHING;

-- 3. Coupons (10)
INSERT INTO public.coupons (code, description, discount_type, discount_value, max_discount_paise, min_order_paise, usage_limit_total, usage_limit_per_customer, applies_to_all, is_active)
VALUES
  ('FRESH20', '20% off on your first healthy bowl order', 'percentage', 20, 15000, 29900, 500, 1, TRUE, TRUE),
  ('BOWL100', 'Flat Rs 100 off on orders above Rs 599', 'fixed_paise', 10000, NULL, 59900, 300, 2, TRUE, TRUE),
  ('FREEDEL', 'Zero delivery fee on orders above Rs 249', 'fixed_paise', 4000, 4000, 24900, 1000, 5, TRUE, TRUE),
  ('GREEN15', '15% off all Fresh Salads & Juices', 'percentage', 15, 12000, 19900, 400, 3, FALSE, TRUE),
  ('WELCOME50', 'Flat Rs 50 off for newly registered customers', 'fixed_paise', 5000, NULL, 19900, 800, 1, TRUE, TRUE),
  ('LUNCH75', 'Flat Rs 75 off weekday lunch orders', 'fixed_paise', 7500, NULL, 39900, 250, 2, TRUE, TRUE),
  ('COMBO25', '25% off Meal Combos & Value Bundles', 'percentage', 25, 20000, 49900, 150, 1, TRUE, TRUE),
  ('MANGALURU10', '10% local launch appreciation discount', 'percentage', 10, 10000, 14900, NULL, 5, TRUE, TRUE),
  ('JUICE30', 'Flat Rs 30 off cold-pressed juices', 'fixed_paise', 3000, NULL, 15000, 200, 2, FALSE, TRUE),
  ('SUMMER15', 'Seasonal smoothie promo', 'percentage', 15, 10000, 25000, 100, 1, TRUE, FALSE)
ON CONFLICT (code) DO NOTHING;

COMMIT;
