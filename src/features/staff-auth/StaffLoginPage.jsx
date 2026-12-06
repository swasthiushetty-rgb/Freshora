import { useState } from 'react';
import { Navigate } from 'react-router-dom';
import { LockKeyhole, ShieldAlert } from 'lucide-react';
import { useStaffAuth } from './StaffAuthContext';
import { getSupabaseConfigError, isSupabaseConfigured } from '../../lib/supabase/client';
import { Field, Input } from '../../components/forms/FormFields';
import { Button, ErrorState } from '../../components/ui/Primitives';

export function StaffLoginPage() {
  const { session, isStaffAuthorized, loading, authError, signIn, signOut, access } =
    useStaffAuth();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState(null);

  if (!loading && session && isStaffAuthorized) {
    return <Navigate to="/staff" replace />;
  }

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError(null);
    if (!email.trim() || !password) {
      setError('Enter your work email and password.');
      return;
    }
    setSubmitting(true);
    try {
      await signIn(email, password);
    } catch (err) {
      setError(err.message || 'Sign in failed.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen bg-cream flex items-center justify-center p-4">
      <div className="w-full max-w-md rounded-3xl border border-beige bg-white p-8 shadow-sm">
        <div className="flex flex-col items-center text-center mb-6">
          <img
            src="/freshora-logo.png"
            alt="Freshora"
            className="h-14 w-auto object-contain mb-3"
          />
          <span className="inline-flex items-center gap-1.5 rounded-full bg-peach px-3 py-1 text-xs font-bold text-navy">
            <LockKeyhole className="w-3.5 h-3.5" aria-hidden="true" />
            Staff Operations Workspace
          </span>
          <h1 className="mt-3 text-2xl font-extrabold text-navy">Freshora Staff Sign In</h1>
          <p className="mt-1 text-sm text-muted">
            Provisioned operational staff only. Public registration is disabled.
          </p>
        </div>

        {!isSupabaseConfigured && (
          <ErrorState title="Supabase configuration missing" message={getSupabaseConfigError()} />
        )}

        {session && !loading && !isStaffAuthorized && (
          <div className="space-y-4 rounded-2xl border border-status-error/30 bg-status-error/5 p-4 text-sm">
            <div className="flex items-start gap-2.5">
              <ShieldAlert className="w-5 h-5 text-status-error shrink-0 mt-0.5" />
              <div>
                <p className="font-bold text-navy">Staff workspace access denied</p>
                <p className="text-body mt-1">
                  Signed in as <strong>{session.user?.email}</strong>, but your account is{' '}
                  {access?.staff_status && access.staff_status !== 'active'
                    ? `currently "${access.staff_status}"`
                    : 'not assigned an active staff role with staff.panel.access'}
                  . Contact your Owner or Supervisor.
                </p>
              </div>
            </div>
            <Button variant="secondary" className="w-full" onClick={signOut}>
              Sign Out
            </Button>
          </div>
        )}

        {isSupabaseConfigured && (!session || isStaffAuthorized) && (
          <form onSubmit={handleSubmit} className="space-y-4">
            {(error || authError) && (
              <div
                role="alert"
                className="rounded-xl border border-status-error/30 bg-status-error/5 px-3.5 py-2.5 text-sm text-status-error font-medium"
              >
                {error || authError}
              </div>
            )}

            <Field id="staff-email" label="Work Email" required>
              <Input
                id="staff-email"
                type="email"
                autoComplete="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                disabled={submitting}
              />
            </Field>
            <Field id="staff-pw" label="Password" required>
              <Input
                id="staff-pw"
                type="password"
                autoComplete="current-password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                disabled={submitting}
              />
            </Field>
            <Button type="submit" variant="primary" size="lg" className="w-full" loading={submitting}>
              Sign In to Staff Workspace
            </Button>
          </form>
        )}
      </div>
    </div>
  );
}
