const inrFormatter = new Intl.NumberFormat('en-IN', {
  style: 'currency',
  currency: 'INR',
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
});

const istDateTimeFormatter = new Intl.DateTimeFormat('en-IN', {
  timeZone: 'Asia/Kolkata',
  year: 'numeric',
  month: 'short',
  day: '2-digit',
  hour: '2-digit',
  minute: '2-digit',
  hour12: true,
});

const istDateFormatter = new Intl.DateTimeFormat('en-IN', {
  timeZone: 'Asia/Kolkata',
  year: 'numeric',
  month: 'short',
  day: '2-digit',
});

export function formatPaiseToINR(paise) {
  if (paise === null || paise === undefined || Number.isNaN(Number(paise))) {
    return '—';
  }
  return inrFormatter.format(Number(paise) / 100);
}

export function rupeesInputToPaise(input) {
  if (input === '' || input === null || input === undefined) return null;
  const num = Number(input);
  if (!Number.isFinite(num) || num < 0) return null;
  return Math.round(num * 100);
}

export function paiseToRupeesInput(paise) {
  if (paise === null || paise === undefined || Number.isNaN(Number(paise))) return '';
  return (Number(paise) / 100).toFixed(2);
}

export function formatISTDateTime(value) {
  if (!value) return '—';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return '—';
  return istDateTimeFormatter.format(date);
}

export function formatISTDate(value) {
  if (!value) return '—';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return '—';
  return istDateFormatter.format(date);
}

export function slugify(value) {
  return String(value || '')
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
}
