import { useId, useRef, useState } from 'react';
import { Check, Search, X } from 'lucide-react';
import type { AppData } from '../types';

export interface ProductOption {
  id: string;
  name: string;
  stock: number;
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
    return [{ id: variant.id, name: `${brand.name} · ${model.name} · ${variant.color}`, stock: stock.get(variant.id) ?? variant.qty_in_stock }];
  }).sort((a, b) => a.name.localeCompare(b.name, 'th'));
}

export function ProductPicker({ options, value, fallbackName, onChange, forSale = false }: {
  options: ProductOption[];
  value: string;
  fallbackName?: string;
  onChange: (value: string) => void;
  forSale?: boolean;
}) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const searchRef = useRef<HTMLInputElement>(null);
  const titleId = useId();
  const [query, setQuery] = useState('');
  const selected = options.find(option => option.id === value);
  const tokens = query.toLocaleLowerCase('th').trim().split(/\s+/);
  const matches = options.filter(option => tokens.every(token => option.name.toLocaleLowerCase('th').includes(token)));

  const open = () => {
    setQuery('');
    dialogRef.current?.showModal();
    searchRef.current?.focus();
  };

  return (
    <>
      <button ref={triggerRef} type="button" onClick={open} aria-haspopup="dialog"
        className="flex min-h-11 w-full items-center gap-2 rounded-lg border border-slate-300 bg-white px-3 py-2 text-left text-sm font-medium text-slate-800 transition-colors hover:border-emerald-700">
        <Search className="size-4 shrink-0 text-slate-500" aria-hidden="true" />
        <span className="wrap-anywhere">{selected?.name ?? fallbackName ?? 'เลือกสินค้า'}</span>
      </button>
      <dialog ref={dialogRef} aria-labelledby={titleId} onClose={() => triggerRef.current?.focus()}
        className="m-auto w-[calc(100%-2rem)] max-w-lg max-h-[min(38rem,80dvh)] flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white text-slate-900 open:flex backdrop:bg-slate-950/50">
        <div className="p-4 sm:p-5">
          <div className="mb-3 flex items-center justify-between gap-2">
            <h2 id={titleId} className="text-lg font-bold">เลือกสินค้า</h2>
            <button type="button" onClick={() => dialogRef.current?.close()} aria-label="ปิดตัวเลือกสินค้า"
              className="grid size-11 place-items-center rounded-lg text-slate-600 transition-colors hover:bg-slate-100">
              <X className="size-5" aria-hidden="true" />
            </button>
          </div>
          <input ref={searchRef} type="search" inputMode="search" aria-label="ค้นหายี่ห้อ รุ่น หรือสี"
            placeholder="ค้นหายี่ห้อ รุ่น หรือสี" value={query} onChange={event => setQuery(event.target.value)}
            onKeyDown={event => {
              if (event.key === 'Enter') event.preventDefault();
            }}
            className="min-h-11 w-full rounded-lg border border-slate-300 px-3 text-base placeholder:text-slate-500" />
        </div>
        <ul className="min-h-0 divide-y divide-slate-100 overflow-y-auto overscroll-contain border-t border-slate-100 px-2 py-1">
          {matches.length === 0 ? (
            <li className="px-3 py-4 text-sm text-slate-600" role="status">ไม่พบสินค้า ลองค้นด้วยชื่อรุ่นหรือสี</li>
          ) : matches.map(option => (
            <li key={option.id}>
              <button type="button" aria-pressed={value === option.id} disabled={forSale && option.stock === 0}
                onClick={() => {
                  onChange(option.id);
                  dialogRef.current?.close();
                }}
                className="flex min-h-12 w-full flex-wrap items-center justify-between gap-x-2 rounded-lg px-3 py-2 text-left text-sm transition-colors hover:bg-slate-50 aria-pressed:bg-emerald-50 disabled:text-slate-500 disabled:hover:bg-white">
                <span className="flex min-w-0 items-center gap-2 font-medium">
                  {value === option.id && <Check className="size-4 shrink-0 text-emerald-700" aria-hidden="true" />}
                  <span className="wrap-anywhere">{option.name}</span>
                </span>
                <span className="shrink-0 text-xs text-slate-600">{option.stock > 0 ? `คงเหลือ ${option.stock} ชิ้น` : 'หมดสต็อก'}</span>
              </button>
            </li>
          ))}
        </ul>
      </dialog>
    </>
  );
}
