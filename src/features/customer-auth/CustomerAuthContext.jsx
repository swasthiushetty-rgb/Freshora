import { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { getSupabaseConfigError, isSupabaseConfigured, supabase } from '../../lib/supabase/client';

const CustomerAuthContext = createContext(null);

export function CustomerAuthProvider({ children }) {
  const [session, setSession] = useState(null);
  const [profile, setProfile] = useState(null);
  const [loading, setLoading] = useState(true);

  const loadProfile = useCallback(async (currentSession) => {
    if (!supabase || !currentSession?.user) {
      setProfile(null);
      setLoading(false);
      return;
    }
    try {
      const { data, error } = await supabase
        .from('profiles')
        .select('id, email, full_name, phone, is_active, whatsapp_opt_in, created_at')
        .eq('id', currentSession.user.id)
        .maybeSingle();
      if (error) throw error;
      setProfile(data || null);
    } catch {
      setProfile(null);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (!isSupabaseConfigured || !supabase) {
      setLoading(false);
      return undefined;
    }
    let mounted = true;
    supabase.auth
      .getSession()
      .then(({ data }) => {
        if (!mounted) return;
        setSession(data.session);
        loadProfile(data.session);
      })
      .catch(() => {
        if (mounted) setLoading(false);
      });

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((_event, nextSession) => {
      if (!mounted) return;
      setSession(nextSession);
      if (nextSession) {
        setLoading(true);
        loadProfile(nextSession);
      } else {
        setProfile(null);
        setLoading(false);
      }
    });

    return () => {
      mounted = false;
      subscription.unsubscribe();
    };
  }, [loadProfile]);

  const signUp = async ({ email, password, fullName, phone }) => {
    if (!supabase) throw new Error(getSupabaseConfigError() || 'Supabase not configured.');
    const { data, error } = await supabase.auth.signUp({
      email: email.trim(),
      password,
      options: {
        data: {
          full_name: fullName.trim(),
          phone: phone?.trim() || '',
        },
      },
    });
    if (error) throw error;
    if (data?.user && phone?.trim()) {
      await supabase
        .from('profiles')
        .update({ full_name: fullName.trim(), phone: phone.trim() })
        .eq('id', data.user.id);
    }
    return data;
  };

  const signIn = async ({ email, password }) => {
    if (!supabase) throw new Error(getSupabaseConfigError() || 'Supabase not configured.');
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
    setProfile(null);
  };

  const resetPassword = async (email) => {
    if (!supabase) throw new Error(getSupabaseConfigError() || 'Supabase not configured.');
    const { error } = await supabase.auth.resetPasswordForEmail(email.trim(), {
      redirectTo: `${window.location.origin}/reset-password`,
    });
    if (error) throw error;
  };

  const updatePassword = async (newPassword) => {
    if (!supabase) throw new Error(getSupabaseConfigError() || 'Supabase not configured.');
    const { error } = await supabase.auth.updateUser({ password: newPassword });
    if (error) throw error;
  };

  const resendVerification = async (email) => {
    if (!supabase) throw new Error(getSupabaseConfigError() || 'Supabase not configured.');
    const { error } = await supabase.auth.resend({
      type: 'signup',
      email: email.trim(),
      options: { emailRedirectTo: `${window.location.origin}/auth/callback` },
    });
    if (error) throw error;
  };

  const updateProfile = async (updates) => {
    if (!supabase || !session?.user) throw new Error('Please sign in first.');
    const { error } = await supabase
      .from('profiles')
      .update({
        full_name: updates.full_name?.trim() ?? '',
        phone: updates.phone?.trim() || null,
        whatsapp_opt_in: Boolean(updates.whatsapp_opt_in),
      })
      .eq('id', session.user.id);
    if (error) throw error;
    await loadProfile(session);
  };

  return (
    <CustomerAuthContext.Provider
      value={{
        session,
        user: session?.user || null,
        profile,
        isAuthenticated: Boolean(session?.user),
        loading,
        signUp,
        signIn,
        signOut,
        resetPassword,
        updatePassword,
        resendVerification,
        updateProfile,
        refreshProfile: () => loadProfile(session),
      }}
    >
      {children}
    </CustomerAuthContext.Provider>
  );
}

export function useCustomerAuth() {
  const ctx = useContext(CustomerAuthContext);
  if (!ctx) throw new Error('useCustomerAuth must be used inside CustomerAuthProvider');
  return ctx;
}
