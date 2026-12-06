import { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { FileText, Printer, ArrowLeft, ShieldCheck, X } from 'lucide-react';
import { supabase } from '../../lib/supabase/client';
import { useDocumentMeta } from '../../lib/seo/useDocumentMeta';
import { useStorefrontConfig } from '../../components/customer/CustomerLayout';
import { resolveContact } from '../../config/storefront';

const POLICY_TITLES = {
  privacy: 'Privacy Policy',
  terms: 'Terms & Conditions',
  delivery: 'Delivery Policy',
  shipping: 'Delivery Policy',
  refunds: 'Cancellation & Refund Policy',
  allergen: 'Allergen & Dietary Notice',
};

function slugifyHeading(text) {
  return String(text || '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
}

function parsePolicyBlocks(markdown) {
  if (!markdown) return { toc: [], blocks: [] };
  const lines = markdown.split(/\r?\n/);
  const toc = [];
  const blocks = [];
  let paragraphLines = [];

  const flushParagraph = () => {
    if (paragraphLines.length > 0) {
      blocks.push({ type: 'p', text: paragraphLines.join(' ').trim() });
      paragraphLines = [];
    }
  };

  for (const rawLine of lines) {
    const line = rawLine.trim();
    if (!line) {
      flushParagraph();
      continue;
    }
    const h2 = line.match(/^##\s+(.+)$/);
    const h3 = line.match(/^###\s+(.+)$/);
    if (h2) {
      flushParagraph();
      const text = h2[1].trim();
      const id = slugifyHeading(text);
      toc.push({ id, text, level: 2 });
      blocks.push({ type: 'h2', id, text });
    } else if (h3) {
      flushParagraph();
      const text = h3[1].trim();
      const id = slugifyHeading(text);
      toc.push({ id, text, level: 3 });
      blocks.push({ type: 'h3', id, text });
    } else if (line.startsWith('- ') || line.startsWith('* ')) {
      flushParagraph();
      blocks.push({ type: 'li', text: line.slice(2).trim() });
    } else {
      paragraphLines.push(line);
    }
  }
  flushParagraph();
  return { toc, blocks };
}

export function PolicyPage() {
  const { policySlug } = useParams();
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const fromRegister = searchParams.get('from') === 'register';
  const normalizedSlug = policySlug === 'shipping' ? 'delivery' : policySlug;
  const fallbackTitle = POLICY_TITLES[policySlug] || 'Store Policy';

  const [policy, setPolicy] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;
    async function load() {
      if (!normalizedSlug) {
        setPolicy(null);
        setLoading(false);
        return;
      }
      setLoading(true);
      try {
        const { data, error } = await supabase
          .from('policy_pages')
          .select('slug, title, body_markdown, last_updated_at, is_active')
          .eq('slug', normalizedSlug)
          .eq('is_active', true)
          .maybeSingle();
        if (!active) return;
        setPolicy(!error && data ? data : null);
      } catch {
        if (active) setPolicy(null);
      } finally {
        if (active) setLoading(false);
      }
    }
    load();
    return () => {
      active = false;
    };
  }, [normalizedSlug]);

  const title = policy?.title || fallbackTitle;
  useDocumentMeta({ title });

  const { toc, blocks } = useMemo(
    () => parsePolicyBlocks(policy?.body_markdown || ''),
    [policy?.body_markdown]
  );

  return (
    <div className="max-w-[920px] mx-auto px-4 sm:px-6 lg:px-8 py-10">
      <div className="mb-4 flex items-center justify-between print:hidden">
        <Link
          to={fromRegister ? '/register' : '/'}
          className="inline-flex items-center gap-1.5 text-xs font-semibold text-muted dark:text-slate-400 hover:text-orange-brand transition-colors"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          {fromRegister ? 'Back to Create Account' : 'Back to Home'}
        </Link>
        <button
          type="button"
          onClick={() => (fromRegister ? navigate('/register') : navigate(-1))}
          className="inline-flex items-center gap-1.5 rounded-full border border-orange-brand/25 px-3.5 py-1.5 text-xs font-bold text-navy dark:text-white hover:bg-orange-brand/10 transition-colors"
        >
          <X className="h-3.5 w-3.5" />
          Close
        </button>
      </div>

      <div className="store-glass rounded-3xl p-6 sm:p-10 space-y-6">
        {loading ? (
          <div className="space-y-4 animate-pulse">
            <div className="h-6 w-32 rounded-full bg-orange-brand/10" />
            <div className="h-9 w-2/3 rounded-xl bg-slate-200/70 dark:bg-slate-700/60" />
            <div className="h-4 w-full rounded bg-slate-200/60 dark:bg-slate-700/50" />
            <div className="h-4 w-5/6 rounded bg-slate-200/60 dark:bg-slate-700/50" />
          </div>
        ) : policy ? (
          <>
            <div className="flex flex-wrap items-start justify-between gap-4 border-b border-orange-brand/10 dark:border-white/10 pb-5">
              <div className="space-y-2">
                <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-500/10 px-3 py-1 text-xs font-bold text-emerald-700 dark:text-emerald-300">
                  <ShieldCheck className="h-3.5 w-3.5" />
                  Published Policy
                </span>
                <h1 className="font-heading text-3xl font-extrabold text-navy dark:text-white">
                  {title}
                </h1>
                {policy.last_updated_at && (
                  <p className="text-xs text-muted dark:text-slate-400">
                    Last updated:{' '}
                    {new Date(policy.last_updated_at).toLocaleDateString('en-IN', {
                      day: 'numeric',
                      month: 'short',
                      year: 'numeric',
                    })}
                  </p>
                )}
              </div>
              <button
                type="button"
                onClick={() => window.print()}
                className="print:hidden inline-flex items-center gap-2 rounded-full border border-orange-brand/25 px-4 py-2 text-xs font-bold text-navy dark:text-white hover:bg-orange-brand/10 transition-colors"
              >
                <Printer className="h-3.5 w-3.5" />
                Print
              </button>
            </div>

            {toc.length > 0 && (
              <nav
                aria-label="Table of contents"
                className="print:hidden rounded-2xl bg-cream/70 dark:bg-slate-900/50 border border-orange-brand/10 dark:border-white/10 p-4"
              >
                <p className="text-xs font-bold uppercase tracking-wider text-muted dark:text-slate-400 mb-2">
                  Contents
                </p>
                <ul className="space-y-1 text-sm">
                  {toc.map((item) => (
                    <li key={item.id} className={item.level === 3 ? 'pl-4' : ''}>
                      <a
                        href={`#${item.id}`}
                        className="text-navy dark:text-slate-200 hover:text-orange-brand transition-colors"
                      >
                        {item.text}
                      </a>
                    </li>
                  ))}
                </ul>
              </nav>
            )}

            <div className="space-y-4 text-sm text-body dark:text-slate-300 leading-relaxed">
              {blocks.map((block, idx) => {
                if (block.type === 'h2') {
                  return (
                    <h2
                      key={`${block.id}-${idx}`}
                      id={block.id}
                      className="font-heading text-xl font-bold text-navy dark:text-white pt-3 scroll-mt-24"
                    >
                      {block.text}
                    </h2>
                  );
                }
                if (block.type === 'h3') {
                  return (
                    <h3
                      key={`${block.id}-${idx}`}
                      id={block.id}
                      className="font-heading text-base font-bold text-navy dark:text-white pt-2 scroll-mt-24"
                    >
                      {block.text}
                    </h3>
                  );
                }
                if (block.type === 'li') {
                  return (
                    <p key={idx} className="pl-4 relative before:content-['•'] before:absolute before:left-0 before:text-orange-brand">
                      {block.text}
                    </p>
                  );
                }
                return <p key={idx}>{block.text}</p>;
              })}
            </div>
          </>
        ) : (
          <div className="space-y-4">
            <span className="inline-flex items-center gap-1.5 rounded-full bg-amber-500/15 px-3 py-1 text-xs font-bold text-amber-800 dark:text-amber-300">
              <FileText className="h-3.5 w-3.5" />
              Policy Update
            </span>
            <h1 className="font-heading text-3xl font-extrabold text-navy dark:text-white">
              {title}
            </h1>
            <p className="text-sm text-body dark:text-slate-300 leading-relaxed">
              This policy is being finalised. Please check back soon or reach out via our{' '}
              <Link to="/contact" className="text-orange-brand font-semibold hover:underline">
                Contact &amp; Support
              </Link>{' '}
              page if you have any questions.
            </p>
          </div>
        )}
      </div>
    </div>
  );
}

export function ContactPage() {
  useDocumentMeta({
    title: 'Contact & Support',
    description: 'Reach Freshora customer support in Mangaluru, Karnataka.',
  });
  const { config } = useStorefrontConfig();
  const brand = config?.brand_profile || {};
  const contact = resolveContact(brand);

  return (
    <div className="max-w-[840px] mx-auto px-4 sm:px-6 lg:px-8 py-10">
      <div className="store-glass rounded-3xl p-6 sm:p-10 space-y-5">
        <h1 className="font-heading text-3xl font-extrabold text-navy dark:text-white">
          Contact &amp; Support
        </h1>
        <p className="text-sm text-body dark:text-slate-300">
          Freshora operates in Mangaluru, Dakshina Kannada, Karnataka, India.
        </p>
        <div className="rounded-2xl border border-orange-brand/15 dark:border-white/10 bg-cream/70 dark:bg-slate-900/50 p-5 space-y-2 text-sm text-navy dark:text-slate-200">
          <p>
            <strong>Support Email:</strong>{' '}
            {contact.email ? (
              <a href={`mailto:${contact.email}`} className="underline">
                {contact.email}
              </a>
            ) : (
              'Pending official owner confirmation'
            )}
          </p>
          <p>
            <strong>Support Phone:</strong>{' '}
            {contact.phone ? (
              <a href={`tel:${contact.phone.replace(/\s+/g, '')}`} className="underline">
                {contact.phone}
              </a>
            ) : (
              'Pending official owner confirmation'
            )}
          </p>
          {contact.whatsapp && (
            <p>
              <strong>WhatsApp:</strong>{' '}
              <a
                href={`https://wa.me/${contact.whatsapp}`}
                target="_blank"
                rel="noopener noreferrer"
                className="underline"
              >
                Chat with us
              </a>
            </p>
          )}
          <p>
            <strong>Address:</strong> {contact.address}
          </p>
          {contact.hours && (
            <p>
              <strong>Hours:</strong> {contact.hours}
            </p>
          )}
          <p>
            <strong>FSSAI Details:</strong>{' '}
            {brand.fssai_number
              ? `${brand.fssai_number}${brand.fssai_category ? ` (${brand.fssai_category})` : ''}`
              : 'Pending verified business licence display'}
          </p>
        </div>
      </div>
    </div>
  );
}