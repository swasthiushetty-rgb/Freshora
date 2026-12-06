import { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { supabase } from '../../lib/supabase/client';
import { useCustomerAuth } from '../customer-auth/CustomerAuthContext';

const GUEST_WISHLIST_KEY = 'freshora_guest_wishlist_v1';
const WishlistContext = createContext(null);

function readGuestWishlist() {
  try {
    const raw = localStorage.getItem(GUEST_WISHLIST_KEY);
    const parsed = raw ? JSON.parse(raw) : [];
    return Array.isArray(parsed) ? parsed.filter(Boolean) : [];
  } catch {
    return [];
  }
}

export function WishlistProvider({ children }) {
  const { user, isAuthenticated, loading: authLoading } = useCustomerAuth();
  const [productIds, setProductIds] = useState([]);
  const [loading, setLoading] = useState(true);

  const loadWishlist = useCallback(async () => {
    if (authLoading) return;
    setLoading(true);
    try {
      if (!isAuthenticated || !user || !supabase) {
        setProductIds(readGuestWishlist());
        return;
      }

      const guestIds = readGuestWishlist();
      if (guestIds.length > 0) {
        for (const pid of guestIds) {
          await supabase
            .from('wishlist_items')
            .upsert({ user_id: user.id, product_id: pid }, { onConflict: 'user_id,product_id' });
        }
        localStorage.removeItem(GUEST_WISHLIST_KEY);
      }

      const { data, error } = await supabase
        .from('wishlist_items')
        .select('product_id')
        .eq('user_id', user.id);
      if (error) throw error;
      setProductIds((data || []).map((r) => r.product_id));
    } catch {
      // Non-blocking
    } finally {
      setLoading(false);
    }
  }, [authLoading, isAuthenticated, user]);

  useEffect(() => {
    loadWishlist();
  }, [loadWishlist]);

  const toggleWishlist = async (productId) => {
    const exists = productIds.includes(productId);
    if (!isAuthenticated || !user || !supabase) {
      const next = exists
        ? productIds.filter((id) => id !== productId)
        : [...productIds, productId];
      localStorage.setItem(GUEST_WISHLIST_KEY, JSON.stringify(next));
      setProductIds(next);
      return !exists;
    }

    if (exists) {
      await supabase
        .from('wishlist_items')
        .delete()
        .eq('user_id', user.id)
        .eq('product_id', productId);
      setProductIds((prev) => prev.filter((id) => id !== productId));
      return false;
    }
    await supabase
      .from('wishlist_items')
      .upsert({ user_id: user.id, product_id: productId }, { onConflict: 'user_id,product_id' });
    setProductIds((prev) => [...prev, productId]);
    return true;
  };

  return (
    <WishlistContext.Provider
      value={{
        productIds,
        loading,
        isWishlisted: (id) => productIds.includes(id),
        toggleWishlist,
        reloadWishlist: loadWishlist,
      }}
    >
      {children}
    </WishlistContext.Provider>
  );
}

export function useWishlist() {
  const ctx = useContext(WishlistContext);
  if (!ctx) throw new Error('useWishlist must be used inside WishlistProvider');
  return ctx;
}
