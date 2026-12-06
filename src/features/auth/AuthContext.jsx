import { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { getSupabaseConfigError, isSupabaseConfigured, supabase } from '../../lib/supabase/client';
import { hasAnyPermission, hasPermission, PERMISSIONS } from '../../lib/permissions/permissions';
import { isAdminPanelAuthorized as checkAdminPanelAuthorized } from '../../lib/auth/resolvePostLoginPath';

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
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
      setAuthError(err.message || 'Unable to verify administrator permissions.');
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

  const refreshAccess = useCallback(() => loadAccess(session), [loadAccess, session]);

  const isAdminPanelAuthorized = checkAdminPanelAuthorized(access);

  const value = {
    session,
    user: session?.user || null,
    access,
    profile: access?.profile || null,
    roles: access?.roles || [],
    permissions: access?.permissions || [],
    isStaff: isAdminPanelAuthorized,
    loading,
    authError,
    signIn,
    signOut,
    refreshAccess,
    can: (perm) => hasPermission(access, perm),
    canAny: (perms) => hasAnyPermission(access, perms),
  };

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside AuthProvider');
  return ctx;
}
