import { supabase } from '../supabase/client';
import { hasPermission, PERMISSIONS } from '../permissions/permissions';

export function isAdminPanelAuthorized(access) {
  return Boolean(
    access?.authenticated &&
      access?.is_active &&
      (access?.roles?.length || 0) > 0 &&
      (access?.roles?.includes('owner') ||
        hasPermission(access, PERMISSIONS.ADMIN_PANEL_ACCESS) ||
        // Backward compatibility if Phase 3 SQL has not yet run for existing admin roles
        !access?.permissions?.includes(PERMISSIONS.STAFF_PANEL_ACCESS))
  );
}

export async function resolvePostLoginPath(fallback = '/customer') {
  try {
    if (!supabase) return fallback;
    const { data, error } = await supabase.rpc('get_my_access');
    if (error || !data) return fallback;
    if (isAdminPanelAuthorized(data)) return '/admin';
    if (
      data.authenticated &&
      data.is_active &&
      hasPermission(data, PERMISSIONS.STAFF_PANEL_ACCESS)
    ) {
      return '/staff';
    }
    return fallback;
  } catch {
    return fallback;
  }
}
