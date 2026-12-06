export function Field({ id, label, required, error, hint, children }) {
  return (
    <div className="space-y-1.5">
      {label && (
        <label htmlFor={id} className="block text-xs font-bold uppercase tracking-wide text-navy">
          {label} {required && <span className="text-status-error">*</span>}
        </label>
      )}
      {children}
      {hint && !error && <p className="text-xs text-muted">{hint}</p>}
      {error && (
        <p className="text-xs font-medium text-status-error" role="alert">
          {error}
        </p>
      )}
    </div>
  );
}

const INPUT_CLASS =
  'w-full rounded-xl border border-beige bg-white px-3.5 py-2.5 text-sm text-body placeholder:text-muted/70 focus:border-navy focus:outline-none disabled:bg-cream disabled:cursor-not-allowed';

export function Input({ className = '', ...props }) {
  return <input className={`${INPUT_CLASS} ${className}`} {...props} />;
}

export function Textarea({ className = '', rows = 3, ...props }) {
  return <textarea rows={rows} className={`${INPUT_CLASS} ${className}`} {...props} />;
}

export function Select({ className = '', children, ...props }) {
  return (
    <select className={`${INPUT_CLASS} ${className}`} {...props}>
      {children}
    </select>
  );
}

export function Checkbox({ id, label, checked, onChange, disabled = false }) {
  return (
    <label
      htmlFor={id}
      className={`inline-flex items-center gap-2.5 text-sm font-medium text-body select-none ${
        disabled ? 'opacity-60 cursor-not-allowed' : 'cursor-pointer'
      }`}
    >
      <input
        id={id}
        type="checkbox"
        checked={Boolean(checked)}
        onChange={onChange}
        disabled={disabled}
        className="h-4 w-4 rounded border-beige text-navy focus:ring-navy"
      />
      <span>{label}</span>
    </label>
  );
}
