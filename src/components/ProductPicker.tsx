import { useEffect, useRef, useState } from 'react';
import { Check, Package, Search, X } from 'lucide-react';
import type { AppData } from '../types';
import { BottomSheet } from './BottomSheet';

export interface ProductOption {
  id: string;
  name: string;
  stock: number;
  image?: string;
  price?: number;
}

export function getProductOptions(
  data: Pick<AppData, 'brands' | 'models' | 'variants' | 'stockSummary'>
): ProductOption[] {
  const brands = new Map(data.brands.filter(brand => brand.is_active !== false).map(brand => [brand.id, brand]));
  const models = new Map(data.models.filter(model => model.is_active !== false).map(model => [model.id, model]));
  const stock = new Map(data.stockSummary.map(row => [row.variant_id, row.in_stock_qty]));
  return data.variants.flatMap(variant => {
    const model = models.get(variant.model_id);
    const brand = model && brands.get(model.brand_id);
    if (variant.is_active === false || !model || !brand) return [];
    return [{
      id: variant.id,
      name: `${brand.name} · ${model.name} · ${variant.color}`,
      stock: stock.get(variant.id) ?? variant.qty_in_stock,
      image: variant.image || model.image,
      price: variant.standard_sale_price,
    }];
  }).sort((a, b) => a.name.localeCompare(b.name, 'th'));
}

export function ProductPicker({ options, value, fallbackName, onChange, forSale = false }: {
  options: ProductOption[];
  value: string;
  fallbackName?: string;
  onChange: (value: string) => void;
  forSale?: boolean;
}) {
  const triggerRef = useRef<HTMLButtonElement>(null);
  const searchRef = useRef<HTMLInputElement>(null);
  const [isOpen, setIsOpen] = useState(false);
  const [query, setQuery] = useState('');

  const selected = options.find(option => option.id === value);
  const tokens = query.toLocaleLowerCase('th').trim().split(/\s+/).filter(Boolean);
  const matches = tokens.length === 0
    ? options
    : options.filter(option => tokens.every(token => option.name.toLocaleLowerCase('th').includes(token)));

  useEffect(() => {
    if (!isOpen) return;
    const frame = requestAnimationFrame(() => {
      searchRef.current?.focus();
    });
    return () => cancelAnimationFrame(frame);
  }, [isOpen]);

  const open = () => {
    setQuery('');
    setIsOpen(true);
  };

  const close = () => {
    setIsOpen(false);
    requestAnimationFrame(() => {
      triggerRef.current?.focus();
    });
  };

  const renderStockPill = (stockCount: number) => {
    if (stockCount <= 0) {
      return (
        <span className="inline-flex shrink-0 items-center rounded-full bg-clay/12 px-2.5 py-0.5 text-xs font-semibold tabular-nums text-clay">
          หมดสต็อก
        </span>
      );
    }
    if (stockCount <= 3) {
      return (
        <span className="inline-flex shrink-0 items-center rounded-full bg-amber-100 px-2.5 py-0.5 text-xs font-semibold tabular-nums text-amber-900">
          เหลือ {stockCount} ชิ้น
        </span>
      );
    }
    return (
      <span className="inline-flex shrink-0 items-center gap-1.5 rounded-full bg-moss/20 px-2.5 py-0.5 text-xs font-semibold tabular-nums text-bark">
        <span className="size-1.5 rounded-full bg-moss" aria-hidden="true" />
        คงเหลือ {stockCount} ชิ้น
      </span>
    );
  };

  return (
    <>
      <button
        ref={triggerRef}
        type="button"
        onClick={open}
        aria-haspopup="dialog"
        aria-expanded={isOpen}
        className="flex min-h-11 w-full items-center gap-2.5 rounded-xl border border-bark/15 bg-paper px-3 py-2 text-left text-sm font-medium text-ink shadow-[0_1px_2px_rgba(54,36,15,0.06)] transition-colors duration-150 ease-out hover:border-copper disabled:cursor-not-allowed"
      >
        {selected?.image ? (
          <img
            src={selected.image}
            alt=""
            className="size-6 shrink-0 rounded-md border border-bark/10 bg-panel object-cover"
            referrerPolicy="no-referrer"
          />
        ) : (
          <Search className="size-4 shrink-0 text-muted" aria-hidden="true" />
        )}
        <span className={`min-w-0 flex-1 wrap-anywhere ${selected || fallbackName ? 'text-ink' : 'text-muted'}`}>
          {selected?.name ?? fallbackName ?? 'เลือกสินค้า'}
        </span>
      </button>

      <BottomSheet
        open={isOpen}
        onClose={close}
        title="เลือกสินค้า"
        subtitle={`แสดง ${matches.length} จาก ${options.length} รายการ`}
        maxWidthClass="max-w-lg"
        headerExtra={
          <div className="relative">
            <Search
              className="pointer-events-none absolute left-3.5 top-1/2 size-4 -translate-y-1/2 text-muted"
              aria-hidden="true"
            />
            <input
              ref={searchRef}
              type="search"
              inputMode="search"
              aria-label="ค้นหายี่ห้อ รุ่น หรือสี"
              placeholder="ค้นหายี่ห้อ รุ่น หรือสี..."
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              onKeyDown={(event) => {
                if (event.key === 'Enter') event.preventDefault();
              }}
              className="min-h-11 w-full rounded-xl border border-bark/15 bg-cream pl-10 pr-11 text-base text-ink placeholder:text-muted focus-visible:outline-2 focus-visible:outline-copper"
            />
            {query && (
              <button
                type="button"
                onClick={() => {
                  setQuery('');
                  searchRef.current?.focus();
                }}
                aria-label="ล้างคำค้นหา"
                className="absolute right-0 top-1/2 grid size-11 -translate-y-1/2 place-items-center rounded-xl text-muted transition-colors duration-150 ease-out hover:bg-panel hover:text-ink disabled:cursor-not-allowed"
              >
                <X className="size-4" aria-hidden="true" />
              </button>
            )}
          </div>
        }
      >
        <ul className="-mx-2 divide-y divide-bark/8">
          {matches.length === 0 ? (
            <li className="px-3 py-8 text-center text-sm text-muted" role="status">
              ไม่พบสินค้า ลองค้นด้วยชื่อยี่ห้อ รุ่น หรือสี
            </li>
          ) : (
            matches.map((option) => {
              const isSelected = value === option.id;
              const isDisabled = forSale && option.stock <= 0;
              return (
                <li key={option.id} className="py-1 first:pt-0 last:pb-0">
                  <button
                    type="button"
                    aria-pressed={isSelected}
                    disabled={isDisabled}
                    onClick={() => {
                      onChange(option.id);
                      close();
                    }}
                    className="flex min-h-14 w-full items-center gap-3 rounded-2xl px-2.5 py-2 text-left text-sm transition-colors duration-150 ease-out hover:bg-cream aria-pressed:bg-panel aria-pressed:ring-1 aria-pressed:ring-copper/45 disabled:cursor-not-allowed disabled:opacity-50 disabled:hover:bg-transparent"
                  >
                    {option.image ? (
                      <img
                        src={option.image}
                        alt=""
                        className="size-11 shrink-0 rounded-xl border border-bark/10 bg-panel object-cover"
                        referrerPolicy="no-referrer"
                      />
                    ) : (
                      <div className="grid size-11 shrink-0 place-items-center rounded-xl border border-bark/10 bg-panel text-muted">
                        <Package className="size-5" aria-hidden="true" />
                      </div>
                    )}

                    <div className="min-w-0 flex-1 space-y-1">
                      <div className="flex items-center gap-1.5">
                        {isSelected && (
                          <Check className="size-4 shrink-0 text-copper" aria-hidden="true" />
                        )}
                        <span className="font-semibold leading-snug text-ink wrap-anywhere">
                          {option.name}
                        </span>
                      </div>
                      <div className="flex flex-wrap items-center gap-2">
                        {option.price != null && option.price > 0 && (
                          <span className="text-xs font-semibold tabular-nums text-bark2">
                            ฿{option.price.toLocaleString('th-TH')}
                          </span>
                        )}
                        {renderStockPill(option.stock)}
                      </div>
                    </div>
                  </button>
                </li>
              );
            })
          )}
        </ul>
      </BottomSheet>
    </>
  );
}
