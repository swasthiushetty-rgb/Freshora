const RECENT_KEY = 'freshora_recently_viewed_v1';

export function getRecentlyViewedIds() {
  try {
    const raw = localStorage.getItem(RECENT_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed.filter(Boolean) : [];
  } catch {
    return [];
  }
}

export function recordRecentlyViewed(productId) {
  if (!productId) return;
  try {
    const existing = getRecentlyViewedIds().filter((id) => id !== productId);
    const next = [productId, ...existing].slice(0, 8);
    localStorage.setItem(RECENT_KEY, JSON.stringify(next));
  } catch {
    // Ignore storage quota errors
  }
}
