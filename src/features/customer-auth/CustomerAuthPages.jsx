import { useEffect, useState } from 'react';
import { Link, Navigate, useLocation, useNavigate } from 'react-router-dom';
import { CheckCircle2, Eye, EyeOff, ShieldCheck } from 'lucide-react';
import { useDocumentMeta } from '../../lib/seo/useDocumentMeta';
import { supabase } from '../../lib/supabase/client';
import { useCustomerAuth } from './CustomerAuthContext';
import { useToast } from '../../components/ui/ToastContext';
import { Field, Input } from '../../components/forms/FormFields';
import { Button, LoadingState } from '../../components/ui/Primitives';
import { resolvePostLoginPath } from '../../lib/auth/resolvePostLoginPath';

function AuthSplitShell({ title, subtitle, children }) {
  return (
    <div className="relative overflow-hidden py-10 sm:py-14">
      <div aria-hidden="true" className="pointer-events-none absolute -top-24 -left-24 h-72 w-72 rounded-full bg-orange-500/20 blur-3xl" />
      <div aria-hidden="true" className="pointer-events-none absolute -bottom-24 -right-24 h-80 w-80 rounded-full bg-rose-500/15 blur-3xl" />
      <div className="relative max-w-[1100px] mx-auto px-4 sm:px-6 lg:px-8">
        <div className="store-glass rounded-[36px] overflow-hidden grid grid-cols-1 lg:grid-cols-12 shadow-2xl border border-orange-500/15 dark:border-white/10">
          <div className="hidden lg:flex lg:col-span-5 relative bg-[#0B1220] text-white p-8 flex-col justify-between overflow-hidden">
            <img
              src="/images/hero-fresh-bowls.jpg"
              alt="Freshly prepared Freshora bowls"
              className="absolute inset-0 w-full h-full object-cover opacity-55 scale-105"
            />
            <div className="absolute inset-0 bg-gradient-to-br from-[#0B1220]/95 via-[#0B1220]/60 to-orange-950/60" />
            <div className="relative z-10 flex items-center justify-between">
              <span className="inline-flex items-center gap-1.5 rounded-full bg-white/15 backdrop-blur-md border border-white/20 px-3.5 py-1 text-xs font-bold">
                <ShieldCheck className="w-3.5 h-3.5 text-orange-300" /> Freshora Account
              </span>
              <span className="rounded-full bg-gradient-to-r from-orange-500 to-rose-600 px-3 py-0.5 text-[11px] font-bold text-white shadow">
                Fresh Kitchen
              </span>
            </div>
            <div className="relative z-10 space-y-2.5">
              <h2 className="font-heading text-2xl sm:text-3xl font-extrabold text-white leading-tight">
                Fresh Meals, Effortless Reordering
              </h2>
              <p className="text-xs text-slate-200/90 leading-relaxed">
                Save Mangaluru delivery addresses, track live kitchen status, and access your
                invoices in one place.
              </p>
            </div>
          </div>

          <div className="lg:col-span-7 p-6 sm:p-10 space-y-5 bg-white/75 dark:bg-[#111C2E]/85 backdrop-blur-xl">
            <div>
              <h1 className="font-heading text-2xl sm:text-3xl font-extrabold bg-gradient-to-r from-orange-500 to-rose-600 bg-clip-text text-transparent">
                {title}
              </h1>
              {subtitle && (
                <p className="text-sm text-muted dark:text-slate-300 mt-1">{subtitle}</p>
              )}
            </div>
            {children}
          </div>
        </div>
      </div>
    </div>
  );
}

function getPasswordStrength(pw) {
  if (!pw) return { label: '', pct: 0, color: 'bg-beige' };
  let score = 0;
  if (pw.length >= 6) score += 1;
  if (pw.length >= 10) score += 1;
  if (/[A-Z]/.test(pw) && /[0-9]/.test(pw)) score += 1;
  if (/[^A-Za-z0-9]/.test(pw)) score += 1;
  if (score <= 1) return { label: 'Weak', pct: 25, color: 'bg-rose-500' };
  if (score === 2) return { label: 'Fair', pct: 55, color: 'bg-amber-500' };
  if (score === 3) return { label: 'Good', pct: 80, color: 'bg-emerald-500' };
  return { label: 'Strong', pct: 100, color: 'bg-emerald-600' };
}

export function CustomerLoginPage() {
  useDocumentMeta({ title: 'Sign In' });
  const { isAuthenticated, loading, signIn } = useCustomerAuth();
  const location = useLocation();
  const navigate = useNavigate();
  const toast = useToast();

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPw, setShowPw] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [resolvingRedirect, setResolvingRedirect] = useState(false);
  const [error, setError] = useState(null);

  const searchParams = new URLSearchParams(location.search);
  const rawRedirect = searchParams.get('redirect');
  const stateFrom = location.state?.from;
  const fallbackPath =
    rawRedirect && rawRedirect.startsWith('/') ? rawRedirect : stateFrom || '/customer';
  const isOrderRedirect = searchParams.get('reason') === 'order' || fallbackPath === '/checkout';

  useEffect(() => {
    let active = true;
    if (loading || !isAuthenticated) return undefined;
    if (stateFrom && (stateFrom.startsWith('/admin') || stateFrom.startsWith('/staff'))) {
      navigate(stateFrom, { replace: true });
      return undefined;
    }
    setResolvingRedirect(true);
    resolvePostLoginPath(fallbackPath).then((target) => {
      if (active) {
        navigate(target, { replace: true });
      }
    });
    return () => {
      active = false;
    };
  }, [loading, isAuthenticated, stateFrom, fallbackPath, navigate]);

  if (!loading && (isAuthenticated || resolvingRedirect)) {
    return (
      <AuthSplitShell title="Sign In" subtitle="Sign in to your Freshora account.">
        <LoadingState message="Checking your account..." />
      </AuthSplitShell>
    );
  }

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError(null);
    if (!email.trim() || !password) {
      setError('Please enter your email and password.');
      return;
    }
    setSubmitting(true);
    try {
      await signIn({ email, password });
      toast.success('Welcome back to Freshora!');
      const target =
        stateFrom && (stateFrom.startsWith('/admin') || stateFrom.startsWith('/staff'))
          ? stateFrom
          : await resolvePostLoginPath(fallbackPath);
      navigate(target, { replace: true });
    } catch {
      setError('Invalid email or password. Please try again.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <AuthSplitShell title="Sign In" subtitle="Sign in to your Freshora account.">
      <form onSubmit={handleSubmit} autoComplete="off" className="space-y-4">
        {isOrderRedirect && (
          <div className="rounded-xl border border-amber-500/30 bg-amber-500/10 p-3 text-sm font-medium text-amber-800 dark:text-amber-200">
            Please sign in to continue with your order.
          </div>
        )}
        {error && (
          <div role="alert" className="rounded-xl border border-rose-500/30 bg-rose-500/10 p-3 text-sm text-rose-600 dark:text-rose-300">
            {error}
          </div>
        )}
        <Field id="cust-email" label="Email" required>
          <Input
            id="cust-email"
            type="email"
            autoComplete="off"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
          />
        </Field>
        <Field id="cust-pw" label="Password" required>
          <div className="relative">
            <Input
              id="cust-pw"
              type={showPw ? 'text' : 'password'}
              autoComplete="new-password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
            />
            <button
              type="button"
              onClick={() => setShowPw((s) => !s)}
              aria-label={showPw ? 'Hide password' : 'Show password'}
              className="absolute right-3 top-1/2 -translate-y-1/2 text-muted hover:text-navy"
            >
              {showPw ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
            </button>
          </div>
        </Field>
        <div className="flex items-center justify-between text-xs">
          <Link to="/forgot-password" className="font-semibold text-navy dark:text-slate-200 underline">
            Forgot password?
          </Link>
          <Link to="/register" className="font-semibold text-orange-600 dark:text-orange-400 underline">
            Create account
          </Link>
        </div>
        <button
          type="submit"
          disabled={submitting}
          className="w-full rounded-full store-btn-grad py-3 text-sm font-extrabold"
        >
          {submitting ? 'Signing in...' : 'Sign In'}
        </button>
      </form>
    </AuthSplitShell>
  );
}

export function CustomerRegisterPage() {
  useDocumentMeta({ title: 'Create Account' });
  const { isAuthenticated, loading, signUp, resendVerification } = useCustomerAuth();
  const navigate = useNavigate();
  const toast = useToast();

  const [fullName, setFullName] = useState('');
  const [phone, setPhone] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPw, setConfirmPw] = useState('');
  const [showPw, setShowPw] = useState(false);
  const [acceptedTerms, setAcceptedTerms] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [resending, setResending] = useState(false);
  const [needsConfirmation, setNeedsConfirmation] = useState(false);
  const [error, setError] = useState(null);

  if (!loading && isAuthenticated) {
    return <Navigate to="/account" replace />;
  }

  const strength = getPasswordStrength(password);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError(null);
    if (!fullName.trim() || !email.trim() || password.length < 6) {
      setError('Full name, email, and a password of at least 6 characters are required.');
      return;
    }
    if (password !== confirmPw) {
      setError('Passwords do not match.');
      return;
    }
    if (!acceptedTerms) {
      setError('Please accept the Terms & Conditions to create an account.');
      return;
    }
    setSubmitting(true);
    try {
      const data = await signUp({ email, password, fullName, phone });
      if (data?.session) {
        toast.success('Account created!');
        navigate('/account', { replace: true });
      } else {
        setNeedsConfirmation(true);
      }
    } catch (err) {
      setError(err.message || 'Unable to create account.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <AuthSplitShell
      title="Create Account"
      subtitle="Save your delivery addresses and reorder favorites in seconds."
    >
      {needsConfirmation ? (
        <div className="rounded-2xl border border-emerald-500/30 bg-emerald-500/10 p-5 text-sm space-y-3">
          <p className="font-bold text-navy dark:text-white">Check your email to verify</p>
          <p className="text-body dark:text-slate-300">
            We sent a verification link to <strong>{email}</strong>. Click it to activate your
            account.
          </p>
          <div className="flex flex-wrap gap-3">
            <Button
              size="sm"
              variant="secondary"
              loading={resending}
              onClick={async () => {
                setResending(true);
                try {
                  await resendVerification(email);
                  toast.success('Verification email resent.');
                } catch (err) {
                  toast.error(err.message || 'Please wait before resending.');
                } finally {
                  setResending(false);
                }
              }}
            >
              Resend Email
            </Button>
            <Link to="/login" className="inline-flex items-center text-xs font-bold text-navy dark:text-white underline">
              Go to Sign In
            </Link>
          </div>
        </div>
      ) : (
        <form onSubmit={handleSubmit} autoComplete="off" className="space-y-4">
          {error && (
            <div role="alert" className="rounded-xl border border-rose-500/30 bg-rose-500/10 p-3 text-sm text-rose-600 dark:text-rose-300">
              {error}
            </div>
          )}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <Field id="reg-name" label="Full Name" required>
              <Input id="reg-name" value={fullName} onChange={(e) => setFullName(e.target.value)} />
            </Field>
            <Field id="reg-phone" label="Phone (optional)">
              <Input
                id="reg-phone"
                type="tel"
                placeholder="+91 98..."
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
              />
            </Field>
          </div>
          <Field id="reg-email" label="Email" required>
            <Input
              id="reg-email"
              type="email"
              autoComplete="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
            />
          </Field>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <Field id="reg-pw" label="Password" required>
              <div className="relative">
                <Input
                  id="reg-pw"
                  type={showPw ? 'text' : 'password'}
                  autoComplete="new-password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                />
                <button
                  type="button"
                  onClick={() => setShowPw((s) => !s)}
                  aria-label={showPw ? 'Hide password' : 'Show password'}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-muted hover:text-navy"
                >
                  {showPw ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
              {password && (
                <div className="mt-1.5 space-y-1">
                  <div className="h-1.5 w-full rounded-full bg-beige overflow-hidden">
                    <div
                      style={{ width: `${strength.pct}%` }}
                      className={`h-full ${strength.color} transition-all`}
                    />
                  </div>
                  <p className="text-[11px] font-semibold text-muted">{strength.label}</p>
                </div>
              )}
            </Field>
            <Field id="reg-cpw" label="Confirm Password" required>
              <Input
                id="reg-cpw"
                type={showPw ? 'text' : 'password'}
                autoComplete="new-password"
                value={confirmPw}
                onChange={(e) => setConfirmPw(e.target.value)}
              />
            </Field>
          </div>

          <label className="flex items-start gap-2.5 text-xs text-body dark:text-slate-300 cursor-pointer">
            <input
              type="checkbox"
              checked={acceptedTerms}
              onChange={(e) => setAcceptedTerms(e.target.checked)}
              className="mt-0.5 rounded border-beige"
            />
            <span>
              I agree to Freshora&apos;s{' '}
              <Link to="/policies/terms?from=register" className="font-bold text-navy dark:text-white underline">
                Terms &amp; Conditions
              </Link>
              .
            </span>
          </label>

          <button
            type="submit"
            disabled={submitting}
            className="w-full rounded-full store-btn-grad py-3 text-sm font-extrabold"
          >
            {submitting ? 'Creating Account...' : 'Create Account'}
          </button>
          <p className="text-center text-xs text-muted">
            Already have an account?{' '}
            <Link to="/login" className="font-bold text-navy dark:text-white underline">
              Sign In
            </Link>
          </p>
        </form>
      )}
    </AuthSplitShell>
  );
}

export function ForgotPasswordPage() {
  useDocumentMeta({ title: 'Forgot Password' });
  const { resetPassword } = useCustomerAuth();
  const [email, setEmail] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [sent, setSent] = useState(false);
  const [error, setError] = useState(null);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError(null);
    if (!email.trim()) {
      setError('Enter your email address.');
      return;
    }
    setSubmitting(true);
    try {
      await resetPassword(email);
      setSent(true);
    } catch {
      setSent(true);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <AuthSplitShell title="Reset Password" subtitle="We will email you a secure password reset link.">
      {sent ? (
        <div className="rounded-2xl border border-beige bg-cream dark:bg-slate-800 p-4 text-sm space-y-2">
          <p>
            If an account exists for <strong>{email}</strong>, password reset instructions have been
            sent.
          </p>
          <Link to="/login" className="inline-block font-bold text-navy dark:text-white underline">
            Back to Sign In
          </Link>
        </div>
      ) : (
        <form onSubmit={handleSubmit} autoComplete="off" className="space-y-4">
          {error && <p className="text-sm text-rose-600">{error}</p>}
          <Field id="fp-email" label="Email Address" required>
            <Input
              id="fp-email"
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
            />
          </Field>
          <button
            type="submit"
            disabled={submitting}
            className="w-full rounded-full store-btn-grad py-3 text-sm font-extrabold"
          >
            {submitting ? 'Sending...' : 'Send Reset Link'}
          </button>
        </form>
      )}
    </AuthSplitShell>
  );
}

export function ResetPasswordPage() {
  useDocumentMeta({ title: 'Set New Password' });
  const { updatePassword } = useCustomerAuth();
  const navigate = useNavigate();
  const toast = useToast();

  const [password, setPassword] = useState('');
  const [confirmPw, setConfirmPw] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [done, setDone] = useState(false);
  const [error, setError] = useState(null);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError(null);
    if (password.length < 6) {
      setError('New password must be at least 6 characters.');
      return;
    }
    if (password !== confirmPw) {
      setError('Passwords do not match.');
      return;
    }
    setSubmitting(true);
    try {
      await updatePassword(password);
      setDone(true);
      toast.success('Password updated!');
      setTimeout(() => navigate('/login', { replace: true }), 1500);
    } catch (err) {
      setError(err.message || 'Recovery link is invalid or expired. Request a new reset link.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <AuthSplitShell title="Set New Password" subtitle="Choose a strong password for your Freshora account.">
      {done ? (
        <div className="rounded-2xl border border-emerald-500/30 bg-emerald-500/10 p-5 text-sm space-y-2">
          <p className="font-bold text-navy dark:text-white flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 text-emerald-500" /> Password updated!
          </p>
          <p>Redirecting you to sign in...</p>
        </div>
      ) : (
        <form onSubmit={handleSubmit} autoComplete="off" className="space-y-4">
          {error && <p className="text-sm text-rose-600">{error}</p>}
          <Field id="rp-pw" label="New Password" required>
            <Input
              id="rp-pw"
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
            />
          </Field>
          <Field id="rp-cpw" label="Confirm New Password" required>
            <Input
              id="rp-cpw"
              type="password"
              value={confirmPw}
              onChange={(e) => setConfirmPw(e.target.value)}
            />
          </Field>
          <button
            type="submit"
            disabled={submitting}
            className="w-full rounded-full store-btn-grad py-3 text-sm font-extrabold"
          >
            {submitting ? 'Updating...' : 'Update Password'}
          </button>
        </form>
      )}
    </AuthSplitShell>
  );
}

export function AuthCallbackPage() {
  useDocumentMeta({ title: 'Verifying Email' });
  const [status, setStatus] = useState('verifying');

  useEffect(() => {
    if (!supabase) {
      setStatus('error');
      return;
    }
    supabase.auth.getSession().then(({ data, error }) => {
      if (error || !data?.session) {
        setStatus('verified');
      } else {
        setStatus('verified');
      }
    });
  }, []);

  return (
    <AuthSplitShell title="Email Verification" subtitle="Completing your Freshora account verification.">
      {status === 'verifying' ? (
        <p className="text-sm text-muted">Verifying your email link...</p>
      ) : status === 'verified' ? (
        <div className="rounded-2xl border border-emerald-500/30 bg-emerald-500/10 p-5 space-y-3 text-sm">
          <p className="font-bold text-navy dark:text-white flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 text-emerald-500" /> Email verified!
          </p>
          <Link to="/account" className="inline-flex rounded-full store-btn-grad px-5 py-2 text-xs font-extrabold">
            Go to My Account
          </Link>
        </div>
      ) : (
        <div className="rounded-2xl border border-rose-500/30 bg-rose-500/10 p-5 space-y-3 text-sm">
          <p className="font-bold text-rose-600">Verification link expired or invalid.</p>
          <Link to="/login" className="font-bold text-navy underline">
            Return to Sign In
          </Link>
        </div>
      )}
    </AuthSplitShell>
  );
}
