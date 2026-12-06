import { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { supabase } from '../../lib/supabase/client';
import { buildCustomizationKey } from '../../lib/pricing/pricingHelpers';
import { useCustomerAuth } from '../customer-auth/CustomerAuthContext';

const GUEST_CART_KEY = 'freshora_guest_cart_v1';
const CartContext = createContext(null);

function readGuestCart() {
  try {
    const raw = localStorage.getItem(GUEST_CART_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed)
      ? parsed.filter((i) => i && (i.product_id || i.combo_id) && Number(i.quantity) > 0)
      : [];
  } catch {
    return [];
  }
}

function writeGuestCart(items) {
  try {
    localStorage.setItem(GUEST_CART_KEY, JSON.stringify(items));
  } catch {
    // Ignore storage quota errors cleanly
  }
}

export function CartProvider({ children }) {
  const { user, isAuthenticated, loading: authLoading } = useCustomerAuth();
  const [rawItems, setRawItems] = useState([]);
  const [validatedLines, setValidatedLines] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  const revalidateItems = useCallback(async (itemsToCheck) => {
    if (!supabase || !itemsToCheck || itemsToCheck.length === 0) {
      setValidatedLines([]);
      return [];
    }
    try {
      setError(null);
      const payload = itemsToCheck.map((i) => ({
        product_id: i.product_id || null,
        combo_id: i.combo_id || null,
        option_ids: i.option_ids || [],
        quantity: i.quantity,
      }));
      const { data, error: rpcErr } = await supabase.rpc('revalidate_cart_items', {
        p_items: payload,
      });
      if (rpcErr) throw rpcErr;
      const normalized = (data || []).map((line, idx) => ({
        ...line,
        option_ids: itemsToCheck[idx]?.option_ids || [],
        customization_key:
          itemsToCheck[idx]?.combo_id
            ? 'combo'
            : itemsToCheck[idx]?.customization_key ||
              buildCustomizationKey(itemsToCheck[idx]?.option_ids || []),
      }));
      setValidatedLines(normalized);
      return normalized;
    } catch (err) {
      // Fallback to local cart items so the cart is never blank if RPC schema cache is stale
      const fallback = itemsToCheck.map((i) => ({
        ...i,
        name: i.name || 'Freshora Item',
        unit_price_paise: i.unit_price_paise || 0,
        line_total_paise: (i.unit_price_paise || 0) * (i.quantity || 1),
        is_available: true,
        customization_key: i.combo_id
          ? 'combo'
          : i.customization_key || buildCustomizationKey(i.option_ids || []),
      }));
      setValidatedLines(fallback);
      setError(err.message || 'Unable to revalidate cart pricing.');
      return fallback;
    }
  }, []);

  const loadCart = useCallback(async () => {
    if (authLoading) return;
    setLoading(true);
    try {
      if (!isAuthenticated || !user || !supabase) {
        const guest = readGuestCart();
        setRawItems(guest);
        await revalidateItems(guest);
        return;
      }

      // Merge any guest cart items into authenticated cart_items cleanly
      const guestItems = readGuestCart();
      if (guestItems.length > 0) {
        const { data: existingRows } = await supabase
          .from('cart_items')
          .select('*')
          .eq('user_id', user.id);

        for (const g of guestItems) {
          const isCombo = Boolean(g.combo_id);
          const cKey = isCombo
            ? 'combo'
            : g.customization_key || buildCustomizationKey(g.option_ids || []);
          const match = (existingRows || []).find((r) =>
            isCombo
              ? r.combo_id === g.combo_id
              : r.product_id === g.product_id && r.customization_key === cKey
          );
          if (match) {
            await supabase
              .from('cart_items')
              .update({ quantity: Math.min(50, match.quantity + g.quantity) })
              .eq('id', match.id);
          } else {
            await supabase.from('cart_items').insert({
              user_id: user.id,
              product_id: isCombo ? null : g.product_id,
              combo_id: isCombo ? g.combo_id : null,
              selected_option_ids: isCombo ? [] : g.option_ids || [],
              customization_key: cKey,
              quantity: Math.min(50, g.quantity),
            });
          }
        }
        localStorage.removeItem(GUEST_CART_KEY);
      }

      const { data: dbRows, error: dbErr } = await supabase
        .from('cart_items')
        .select('*')
        .eq('user_id', user.id)
        .order('created_at', { ascending: true });
      if (dbErr) throw dbErr;

      const mapped = (dbRows || []).map((r) => ({
        id: r.id,
        product_id: r.product_id,
        combo_id: r.combo_id,
        option_ids: r.selected_option_ids || [],
        customization_key: r.combo_id ? 'combo' : r.customization_key,
        quantity: r.quantity,
      }));
      setRawItems(mapped);
      await revalidateItems(mapped);
    } catch (err) {
      setError(err.message || 'Unable to load cart.');
    } finally {
      setLoading(false);
    }
  }, [authLoading, isAuthenticated, user, revalidateItems]);

  useEffect(() => {
    loadCart();
  }, [loadCart]);

  const addItem = async ({ productId = null, comboId = null, optionIds = [], quantity = 1 }) => {
    const isCombo = Boolean(comboId);
    const cleanOptionIds = isCombo ? [] : [...new Set(optionIds.filter(Boolean).map(String))];
    const cKey = isCombo ? 'combo' : buildCustomizationKey(cleanOptionIds);
    const qty = Math.max(1, Math.min(50, Number(quantity) || 1));

    const matchItem = (i) =>
      isCombo ? i.combo_id === comboId : i.product_id === productId && i.customization_key === cKey;

    if (!isAuthenticated || !user || !supabase) {
      const current = readGuestCart();
      const idx = current.findIndex(matchItem);
      if (idx >= 0) {
        current[idx].quantity = Math.min(50, current[idx].quantity + qty);
      } else {
        current.push({
          product_id: isCombo ? null : productId,
          combo_id: isCombo ? comboId : null,
          option_ids: cleanOptionIds,
          customization_key: cKey,
          quantity: qty,
        });
      }
      writeGuestCart(current);
      setRawItems([...current]);
      await revalidateItems(current);
      return;
    }

    const existing = rawItems.find(matchItem);
    if (existing?.id) {
      const { error: upErr } = await supabase
        .from('cart_items')
        .update({ quantity: Math.min(50, existing.quantity + qty) })
        .eq('id', existing.id);
      if (upErr) throw upErr;
    } else {
      const { error: insErr } = await supabase.from('cart_items').insert({
        user_id: user.id,
        product_id: isCombo ? null : productId,
        combo_id: isCombo ? comboId : null,
        selected_option_ids: cleanOptionIds,
        customization_key: cKey,
        quantity: qty,
      });
      if (insErr) throw insErr;
    }
    await loadCart();
  };

  const updateQuantity = async (itemIdOrProductId, customizationKey, nextQty) => {
    if (nextQty <= 0) {
      return removeItem(itemIdOrProductId, customizationKey);
    }
    const clamped = Math.min(50, Math.max(1, Number(nextQty)));
    const matchTarget = (i) =>
      customizationKey === 'combo'
        ? i.combo_id === itemIdOrProductId
        : i.product_id === itemIdOrProductId && i.customization_key === customizationKey;

    if (!isAuthenticated || !user || !supabase) {
      const next = readGuestCart().map((i) =>
        matchTarget(i) ? { ...i, quantity: clamped } : i
      );
      writeGuestCart(next);
      setRawItems(next);
      await revalidateItems(next);
      return;
    }

    const target = rawItems.find(matchTarget);
    if (!target?.id) return;
    const { error: err } = await supabase
      .from('cart_items')
      .update({ quantity: clamped })
      .eq('id', target.id);
    if (err) throw err;
    await loadCart();
  };

  const removeItem = async (itemIdOrProductId, customizationKey) => {
    const matchTarget = (i) =>
      customizationKey === 'combo'
        ? i.combo_id === itemIdOrProductId
        : i.product_id === itemIdOrProductId && i.customization_key === customizationKey;

    if (!isAuthenticated || !user || !supabase) {
      const next = readGuestCart().filter((i) => !matchTarget(i));
      writeGuestCart(next);
      setRawItems(next);
      await revalidateItems(next);
      return;
    }
    const target = rawItems.find(matchTarget);
    if (!target?.id) return;
    const { error: err } = await supabase.from('cart_items').delete().eq('id', target.id);
    if (err) throw err;
    await loadCart();
  };

  const clearCart = async () => {
    localStorage.removeItem(GUEST_CART_KEY);
    if (isAuthenticated && user && supabase) {
      await supabase.from('cart_items').delete().eq('user_id', user.id);
    }
    setRawItems([]);
    setValidatedLines([]);
  };

  const applyReorderItems = async (items) => {
    for (const item of items) {
      if (!item.product_id) continue;
      await addItem({
        productId: item.product_id,
        optionIds: item.selected_option_ids || [],
        quantity: item.quantity || 1,
      });
    }
  };

  const itemCount = rawItems.reduce((sum, i) => sum + Number(i.quantity || 0), 0);
  const subtotalPaise = validatedLines.reduce(
    (sum, line) => sum + (line.is_available ? Number(line.line_total_paise || 0) : 0),
    0
  );
  const hasUnavailableItems = validatedLines.some((l) => !l.is_available);

  return (
    <CartContext.Provider
      value={{
        rawItems,
        lines: validatedLines,
        itemCount,
        subtotalPaise,
        hasUnavailableItems,
        loading,
        error,
        addItem,
        updateQuantity,
        removeItem,
        clearCart,
        applyReorderItems,
        revalidateCart: () => revalidateItems(rawItems),
        reloadCart: loadCart,
      }}
    >
      {children}
    </CartContext.Provider>
  );
}

export function useCart() {
  const ctx = useContext(CartContext);
  if (!ctx) throw new Error('useCart must be used inside CartProvider');
  return ctx;
}
