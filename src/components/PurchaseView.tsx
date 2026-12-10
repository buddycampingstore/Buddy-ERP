/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState } from 'react';
import { getLocalDate } from '../lib/finance';
import { ProductPicker, getProductOptions } from './ProductPicker';
import { BottomSheet } from './BottomSheet';
import { ImageLightbox } from './ImageLightbox';
import {
  AppData,
  PurchaseBatch
} from '../types';
import { SetupProgress, SetupTargetTab } from '../lib/setupProgress';
import {
  Plus,
  Minus,
  Trash2,
  Calendar,
  Truck,
  Package,
  Check,
  ChevronRight,
  Image as ImageIcon,
  Search,
  X,
  AlertTriangle,
  ArrowLeft,
  FileText
} from 'lucide-react';

interface PurchaseViewProps {
  data: AppData;
  setupProgress: SetupProgress;
  onNavigate: (tab: SetupTargetTab) => void;
  addPurchaseBatch: (
    date: string,
    shipping_cost: number,
    other_cost: number,
    items: { variant_id: string; qty: number; unit_price: number }[],
    note?: string
  ) => Promise<string | null>;
  loadMorePurchaseBatches: () => Promise<void>;
  purchaseHasMore: boolean;
  purchaseTotalCount: number;
  loadingPurchase: boolean;
  ensureProductsLoaded: () => Promise<void>;
  productsLoaded: boolean;
  loadingProducts: boolean;
  prefillVariantId?: string | null;
  onClearPrefill?: () => void;
  quickOpen?: boolean;
  onConsumeQuickOpen?: () => void;
  onDirtyChange?: (dirty: boolean) => void;
  hideFinancials?: boolean;
}

interface NewBatchItem {
  variant_id: string;
  qty: number;
  unit_price: number | '';
}

const MASKED_AMOUNT = '฿ •••••';

const isItemRowInvalid = (item: NewBatchItem) =>
  !item.variant_id ||
  !Number.isSafeInteger(item.qty) ||
  item.qty <= 0 ||
  item.unit_price === '' ||
  Number(item.unit_price) < 0;

export const PurchaseView: React.FC<PurchaseViewProps> = ({
  data,
  setupProgress,
  onNavigate,
  addPurchaseBatch,
  loadMorePurchaseBatches,
  purchaseHasMore,
  purchaseTotalCount,
  loadingPurchase,
  ensureProductsLoaded,
  productsLoaded,
  loadingProducts,
  prefillVariantId,
  onClearPrefill,
  quickOpen,
  onConsumeQuickOpen,
  onDirtyChange,
  hideFinancials = false
}) => {
  const brandById = React.useMemo(() => new Map(data.brands.map((brand) => [brand.id, brand])), [data.brands]);
  const modelById = React.useMemo(() => new Map(data.models.map((model) => [model.id, model])), [data.models]);
  const variantById = React.useMemo(() => new Map(data.variants.map((variant) => [variant.id, variant])), [data.variants]);
  const stockQtyByVariantId = React.useMemo(
    () => new Map(data.stockSummary.map((item) => [item.variant_id, item.in_stock_qty])),
    [data.stockSummary]
  );
  const productOptions = React.useMemo(
    () => getProductOptions(data),
    [data.brands, data.models, data.variants, data.stockSummary]
  );

  const [isAdding, setIsAdding] = useState(false);
  const [openingForm, setOpeningForm] = useState(false);
  const [pendingOpenAfterProducts, setPendingOpenAfterProducts] = useState(false);
  const [savingBatch, setSavingBatch] = useState(false);
  const [saveError, setSaveError] = useState('');
  const [submittedWithError, setSubmittedWithError] = useState(false);
  const savingRef = React.useRef(false);
  const rowRefs = React.useRef<(HTMLDivElement | null)[]>([]);
  const pendingScrollIndexRef = React.useRef<number | null>(null);
  const [selectedBatchId, setSelectedBatchId] = useState<string | null>(null);
  const [historySearch, setHistorySearch] = useState('');

  // --- IMAGE LIGHTBOX STATE ---
  const [previewImage, setPreviewImage] = useState<string | null>(null);
  const [previewTitle, setPreviewTitle] = useState<string>('');

  // --- FORM STATE ---
  const [date, setDate] = useState(getLocalDate);
  const [shippingCost, setShippingCost] = useState<number>(0);
  const [otherCost, setOtherCost] = useState<number>(0);
  const [showOtherCost, setShowOtherCost] = useState(false);
  const [note, setNote] = useState('');
  const [items, setItems] = useState<NewBatchItem[]>([
    { variant_id: '', qty: 1, unit_price: '' }
  ]);

  const optionalNumberInputValue = (value: number) => (value === 0 ? '' : value);

  const formatHistoryMoney = (amount: number, options?: Intl.NumberFormatOptions) => {
    if (hideFinancials) return MASKED_AMOUNT;
    return `฿${amount.toLocaleString('th-TH', options)}`;
  };

  const resolveBatchItemDisplay = (item: PurchaseBatch['items'][number]) => {
    const variant = variantById.get(item.variant_id);
    const model = variant ? modelById.get(variant.model_id) : null;
    const brand = model ? brandById.get(model.brand_id) : null;
    return {
      image: variant?.image || model?.image || '',
      brandName: brand?.name || item.brand_name_snapshot || 'อิสระ',
      modelName: model?.name || item.model_name_snapshot || 'สินค้าเดิม',
      variantColor: variant?.color || item.variant_color_snapshot || 'ไม่ทราบสี'
    };
  };

  // --- HANDLERS ---
  const handleAddItemRow = () => {
    pendingScrollIndexRef.current = items.length;
    setItems((prev) => [
      ...prev,
      { variant_id: '', qty: 1, unit_price: '' }
    ]);
  };

  const handleRemoveItemRow = (index: number) => {
    if (items.length === 1) return;
    setItems((prev) => prev.filter((_, i) => i !== index));
  };

  const handleUpdateItemRow = (index: number, field: keyof NewBatchItem, value: string | number) => {
    setItems((prev) => prev.map((item, i) => (
      i === index ? { ...item, [field]: value } : item
    )));
  };

  const handleStepItemQty = (index: number, delta: number) => {
    setItems((prev) => prev.map((item, i) => {
      if (i !== index) return item;
      const current = Number.isFinite(item.qty) && item.qty > 0 ? Math.trunc(item.qty) : 0;
      return { ...item, qty: Math.max(1, current + delta) };
    }));
  };

  React.useEffect(() => {
    if (submittedWithError && !items.some(isItemRowInvalid)) {
      setSubmittedWithError(false);
      setSaveError('');
    }
  }, [items, submittedWithError]);

  React.useEffect(() => {
    rowRefs.current.length = items.length;
    const targetIdx = pendingScrollIndexRef.current;
    if (targetIdx === null) return;
    pendingScrollIndexRef.current = null;
    rowRefs.current[targetIdx]?.scrollIntoView({ behavior: 'smooth', block: 'center' });
  }, [items.length]);

  const resetPurchaseForm = React.useCallback((initialVariantId = '') => {
    setDate(getLocalDate());
    setShippingCost(0);
    setOtherCost(0);
    setShowOtherCost(false);
    setNote('');
    setItems([{ variant_id: initialVariantId, qty: 1, unit_price: '' }]);
    setSaveError('');
    setSubmittedWithError(false);
  }, []);

  const closePurchaseForm = React.useCallback(() => {
    setIsAdding(false);
    resetPurchaseForm();
  }, [resetPurchaseForm]);

  const handleSaveBatch = async (e: React.FormEvent) => {
    e.preventDefault();
    // Double-clicking on a slow connection used to create duplicate batches
    // and double-count stock/WAC — this is a money-critical form.
    if (savingRef.current) return;
    setSaveError('');
    if (!productsLoaded || loadingProducts) {
      setSaveError('รอให้โหลดรายการสินค้าล่าสุดก่อนบันทึก');
      return;
    }
    if (!date) {
      setSaveError('กรุณาเลือกวันที่รับเข้า');
      return;
    }
    const firstInvalidIdx = items.findIndex(isItemRowInvalid);
    if (firstInvalidIdx !== -1) {
      setSubmittedWithError(true);
      setSaveError('เลือกสินค้าและกรอกจำนวนกับต้นทุนต่อชิ้นให้ครบทุกแถว');
      rowRefs.current[firstInvalidIdx]?.scrollIntoView({ behavior: 'smooth', block: 'center' });
      return;
    }

    setSubmittedWithError(false);
    savingRef.current = true;
    setSavingBatch(true);
    try {
      const batchId = await addPurchaseBatch(
        date,
        shippingCost,
        otherCost,
        items.map((item) => ({
          ...item,
          unit_price: Number(item.unit_price)
        })),
        note
      );
      if (batchId) {
        alert('บันทึกรับสินค้าเข้าคลังแล้ว');
        closePurchaseForm();
      }
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : String(err);
      setSaveError('บันทึกรับเข้าไม่สำเร็จ (' + message + ')');
    } finally {
      savingRef.current = false;
      setSavingBatch(false);
    }
  };

  const handleStartAdding = async () => {
    if (productsLoaded && productOptions.length === 0) {
      onNavigate('products');
      return;
    }

    try {
      setOpeningForm(true);
      if (!productsLoaded) {
        setPendingOpenAfterProducts(true);
        await ensureProductsLoaded();
        return;
      }
      setIsAdding(true);
    } finally {
      setOpeningForm(false);
    }
  };

  const needsCatalogSetup = productsLoaded && productOptions.length === 0;

  React.useEffect(() => {
    if (!prefillVariantId) return;
    if (!productsLoaded) {
      if (!loadingProducts) void ensureProductsLoaded();
      return;
    }
    resetPurchaseForm(prefillVariantId);
    setIsAdding(true);
    onClearPrefill?.();
  }, [ensureProductsLoaded, loadingProducts, onClearPrefill, prefillVariantId, productsLoaded, resetPurchaseForm]);

  React.useEffect(() => {
    if (!pendingOpenAfterProducts || !productsLoaded || loadingProducts) return;
    setPendingOpenAfterProducts(false);
    if (productOptions.length > 0) {
      resetPurchaseForm();
      setIsAdding(true);
    }
  }, [productOptions.length, loadingProducts, pendingOpenAfterProducts, productsLoaded, resetPurchaseForm]);

  React.useEffect(() => {
    if (!quickOpen) return;
    if (!productsLoaded) {
      if (!loadingProducts) void ensureProductsLoaded();
      return;
    }
    if (productOptions.length > 0) {
      resetPurchaseForm();
      setIsAdding(true);
    }
    onConsumeQuickOpen?.();
  }, [ensureProductsLoaded, loadingProducts, onConsumeQuickOpen, productOptions.length, productsLoaded, quickOpen, resetPurchaseForm]);

  const isFormDirty = isAdding && (
    items.some((i) => i.variant_id !== '' || i.unit_price !== '') ||
    shippingCost > 0 ||
    otherCost > 0 ||
    note.trim() !== ''
  );

  React.useEffect(() => {
    onDirtyChange?.(isFormDirty);
    return () => onDirtyChange?.(false);
  }, [isFormDirty, onDirtyChange]);

  const variantRowCounts = React.useMemo(() => {
    const counts = new Map<string, number>();
    items.forEach((item) => {
      if (item.variant_id) counts.set(item.variant_id, (counts.get(item.variant_id) || 0) + 1);
    });
    return counts;
  }, [items]);

  const filteredBatches = React.useMemo(() => {
    const q = historySearch.toLocaleLowerCase('th').trim();
    if (!q) return data.purchaseBatches;
    return data.purchaseBatches.filter((batch) => {
      if (batch.id.toLocaleLowerCase('th').includes(q)) return true;
      if (batch.date.toLocaleLowerCase('th').includes(q)) return true;
      if ((batch.note || '').toLocaleLowerCase('th').includes(q)) return true;
      return batch.items.some((item) => {
        const variant = variantById.get(item.variant_id);
        const model = variant ? modelById.get(variant.model_id) : null;
        const brand = model ? brandById.get(model.brand_id) : null;
        const text = [
          brand?.name,
          model?.name,
          variant?.color,
          item.brand_name_snapshot,
          item.model_name_snapshot,
          item.variant_color_snapshot
        ].filter(Boolean).join(' ').toLocaleLowerCase('th');
        return text.includes(q);
      });
    });
  }, [brandById, data.purchaseBatches, historySearch, modelById, variantById]);

  const selectedBatch = React.useMemo(
    () => (selectedBatchId ? data.purchaseBatches.find((b) => b.id === selectedBatchId) ?? null : null),
    [data.purchaseBatches, selectedBatchId]
  );

  const selectedBatchMetrics = React.useMemo(() => {
    if (!selectedBatch) {
      return { totalQty: 0, itemsSum: 0, totalOverhead: 0, completeCost: 0, overheadPerUnit: 0 };
    }
    const totalQty = selectedBatch.items.reduce((sum, i) => sum + (Number.isFinite(Number(i.qty)) ? Number(i.qty) : 0), 0);
    const itemsSum = selectedBatch.items.reduce((sum, i) => {
      const qty = Number.isFinite(Number(i.qty)) ? Number(i.qty) : 0;
      const price = Number.isFinite(Number(i.unit_price)) ? Number(i.unit_price) : 0;
      return sum + qty * price;
    }, 0);
    const shipping = Number.isFinite(Number(selectedBatch.shipping_cost)) ? Number(selectedBatch.shipping_cost) : 0;
    const other = Number.isFinite(Number(selectedBatch.other_cost)) ? Number(selectedBatch.other_cost) : 0;
    const totalOverhead = shipping + other;
    const completeCost = itemsSum + totalOverhead;
    const overheadPerUnit = totalQty > 0 ? totalOverhead / totalQty : 0;
    return { totalQty, itemsSum, totalOverhead, completeCost, overheadPerUnit };
  }, [selectedBatch]);

  // --- CALCULATIONS FOR ENTRY FORM PREVIEW ---
  const totalQtyNew = items.reduce((sum, i) => sum + (Number.isFinite(i.qty) && i.qty > 0 ? i.qty : 0), 0);
  const totalItemCostNew = items.reduce((sum, i) => {
    const qty = Number.isFinite(i.qty) && i.qty > 0 ? i.qty : 0;
    const price = i.unit_price === '' ? 0 : Number(i.unit_price);
    return sum + (qty * (Number.isFinite(price) ? price : 0));
  }, 0);
  const totalOverheadNew = shippingCost + otherCost;
  const actualOverheadPerUnit = totalQtyNew > 0 ? (totalOverheadNew / totalQtyNew) : 0;
  const totalBatchCostNew = totalItemCostNew + totalOverheadNew;

  return (
    <div className="space-y-5" id="purchase-view-container">
      {/* Page Header */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between pb-4 border-b border-bark/10">
        <div>
          <h1 className="text-2xl font-bold text-ink tracking-tight" id="purchase-view-title">
            {isAdding ? 'รับสินค้าเข้าคลัง' : 'รับเข้าสินค้า'}
          </h1>
          <p className="text-sm text-muted mt-0.5">
            {isAdding
              ? 'กรอกรายละเอียดล็อตและต้นทุนเพื่อคำนวณต้นทุนเฉลี่ยอัตโนมัติ'
              : 'บันทึกรับสินค้าและตรวจสอบประวัติล็อตเข้าคลัง'}
          </p>
        </div>
        <div className="shrink-0">
          {!isAdding ? (
            <button
              type="button"
              onClick={() => void handleStartAdding()}
              disabled={openingForm || loadingProducts}
              className="w-full sm:w-auto sm:min-w-[11rem] bg-copper hover:bg-caramel disabled:opacity-60 disabled:cursor-not-allowed disabled:hover:bg-copper text-white text-sm font-semibold min-h-11 px-4 rounded-xl flex items-center justify-center gap-2 transition-colors duration-150 ease-out motion-reduce:transition-none shadow-[0_1px_2px_rgba(54,36,15,0.12),0_2px_6px_rgba(54,36,15,0.08)]"
              id="start-purchase-btn"
            >
              <Plus className="size-4.5 shrink-0" aria-hidden="true" />
              <span>
                {openingForm || loadingProducts
                  ? 'กำลังเตรียมข้อมูลสินค้า...'
                  : needsCatalogSetup
                    ? 'ไปเพิ่มสินค้า/สีก่อน'
                    : 'รับสินค้าเข้าคลัง'}
              </span>
            </button>
          ) : (
            <button
              type="button"
              onClick={closePurchaseForm}
              disabled={savingBatch}
              className="w-full sm:w-auto bg-panel hover:bg-sand/40 disabled:opacity-50 disabled:cursor-not-allowed disabled:hover:bg-panel text-bark border border-bark/12 text-sm font-semibold min-h-11 px-4 rounded-xl flex items-center justify-center gap-1.5 transition-colors duration-150 ease-out motion-reduce:transition-none"
            >
              <ArrowLeft className="size-4 shrink-0" aria-hidden="true" />
              <span>กลับไปดูประวัติรับเข้า</span>
            </button>
          )}
        </div>
      </div>

      {isAdding ? (
        // ================== STATE: ADD BATCH FORM ==================
        <form onSubmit={handleSaveBatch} noValidate className="space-y-5 pb-28 md:pb-6" id="purchase-form">
          <fieldset disabled={savingBatch} className="grid min-w-0 grid-cols-1 gap-5 lg:grid-cols-3">
            {/* Left column: Batch General details */}
            <div className="min-w-0 bg-paper p-5 rounded-2xl border border-bark/10 shadow-[0_1px_2px_rgba(54,36,15,0.05),0_4px_12px_rgba(54,36,15,0.03)] space-y-4 lg:col-span-1">
              <h2 className="font-bold text-ink text-sm pb-3 border-b border-bark/10 flex items-center gap-2">
                <Calendar className="size-4 text-copper shrink-0" aria-hidden="true" />
                <span>ข้อมูลทั่วไปของล็อตสินค้า</span>
              </h2>

              <div>
                <label htmlFor="purchase-date" className="block text-xs font-semibold text-muted mb-1.5">
                  วันที่รับเข้า
                </label>
                <div className="erp-date-field">
                  <input
                    id="purchase-date"
                    type="date"
                    required
                    value={date}
                    onChange={(e) => setDate(e.target.value)}
                    className="min-h-11 text-sm px-3 py-2 bg-cream border border-bark/15 rounded-xl focus:border-copper focus:bg-paper text-ink tabular-nums transition-colors duration-150 ease-out motion-reduce:transition-none"
                  />
                </div>
              </div>

              <div className="space-y-3">
                <div>
                  <label htmlFor="purchase-shipping" className="block text-xs font-semibold text-muted mb-1.5">
                    ค่าขนส่ง (บาท)
                  </label>
                  <input
                    id="purchase-shipping"
                    type="number"
                    min="0"
                    step="0.01"
                    inputMode="decimal"
                    value={optionalNumberInputValue(shippingCost)}
                    onChange={(e) => setShippingCost(Math.max(0, parseFloat(e.target.value) || 0))}
                    placeholder="0"
                    className="w-full min-h-11 text-sm px-3.5 py-2.5 bg-cream border border-bark/15 rounded-xl focus:border-copper focus:bg-paper text-ink placeholder:text-muted font-semibold tabular-nums transition-colors duration-150 ease-out motion-reduce:transition-none"
                  />
                </div>

                {showOtherCost || otherCost > 0 ? (
                  <div>
                    <div className="flex items-center justify-between gap-2 mb-1.5">
                      <label htmlFor="purchase-overhead" className="block text-xs font-semibold text-muted">
                        ค่าใช้จ่ายอื่น (บาท)
                      </label>
                      <button
                        type="button"
                        onClick={() => {
                          setOtherCost(0);
                          setShowOtherCost(false);
                        }}
                        className="min-h-11 px-3 -my-2 -mr-1.5 text-xs font-semibold text-muted hover:text-clay rounded-xl transition-colors duration-150 ease-out motion-reduce:transition-none"
                      >
                        ซ่อน
                      </button>
                    </div>
                    <input
                      id="purchase-overhead"
                      type="number"
                      min="0"
                      step="0.01"
                      inputMode="decimal"
                      value={optionalNumberInputValue(otherCost)}
                      onChange={(e) => setOtherCost(Math.max(0, parseFloat(e.target.value) || 0))}
                      placeholder="0"
                      className="w-full min-h-11 text-sm px-3.5 py-2.5 bg-cream border border-bark/15 rounded-xl focus:border-copper focus:bg-paper text-ink placeholder:text-muted font-semibold tabular-nums transition-colors duration-150 ease-out motion-reduce:transition-none"
                    />
                  </div>
                ) : (
                  <button
                    type="button"
                    onClick={() => setShowOtherCost(true)}
                    className="w-full min-h-11 px-3.5 rounded-xl border border-dashed border-copper/45 bg-panel/35 hover:bg-panel text-bark text-xs font-semibold flex items-center justify-center gap-1.5 transition-colors duration-150 ease-out motion-reduce:transition-none"
                  >
                    <Plus className="size-3.5 text-copper shrink-0" aria-hidden="true" />
                    <span>เพิ่มค่าใช้จ่ายอื่น (ภาษี/จิปาถะ)</span>
                  </button>
                )}
              </div>

              <div>
                <label htmlFor="purchase-note" className="block text-xs font-semibold text-muted mb-1.5">
                  หมายเหตุ
                </label>
                <textarea
                  id="purchase-note"
                  value={note}
                  onChange={(e) => setNote(e.target.value)}
                  placeholder="เช่น สั่งโดยตรง ดำเนินการผ่านชิปปิ้งเจ้าประจำ"
                  rows={3}
                  className="w-full text-sm p-3 bg-cream border border-bark/15 rounded-xl focus:border-copper focus:bg-paper text-ink placeholder:text-muted transition-colors duration-150 ease-out motion-reduce:transition-none"
                />
              </div>

              {/* Live Overhead Breakdown Box */}
              <div className="bg-panel/70 p-4 rounded-xl space-y-2 border border-bark/10 text-xs text-muted">
                <div className="flex items-center justify-between gap-2">
                  <span>จำนวนที่รับเข้า</span>
                  <span className="font-bold text-ink tabular-nums">
                    {totalQtyNew.toLocaleString('th-TH')} ชิ้น
                  </span>
                </div>
                <div className="flex items-center justify-between gap-2">
                  <span>{otherCost > 0 ? 'ค่าขนส่ง + ค่าใช้จ่ายอื่น' : 'ค่าขนส่ง'}</span>
                  <span className="font-bold text-ink tabular-nums">
                    ฿{totalOverheadNew.toLocaleString('th-TH', { maximumFractionDigits: 2 })}
                  </span>
                </div>
                <div className="flex items-center justify-between gap-2 pt-2 border-t border-bark/10">
                  <span className="font-semibold text-bark">ค่าใช้จ่ายเฉลี่ย/ชิ้น</span>
                  <span className="font-bold text-bark tabular-nums text-sm">
                    ฿{actualOverheadPerUnit.toLocaleString('th-TH', { maximumFractionDigits: 2 })}
                  </span>
                </div>
              </div>
            </div>

            {/* Right column: Items selection & live cost/WAC preview */}
            <div className="bg-paper p-5 rounded-2xl border border-bark/10 shadow-[0_1px_2px_rgba(54,36,15,0.05),0_4px_12px_rgba(54,36,15,0.03)] lg:col-span-2 flex flex-col justify-between gap-5">
              <div className="space-y-4">
                <div className="flex items-center justify-between gap-2 pb-3 border-b border-bark/10">
                  <h2 className="font-bold text-ink text-sm flex items-center gap-2">
                    <Truck className="size-4.5 text-copper shrink-0" aria-hidden="true" />
                    <span>รายการสินค้าและต้นทุน ({items.length})</span>
                  </h2>
                  <button
                    type="button"
                    onClick={handleAddItemRow}
                    className="min-h-11 px-3 rounded-xl text-bark hover:bg-panel font-bold text-xs flex items-center gap-1.5 transition-colors duration-150 ease-out motion-reduce:transition-none"
                  >
                    <Plus className="size-4 text-copper shrink-0" aria-hidden="true" />
                    <span>เพิ่มสินค้า</span>
                  </button>
                </div>

                {/* Items rows */}
                <div className="space-y-3.5">
                  {items.map((item, idx) => {
                    const selectedVariant = variantById.get(item.variant_id);
                    const numericUnitPrice = item.unit_price === '' ? 0 : Number(item.unit_price);
                    const safeQty = Number.isFinite(item.qty) && item.qty > 0 ? item.qty : 0;
                    const loadedUnitCost = (Number.isFinite(numericUnitPrice) ? numericUnitPrice : 0) + actualOverheadPerUnit;
                    const preWac = selectedVariant?.current_wac || 0;

                    // Forecast new WAC
                    const prevStockQty = stockQtyByVariantId.get(item.variant_id) || 0;
                    const estNewWac = (prevStockQty + safeQty > 0)
                      ? (prevStockQty * preWac + safeQty * loadedUnitCost) / (prevStockQty + safeQty)
                      : loadedUnitCost;

                    // Resolve hierarchy
                    const currentModel = selectedVariant ? modelById.get(selectedVariant.model_id) : null;
                    const currentBrand = currentModel ? brandById.get(currentModel.brand_id) : null;

                    const currentImage = selectedVariant?.image || currentModel?.image || '';
                    const isDuplicateVariant = Boolean(item.variant_id) && (variantRowCounts.get(item.variant_id) || 0) > 1;
                    const isRowInvalid = submittedWithError && isItemRowInvalid(item);

                    return (
                      <div
                        key={idx}
                        ref={(el) => { rowRefs.current[idx] = el; }}
                        className={`p-3.5 md:p-4 border rounded-xl space-y-3 transition-colors duration-150 ease-out motion-reduce:transition-none scroll-my-28 ${
                          isRowInvalid
                            ? 'bg-clay/5 border-clay'
                            : isDuplicateVariant
                              ? 'bg-amber-50/75 border-amber-400/80'
                              : 'bg-cream/80 border-bark/10'
                        }`}
                      >
                        {isRowInvalid && (
                          <div className="flex items-start gap-2 text-xs font-medium text-clay bg-clay/10 border border-clay/30 rounded-lg px-3 py-2">
                            <AlertTriangle className="size-4 shrink-0 text-clay mt-0.5" aria-hidden="true" />
                            <span>กรุณาเลือกสินค้าและกรอกจำนวนกับต้นทุนต่อชิ้นให้ครบถ้วน</span>
                          </div>
                        )}

                        {isDuplicateVariant && (
                          <div className="flex items-start gap-2 text-xs font-medium text-amber-900 bg-amber-100/80 border border-amber-300/80 rounded-lg px-3 py-2">
                            <AlertTriangle className="size-4 shrink-0 text-amber-700 mt-0.5" aria-hidden="true" />
                            <span>เลือกสีนี้ซ้ำหลายแถว — แนะนำให้รวมจำนวนไว้ในแถวเดียวเพื่อให้พรีวิวต้นทุนเฉลี่ยตรงที่สุด</span>
                          </div>
                        )}

                        <div className="space-y-3">
                          <div className="flex items-start gap-3">
                            {/* Image Thumbnail Selection Preview */}
                            <div className="shrink-0" id={`purchase-row-image-container-${idx}`}>
                              {currentImage ? (
                                <button
                                  type="button"
                                  onClick={() => {
                                    setPreviewImage(currentImage);
                                    setPreviewTitle(`${currentBrand?.name || 'สินค้า'} ${currentModel?.name || ''}`.trim());
                                  }}
                                  aria-label={`ขยายรูปภาพรายการที่ ${idx + 1}`}
                                  className="block size-14 sm:size-16 rounded-lg overflow-hidden border border-bark/15 bg-paper shadow-[0_1px_2px_rgba(54,36,15,0.06)] cursor-zoom-in hover:border-copper transition-colors duration-150 ease-out motion-reduce:transition-none shrink-0"
                                >
                                  <img
                                    src={currentImage}
                                    alt={currentModel?.name || 'รูปภาพสินค้า'}
                                    className="size-full object-cover"
                                    referrerPolicy="no-referrer"
                                  />
                                </button>
                              ) : (
                                <div className="size-14 sm:size-16 rounded-lg bg-panel/70 border border-bark/10 flex flex-col items-center justify-center text-tan shrink-0">
                                  <ImageIcon className="size-5" aria-hidden="true" />
                                </div>
                              )}
                            </div>

                            <div className="min-w-0 flex-1 space-y-1">
                              <span className="block text-xs font-semibold text-muted">
                                รายการที่ {idx + 1}
                              </span>
                              <ProductPicker
                                options={productOptions}
                                value={item.variant_id}
                                onChange={(id) => handleUpdateItemRow(idx, 'variant_id', id)}
                              />
                            </div>
                          </div>

                          <div className="grid grid-cols-12 gap-2.5 sm:gap-3 items-end">
                            {/* Order Quantity Stepper */}
                            <div className="col-span-7 sm:col-span-5">
                              <label className="block text-xs font-semibold text-muted mb-1">
                                จำนวน (ชิ้น)
                              </label>
                              <div className="flex items-stretch min-h-11 rounded-lg border border-bark/15 bg-paper overflow-hidden focus-within:border-copper transition-colors duration-150 ease-out motion-reduce:transition-none">
                                <button
                                  type="button"
                                  onClick={() => handleStepItemQty(idx, -1)}
                                  disabled={item.qty <= 1}
                                  aria-label={`ลดจำนวน รายการที่ ${idx + 1}`}
                                  className="size-11 shrink-0 grid place-items-center bg-panel/70 hover:bg-panel text-bark border-r border-bark/12 disabled:opacity-35 disabled:cursor-not-allowed disabled:hover:bg-panel/70 transition-colors duration-150 ease-out motion-reduce:transition-none"
                                >
                                  <Minus className="size-4" aria-hidden="true" />
                                </button>
                                <input
                                  type="number"
                                  min="1"
                                  inputMode="numeric"
                                  aria-label={'จำนวน รายการที่ ' + (idx + 1)}
                                  value={optionalNumberInputValue(item.qty)}
                                  onChange={(e) => {
                                    const raw = e.target.value;
                                    if (raw === '') {
                                      handleUpdateItemRow(idx, 'qty', 0);
                                      return;
                                    }
                                    const parsed = Number(raw);
                                    if (Number.isFinite(parsed)) {
                                      handleUpdateItemRow(idx, 'qty', Math.max(0, Math.trunc(parsed)));
                                    }
                                  }}
                                  className="min-w-0 flex-1 bg-transparent px-1 py-2 text-sm text-ink font-semibold tabular-nums text-center outline-hidden [appearance:textfield] [&::-webkit-inner-spin-button]:appearance-none [&::-webkit-outer-spin-button]:appearance-none"
                                  required
                                />
                                <button
                                  type="button"
                                  onClick={() => handleStepItemQty(idx, 1)}
                                  aria-label={`เพิ่มจำนวน รายการที่ ${idx + 1}`}
                                  className="size-11 shrink-0 grid place-items-center bg-panel/70 hover:bg-panel text-bark border-l border-bark/12 transition-colors duration-150 ease-out motion-reduce:transition-none"
                                >
                                  <Plus className="size-4" aria-hidden="true" />
                                </button>
                              </div>
                            </div>

                            {/* Factory price */}
                            <div className="col-span-5 sm:col-span-5">
                              <label className="block text-xs font-semibold text-muted mb-1">
                                ทุนต่อชิ้น (บาท)
                              </label>
                              <input
                                type="number"
                                min="0"
                                step="0.01"
                                inputMode="decimal"
                                aria-label={'ทุนต่อชิ้น รายการที่ ' + (idx + 1)}
                                value={item.unit_price}
                                onChange={(e) => {
                                  const raw = e.target.value;
                                  if (raw === '') {
                                    handleUpdateItemRow(idx, 'unit_price', '');
                                    return;
                                  }
                                  const parsed = Number(raw);
                                  handleUpdateItemRow(idx, 'unit_price', Number.isFinite(parsed) ? Math.max(0, parsed) : '');
                                }}
                                placeholder="0.00"
                                className="w-full min-h-11 text-sm px-2.5 sm:px-3 py-2 bg-paper border border-bark/15 rounded-lg text-ink placeholder:text-muted font-semibold tabular-nums text-right focus:border-copper transition-colors duration-150 ease-out motion-reduce:transition-none"
                                required
                              />
                            </div>

                            {/* Delete row */}
                            <div className="col-span-12 sm:col-span-2 flex justify-end">
                              <button
                                type="button"
                                onClick={() => handleRemoveItemRow(idx)}
                                disabled={items.length === 1}
                                aria-label={`ลบสินค้าแถวที่ ${idx + 1}`}
                                title="ลบแถวสินค้า"
                                className="w-full sm:w-11 min-h-11 px-3 sm:px-0 text-muted hover:text-clay hover:bg-clay/10 border border-bark/12 sm:border-transparent rounded-lg transition-colors duration-150 ease-out motion-reduce:transition-none disabled:opacity-35 disabled:cursor-not-allowed disabled:hover:bg-transparent disabled:hover:text-muted flex items-center justify-center gap-1.5 text-xs font-semibold"
                              >
                                <Trash2 className="size-4 shrink-0" aria-hidden="true" />
                                <span className="sm:hidden text-clay">ลบสินค้าแถวนี้</span>
                              </button>
                            </div>
                          </div>
                        </div>

                        {/* Cost & average preview strip */}
                        <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1.5 border-t border-dashed border-bark/15 pt-2.5 text-xs text-muted">
                          <div>
                            ต้นทุนรวมค่าส่ง/ชิ้น:{' '}
                            <strong className="text-ink tabular-nums">
                              ฿{loadedUnitCost.toLocaleString('th-TH', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                            </strong>
                          </div>
                          <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 tabular-nums">
                            <span>
                              สต็อกเดิม <strong className="text-ink">{prevStockQty.toLocaleString('th-TH')}</strong> ชิ้น
                            </span>
                            <span className="text-tan" aria-hidden="true">·</span>
                            <span>
                              ต้นทุนเฉลี่ยเดิม <strong className="text-ink">฿{preWac.toLocaleString('th-TH', { maximumFractionDigits: 2 })}</strong>
                            </span>
                            <span className="text-tan" aria-hidden="true">→</span>
                            <span>
                              ใหม่ประมาณ{' '}
                              <strong className="text-bark">
                                ฿{estNewWac.toLocaleString('th-TH', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                              </strong>
                            </span>
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>

                <button
                  type="button"
                  onClick={handleAddItemRow}
                  className="w-full min-h-11 rounded-xl border border-dashed border-copper/45 bg-panel/45 hover:bg-panel text-bark text-sm font-semibold flex items-center justify-center gap-1.5 transition-colors duration-150 ease-out motion-reduce:transition-none"
                >
                  <Plus className="size-4 text-copper shrink-0" aria-hidden="true" />
                  <span>เพิ่มสินค้าอีกรายการ</span>
                </button>
              </div>

              {/* Cost breakdown strip inside form */}
              <div className="grid grid-cols-3 gap-2 sm:gap-3 bg-panel/60 p-3.5 sm:p-4 rounded-xl border border-bark/10">
                <div>
                  <span className="block text-xs text-muted">ค่าสินค้า</span>
                  <span className="font-bold text-ink text-sm sm:text-base tabular-nums">
                    ฿{totalItemCostNew.toLocaleString('th-TH', { maximumFractionDigits: 2 })}
                  </span>
                </div>
                <div>
                  <span className="block text-xs text-muted">ค่าใช้จ่ายเพิ่ม</span>
                  <span className="font-bold text-ink text-sm sm:text-base tabular-nums">
                    ฿{totalOverheadNew.toLocaleString('th-TH', { maximumFractionDigits: 2 })}
                  </span>
                </div>
                <div className="text-right">
                  <span className="block text-xs font-semibold text-bark2">ต้นทุนรวม</span>
                  <span className="font-extrabold text-bark text-sm sm:text-base tabular-nums">
                    ฿{totalBatchCostNew.toLocaleString('th-TH', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                  </span>
                </div>
              </div>
            </div>
          </fieldset>

          {/* Sticky Bottom Summary + Save Bar */}
          <div className="sticky bottom-[calc(4.5rem+env(safe-area-inset-bottom))] md:bottom-4 z-20 bg-bark text-paper rounded-2xl shadow-[0_8px_24px_rgba(54,36,15,0.28),0_2px_6px_rgba(54,36,15,0.18)] border border-bark2 p-3.5 sm:p-4 space-y-3">
            {saveError && (
              <div
                role="alert"
                className="flex items-start gap-2 rounded-xl border border-clay/60 bg-clay/25 px-3 py-2 text-xs font-medium text-paper"
              >
                <AlertTriangle className="size-4 shrink-0 text-dune mt-0.5" aria-hidden="true" />
                <span>{saveError}</span>
              </div>
            )}

            <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
              <div className="min-w-0 space-y-0.5">
                <div className="flex flex-wrap items-center gap-x-2.5 gap-y-0.5 text-xs text-sand tabular-nums">
                  <span className="font-semibold text-paper">
                    รวม {totalQtyNew.toLocaleString('th-TH')} ชิ้น
                  </span>
                  <span className="text-dune" aria-hidden="true">·</span>
                  <span>
                    ค่าใช้จ่าย/ชิ้น ฿{actualOverheadPerUnit.toLocaleString('th-TH', { maximumFractionDigits: 2 })}
                  </span>
                </div>
                <div className="text-sm sm:text-base font-bold text-paper tabular-nums">
                  ต้นทุนรวม ฿{totalBatchCostNew.toLocaleString('th-TH', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                </div>
              </div>

              <div className="flex items-center gap-2.5 shrink-0">
                <button
                  type="button"
                  onClick={closePurchaseForm}
                  disabled={savingBatch}
                  className="min-h-11 px-4 rounded-xl bg-bark2 hover:bg-white/15 disabled:opacity-50 disabled:cursor-not-allowed disabled:hover:bg-bark2 text-sand text-sm font-semibold transition-colors duration-150 ease-out motion-reduce:transition-none"
                >
                  ยกเลิก
                </button>
                <button
                  type="submit"
                  disabled={savingBatch}
                  className="flex-1 sm:flex-initial sm:min-w-[9.5rem] min-h-11 px-5 rounded-xl bg-copper hover:bg-caramel disabled:opacity-60 disabled:cursor-not-allowed disabled:hover:bg-copper text-white text-sm font-bold shadow-[0_1px_2px_rgba(0,0,0,0.2)] flex items-center justify-center gap-1.5 transition-colors duration-150 ease-out motion-reduce:transition-none"
                >
                  <Check className="size-4.5 shrink-0" aria-hidden="true" />
                  <span>{savingBatch ? 'กำลังบันทึก...' : 'บันทึกรับเข้า'}</span>
                </button>
              </div>
            </div>
          </div>
        </form>
      ) : needsCatalogSetup ? (
        <div className="bg-paper border border-bark/10 rounded-2xl p-8 md:p-10 text-center space-y-4 shadow-[0_1px_2px_rgba(54,36,15,0.05),0_4px_12px_rgba(54,36,15,0.03)]">
          <div className="mx-auto size-14 rounded-2xl bg-panel text-copper flex items-center justify-center">
            <Package className="size-7" aria-hidden="true" />
          </div>
          <div className="space-y-1">
            <h2 className="font-bold text-ink text-base">ยังไม่มีสินค้าให้รับเข้าคลัง</h2>
            <p className="text-sm text-muted max-w-md mx-auto">
              {setupProgress.currentStep?.id === 'brand'
                ? 'เริ่มจากสร้างแบรนด์ แล้วเพิ่มรุ่นและสี/SKU ก่อนบันทึกรับเข้า'
                : setupProgress.currentStep?.id === 'model'
                  ? 'เพิ่มรุ่นสินค้าใต้แบรนด์ก่อน แล้วค่อยสร้างสี/SKU สำหรับรับเข้า'
                  : 'เพิ่มสี/SKU ในหน้าสินค้าก่อน ระบบจึงจะเลือกสินค้ามารับเข้าได้'}
            </p>
          </div>
          <button
            type="button"
            onClick={() => onNavigate('products')}
            className="inline-flex items-center justify-center gap-1.5 bg-copper hover:bg-caramel text-white text-sm font-semibold min-h-11 px-5 rounded-xl transition-colors duration-150 ease-out motion-reduce:transition-none"
          >
            <Plus className="size-4" aria-hidden="true" />
            <span>ไปตั้งค่าสินค้า</span>
          </button>
        </div>
      ) : (
        // ================== STATE: BATCH HISTORY ==================
        <div className="space-y-4" id="purchase-history">
          {/* Search Bar Card */}
          <div className="bg-paper p-4 rounded-2xl border border-bark/10 shadow-[0_1px_2px_rgba(54,36,15,0.05),0_4px_12px_rgba(54,36,15,0.03)] flex flex-col md:flex-row md:items-center justify-between gap-3">
            <div>
              <h2 className="font-bold text-ink text-sm">ประวัติรับเข้า</h2>
              <p className="text-xs text-muted mt-0.5">แตะที่ล็อตเพื่อดูต้นทุนแยกและรายการสินค้าทั้งหมด</p>
            </div>
            <div className="flex items-center gap-2 bg-cream border border-bark/15 px-3 rounded-xl w-full md:max-w-sm focus-within:border-copper focus-within:bg-paper transition-colors duration-150 ease-out motion-reduce:transition-none">
              <Search className="size-4 text-tan shrink-0" aria-hidden="true" />
              <input
                type="text"
                aria-label="ค้นหาประวัติรับเข้า"
                placeholder="ค้นหาล็อต วันที่ หมายเหตุ หรือสินค้า"
                value={historySearch}
                onChange={(e) => setHistorySearch(e.target.value)}
                className="min-h-11 bg-transparent outline-hidden w-full text-ink placeholder:text-muted text-sm"
              />
              {historySearch && (
                <button
                  type="button"
                  onClick={() => setHistorySearch('')}
                  aria-label="ล้างคำค้นหา"
                  className="grid size-11 -mr-1.5 shrink-0 place-items-center rounded-xl text-muted hover:bg-panel hover:text-ink transition-colors duration-150 ease-out motion-reduce:transition-none"
                >
                  <X className="size-4" aria-hidden="true" />
                </button>
              )}
            </div>
          </div>

          {/* 1-Glance History Cards */}
          <div className="space-y-3">
            {loadingPurchase && data.purchaseBatches.length === 0 ? (
              <div className="space-y-3" role="status" aria-live="polite">
                <span className="sr-only">กำลังโหลดประวัติรับเข้า...</span>
                {[0, 1, 2].map((idx) => (
                  <div
                    key={idx}
                    className="bg-paper border border-bark/10 rounded-2xl p-4 shadow-[0_1px_2px_rgba(54,36,15,0.05),0_4px_12px_rgba(54,36,15,0.03)] flex items-center justify-between gap-3"
                  >
                    <div className="flex items-start gap-3 flex-1 min-w-0">
                      <div className="size-12 rounded-xl erp-shimmer shrink-0" />
                      <div className="flex-1 min-w-0 space-y-2 py-0.5">
                        <div className="h-4 w-28 rounded-lg erp-shimmer" />
                        <div className="h-4 w-48 max-w-full rounded-lg erp-shimmer" />
                        <div className="h-5 w-24 rounded-full erp-shimmer" />
                      </div>
                    </div>
                    <div className="space-y-1.5 shrink-0 text-right">
                      <div className="h-3 w-14 rounded erp-shimmer ml-auto" />
                      <div className="h-5 w-20 rounded-lg erp-shimmer ml-auto" />
                    </div>
                  </div>
                ))}
              </div>
            ) : filteredBatches.length > 0 ? (
              filteredBatches.map((batch) => {
                const totalBatchQty = batch.items.reduce((sum, i) => sum + (Number.isFinite(Number(i.qty)) ? Number(i.qty) : 0), 0);
                const itemsSum = batch.items.reduce((sum, i) => {
                  const qty = Number.isFinite(Number(i.qty)) ? Number(i.qty) : 0;
                  const price = Number.isFinite(Number(i.unit_price)) ? Number(i.unit_price) : 0;
                  return sum + qty * price;
                }, 0);
                const completeCost = itemsSum
                  + (Number.isFinite(Number(batch.shipping_cost)) ? Number(batch.shipping_cost) : 0)
                  + (Number.isFinite(Number(batch.other_cost)) ? Number(batch.other_cost) : 0);
                const firstItem = batch.items[0] ? resolveBatchItemDisplay(batch.items[0]) : null;
                const extraItemsCount = Math.max(0, batch.items.length - 1);

                return (
                  <button
                    key={batch.id}
                    type="button"
                    onClick={() => setSelectedBatchId(batch.id)}
                    className="w-full text-left bg-paper hover:bg-cream/70 active:bg-panel/40 border border-bark/10 hover:border-copper/40 rounded-2xl p-4 shadow-[0_1px_2px_rgba(54,36,15,0.05),0_4px_12px_rgba(54,36,15,0.03)] hover:shadow-[0_2px_6px_rgba(54,36,15,0.08),0_8px_18px_rgba(54,36,15,0.04)] transition-[background-color,border-color,box-shadow] duration-150 ease-out motion-reduce:transition-none flex items-center justify-between gap-3"
                  >
                    <div className="flex items-start gap-3 min-w-0 flex-1">
                      {/* Leading Thumbnail or Warm PB Badge */}
                      {firstItem?.image ? (
                        <img
                          src={firstItem.image}
                          alt={firstItem.modelName}
                          className="size-12 rounded-xl object-cover border border-bark/12 shrink-0 bg-panel"
                          referrerPolicy="no-referrer"
                        />
                      ) : (
                        <div className="size-12 rounded-xl bg-panel border border-bark/10 text-bark font-mono font-bold text-xs flex items-center justify-center shrink-0">
                          PB
                        </div>
                      )}

                      <div className="min-w-0 flex-1 space-y-1.5">
                        {/* Top metadata: date prominent, #id subtle */}
                        <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5">
                          <span className="inline-flex items-center gap-1 font-bold text-ink text-sm tabular-nums">
                            <Calendar className="size-3.5 text-copper shrink-0" aria-hidden="true" />
                            {batch.date}
                          </span>
                          <span className="text-xs text-muted font-mono tabular-nums">
                            #{batch.id.slice(0, 5)}
                          </span>
                        </div>

                        {/* Item preview summary */}
                        {firstItem ? (
                          <p className="text-sm text-ink truncate">
                            <span className="font-semibold">{firstItem.modelName}</span>
                            <span className="text-muted"> · {firstItem.variantColor}</span>
                            {extraItemsCount > 0 && (
                              <span className="text-bark2 font-semibold text-xs"> +{extraItemsCount} รายการ</span>
                            )}
                          </p>
                        ) : batch.note ? (
                          <p className="text-sm text-ink truncate">{batch.note}</p>
                        ) : null}

                        {/* Pills: qty badge + optional note pill */}
                        <div className="flex flex-wrap items-center gap-1.5">
                          <span className="inline-flex items-center px-2.5 py-0.5 rounded-full bg-panel text-bark text-xs font-semibold tabular-nums">
                            รวม {totalBatchQty.toLocaleString('th-TH')} ชิ้น
                          </span>
                          {batch.note && firstItem && (
                            <span className="inline-flex items-center px-2.5 py-0.5 rounded-full bg-cream border border-bark/10 text-muted text-xs truncate max-w-[12rem] sm:max-w-xs">
                              {batch.note}
                            </span>
                          )}
                        </div>
                      </div>
                    </div>

                    {/* Right side: Total batch cost + chevron */}
                    <div className="flex items-center gap-2 sm:gap-3 shrink-0 pl-1">
                      <div className="text-right">
                        <span className="block text-xs text-muted">ต้นทุนรวม</span>
                        <span className="font-bold text-ink text-sm sm:text-base tabular-nums">
                          {formatHistoryMoney(completeCost, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                        </span>
                      </div>
                      <ChevronRight className="size-5 text-tan shrink-0" aria-hidden="true" />
                    </div>
                  </button>
                );
              })
            ) : historySearch.trim() ? (
              <div className="bg-paper p-8 text-center border border-bark/10 rounded-2xl space-y-3 shadow-[0_1px_2px_rgba(54,36,15,0.05),0_4px_12px_rgba(54,36,15,0.03)]">
                <Search className="size-8 text-tan mx-auto" aria-hidden="true" />
                <div className="space-y-1">
                  <h3 className="text-sm font-bold text-ink">ไม่พบล็อตรับเข้าที่ค้นหา</h3>
                  <p className="text-xs text-muted">ลองเปลี่ยนคำค้นหา หรือกดโหลดประวัติเพิ่มเติมด้านล่าง</p>
                </div>
                <button
                  type="button"
                  onClick={() => setHistorySearch('')}
                  className="min-h-11 px-4 rounded-xl bg-panel hover:bg-sand/40 text-bark text-xs font-bold transition-colors duration-150 ease-out motion-reduce:transition-none"
                >
                  ล้างคำค้นหา
                </button>
              </div>
            ) : (
              <div className="bg-paper p-8 md:p-12 text-center border border-bark/10 rounded-2xl space-y-4 shadow-[0_1px_2px_rgba(54,36,15,0.05),0_4px_12px_rgba(54,36,15,0.03)]">
                <div className="mx-auto size-14 rounded-2xl bg-panel text-copper flex items-center justify-center">
                  <Truck className="size-7" aria-hidden="true" />
                </div>
                <div className="space-y-1">
                  <h3 className="text-base font-bold text-ink">ยังไม่มีประวัติรับเข้า</h3>
                  <p className="text-sm text-muted">บันทึกรับสินค้าล็อตแรกเพื่อเพิ่มสต็อกและคำนวณต้นทุนเฉลี่ย</p>
                </div>
                <button
                  type="button"
                  onClick={() => void handleStartAdding()}
                  className="inline-flex items-center justify-center gap-1.5 bg-copper hover:bg-caramel text-white text-sm font-semibold min-h-11 px-5 rounded-xl transition-colors duration-150 ease-out motion-reduce:transition-none"
                >
                  <Plus className="size-4" aria-hidden="true" />
                  <span>บันทึกรับสินค้าล็อตแรก</span>
                </button>
              </div>
            )}
          </div>

          {/* Pagination Footer */}
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 text-xs text-muted bg-paper border border-bark/10 rounded-2xl p-4 shadow-[0_1px_2px_rgba(54,36,15,0.05),0_4px_12px_rgba(54,36,15,0.03)]">
            <span className="tabular-nums">
              แสดง <strong className="text-ink">{data.purchaseBatches.length.toLocaleString('th-TH')}</strong> จาก{' '}
              <strong className="text-ink">{purchaseTotalCount.toLocaleString('th-TH')}</strong> ล็อตรับเข้า
            </span>
            {purchaseHasMore && (
              <button
                type="button"
                onClick={() => void loadMorePurchaseBatches()}
                disabled={loadingPurchase}
                className="w-full sm:w-auto sm:min-w-[11.5rem] min-h-11 px-4 rounded-xl bg-bark hover:bg-bark2 disabled:opacity-50 disabled:cursor-not-allowed disabled:hover:bg-bark text-paper text-xs font-bold transition-colors duration-150 ease-out motion-reduce:transition-none"
              >
                {loadingPurchase ? 'กำลังโหลด...' : 'โหลดประวัติรับเข้าเพิ่มเติม'}
              </button>
            )}
          </div>
        </div>
      )}

      {/* --- BATCH DETAIL BOTTOM SHEET --- */}
      <BottomSheet
        open={Boolean(selectedBatch)}
        onClose={() => setSelectedBatchId(null)}
        title={selectedBatch ? `รับเข้าวันที่ ${selectedBatch.date}` : 'รายละเอียดล็อตรับเข้า'}
        subtitle={
          selectedBatch
            ? `#${selectedBatch.id.slice(0, 5)} · รวม ${selectedBatchMetrics.totalQty.toLocaleString('th-TH')} ชิ้น (${selectedBatch.items.length} รายการ)`
            : undefined
        }
        headerExtra={
          selectedBatch ? (
            <span className="inline-flex items-center px-3 py-1 rounded-full bg-panel text-bark text-xs font-bold tabular-nums">
              {formatHistoryMoney(selectedBatchMetrics.completeCost, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
            </span>
          ) : undefined
        }
        maxWidthClass="max-w-2xl"
        footer={
          selectedBatch ? (
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 w-full">
              <div className="flex items-baseline justify-between sm:block">
                <span className="text-xs text-muted block">ต้นทุนรวมทั้งล็อต</span>
                <span className="text-base font-extrabold text-ink tabular-nums">
                  {formatHistoryMoney(selectedBatchMetrics.completeCost, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                </span>
              </div>
              <button
                type="button"
                onClick={() => setSelectedBatchId(null)}
                className="w-full sm:w-auto min-h-11 px-5 rounded-xl bg-bark hover:bg-bark2 text-paper text-sm font-semibold transition-colors duration-150 ease-out motion-reduce:transition-none"
              >
                ปิดหน้าต่าง
              </button>
            </div>
          ) : undefined
        }
      >
        {selectedBatch && (
          <div className="space-y-5">
            {/* Batch Note */}
            {selectedBatch.note && (
              <div className="flex items-start gap-2.5 bg-cream border border-bark/10 rounded-xl p-3.5 text-xs text-ink">
                <FileText className="size-4 text-copper shrink-0 mt-0.5" aria-hidden="true" />
                <div>
                  <span className="font-semibold text-muted block mb-0.5">หมายเหตุล็อต</span>
                  <p className="text-sm text-ink leading-relaxed">{selectedBatch.note}</p>
                </div>
              </div>
            )}

            {/* 4-Metric Cost Breakdown */}
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
              <div className="p-3 bg-cream border border-bark/10 rounded-xl">
                <span className="block text-xs text-muted mb-1">ค่าสินค้า</span>
                <span className="font-bold text-ink text-sm tabular-nums">
                  {formatHistoryMoney(selectedBatchMetrics.itemsSum, { maximumFractionDigits: 2 })}
                </span>
              </div>
              <div className="p-3 bg-cream border border-bark/10 rounded-xl">
                <span className="block text-xs text-muted mb-1">ค่าขนส่ง</span>
                <span className="font-bold text-ink text-sm tabular-nums">
                  {formatHistoryMoney(selectedBatch.shipping_cost, { maximumFractionDigits: 2 })}
                </span>
              </div>
              <div className="p-3 bg-cream border border-bark/10 rounded-xl">
                <span className="block text-xs text-muted mb-1">ค่าใช้จ่ายอื่น</span>
                <span className="font-bold text-ink text-sm tabular-nums">
                  {formatHistoryMoney(selectedBatch.other_cost, { maximumFractionDigits: 2 })}
                </span>
              </div>
              <div className="p-3 bg-panel border border-copper/25 rounded-xl">
                <span className="block text-xs font-semibold text-bark mb-1">ค่าใช้จ่ายเฉลี่ย/ชิ้น</span>
                <span className="font-bold text-bark text-sm tabular-nums">
                  {hideFinancials
                    ? MASKED_AMOUNT
                    : `฿${selectedBatchMetrics.overheadPerUnit.toLocaleString('th-TH', { maximumFractionDigits: 2 })}/ชิ้น`}
                </span>
              </div>
            </div>

            {/* Full Item List */}
            <div className="space-y-2.5">
              <h3 className="text-xs font-bold text-bark flex items-center gap-2">
                <span className="w-1.5 h-3.5 bg-copper rounded-full" aria-hidden="true" />
                <span>รายการสินค้าในล็อตนี้ ({selectedBatch.items.length} รายการ)</span>
              </h3>

              <div className="space-y-2.5">
                {selectedBatch.items.map((item, idx) => {
                  const display = resolveBatchItemDisplay(item);
                  const loadedUnitCost = item.unit_price + selectedBatchMetrics.overheadPerUnit;

                  return (
                    <div
                      key={`${item.variant_id}-${idx}`}
                      className="bg-cream/70 border border-bark/10 rounded-xl p-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        {display.image ? (
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              setPreviewImage(display.image);
                              setPreviewTitle(`${display.brandName} ${display.modelName}`);
                            }}
                            aria-label={`ขยายรูป ${display.brandName} ${display.modelName}`}
                            className="size-12 rounded-lg overflow-hidden border border-bark/15 bg-paper shrink-0 cursor-zoom-in hover:border-copper transition-colors duration-150 ease-out motion-reduce:transition-none"
                          >
                            <img
                              src={display.image}
                              alt={`${display.brandName} ${display.modelName}`}
                              className="size-full object-cover"
                              referrerPolicy="no-referrer"
                            />
                          </button>
                        ) : (
                          <div className="size-12 rounded-lg bg-panel border border-bark/10 flex items-center justify-center shrink-0 text-tan">
                            <ImageIcon className="size-5" aria-hidden="true" />
                          </div>
                        )}

                        <div className="min-w-0 space-y-0.5">
                          <div className="flex items-center gap-1.5 flex-wrap">
                            <span className="text-xs font-semibold bg-panel text-muted px-2 py-0.5 rounded-md">
                              {display.brandName}
                            </span>
                            <strong className="text-sm text-ink truncate">
                              {display.modelName}
                            </strong>
                          </div>
                          <div className="text-xs text-muted">
                            สี: <span className="font-semibold text-ink">{display.variantColor}</span>
                          </div>
                        </div>
                      </div>

                      <div className="grid grid-cols-3 sm:flex sm:items-center gap-2 sm:gap-5 pt-2.5 sm:pt-0 border-t sm:border-t-0 border-bark/10 shrink-0 tabular-nums">
                        <div className="sm:text-right">
                          <span className="block text-xs text-muted">จำนวน</span>
                          <span className="text-sm font-bold text-ink">
                            {item.qty.toLocaleString('th-TH')} ชิ้น
                          </span>
                        </div>
                        <div className="sm:text-right">
                          <span className="block text-xs text-muted">ทุน/ชิ้น</span>
                          <span className="text-sm font-semibold text-muted">
                            {formatHistoryMoney(item.unit_price, { maximumFractionDigits: 2 })}
                          </span>
                        </div>
                        <div className="text-right">
                          <span className="block text-xs text-muted">ทุนรวมค่าส่ง</span>
                          <span className="text-sm font-bold text-bark">
                            {formatHistoryMoney(loadedUnitCost, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                          </span>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        )}
      </BottomSheet>

      {/* --- IMAGE LIGHTBOX MODAL --- */}
      <ImageLightbox
        src={previewImage}
        title={previewTitle}
        onClose={() => setPreviewImage(null)}
      />
    </div>
  );
};
