import React, { useMemo, useState } from 'react';
import { Minus, Plus, ShoppingBag } from 'lucide-react';
import { formatPricePair, type CurrencyCode } from '../shared/currency.ts';
import type { BusinessConfig, MenuItem } from '../shared/types.ts';
import { MenuIllustration } from './BrandMark.tsx';

export interface CartEntry {
  item: MenuItem;
  quantity: number;
}

interface OnlineMenuProps {
  config: BusinessConfig;
  currencyCode: CurrencyCode;
  cart: Record<string, number>;
  onChangeQuantity: (itemId: string, delta: number) => void;
  onOpenCheckout: () => void;
}

export const OnlineMenu: React.FC<OnlineMenuProps> = ({
  config,
  currencyCode,
  cart,
  onChangeQuantity,
  onOpenCheckout,
}) => {
  const availableItems = useMemo(
    () => config.menuItems.filter((item) => item.available),
    [config.menuItems]
  );

  const categories = useMemo(() => {
    const set = new Set<string>();
    availableItems.forEach((i) => set.add(i.category));
    return ['All', ...Array.from(set)];
  }, [availableItems]);

  const [activeCategory, setActiveCategory] = useState('All');

  const filteredItems = useMemo(() => {
    if (activeCategory === 'All') return availableItems;
    return availableItems.filter((i) => i.category === activeCategory);
  }, [availableItems, activeCategory]);

  const totals = useMemo(() => {
    let count = 0;
    let totalPhp = 0;
    let points = 0;
    for (const item of availableItems) {
      const qty = cart[item.id] || 0;
      if (qty > 0) {
        count += qty;
        totalPhp += item.pricePhp * qty;
        points += item.pointsEarned * qty;
      }
    }
    return { count, totalPhp, points };
  }, [availableItems, cart]);

  const rates = config.currency?.ratesInPhp;
  const totalFormatted = formatPricePair(totals.totalPhp, currencyCode, rates);

  const radiusClass =
    config.layout?.cardRadius === 'sharp'
      ? 'rounded-lg'
      : config.layout?.cardRadius === 'rounded'
      ? 'rounded-3xl'
      : 'rounded-2xl';

  const gridColsClass =
    config.layout?.menuColumns === 2
      ? 'grid-cols-1 md:grid-cols-2'
      : 'grid-cols-1 md:grid-cols-2 lg:grid-cols-3';

  return (
    <div className="space-y-6 pb-20">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 pb-4 border-b border-[var(--border-hairline)] min-w-0">
        <div className="min-w-0">
          <p className="text-xs text-[var(--text-muted)]">
            {config.name} · {config.stationLabel || 'Table-Side'} Ordering · {currencyCode}
          </p>
          <h2 className="font-display text-3xl font-bold text-[var(--text-primary)]">
            {config.catalogHeading || 'Island Menu & Drinks'}
          </h2>
        </div>

        {/* Category Segmented Filter */}
        <div className="flex items-center gap-1.5 overflow-x-auto max-w-full min-w-0 pb-1">
          {categories.map((cat) => (
            <button
              key={cat}
              type="button"
              onClick={() => setActiveCategory(cat)}
              className={`min-h-[40px] px-3.5 py-1.5 rounded-lg text-xs font-semibold whitespace-nowrap shrink-0 transition-colors ${
                activeCategory === cat
                  ? 'text-[#F7F2EA]'
                  : 'border border-[var(--border-hairline)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
              }`}
              style={activeCategory === cat ? { backgroundColor: config.primaryColor } : undefined}
            >
              {cat}
            </button>
          ))}
        </div>
      </div>

      {/* Menu Grid */}
      <div className={`grid ${gridColsClass} gap-5`}>
        {filteredItems.map((item) => {
          const qty = cart[item.id] || 0;
          const pricePair = formatPricePair(item.pricePhp, currencyCode, rates);
          return (
            <article
              key={item.id}
              className={`${radiusClass} border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-5 flex flex-col justify-between gap-4 transition-transform duration-150 hover:-translate-y-0.5`}
            >
              <div className="space-y-3.5">
                <div className="h-36 w-full rounded-xl bg-[var(--bg-elevated)] overflow-hidden text-[var(--text-primary)] flex items-center justify-center">
                  {item.imageUrl ? (
                    <img
                      src={item.imageUrl}
                      alt={item.name}
                      referrerPolicy="no-referrer"
                      className="w-full h-full object-cover"
                    />
                  ) : (
                    <div className="w-full h-full p-3">
                      <MenuIllustration
                        kind={item.illustrationKey}
                        accentColor={config.primaryColor}
                      />
                    </div>
                  )}
                </div>

                <div>
                  <p className="text-xs text-[var(--text-muted)]">
                    {item.category} · +{item.pointsEarned} pts
                  </p>
                  <h3 className="mt-1 font-display text-xl font-bold text-[var(--text-primary)]">
                    {item.name}
                  </h3>
                  <p className="mt-1 text-xs text-[var(--text-secondary)] leading-relaxed">
                    {item.description}
                  </p>
                </div>
              </div>

              <div className="pt-3 border-t border-[var(--border-hairline)] flex items-center justify-between gap-3">
                <div>
                  <span className="font-display text-xl font-bold tabular-nums text-[var(--text-primary)]">
                    {pricePair.primary}
                  </span>
                  {pricePair.phpSecondary && (
                    <span className="ml-1.5 text-xs font-mono-code tabular-nums text-[var(--text-muted)]">
                      ({pricePair.phpSecondary})
                    </span>
                  )}
                </div>

                {qty === 0 ? (
                  <button
                    type="button"
                    onClick={() => onChangeQuantity(item.id, 1)}
                    className="min-h-[42px] px-4 py-2 rounded-xl text-xs font-semibold text-[#F7F2EA] inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 active:scale-[0.98] transition-transform"
                    style={{ backgroundColor: config.primaryColor }}
                  >
                    <Plus className="w-3.5 h-3.5" />
                    Add to Order
                  </button>
                ) : (
                  <div className="inline-flex items-center gap-1.5 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-elevated)] p-1">
                    <button
                      type="button"
                      onClick={() => onChangeQuantity(item.id, -1)}
                      className="min-h-[36px] min-w-[36px] rounded-lg flex items-center justify-center text-[var(--text-primary)] hover:bg-[var(--bg-surface)]"
                      aria-label={`Decrease quantity of ${item.name}`}
                    >
                      <Minus className="w-3.5 h-3.5" />
                    </button>
                    <span className="w-7 text-center text-sm font-semibold tabular-nums">
                      {qty}
                    </span>
                    <button
                      type="button"
                      onClick={() => onChangeQuantity(item.id, 1)}
                      className="min-h-[36px] min-w-[36px] rounded-lg flex items-center justify-center text-[#F7F2EA]"
                      style={{ backgroundColor: config.primaryColor }}
                      aria-label={`Increase quantity of ${item.name}`}
                    >
                      <Plus className="w-3.5 h-3.5" />
                    </button>
                  </div>
                )}
              </div>
            </article>
          );
        })}
      </div>

      {/* Compact Sticky Bottom Cart Bar (<= 15% mobile height) */}
      {totals.count > 0 && (
        <div className="fixed bottom-3 left-0 right-0 z-30 px-3 sm:px-4 pointer-events-none">
          <div className="max-w-3xl mx-auto pointer-events-auto">
            <button
              type="button"
              onClick={onOpenCheckout}
              className="w-full min-h-[54px] px-4 sm:px-5 py-3 rounded-2xl text-[#F7F2EA] shadow-2xl flex items-center justify-between gap-3 transition-transform active:scale-[0.99]"
              style={{ backgroundColor: config.primaryColor }}
            >
              <div className="flex items-center gap-2 sm:gap-3 min-w-0">
                <ShoppingBag className="w-5 h-5 shrink-0" />
                <span className="text-xs sm:text-sm font-semibold whitespace-nowrap">
                  {totals.count} {totals.count === 1 ? 'item' : 'items'}
                </span>
                <span aria-hidden="true" className="opacity-60">
                  ·
                </span>
                <span className="text-xs opacity-90 truncate">
                  Earn +{totals.points} pts
                </span>
              </div>

              <span className="font-display text-lg sm:text-xl font-bold tabular-nums whitespace-nowrap shrink-0">
                Checkout {totalFormatted.primary}
              </span>
            </button>
          </div>
        </div>
      )}
    </div>
  );
};
