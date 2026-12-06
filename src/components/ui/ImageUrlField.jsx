import { useEffect, useState } from 'react';
import { CheckCircle2, Image as ImageIcon, Loader2, X, AlertCircle } from 'lucide-react';

export function ImageUrlField({
  label = 'Image URL (HTTPS)',
  value = '',
  onChange,
  placeholder = 'https://images.unsplash.com/...',
  disabled = false,
}) {
  const [status, setStatus] = useState('idle'); // idle | loading | valid | error

  useEffect(() => {
    if (!value || !value.trim()) {
      setStatus('idle');
      return;
    }
    let url;
    try {
      url = new URL(value.trim());
    } catch {
      setStatus('error');
      return;
    }
    if (url.protocol !== 'https:' && !value.trim().startsWith('/')) {
      setStatus('error');
      return;
    }
    setStatus('loading');
    const img = new window.Image();
    let active = true;
    img.onload = () => {
      if (active) setStatus('valid');
    };
    img.onerror = () => {
      if (active) setStatus('error');
    };
    img.src = value.trim();
    return () => {
      active = false;
    };
  }, [value]);

  return (
    <div className="space-y-2">
      {label && (
        <label className="block text-xs font-bold uppercase tracking-wider text-muted dark:text-slate-300">
          {label}
        </label>
      )}
      <div className="relative flex items-center">
        <input
          type="url"
          value={value || ''}
          onChange={(e) => onChange?.(e.target.value)}
          placeholder={placeholder}
          disabled={disabled}
          className="w-full rounded-xl border border-beige dark:border-slate-700 bg-white dark:bg-slate-900 px-3.5 py-2.5 pr-16 text-sm text-navy dark:text-slate-100 placeholder:text-muted/70 focus:outline-none focus:ring-2 focus:ring-orange-500/40"
        />
        <div className="absolute right-2 flex items-center gap-1.5">
          {status === 'loading' && <Loader2 className="w-4 h-4 animate-spin text-orange-500" />}
          {status === 'valid' && <CheckCircle2 className="w-4 h-4 text-emerald-500" />}
          {status === 'error' && <AlertCircle className="w-4 h-4 text-rose-500" />}
          {value && !disabled && (
            <button
              type="button"
              onClick={() => onChange?.('')}
              aria-label="Clear image URL"
              className="rounded-lg p-1 text-muted hover:text-navy dark:hover:text-white"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          )}
        </div>
      </div>
      {status === 'error' && (
        <p className="text-xs text-rose-600 dark:text-rose-400">
          Please enter a valid, reachable HTTPS image URL.
        </p>
      )}
      {status === 'valid' && value && (
        <div className="rounded-xl border border-beige dark:border-slate-700 overflow-hidden bg-cream/50 dark:bg-slate-900/50 w-28 h-20 flex items-center justify-center">
          <img src={value} alt="Preview" className="w-full h-full object-cover" />
        </div>
      )}
      {status === 'idle' && (
        <p className="text-[11px] text-muted dark:text-slate-400 inline-flex items-center gap-1">
          <ImageIcon className="w-3 h-3" /> Paste an external HTTPS image URL.
        </p>
      )}
    </div>
  );
}
