import { supabase } from '../lib/supabase/client';

export async function fetchStorefrontConfig() {
  if (!supabase) return null;
  const { data, error } = await supabase.rpc('get_storefront_config');
  if (error) throw error;
  return data;
}

export async function fetchActiveBanners() {
  if (!supabase) return [];
  const { data, error } = await supabase
    .from('banners')
    .select('*')
    .eq('is_active', true)
    .order('display_order', { ascending: true });
  if (error) throw error;
  const now = Date.now();
  return (data || []).filter((b) => {
    if (b.starts_at && now < new Date(b.starts_at).getTime()) return false;
    if (b.ends_at && now > new Date(b.ends_at).getTime()) return false;
    return true;
  });
}

export async function fetchActiveCategories() {
  if (!supabase) return [];
  const { data, error } = await supabase
    .from('categories')
    .select('*')
    .eq('is_active', true)
    .order('display_order', { ascending: true })
    .order('name', { ascending: true });
  if (error) throw error;
  return data || [];
}

export async function fetchPublishedProducts() {
  if (!supabase) return [];
  const { data, error } = await supabase
    .from('products')
    .select(
      '*, product_images(*), product_option_group_links(group_id, display_order)'
    )
    .eq('status', 'active')
    .order('display_order', { ascending: true })
    .order('created_at', { ascending: false });
  if (error) throw error;
  return data || [];
}

export async function fetchProductBySlug(slug) {
  if (!supabase) return null;
  const { data, error } = await supabase
    .from('products')
    .select(
      '*, product_images(*), product_option_group_links(display_order, product_option_groups(*, product_options(*)))'
    )
    .eq('slug', slug)
    .eq('status', 'active')
    .maybeSingle();
  if (error) throw error;
  return data;
}

export async function fetchProductRelations(productId) {
  if (!supabase || !productId) {
    return { related: [], frequentlyBoughtTogether: [] };
  }
  const { data, error } = await supabase
    .from('product_relations')
    .select('relation_type, display_order, related_product_id')
    .eq('product_id', productId)
    .order('display_order', { ascending: true });
  if (error || !data || data.length === 0) {
    return { related: [], frequentlyBoughtTogether: [] };
  }
  const targetIds = [...new Set(data.map((r) => r.related_product_id))];
  const { data: prods, error: prodErr } = await supabase
    .from('products')
    .select('*, product_images(*), product_option_group_links(group_id, display_order)')
    .in('id', targetIds)
    .eq('status', 'active');
  if (prodErr) {
    return { related: [], frequentlyBoughtTogether: [] };
  }
  const prodMap = {};
  (prods || []).forEach((p) => {
    prodMap[p.id] = p;
  });
  return {
    related: data
      .filter((r) => r.relation_type === 'related' && prodMap[r.related_product_id])
      .map((r) => prodMap[r.related_product_id]),
    frequentlyBoughtTogether: data
      .filter(
        (r) =>
          r.relation_type === 'frequently_bought_together' &&
          prodMap[r.related_product_id]
      )
      .map((r) => prodMap[r.related_product_id]),
  };
}

export async function fetchActiveCombos() {
  if (!supabase) return [];
  const { data, error } = await supabase
    .from('meal_combos')
    .select('*, meal_combo_items(quantity, display_order, products(*, product_images(*)))')
    .eq('is_active', true)
    .order('display_order', { ascending: true });
  if (error) return [];
  return data || [];
}

export async function fetchApprovedReviews(productId) {
  if (!supabase) return [];
  const { data, error } = await supabase
    .from('product_reviews')
    .select('id, rating, title, comment, is_verified_purchase, admin_reply, created_at')
    .eq('product_id', productId)
    .eq('status', 'approved')
    .order('created_at', { ascending: false });
  if (error) throw error;
  return data || [];
}

export async function fetchRecentApprovedReviews(limit = 6) {
  if (!supabase) return [];
  const { data, error } = await supabase
    .from('product_reviews')
    .select('id, rating, title, comment, is_verified_purchase, created_at, products(name, slug)')
    .eq('status', 'approved')
    .order('created_at', { ascending: false })
    .limit(limit);
  if (error) return [];
  return data || [];
}

export async function fetchPublicOffers() {
  if (!supabase) return [];
  const { data, error } = await supabase.rpc('get_public_offers');
  if (error) throw error;
  return data || [];
}

export async function fetchHomepageContent() {
  if (!supabase) return [];
  const { data, error } = await supabase
    .from('homepage_content')
    .select('key, title, subtitle, body, image_url, is_active')
    .eq('is_active', true);
  if (error) return [];
  return data || [];
}

export async function fetchHomepageFaqs() {
  if (!supabase) return [];
  const { data, error } = await supabase
    .from('homepage_faqs')
    .select('id, question, answer, display_order')
    .eq('is_active', true)
    .order('display_order', { ascending: true });
  if (error) return [];
  return data || [];
}

export async function subscribeNewsletter(email, honeypot = '') {
  if (!supabase) throw new Error('Supabase is not configured.');
  const { data, error } = await supabase.rpc('subscribe_newsletter', {
    p_email: email,
    p_honeypot: honeypot,
  });
  if (error) throw error;
  return data;
}
