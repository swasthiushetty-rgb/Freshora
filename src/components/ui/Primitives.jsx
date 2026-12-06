import { useEffect } from 'react';
import { AlertCircle, Inbox, Loader2, X } from 'lucide-react';

const BUTTON_VARIANTS = {
  primary: 'bg-navy text-white hover:bg-navy/90 disabled:bg-navy/40',
  accent: 'bg-yellow text-navy hover:bg-yellow/90 disabled:bg-yellow/40',
  secondary: 'bg-white text-navy border border-beige hover:bg-cream disabled:opacity-50',
  danger: 'bg-status-error text-white hover:bg-status-error/90 disabled:opacity-50',
  ghost: 'bg-transparent text-navy hover:bg-beige/40 disabled:opacity-50',
};

const BUTTON_SIZES = {
  sm: 'px-3 py-1.5 text-xs min-h-[34px]',
  md: 'px-4 py-2 text-sm min-h-[40px]',
  lg: 'px-5 py-2.5 text-sm min-h-[44px]',
};

export function Button({
  children,
  variant = 'primary',
  size = 'md',
  className = '',
  type = 'button',
  loading = false,
  disabled = false,
  ...props
}) {
  return (
    <button
      type={type}
      disabled={disabled || loading}
      className={`inline-flex items-center justify-center gap-2 rounded-full font-semibold transition-colors cursor-pointer disabled:cursor-not-allowed ${
        BUTTON_VARIANTS[variant] || BUTTON_VARIANTS.primary
      } ${BUTTON_SIZES[size] || BUTTON_SIZES.md} ${className}`}
      {...props}
    >
      {loading && <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />}
      {children}
    </button>
  );
}

const BADGE_STYLES = {
  neutral: 'bg-beige/60 text-navy border-beige',
  success: 'bg-status-success/10 text-status-success border-status-success/30',
  warning: 'bg-yellow-pale text-navy border-yellow/50',
  danger: 'bg-status-error/10 text-status-error border-status-error/30',
  info: 'bg-navy/10 text-navy border-navy/20',
  veg: 'bg-brand-green/10 text-brand-green border-brand-green/30',
  non_veg: 'bg-status-error/10 text-status-error border-status-error/30',
};

export function Badge({ children, tone = 'neutral', className = '' }) {
  return (
    <span
      className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-xs font-semibold ${
        BADGE_STYLES[tone] || BADGE_STYLES.neutral
      } ${className}`}
    >
      {children}
    </span>
  );
}

const STATUS_TONE_MAP = {
  active: 'success',
  delivered: 'success',
  paid: 'success',
  cod_collected: 'success',
  ready: 'success',
  pending: 'warning',
  accepted: 'info',
  preparing: 'info',
  out_for_delivery: 'info',
  draft: 'warning',
  archived: 'neutral',
  inactive: 'neutral',
  unpaid: 'warning',
  cod_pending: 'warning',
  sold_out: 'danger',
  cancelled: 'danger',
  rejected: 'danger',
  failed: 'danger',
};

export function StatusBadge({ status, label }) {
  const normalized = String(status || 'unknown').toLowerCase();
  const display = label || normalized.replace(/_/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase());
  return <Badge tone={STATUS_TONE_MAP[normalized] || 'neutral'}>{display}</Badge>;
}

export function Card({ children, className = '', title, subtitle, actions }) {
  return (
    <section className={`rounded-2xl border border-beige bg-white shadow-sm ${className}`}>
      {(title || actions) && (
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-beige px-5 py-4">
          <div>
            {title && <h2 className="text-base font-extrabold text-navy">{title}</h2>}
            {subtitle && <p className="text-xs text-muted mt-0.5">{subtitle}</p>}
          </div>
          {actions && <div className="flex items-center gap-2">{actions}</div>}
        </div>
      )}
      <div className="p-5">{children}</div>
    </section>
  );
}

export function KpiCard({ label, value, hint, icon: Icon, tone = 'neutral' }) {
  const accent =
    tone === 'warning'
      ? 'bg-yellow-pale text-navy'
      : tone === 'danger'
        ? 'bg-status-error/10 text-status-error'
        : tone === 'success'
          ? 'bg-status-success/10 text-status-success'
          : 'bg-peach text-navy';

  return (
    <div className="rounded-2xl border border-beige bg-white p-5 shadow-sm flex items-start justify-between gap-4">
      <div className="min-w-0">
        <p className="text-xs font-semibold uppercase tracking-wide text-muted">{label}</p>
        <p className="mt-2 font-heading text-2xl font-extrabold text-navy truncate">{value}</p>
        {hint && <p className="mt-1 text-xs text-muted">{hint}</p>}
      </div>
      {Icon && (
        <div className={`rounded-xl p-2.5 shrink-0 ${accent}`} aria-hidden="true">
          <Icon className="w-5 h-5" />
        </div>
      )}
    </div>
  );
}

export function PageHeader({ title, description, actions }) {
  return (
    <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 mb-6">
      <div>
        <h1 className="text-2xl font-extrabold text-navy">{title}</h1>
        {description && <p className="text-sm text-muted mt-1">{description}</p>}
      </div>
      {actions && <div className="flex flex-wrap items-center gap-2">{actions}</div>}
    </div>
  );
}

export function LoadingState({ message = 'Loading records...' }) {
  return (
    <div className="flex flex-col items-center justify-center py-12 text-center" role="status">
      <Loader2 className="w-7 h-7 animate-spin text-navy mb-3" aria-hidden="true" />
      <p className="text-sm font-medium text-muted">{message}</p>
    </div>
  );
}

export function EmptyState({ title = 'No records found', description, action }) {
  return (
    <div className="flex flex-col items-center justify-center rounded-2xl border border-dashed border-beige bg-cream/60 py-12 px-6 text-center">
      <Inbox className="w-8 h-8 text-muted mb-3" aria-hidden="true" />
      <h3 className="text-base font-bold text-navy">{title}</h3>
      {description && <p className="text-sm text-muted mt-1 max-w-md">{description}</p>}
      {action && <div className="mt-4">{action}</div>}
    </div>
  );
}

export function ErrorState({ title = 'Unable to load data', message, onRetry }) {
  return (
    <div
      role="alert"
      className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 rounded-2xl border border-status-error/30 bg-status-error/5 p-5"
    >
      <div className="flex items-start gap-3">
        <AlertCircle className="w-5 h-5 text-status-error shrink-0 mt-0.5" aria-hidden="true" />
        <div>
          <h3 className="text-sm font-bold text-navy">{title}</h3>
          {message && <p className="text-sm text-body mt-0.5">{message}</p>}
        </div>
      </div>
      {onRetry && (
        <Button variant="secondary" size="sm" onClick={onRetry}>
          Retry
        </Button>
      )}
    </div>
  );
}

export function Modal({ open, onClose, title, children, size = 'lg' }) {
  useEffect(() => {
    if (!open) return undefined;
    const onKeyDown = (e) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, onClose]);

  if (!open) return null;

  const widthClass =
    size === 'sm' ? 'max-w-md' : size === 'xl' ? 'max-w-4xl' : 'max-w-2xl';

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-navy/40 p-4 overflow-y-auto"
      role="dialog"
      aria-modal="true"
      aria-label={title}
    >
      <div className={`w-full ${widthClass} rounded-2xl border border-beige bg-white shadow-xl my-8`}>
        <div className="flex items-center justify-between border-b border-beige px-6 py-4">
          <h2 className="text-lg font-extrabold text-navy">{title}</h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close dialog"
            className="rounded-lg p-1.5 text-muted hover:bg-cream hover:text-navy"
          >
            <X className="w-5 h-5" />
          </button>
        </div>
        <div className="p-6 max-h-[80vh] overflow-y-auto">{children}</div>
      </div>
    </div>
  );
}

export function ConfirmDialog({
  open,
  onClose,
  onConfirm,
  title,
  message,
  confirmLabel = 'Confirm',
  variant = 'danger',
  loading = false,
}) {
  return (
    <Modal open={open} onClose={onClose} title={title} size="sm">
      <p className="text-sm text-body leading-relaxed">{message}</p>
      <div className="mt-6 flex justify-end gap-3">
        <Button variant="secondary" onClick={onClose} disabled={loading}>
          Cancel
        </Button>
        <Button variant={variant} onClick={onConfirm} loading={loading}>
          {confirmLabel}
        </Button>
      </div>
    </Modal>
  );
}
