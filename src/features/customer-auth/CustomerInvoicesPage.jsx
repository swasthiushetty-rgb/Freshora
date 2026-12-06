import { useCallback, useEffect, useState } from 'react';
import { FileText, Printer } from 'lucide-react';
import { supabase } from '../../lib/supabase/client';
import { useDocumentMeta } from '../../lib/seo/useDocumentMeta';
import { formatISTDateTime, formatPaiseToINR } from '../../lib/formatting/formatters';
import {
  Button,
  EmptyState,
  ErrorState,
  LoadingState,
  Modal,
  StatusBadge,
} from '../../components/ui/Primitives';

export function CustomerInvoicesPage() {
  useDocumentMeta({ title: 'My Invoices' });
  const [invoices, setInvoices] = useState([]);
  const [selected, setSelected] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  const loadInvoices = useCallback(async () => {
    if (!supabase) return;
    setLoading(true);
    setError(null);
    try {
      const { data, error: err } = await supabase.rpc('get_my_invoices');
      if (err) throw err;
      setInvoices(data || []);
    } catch (err) {
      setError(err.message || 'Unable to load invoices.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadInvoices();
  }, [loadInvoices]);

  const openInvoice = async (orderNumber) => {
    try {
      const { data, error: err } = await supabase.rpc('get_my_invoice', {
        p_order_number: orderNumber,
      });
      if (err) throw err;
      setSelected(data);
    } catch (err) {
      setError(err.message || 'Unable to load invoice details.');
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-heading text-2xl font-extrabold text-navy dark:text-white">
          My Invoices
        </h1>
        <p className="text-sm text-muted dark:text-slate-400">
          View and print official invoices issued for your Freshora orders.
        </p>
      </div>

      {loading && <LoadingState />}
      {!loading && error && <ErrorState message={error} onRetry={loadInvoices} />}
      {!loading && !error && invoices.length === 0 && (
        <EmptyState
          title="No invoices issued yet"
          description="Invoices appear here once issued for your orders."
        />
      )}

      {!loading && !error && invoices.length > 0 && (
        <div className="space-y-3">
          {invoices.map((inv) => (
            <div
              key={inv.id}
              className="store-glass rounded-2xl p-4 flex flex-wrap items-center justify-between gap-3"
            >
              <div>
                <p className="font-bold text-navy dark:text-white flex items-center gap-2">
                  <FileText className="w-4 h-4 text-orange-500" />
                  {inv.invoice_number}
                </p>
                <p className="text-xs text-muted dark:text-slate-400">
                  Order {inv.order_number} • {formatISTDateTime(inv.issued_at)}
                </p>
              </div>
              <div className="flex items-center gap-3">
                <StatusBadge status={inv.status} />
                <span className="font-extrabold text-navy dark:text-white">
                  {formatPaiseToINR(inv.total_paise)}
                </span>
                <Button size="sm" variant="secondary" onClick={() => openInvoice(inv.order_number)}>
                  View / Print
                </Button>
              </div>
            </div>
          ))}
        </div>
      )}

      <Modal
        open={Boolean(selected)}
        onClose={() => setSelected(null)}
        title={selected ? `Invoice ${selected.invoice_number}` : 'Invoice'}
        size="lg"
      >
        {selected && (
          <div className="space-y-5 print:p-0">
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-beige pb-4">
              <div>
                <p className="font-heading text-lg font-extrabold text-navy">
                  {selected.seller_snapshot?.brand_name || 'Freshora'}
                </p>
                <p className="text-xs text-muted">Order: {selected.order_number}</p>
                <p className="text-xs text-muted">Issued: {formatISTDateTime(selected.issued_at)}</p>
              </div>
              <Button
                size="sm"
                variant="primary"
                onClick={() => window.print()}
                className="print:hidden"
              >
                <Printer className="w-4 h-4" /> Print / Save as PDF
              </Button>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs border-collapse">
                <thead>
                  <tr className="border-b border-beige text-muted uppercase">
                    <th className="py-2">Item</th>
                    <th className="py-2 text-center">Qty</th>
                    <th className="py-2 text-right">Total</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-beige/70">
                  {(selected.items || []).map((item, idx) => (
                    <tr key={idx}>
                      <td className="py-2 font-semibold text-navy">{item.name}</td>
                      <td className="py-2 text-center">{item.quantity}</td>
                      <td className="py-2 text-right font-bold">
                        {formatPaiseToINR(item.line_total_paise)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <div className="border-t border-beige pt-3 space-y-1 text-xs text-right">
              <p>Subtotal: {formatPaiseToINR(selected.subtotal_paise)}</p>
              {selected.discount_paise > 0 && (
                <p className="text-brand-green">
                  Discount: -{formatPaiseToINR(selected.discount_paise)}
                </p>
              )}
              <p>Delivery: {formatPaiseToINR(selected.delivery_fee_paise)}</p>
              {selected.tax_paise > 0 && <p>Tax: {formatPaiseToINR(selected.tax_paise)}</p>}
              <p className="text-base font-extrabold text-navy pt-1">
                Total: {formatPaiseToINR(selected.total_paise)}
              </p>
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
}
