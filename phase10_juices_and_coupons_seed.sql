-- ============================================================================
-- FRESHORA — PHASE 10: JUICE PRICING & SPECIAL COUPON OFFERS (IDEMPOTENT)
-- ============================================================================
-- Safe to run multiple times without creating duplicates.
-- ============================================================================

BEGIN;

-- 1. Ensure Fresh Juices category exists
INSERT INTO public.categories (name, slug, description, display_order, is_active, show_on_home)
VALUES (
  'Fresh Juices',
  'smoothies-and-fresh-juices',
  'Cold-pressed juices and thick fruit smoothies.',
  5,
  TRUE,
  TRUE
)
ON CONFLICT (slug) DO UPDATE SET
  name = 'Fresh Juices',
  is_active = TRUE,
  show_on_home = TRUE;

-- 2. Seed 10 Juice Products (prices in paise, unique HTTPS image_url)
WITH juice_cat AS (
  SELECT id FROM public.categories WHERE slug = 'smoothies-and-fresh-juices' LIMIT 1
)
INSERT INTO public.products (category_id, name, slug, sku, short_description, price_paise, image_url, status, is_available, is_featured)
SELECT
  juice_cat.id,
  v.name,
  v.slug,
  v.sku,
  v.short_description,
  v.price_paise,
  v.image_url,
  'active',
  TRUE,
  TRUE
FROM juice_cat
CROSS JOIN (VALUES
  ('Sugarcane Juice', 'sugarcane-juice', 'JUI-SUG-01', 'Freshly pressed natural sugarcane juice.', 8000, 'https://images.unsplash.com/photo-1622597467836-f3285f2131b8?auto=format&fit=crop&w=900&q=80'),
  ('Muskmelon Juice', 'muskmelon-juice', 'JUI-MUS-02', 'Chilled and creamy muskmelon juice.', 8000, 'https://images.unsplash.com/photo-1589733955941-5eeaf752f6dd?auto=format&fit=crop&w=900&q=80'),
  ('Watermelon Juice', 'watermelon-juice', 'JUI-WAT-03', 'Hydrating fresh watermelon juice.', 8000, 'https://images.unsplash.com/photo-1525385133512-2f3bdd039054?auto=format&fit=crop&w=900&q=80'),
  ('Pineapple Juice', 'pineapple-juice', 'JUI-PIN-04', 'Tangy golden pineapple juice.', 10000, 'https://images.unsplash.com/photo-1544145945-f90425340c7e?auto=format&fit=crop&w=900&q=80'),
  ('Orange Juice', 'orange-juice', 'JUI-ORA-05', '100% cold-pressed Valencia orange juice.', 10000, 'https://images.unsplash.com/photo-1613478223719-2ab802602423?auto=format&fit=crop&w=900&q=80'),
  ('Mango Juice', 'mango-juice', 'JUI-MAN-06', 'Rich Alphonso mango juice.', 10000, 'https://images.unsplash.com/photo-1546173159-315724a31696?auto=format&fit=crop&w=900&q=80'),
  ('Pomegranate Juice', 'pomegranate-juice', 'JUI-POM-07', 'Antioxidant-rich fresh pomegranate juice.', 12000, 'https://images.unsplash.com/photo-1553530666-ba11a7da3888?auto=format&fit=crop&w=900&q=80'),
  ('Sweet Lime Juice', 'sweet-lime-juice', 'JUI-SWL-08', 'Refreshing mosambi sweet lime juice.', 9000, 'https://images.unsplash.com/photo-1513558161293-cdaf765ed2fd?auto=format&fit=crop&w=900&q=80'),
  ('Mixed Fruit Juice', 'mixed-fruit-juice', 'JUI-MIX-09', 'Blend of seasonal fresh fruits.', 12000, 'https://images.unsplash.com/photo-1610970881699-44a5587cabec?auto=format&fit=crop&w=900&q=80'),
  ('Apple Juice', 'apple-juice', 'JUI-APP-10', 'Crisp cold-pressed apple juice.', 10000, 'https://images.unsplash.com/photo-1576673442511-7e39b6545c87?auto=format&fit=crop&w=900&q=80')
) AS v(name, slug, sku, short_description, price_paise, image_url)
ON CONFLICT (slug) DO UPDATE SET
  image_url = EXCLUDED.image_url;

-- 3. Seed 5 Special Coupon Offers (amounts in paise)
INSERT INTO public.coupons (code, description, discount_type, discount_value, max_discount_paise, min_order_paise, usage_limit_total, usage_limit_per_customer, applies_to_all, is_active)
VALUES
  ('SUGAR50', 'Save ₹50 on Sugarcane Juice (Min. ₹80)', 'fixed', 5000, 5000, 8000, 500, 2, TRUE, TRUE),
  ('MUSK50', 'Save ₹50 on Muskmelon Juice (Min. ₹80)', 'fixed', 5000, 5000, 8000, 500, 2, TRUE, TRUE),
  ('JUICE50', 'Save ₹50 on your favourite fresh juice! (Min. ₹80)', 'fixed', 5000, 5000, 8000, 500, 2, TRUE, TRUE),
  ('FRESH50', 'Save ₹50 on fresh orders (Min. ₹100)', 'fixed', 5000, 5000, 10000, 500, 2, TRUE, TRUE),
  ('COMBO50', 'Save ₹50 on combos & bowls (Min. ₹150)', 'fixed', 5000, 5000, 15000, 500, 2, TRUE, TRUE)
ON CONFLICT (code) DO NOTHING;

-- 4. Remove minimum order restriction & set ₹10 delivery fee (free above ₹199)
UPDATE public.delivery_zones
SET min_order_paise = 0,
    delivery_fee_paise = 1000,
    free_delivery_above_paise = 19900;

COMMIT;
