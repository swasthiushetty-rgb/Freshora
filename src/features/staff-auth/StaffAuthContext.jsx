import { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { getSupabaseConfigError, isSupabaseConfigured, supabase } from '../../lib/supabase/client';
import { hasAnyPermission, hasPermission, PERMISSIONS } from '../../lib/permissions/permissions';

const StaffAuthContext = createContext(null);

export function StaffAuthProvider({ children }) {
  const [session, setSession] = useState(null);
  const [access, setAccess] = useState(null);
  const [loading, setLoading] = useState(true);
  const [authError, setAuthError] = useState(null);

  const loadAccess = useCallback(async (currentSession) => {
    if (!supabase || !currentSession) {
      setAccess(null);
      setLoading(false);
      return;
    }

    try {
      setAuthError(null);
      const { data, error } = await supabase.rpc('get_my_access');
      if (error) throw error;
      setAccess(data);
    } catch (err) {
      setAccess(null);
      setAuthError(err.message || 'Unable to verify staff permissions.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (!isSupabaseConfigured || !supabase) {
      setAuthError(getSupabaseConfigError());
      setLoading(false);
      return undefined;
    }

    let mounted = true;
    supabase.auth
      .getSession()
      .then(({ data, error }) => {
        if (!mounted) return;
        if (error) {
          setAuthError(error.message);
          setLoading(false);
          return;
        }
        setSession(data.session);
        loadAccess(data.session);
      })
      .catch((err) => {
        if (!mounted) return;
        setAuthError(err.message || 'Failed to inspect auth session.');
        setLoading(false);
      });

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((_event, nextSession) => {
      if (!mounted) return;
      setSession(nextSession);
      if (nextSession) {
        setLoading(true);
        loadAccess(nextSession);
      } else {
        setAccess(null);
        setLoading(false);
      }
    });

    return () => {
      mounted = false;
      subscription.unsubscribe();
    };
  }, [loadAccess]);

  const signIn = async (email, password) => {
    if (!supabase) throw new Error(getSupabaseConfigError() || 'Supabase is not configured.');
    const { data, error } = await supabase.auth.signInWithPassword({
      email: email.trim(),
      password,
    });
    if (error) throw error;
    return data;
  };

  const signOut = async () => {
    if (!supabase) return;
    await supabase.auth.signOut();
    setSession(null);
    setAccess(null);
  };

  const isStaffAuthorized = Boolean(
    access?.authenticated &&
      access?.is_active &&
      (access?.roles?.length || 0) > 0 &&
      (access?.roles?.includes('owner') || hasPermission(access, PERMISSIONS.STAFF_PANEL_ACCESS))
  );

  return (
    <StaffAuthContext.Provider
      value={{
        session,
        user: session?.user || null,
        access,
        profile: access?.profile || null,
        roles: access?.roles || [],
        permissions: access?.permissions || [],
        isStaffAuthorized,
        loading,
        authError,
        signIn,
        signOut,
        refreshAccess: () => loadAccess(session),
        can: (perm) => hasPermission(access, perm),
        canAny: (perms) => hasAnyPermission(access, perms),
      }}
    >
      {children}
    </StaffAuthContext.Provider>
  );
}

export function useStaffAuth() {
  const ctx = useContext(StaffAuthContext);
  if (!ctx) throw new Error('useStaffAuth must be used inside StaffAuthProvider');
  return ctx;
}
