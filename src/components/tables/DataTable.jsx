import { ChevronLeft, ChevronRight } from 'lucide-react';
import { Button, EmptyState, ErrorState, LoadingState } from '../ui/Primitives';

export function DataTable({
  columns,
  rows,
  rowKey = 'id',
  loading = false,
  error = null,
  onRetry,
  emptyTitle = 'No records found',
  emptyDescription,
  emptyAction,
  page = 1,
  pageSize = 20,
  totalCount,
  onPageChange,
  mobileCardRender,
}) {
  if (loading) return <LoadingState />;
  if (error) return <ErrorState message={error} onRetry={onRetry} />;
  if (!rows || rows.length === 0) {
    return (
      <EmptyState title={emptyTitle} description={emptyDescription} action={emptyAction} />
    );
  }

  const totalPages = totalCount ? Math.max(1, Math.ceil(totalCount / pageSize)) : 1;

  return (
    <div className="rounded-2xl border border-beige bg-white shadow-sm overflow-hidden">
      {/* Desktop / Tablet horizontal-safe table */}
      <div className={mobileCardRender ? 'hidden md:block overflow-x-auto' : 'overflow-x-auto'}>
        <table className="w-full text-left text-sm border-collapse">
          <thead className="bg-cream border-b border-beige text-xs font-bold uppercase tracking-wide text-navy">
            <tr>
              {columns.map((col) => (
                <th key={col.key} className={`px-4 py-3 whitespace-nowrap ${col.headerClassName || ''}`}>
                  {col.label}
                </th>
              ))}
            </tr>
          </thead>
          <tbody className="divide-y divide-beige/70">
            {rows.map((row) => (
              <tr key={row[rowKey]} className="hover:bg-cream/50 transition-colors">
                {columns.map((col) => (
                  <td key={col.key} className={`px-4 py-3 align-middle ${col.cellClassName || ''}`}>
                    {col.render ? col.render(row) : row[col.key] ?? '—'}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {/* Optional Mobile Card View */}
      {mobileCardRender && (
        <div className="md:hidden divide-y divide-beige">
          {rows.map((row) => (
            <div key={row[rowKey]} className="p-4">
              {mobileCardRender(row)}
            </div>
          ))}
        </div>
      )}

      {onPageChange && totalCount > pageSize && (
        <div className="flex items-center justify-between border-t border-beige bg-cream/40 px-4 py-3 text-xs text-muted">
          <span>
            Page <strong className="text-navy">{page}</strong> of{' '}
            <strong className="text-navy">{totalPages}</strong> ({totalCount} total)
          </span>
          <div className="flex items-center gap-2">
            <Button
              size="sm"
              variant="secondary"
              disabled={page <= 1}
              onClick={() => onPageChange(page - 1)}
              aria-label="Previous page"
            >
              <ChevronLeft className="w-4 h-4" />
            </Button>
            <Button
              size="sm"
              variant="secondary"
              disabled={page >= totalPages}
              onClick={() => onPageChange(page + 1)}
              aria-label="Next page"
            >
              <ChevronRight className="w-4 h-4" />
            </Button>
          </div>
        </div>
      )}
    </div>
  );
}
