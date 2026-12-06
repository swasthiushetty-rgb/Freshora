import { useState } from 'react';
import { Link, Navigate } from 'react-router-dom';
import { LockKeyhole, Moon, ShieldAlert, Sparkles, Sun } from 'lucide-react';
import { useAuth } from './AuthContext';
import { getSupabaseConfigError, isSupabaseConfigured } from '../../lib/supabase/client';
import { Field, Input } from '../../components/forms/FormFields';
import { Button, ErrorState } from '../../components/ui/Primitives';
import { AdminThemeProvider } from '../../components/admin/AdminThemeContext';
import { useAdminTheme } from '../../components/admin/useAdminTheme';

function LoginInner() {
  const { session, isStaff, loading, authError, signIn, signOut } = useAuth();
  const { dark, toggleTheme } = useAdminTheme();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState(null);

  if (!loading && session && isStaff) {
    return <Navigate to="/admin" replace />;
  }

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError(null);
    if (!email.trim() || !password) {
      setError('Please enter both your email and password.');
      return;
    }
    setSubmitting(true);
    try {
      await signIn(email, password);
    } catch (err) {
      setError(err.message || 'Sign in failed. Check your credentials.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen grid grid-cols-1 lg:grid-cols-12">
      {/* Left Visual Culinary Showcase */}
      <div className="hidden lg:flex lg:col-span-6 relative overflow-hidden bg-slate-950 text-white p-12 flex-col justify-between">
        <img
          src="/images/hero-fresh-bowls.jpg"
          alt="Freshora fresh culinary bowls"
          className="absolute inset-0 h-full w-full object-cover opacity-55"
        />
        <div
          aria-hidden="true"
          className="absolute inset-0 bg-gradient-to-br from-slate-950/90 via-slate-900/70 to-orange-950/70"
        />

        <div className="relative z-10 flex items-center gap-3">
          <div className="rounded-2xl bg-white p-2 shadow-lg">
            <img src="/freshora-logo.png" alt="Freshora" className="h-10 w-auto object-contain" />
          </div>
          <div>
            <p className="font-heading text-lg font-black tracking-tight">Freshora</p>
            <p className="text-[11px] font-bold uppercase tracking-widest text-orange-400">
              Operations Command
            </p>
          </div>
        </div>

        <div className="relative z-10 max-w-lg space-y-4">
          <span className="inline-flex items-center gap-1.5 rounded-full bg-white/10 backdrop-blur-md border border-white/15 px-3.5 py-1 text-xs font-bold text-orange-300">
            <Sparkles className="w-3.5 h-3.5" /> Unified Storefront &amp; Kitchen Control
          </span>
          <h2 className="font-heading text-4xl font-black leading-tight text-white">
            Manage menus, live stock, orders &amp; growth in one workspace.
          </h2>
          <p className="text-sm text-slate-300 leading-relaxed">
            Built with role-scoped PostgreSQL security, atomic inventory audits, and real-time
            delivery controls for Mangaluru operations.
          </p>
        </div>

        <p className="relative z-10 text-xs text-slate-400">
          Authorized Freshora administrators &amp; owners only.
        </p>
      </div>

      {/* Right Glass Login Card */}
      <div className="lg:col-span-6 flex flex-col items-center justify-center p-6 sm:p-10 relative overflow-hidden">
        <div aria-hidden="true" className="pointer-events-none absolute -top-20 -right-20 h-72 w-72 rounded-full bg-orange-500/20 blur-3xl" />
        <div aria-hidden="true" className="pointer-events-none absolute -bottom-24 -left-20 h-72 w-72 rounded-full bg-rose-500/15 blur-3xl" />
        <button
          type="button"
          onClick={toggleTheme}
          aria-label="Toggle theme"
          className="absolute top-5 right-5 admin-glass p-2.5 text-slate-600 dark:text-slate-300 hover:scale-105 transition-transform"
        >
          {dark ? <Sun className="w-4 h-4 text-amber-400" /> : <Moon className="w-4 h-4" />}
        </button>

        <div className="w-full max-w-md admin-glass p-8 space-y-6 admin-page-enter">
          <div className="flex flex-col items-center text-center">
            <div className="lg:hidden mb-3 rounded-2xl bg-white p-2 shadow-sm">
              <img
                src="/freshora-logo.png"
                alt="Freshora — Eat Fresh. Live Healthy."
                className="h-12 w-auto object-contain"
              />
            </div>
            <span className="inline-flex items-center gap-1.5 rounded-full bg-orange-500/15 px-3 py-1 text-xs font-extrabold text-orange-600 dark:text-orange-300">
              <LockKeyhole className="w-3.5 h-3.5" aria-hidden="true" />
              Admin Panel Access
            </span>
            <h1 className="mt-3 text-2xl font-black text-slate-900 dark:text-white">
              Sign in to <span className="admin-gradient-text">Freshora Admin</span>
            </h1>
            <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
              Public admin signup is disabled. Use your owner or admin credentials.
            </p>
          </div>

          {!isSupabaseConfigured && (
            <ErrorState
              title="Supabase configuration missing"
              message={getSupabaseConfigError()}
            />
          )}

          {session && !loading && !isStaff && (
            <div className="space-y-4 rounded-2xl border border-rose-500/30 bg-rose-500/10 p-4 text-sm">
              <div className="flex items-start gap-2.5">
                <ShieldAlert className="w-5 h-5 text-rose-500 shrink-0 mt-0.5" />
                <div>
                  <p className="font-bold text-slate-900 dark:text-white">
                    Administrator access not granted
                  </p>
                  <p className="text-slate-600 dark:text-slate-300 mt-1 text-xs">
                    Signed in as {session.user?.email}, but your account lacks{' '}
                    <code>admin.panel.access</code> or is inactive.
                  </p>
                </div>
              </div>
              <Button variant="secondary" className="w-full" onClick={signOut}>
                Sign Out
              </Button>
            </div>
          )}

          {isSupabaseConfigured && (!session || isStaff) && (
            <form onSubmit={handleSubmit} autoComplete="off" className="space-y-4">
              {(error || authError) && (
                <div
                  role="alert"
                  className="rounded-xl border border-rose-500/30 bg-rose-500/10 px-3.5 py-2.5 text-sm text-rose-600 dark:text-rose-300 font-medium"
                >
                  {error || authError}
                </div>
              )}

              <Field id="login-email" label="Work Email" required>
                <Input
                  id="login-email"
                  type="email"
                  autoComplete="off"
                  placeholder="owner@freshora.in"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  disabled={submitting}
                />
              </Field>

              <Field id="login-password" label="Password" required>
                <Input
                  id="login-password"
                  type="password"
                  autoComplete="new-password"
                  placeholder="Enter your password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  disabled={submitting}
                />
              </Field>

              <button
                type="submit"
                disabled={submitting}
                className="w-full rounded-xl admin-btn-gradient py-3 text-sm font-extrabold text-white cursor-pointer disabled:opacity-50"
              >
                {submitting ? 'Signing in...' : 'Sign In to Dashboard'}
              </button>
              <Link
                to="/"
                className="block w-full text-center rounded-xl border border-slate-200 dark:border-slate-700 py-2.5 text-xs font-bold text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
              >
                Back to Homepage
              </Link>
            </form>
          )}
        </div>
      </div>
    </div>
  );
}

export function LoginPage() {
  return (
    <AdminThemeProvider>
      <LoginInner />
    </AdminThemeProvider>
  );
}
