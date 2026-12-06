import { formatPaiseToINR } from '../../lib/formatting/formatters';
import { DietaryBadge } from './ProductCard';

export function OptionGroupSelector({ groups = [], selectedOptionIds = [], onChange }) {
  if (!groups || groups.length === 0) return null;

  const handleToggle = (group, option) => {
    if (!option.is_active || option.is_sold_out) return;
    const groupOptIds = (group.product_options || []).map((o) => o.id);

    if (group.selection_type === 'single') {
      const others = selectedOptionIds.filter((id) => !groupOptIds.includes(id));
      const already = selectedOptionIds.includes(option.id);
      if (already && !group.is_required) {
        onChange(others);
      } else {
        onChange([...others, option.id]);
      }
      return;
    }

    // Multiple selection respecting max_selections
    const isSelected = selectedOptionIds.includes(option.id);
    if (isSelected) {
      onChange(selectedOptionIds.filter((id) => id !== option.id));
      return;
    }

    const currentInGroup = selectedOptionIds.filter((id) => groupOptIds.includes(id));
    if (group.max_selections && currentInGroup.length >= group.max_selections) {
      return;
    }
    onChange([...selectedOptionIds, option.id]);
  };

  return (
    <div className="space-y-5">
      {groups.map((group) => {
        const options = [...(group.product_options || [])]
          .filter((o) => o.is_active)
          .sort((a, b) => (a.display_order || 0) - (b.display_order || 0));
        const groupOptIds = options.map((o) => o.id);
        const currentCount = selectedOptionIds.filter((id) => groupOptIds.includes(id)).length;
        const freeCount = Math.max(0, Number(group.free_selections_count || 0));

        return (
          <fieldset key={group.id} className="rounded-2xl border border-beige bg-white p-4">
            <legend className="px-1 text-sm font-extrabold text-navy">
              {group.name}{' '}
              <span className="ml-1.5 text-xs font-semibold text-muted">
                {group.is_required ? '(Required' : '(Optional'}
                {group.selection_type === 'multiple'
                  ? `, ${group.min_selections}–${group.max_selections}`
                  : ''}
                {freeCount > 0 ? `, first ${freeCount} free` : ''}
                )
              </span>
            </legend>
            {group.description && <p className="text-xs text-muted mb-3">{group.description}</p>}

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 mt-2">
              {options.map((opt) => {
                const selected = selectedOptionIds.includes(opt.id);
                const disabled =
                  opt.is_sold_out ||
                  (!selected &&
                    group.selection_type === 'multiple' &&
                    group.max_selections &&
                    currentCount >= group.max_selections);

                return (
                  <button
                    key={opt.id}
                    type="button"
                    disabled={disabled}
                    aria-pressed={selected}
                    onClick={() => handleToggle(group, opt)}
                    className={`flex items-center justify-between gap-2.5 rounded-xl border px-3.5 py-3 text-left transition-colors min-h-[44px] ${
                      selected
                        ? 'border-navy bg-peach/60 text-navy'
                        : 'border-beige bg-cream/40 text-body hover:border-navy/50'
                    } disabled:opacity-50 disabled:cursor-not-allowed`}
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      {opt.image_url && (
                        <img
                          src={opt.image_url}
                          alt={opt.name}
                          loading="lazy"
                          className="h-10 w-10 rounded-lg object-cover border border-beige shrink-0"
                        />
                      )}
                      <div className="min-w-0">
                        <div className="flex items-center gap-2">
                          <span className="text-sm font-bold truncate">{opt.name}</span>
                          <DietaryBadge type={opt.dietary_type} />
                        </div>
                        {opt.description && (
                          <p className="text-[11px] text-muted truncate mt-0.5">{opt.description}</p>
                        )}
                        {opt.allergens?.length > 0 && (
                          <p className="text-[11px] text-muted mt-0.5">
                            Allergens: {opt.allergens.join(', ')}
                          </p>
                        )}
                        {opt.is_sold_out && (
                          <p className="text-[11px] font-bold text-status-error">Sold out</p>
                        )}
                      </div>
                    </div>
                    <span className="text-xs font-extrabold text-navy shrink-0">
                      {opt.price_delta_paise > 0
                        ? `+${formatPaiseToINR(opt.price_delta_paise)}`
                        : 'Included'}
                    </span>
                  </button>
                );
              })}
            </div>
          </fieldset>
        );
      })}
    </div>
  );
}
