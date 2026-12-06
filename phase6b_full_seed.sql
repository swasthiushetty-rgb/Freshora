-- ============================================================================
-- FRESHORA — PHASE 6B: IDEMPOTENT FULL STOREFRONT & OPERATIONS SEED
-- ============================================================================
-- Safe to run multiple times (ON CONFLICT DO NOTHING / WHERE NOT EXISTS).
-- Run AFTER database_setup.sql, phase2, phase3, phase4, phase6c.
-- ============================================================================

BEGIN;

-- 1. Categories (8 core categories)
INSERT INTO public.categories (name, slug, description, image_url, display_order, is_active, show_on_home)
VALUES
  ('Healthy Salad Bowls', 'healthy-salad-bowls', 'Crisp hydroponic greens and garden-fresh dressings.', 'https://images.unsplash.com/photo-1512621776951-a57141f2eefd?auto=format&fit=crop&w=900&q=80', 1, TRUE, TRUE),
  ('Fresh Fruit Bowls', 'fresh-fruit-bowls', 'Seasonal tropical and berry bowls.', 'https://images.unsplash.com/photo-1490474418585-ba9bad8fd0ea?auto=format&fit=crop&w=900&q=80', 2, TRUE, TRUE),
  ('Protein-Rich Bowls', 'protein-rich-bowls', 'Balanced plant & dairy protein bowls.', 'https://images.unsplash.com/photo-1546069901-ba9599a7e63c?auto=format&fit=crop&w=900&q=80', 3, TRUE, TRUE),
  ('Vegetable Bowls', 'vegetable-bowls', 'Roasted and steamed farm vegetables.', 'https://images.unsplash.com/photo-1540420773420-3366772f4999?auto=format&fit=crop&w=900&q=80', 4, TRUE, TRUE),
  ('Smoothies and Fresh Juices', 'smoothies-and-fresh-juices', 'Cold-pressed juices and thick fruit smoothies.', 'https://images.unsplash.com/photo-1610970881699-44a5587cabec?auto=format&fit=crop&w=900&q=80', 5, TRUE, TRUE),
  ('Sandwiches and Wraps', 'sandwiches-and-wraps', 'Multigrain sourdough sandwiches and grilled wraps.', 'https://images.unsplash.com/photo-1528735602780-2552fd46c7af?auto=format&fit=crop&w=900&q=80', 6, TRUE, TRUE),
  ('Healthy Breakfast', 'healthy-breakfast', 'Overnight oats, poha, and morning bowls.', 'https://images.unsplash.com/photo-1517673400267-0251440c45dc?auto=format&fit=crop&w=900&q=80', 7, TRUE, TRUE),
  ('Rice and Meal Bowls', 'rice-and-meal-bowls', 'Wholesome brown rice and millet meal bowls.', 'https://images.unsplash.com/photo-1543339308-43e59d6b73a6?auto=format&fit=crop&w=900&q=80', 8, TRUE, TRUE)
ON CONFLICT (slug) DO NOTHING;

-- 2. Banners (3 hero/promo banners)
INSERT INTO public.banners (title, subtitle, image_url, cta_label, cta_url, placement, display_order, is_active)
SELECT v.title, v.subtitle, v.image_url, v.cta_label, v.cta_url, v.placement, v.display_order, v.is_active
FROM (VALUES
  ('Fresh Choices. Better Living.', 'Handcrafted salad bowls, cold-pressed juices, and wholesome meals in Mangaluru.', '/images/hero-fresh-bowls.jpg', 'Shop Fresh Products', '/menu', 'hero', 1, TRUE),
  ('Build Your Own Bowl', 'Pick your base, protein, crisp veggies, and house dressing.', '/images/byob-harvest-spread.jpg', 'Customize Now', '/menu', 'promo', 2, TRUE),
  ('Cold-Pressed Daily', 'Zero added sugar, 100% fresh fruits and greens.', '/images/kitchen-craft-juices.jpg', 'Explore Juices', '/menu', 'promo', 3, TRUE)
) AS v(title, subtitle, image_url, cta_label, cta_url, placement, display_order, is_active)
WHERE NOT EXISTS (SELECT 1 FROM public.banners b WHERE b.title = v.title);

-- 3. Coupons (4 launch coupons)
INSERT INTO public.coupons (code, description, discount_type, discount_value, max_discount_paise, min_order_paise, usage_limit_total, usage_limit_per_customer, applies_to_all, is_active)
VALUES
  ('FRESH20', '20% off on fresh salad & protein bowls', 'percentage', 20, 15000, 39900, 500, 2, TRUE, TRUE),
  ('WELCOME100', 'Flat Rs. 100 off on your first Freshora order', 'fixed_paise', 10000, 10000, 49900, 1000, 1, TRUE, TRUE),
  ('JUICE15', '15% off on cold-pressed juices & smoothies', 'percentage', 15, 10000, 24900, 300, 3, FALSE, TRUE),
  ('COMBO50', 'Flat Rs. 50 off on any Freshora combo', 'fixed_paise', 5000, 5000, 29900, 400, 2, TRUE, TRUE)
ON CONFLICT (code) DO UPDATE SET is_active = TRUE;

GRANT EXECUTE ON FUNCTION public.get_public_offers() TO anon, authenticated;
