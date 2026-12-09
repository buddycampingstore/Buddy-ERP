/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState } from 'react';
import { getLocalDate } from '../lib/finance';
import { ProductPicker, getProductOptions } from './ProductPicker';
import {
  AppData,
  Variant,
  PurchaseBatch
} from '../types';
import { SetupProgress, SetupTargetTab } from '../lib/setupProgress';
import {
  Plus,
  Trash2,
  Calendar,
  Truck,
  Package,
  Check,
  Clock,
  ChevronRight,
  ChevronDown,
  Image as ImageIcon,
  Search,
  X,
  AlertTriangle
} from 'lucide-react';
import { ImageLightbox } from './ImageLightbox';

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
}

interface NewBatchItem {
  variant_id: string;
  qty: number;
  unit_price: number | '';
}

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
  onDirtyChange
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
  const savingRef = React.useRef(false);
  const [expandedBatchId, setExpandedBatchId] = useState<string | null>(null);
  const [historySearch, setHistorySearch] = useState('');

  // --- IMAGE LIGHTBOX STATE ---
  const [previewImage, setPreviewImage] = useState<string | null>(null);
  const [previewTitle, setPreviewTitle] = useState<string>('');

  // --- FORM STATE ---
  const [date, setDate] = useState(getLocalDate);
  const [shippingCost, setShippingCost] = useState<number>(0);
  const [otherCost, setOtherCost] = useState<number>(0);
  const [note, setNote] = useState('');
  const [items, setItems] = useState<NewBatchItem[]>([
    { variant_id: '', qty: 1, unit_price: '' }
  ]);

  const optionalNumberInputValue = (value: number) => value === 0 ? '' : value;

  // --- HANDLERS ---
  const handleAddItemRow = () => {
    setItems([
      ...items,
      { variant_id: '', qty: 1, unit_price: '' }
    ]);
  };

  const handleRemoveItemRow = (index: number) => {
    if (items.length === 1) return;
    setItems(items.filter((_, i) => i !== index));
  };

  const handleUpdateItemRow = (index: number, field: keyof NewBatchItem, value: any) => {
    setItems(prev => prev.map((item, i) => {
      if (i === index) {
        return {
          ...item,
          [field]: value
        };
      }
      return item;
    }));
  };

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
    if (items.some(item => !item.variant_id || !Number.isSafeInteger(item.qty) || item.qty <= 0 || item.unit_price === '' || item.unit_price < 0)) {
      setSaveError('เลือกสินค้าและกรอกจำนวนกับต้นทุนต่อชิ้นให้ครบทุกแถว');
      return;
    }

    savingRef.current = true;
    setSavingBatch(true);
    try {
      const batchId = await addPurchaseBatch(date, shippingCost, otherCost, items.map(item => ({
        ...item, unit_price: Number(item.unit_price)
      })), note);
      if (batchId) {
        alert('บันทึกรับสินค้าเข้าคลังแล้ว');
        setIsAdding(false);
        // Reset form
        setDate(getLocalDate());
        setShippingCost(0);
        setOtherCost(0);
        setNote('');
        setItems([{ variant_id: '', qty: 1, unit_price: '' }]);
      }
    } catch (err: any) {
      setSaveError('บันทึกรับเข้าไม่สำเร็จ (' + (err.message || err) + ')');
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
    setItems([{ variant_id: prefillVariantId, qty: 1, unit_price: '' }]);
    setSaveError('');
    setIsAdding(true);
    onClearPrefill?.();
  }, [ensureProductsLoaded, loadingProducts, onClearPrefill, prefillVariantId, productsLoaded]);

  React.useEffect(() => {
    if (!pendingOpenAfterProducts || !productsLoaded || loadingProducts) return;
    setPendingOpenAfterProducts(false);
    if (productOptions.length > 0) {
      setIsAdding(true);
    }
  }, [productOptions.length, loadingProducts, pendingOpenAfterProducts, productsLoaded]);

  React.useEffect(() => {
    if (!quickOpen) return;
    if (!productsLoaded) {
      if (!loadingProducts) void ensureProductsLoaded();
      return;
    }
    if (productOptions.length > 0) {
      setIsAdding(true);
    }
    onConsumeQuickOpen?.();
  }, [ensureProductsLoaded, loadingProducts, onConsumeQuickOpen, productOptions.length, productsLoaded, quickOpen]);

  const isFormDirty = isAdding && (
    items.some(i => i.variant_id !== '' || i.unit_price !== '') ||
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
    items.forEach(item => {
      if (item.variant_id) counts.set(item.variant_id, (counts.get(item.variant_id) || 0) + 1);
    });
    return counts;
  }, [items]);

  const filteredBatches = React.useMemo(() => {
    const q = historySearch.toLocaleLowerCase('th').trim();
    if (!q) return data.purchaseBatches;
    return data.purchaseBatches.filter(batch => {
      if (batch.id.toLocaleLowerCase('th').includes(q)) return true;
      if (batch.date.toLocaleLowerCase('th').includes(q)) return true;
      if ((batch.note || '').toLocaleLowerCase('th').includes(q)) return true;
      return batch.items.some(item => {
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

  // --- CALCULATIONS FOR PREVIEW ---
  const totalQty_ใหม่ = items.reduce((sum, i) => sum + i.qty, 0);
  const totalItemCost_ใหม่ = items.reduce((sum, i) => sum + (i.qty * Number(i.unit_price)), 0);
  const totalOverhead_ใหม่ = shippingCost + otherCost;
  const actualOverheadPerUnit = totalQty_ใหม่ > 0 ? (totalOverhead_ใหม่ / totalQty_ใหม่) : 0;

  return (
    <div className="space-y-6" id="purchase-view-container">
      {/* Title Header */}
      <div className="flex flex-col md:flex-row md:items-center md:justify-between py-2 border-b border-slate-100">
        <div>
          <h1 className="text-2xl font-bold text-slate-800 tracking-tight" id="purchase-view-title">
            {isAdding ? 'รับสินค้าเข้าคลัง' : 'รับเข้าสินค้า'}
          </h1>
          <p className="text-slate-500 text-sm">บันทึกรับสินค้าและดูประวัติการรับเข้า</p>
        </div>
        <div className="mt-2 md:mt-0">
          {!isAdding ? (
            <button
              onClick={() => void handleStartAdding()}
              disabled={openingForm || loadingProducts}
              className="bg-emerald-700 hover:bg-emerald-800 text-white text-xs font-semibold min-h-11 px-4 rounded-xl flex items-center gap-1.5 transition-colors cursor-pointer"
              id="start-purchase-btn"
            >
              <Plus className="w-4.5 h-4.5" />
              {openingForm || loadingProducts
                ? 'กำลังเตรียมข้อมูลสินค้า...'
                : needsCatalogSetup
                  ? 'ไปเพิ่มสินค้า/สีก่อน'
                  : 'รับสินค้าเข้าคลัง'}
            </button>
          ) : (
            <button
              onClick={() => { setIsAdding(false); setSaveError(''); }}
              disabled={savingBatch}
              className="bg-slate-100 hover:bg-slate-200 text-slate-600 text-xs font-semibold min-h-11 px-4 rounded-xl transition-colors cursor-pointer"
            >
              กลับไปดูประวัติรับเข้า
            </button>
          )}
        </div>
      </div>

      {isAdding ? (
        // ================== STATE: ADD BATCH FORM ==================
        <form onSubmit={handleSaveBatch} className="space-y-6 animate-fade-in" id="purchase-form">
          <fieldset disabled={savingBatch} className="grid min-w-0 grid-cols-1 gap-6 lg:grid-cols-3">
            {/* Left column: Batch General details */}
            <div className="min-w-0 bg-white p-5 rounded-2xl border border-slate-200 shadow-xs space-y-4 lg:col-span-1">
              <h3 className="font-bold text-slate-700 text-sm pb-2 border-b border-slate-100 flex items-center gap-2">
                <Calendar className="w-4 h-4 text-emerald-700" /> ข้อมูลทั่วไปของล็อตสินค้า
              </h3>

              <div>
                <label htmlFor="purchase-date" className="block text-sm font-semibold text-slate-600 mb-1.5">วันที่รับเข้า</label>
                <div className="erp-date-field">
                  <input
                    id="purchase-date"
                    type="date"
                    required
                    value={date}
                    onChange={(e) => setDate(e.target.value)}
                    className="text-xs p-2.5 bg-slate-50 outline-hidden border border-slate-200 rounded-xl focus:border-emerald-700 focus:bg-white text-slate-800"
                  />
                </div>
              </div>

              <div>
                <label htmlFor="purchase-shipping" className="block text-sm font-semibold text-slate-600 mb-1.5">ค่าขนส่ง (บาท)</label>
                <input
                  id="purchase-shipping"
                  type="number"
                  min="0"
                  step="0.01"
                  value={optionalNumberInputValue(shippingCost)}
                  onChange={(e) => setShippingCost(Math.max(0, parseFloat(e.target.value) || 0))}
                  placeholder="0"
                  className="w-full text-xs p-3 bg-slate-50 outline-hidden border border-slate-200 rounded-xl focus:border-emerald-700 focus:bg-white text-slate-800 font-mono font-semibold"
                />
              </div>

              <div>
                <label htmlFor="purchase-overhead" className="block text-sm font-semibold text-slate-600 mb-1.5">ค่าใช้จ่ายอื่น (บาท)</label>
                <input
                  id="purchase-overhead"
                  type="number"
                  min="0"
                  step="0.01"
                  value={optionalNumberInputValue(otherCost)}
                  onChange={(e) => setOtherCost(Math.max(0, parseFloat(e.target.value) || 0))}
                  placeholder="0"
                  className="w-full text-xs p-3 bg-slate-50 outline-hidden border border-slate-200 rounded-xl focus:border-emerald-700 focus:bg-white text-slate-800 font-mono font-semibold"
                />
              </div>

              <div>
                <label htmlFor="purchase-note" className="block text-sm font-semibold text-slate-600 mb-1.5">หมายเหตุ</label>
                <textarea
                  id="purchase-note"
                  value={note}
                  onChange={(e) => setNote(e.target.value)}
                  placeholder="เช่น สั่งโดยตรง ดำเนินการผ่านชิปปิ้งเจ้าประจำ"
                  rows={3}
                  className="w-full text-xs p-3 bg-slate-50 outline-hidden border border-slate-200 rounded-xl focus:border-emerald-700 focus:bg-white text-slate-800"
                ></textarea>
              </div>

              {/* Live Overhead Indicator */}
              <div className="bg-slate-50 p-4 rounded-xl space-y-2 border border-slate-100 text-xs text-slate-500">
                <div className="flex justify-between">
                  <span>จำนวนที่รับเข้า</span>
                  <span className="font-bold text-slate-700 font-mono">{totalQty_ใหม่} ตัว</span>
                </div>
                <div className="flex justify-between">
                  <span>ค่าใช้จ่ายต่อชิ้น</span>
                  <span className="font-bold text-emerald-700 font-mono">฿{actualOverheadPerUnit.toLocaleString('th-TH', { maximumFractionDigits: 2 })}</span>
                </div>
              </div>
            </div>

            {/* Right column: Items selection & live profit preview */}
            <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-xs lg:col-span-2 flex flex-col justify-between">
              <div className="space-y-4">
                <div className="flex justify-between items-center pb-2 border-b border-slate-100">
                  <h3 className="font-bold text-slate-700 text-sm flex items-center gap-2">
                    <Truck className="w-4.5 h-4.5 text-emerald-700" />
                    สินค้าและต้นทุน
                  </h3>
                  <button
                    type="button"
                    onClick={handleAddItemRow}
                    className="text-emerald-700 hover:text-emerald-800 font-bold text-xs flex items-center gap-1 cursor-pointer"
                  >
                    <Plus className="w-3.5 h-3.5" /> เพิ่มสินค้า
                  </button>
                </div>

                {/* Items rows */}
                <div className="space-y-3">
	                  {items.map((item, idx) => {
	                    const selectedVariant = variantById.get(item.variant_id);
	                    // Determine cost + overhead
	                    const cost_ใหม่_ตัว = Number(item.unit_price) + actualOverheadPerUnit;
	                    const preWac = selectedVariant?.current_wac || 0;

	                    // Forecast new WAC
	                    const qty_เดิม_ตัว = stockQtyByVariantId.get(item.variant_id) || 0;
	                    const estNewWac = (qty_เดิม_ตัว + item.qty > 0)
	                      ? (qty_เดิม_ตัว * preWac + item.qty * cost_ใหม่_ตัว) / (qty_เดิม_ตัว + item.qty)
	                      : cost_ใหม่_ตัว;

	                    // Resolve hierarchy
	                    const currentModel = selectedVariant ? modelById.get(selectedVariant.model_id) : null;
	                    const currentBrand = currentModel ? brandById.get(currentModel.brand_id) : null;

                    const currentImage = selectedVariant?.image || currentModel?.image || '';
                    const isDuplicateVariant = Boolean(item.variant_id) && (variantRowCounts.get(item.variant_id) || 0) > 1;

                    return (
                      <div key={idx} className={`p-3 md:p-3.5 border rounded-xl space-y-3 relative group ${isDuplicateVariant ? 'bg-amber-50/40 border-amber-300' : 'bg-slate-50/50 border-slate-100'}`}>
                        {isDuplicateVariant && (
                          <div className="flex items-center gap-1.5 text-xs font-medium text-amber-800 bg-amber-50 border border-amber-200 rounded-lg px-2.5 py-1.5">
                            <AlertTriangle className="size-3.5 shrink-0 text-amber-600" aria-hidden="true" />
                            <span>เลือกสีนี้ซ้ำหลายแถว — แนะนำให้รวมจำนวนไว้ในแถวเดียวเพื่อให้พรีวิว WAC ตรงที่สุด</span>
                          </div>
                        )}
                        <div className="flex flex-col md:flex-row md:items-end gap-3.5">
                          {/* Image Thumbnail Selection Preview */}
                          <div className="shrink-0 flex items-center justify-center" id={`purchase-row-image-container-${idx}`}>
                            {currentImage ? (
                              <img
                                src={currentImage}
                                className="w-14 h-14 md:w-16 md:h-16 rounded-xl object-cover border border-slate-200 cursor-zoom-in hover:scale-105 active:scale-95 transition-all duration-150 shadow-xs"
                                referrerPolicy="no-referrer"
                                title="คลิกเพื่อขยายดูรูปภาพ"
                                onClick={() => {
                                  setPreviewImage(currentImage);
                                  setPreviewTitle(`${currentBrand?.name || 'เก้าอี้'} ${currentModel.name}`);
                                }}
                              />
                            ) : (
                              <div className="w-14 h-14 md:w-16 md:h-16 rounded-xl bg-slate-100 border border-slate-200 flex flex-col items-center justify-center text-slate-400">
                                <ImageIcon className="w-5 h-5 mb-0.5 text-slate-300" />
                                <span className="text-[9px] font-sans font-bold">ไม่มีรูป</span>
                              </div>
                            )}
                          </div>

                          <div className="grow min-w-0 grid grid-cols-2 gap-3 md:grid-cols-12 md:items-end">
                            <div className="col-span-2 min-w-0 md:col-span-12">
                              <ProductPicker options={productOptions} value={item.variant_id}
                                onChange={id => handleUpdateItemRow(idx, 'variant_id', id)} />
                            </div>

                            {/* Order Quantity */}
                            <div className="md:col-span-5">
                              <label className="block text-xs font-semibold text-slate-600 mb-1">จำนวน</label>
                              <input
                                type="number"
                                min="1"
                                aria-label={'จำนวน รายการที่ ' + (idx + 1)}
                                value={optionalNumberInputValue(item.qty)}
                                onChange={(e) => handleUpdateItemRow(idx, 'qty', Number(e.target.value))}
                                className="w-full text-xs p-2.5 md:p-2 bg-white outline-hidden border border-slate-200 rounded-lg text-slate-800 font-mono text-left md:text-center focus:border-emerald-700"
                                required
                              />
                            </div>

                            {/* Factory price */}
                            <div className="md:col-span-5">
                              <label className="block text-xs font-semibold text-slate-600 mb-1">ทุนต่อชิ้น (บาท)</label>
                              <input
                                type="number"
                                min="0"
                                step="0.01"
                                aria-label={'ทุนต่อชิ้น รายการที่ ' + (idx + 1)}
                                value={item.unit_price}
                                onChange={(e) => handleUpdateItemRow(idx, 'unit_price', e.target.value === '' ? '' : Number(e.target.value))}
                                className="w-full text-xs p-2.5 md:p-2 bg-white outline-hidden border border-slate-200 rounded-lg text-slate-800 font-mono text-right focus:border-emerald-700"
                                required
                              />
                            </div>

                            {/* Delete row */}
                            <div className="col-span-2 flex justify-end md:col-span-2">
                              <button
                                type="button"
                                onClick={() => handleRemoveItemRow(idx)}
                                disabled={items.length === 1}
                                className="w-full md:w-auto p-2.5 md:p-2 text-slate-500 hover:text-rose-500 hover:bg-rose-50 border border-slate-200 md:border-none rounded-lg transition-colors cursor-pointer disabled:opacity-30 flex items-center justify-center gap-1.5 text-xs font-semibold"
                                title="ลบแถวสินค้า"
                              >
                                <Trash2 className="w-4 h-4" />
                                <span className="md:hidden text-rose-500">ลบสินค้าชิ้นนี้</span>
                              </button>
                            </div>
                          </div>
                        </div>

                        {/* Cost & WAC preview strip */}
                        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-dashed border-slate-200 pt-2 text-[11px] text-slate-500">
                          <div>
                            ต้นทุนต่อชิ้นรวมค่าใช้จ่าย: <strong className="text-slate-800 font-mono">฿{cost_ใหม่_ตัว.toLocaleString('th-TH', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</strong>
                          </div>
                          <div>
                            สต็อกเดิมที่มี: <span className="font-semibold text-slate-600">{qty_เดิม_ตัว} ตัว</span>
                            <span className="text-slate-300 mx-1.5">|</span>
                            WAC เดิม: <span className="font-semibold font-mono text-slate-600">฿{preWac.toLocaleString()}</span>
                            <span className="text-slate-300 mx-1.5">➔</span>
                            ต้นทุนเฉลี่ยใหม่โดยประมาณ: <strong className="text-emerald-700 font-mono text-xs">฿{estNewWac.toLocaleString('th-TH', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</strong>
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>

                <button
                  type="button"
                  onClick={handleAddItemRow}
                  className="w-full min-h-11 rounded-xl border border-dashed border-emerald-300 bg-emerald-50/40 text-emerald-800 hover:bg-emerald-50 text-xs font-bold flex items-center justify-center gap-1.5 transition-colors"
                >
                  <Plus className="w-4 h-4" /> เพิ่มสินค้าอีกรายการ
                </button>
              </div>

              {/* Footer pricing lock */}
              <div className="pt-6 border-t border-slate-100 mt-6 space-y-4">
                <div className="flex justify-between items-center bg-emerald-50/45 p-4 rounded-xl border border-emerald-100/70">
                  <div>
                    <h4 className="text-xs font-semibold text-slate-500">ค่าสินค้า</h4>
                    <span className="font-bold font-mono text-slate-800 text-sm">฿{totalItemCost_ใหม่.toLocaleString()}</span>
                  </div>
                  <div className="text-center font-bold text-slate-300 text-lg">+</div>
                  <div>
                    <h4 className="text-xs font-semibold text-slate-500">ค่าใช้จ่ายเพิ่ม</h4>
                    <span className="font-bold font-mono text-slate-800 text-sm">฿{totalOverhead_ใหม่.toLocaleString()}</span>
                  </div>
                  <div className="text-center font-bold text-slate-300 text-lg">=</div>
                  <div className="text-right">
                    <h4 className="text-xs text-emerald-800 font-bold subpixel-antialiased">ต้นทุนรวม</h4>
                    <span className="font-extrabold font-mono text-emerald-800 text-base md:text-xl">
                      ฿{(totalItemCost_ใหม่ + totalOverhead_ใหม่).toLocaleString()}
                    </span>
                  </div>
                </div>

                {saveError && <p role="alert" className="rounded-lg border border-rose-200 bg-rose-50 p-3 text-sm text-rose-800">{saveError}</p>}
                <div className="flex justify-end gap-3 pt-2">
                  <button
                    type="button"
                    onClick={() => setIsAdding(false)}
                    className="px-5 py-2.5 text-xs font-semibold text-slate-500 hover:bg-slate-100 rounded-xl"
                  >
                    ยกเลิกกลับ
                  </button>
                  <button
                    type="submit"
                    disabled={savingBatch}
                    className="min-h-11 px-5 text-sm font-semibold bg-emerald-700 hover:bg-emerald-800 disabled:bg-slate-300 text-white rounded-xl shadow-xs cursor-pointer flex items-center gap-1"
                  >
                    <Check className="w-4.5 h-4.5" /> {savingBatch ? 'กำลังบันทึก...' : 'บันทึกรับเข้า'}
                  </button>
                </div>
              </div>
            </div>
          </fieldset>
        </form>
      ) : needsCatalogSetup ? (
        <div className="bg-white border border-slate-100 rounded-2xl p-8 md:p-10 text-center space-y-4 animate-fade-in">
          <Package className="w-10 h-10 text-slate-300 mx-auto" />
          <div>
            <h3 className="font-extrabold text-slate-800 text-sm">ยังไม่มีสินค้าให้รับเข้าคลัง</h3>
            <p className="text-xs text-slate-500 mt-1">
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
            className="inline-flex items-center gap-1.5 bg-emerald-700 hover:bg-emerald-800 text-white text-xs font-bold py-2.5 px-4 rounded-xl cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            ไปตั้งค่าสินค้า
          </button>
        </div>
      ) : (
        // ================== STATE: BATCH HISTORY ==================
        <div className="space-y-4 animate-fade-in" id="purchase-history">
          <div className="bg-white p-4 rounded-2xl border border-slate-100 shadow-xs flex flex-col md:flex-row md:items-center justify-between gap-3">
            <div>
              <h3 className="font-bold text-slate-800 text-sm">ประวัติรับเข้า</h3>
              <p className="text-xs text-slate-500">ค้นหาตามรหัสล็อต วันที่ หมายเหตุ หรือชื่อสินค้า</p>
            </div>
            <div className="flex items-center gap-2 bg-slate-50 border border-slate-200 px-3 py-1 rounded-xl w-full md:max-w-xs text-xs focus-within:border-emerald-700 focus-within:bg-white transition-colors">
              <Search className="w-4 h-4 text-slate-400 shrink-0" />
              <input
                type="text"
                aria-label="ค้นหาประวัติรับเข้า"
                placeholder="ค้นหาล็อต วันที่ หมายเหตุ หรือสินค้า"
                value={historySearch}
                onChange={(e) => setHistorySearch(e.target.value)}
                className="min-h-9 bg-transparent outline-hidden w-full text-slate-700 text-xs"
              />
              {historySearch && (
                <button
                  type="button"
                  onClick={() => setHistorySearch('')}
                  aria-label="ล้างคำค้นหา"
                  className="grid size-8 shrink-0 place-items-center rounded-lg text-slate-400 hover:bg-slate-200/70 hover:text-slate-700"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              )}
            </div>
          </div>

	          <div className="space-y-3">
	            {filteredBatches.length > 0 ? (
              filteredBatches.map(batch => {
                const totalBatchQty = batch.items.reduce((sum, i) => sum + i.qty, 0);
                const itemsSum = batch.items.reduce((sum, i) => sum + (i.qty * Number(i.unit_price)), 0);
                const completeCost = itemsSum + batch.shipping_cost + batch.other_cost;
                const isExpanded = expandedBatchId === batch.id;

                return (
                  <div
                    key={batch.id}
                    className="bg-white border border-slate-100 rounded-2xl shadow-xs overflow-hidden transition-all duration-200"
                  >
                    {/* Header bar click expands details */}
                    <button
                      type="button"
                      aria-expanded={isExpanded}
                      onClick={() => setExpandedBatchId(isExpanded ? null : batch.id)}
                      className="w-full p-4 flex items-center justify-between hover:bg-slate-50/70 cursor-pointer text-xs text-left transition-colors"
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        <div className="p-2 bg-slate-100 text-slate-600 rounded-lg font-mono font-bold shrink-0">
                          PB
                        </div>
                        <div className="min-w-0">
                          <div className="font-semibold text-slate-700 text-sm flex items-center gap-2 flex-wrap">
                            <span>ล็อต #{batch.id.slice(0, 5)}</span>
                            {batch.note && (
                              <span className="text-[11px] bg-slate-100 text-slate-600 px-2 py-0.5 rounded font-normal font-sans truncate max-w-xs">
                                {batch.note}
                              </span>
                            )}
                          </div>
                          <div className="text-[11px] text-slate-500 font-mono mt-1 flex items-center gap-3 flex-wrap">
                            <span className="flex items-center gap-1"><Clock className="w-3 h-3" /> {batch.date}</span>
                            <span>•</span>
                            <span>รับเข้ารวม <strong className="text-slate-700">{totalBatchQty} ชิ้น</strong></span>
                          </div>
                        </div>
                      </div>

                      <div className="flex items-center gap-4 shrink-0">
                        <div className="text-right">
                          <p className="text-[11px] text-slate-500">ต้นทุนรวมล็อต</p>
                          <p className="font-bold text-slate-800 text-sm tabular-nums">฿{completeCost.toLocaleString('th-TH', { minimumFractionDigits: 2 })}</p>
                        </div>
                        {isExpanded ? <ChevronDown className="w-5 h-5 text-slate-400" /> : <ChevronRight className="w-5 h-5 text-slate-400" />}
                      </div>
                    </button>

                    {/* Expand item rows details */}
                    {isExpanded && (
                      <div className="bg-slate-50/80 p-3.5 md:p-5 border-t border-slate-100 text-xs space-y-4">
                        {/* Costs Summary Grid */}
                        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 md:gap-3">
                          <div className="p-2.5 bg-white border border-slate-100/80 rounded-xl shadow-2xs">
                            <span className="block text-[11px] text-slate-500 font-semibold mb-0.5">ค่าสินค้ารวม</span>
                            <span className="font-extrabold font-mono text-slate-800 text-xs">฿{itemsSum.toLocaleString()}</span>
                          </div>
                          <div className="p-2.5 bg-white border border-slate-100/80 rounded-xl shadow-2xs">
                            <span className="block text-[11px] text-slate-500 font-semibold mb-0.5">ค่าขนส่งนำเข้า</span>
                            <span className="font-extrabold font-mono text-slate-800 text-xs">฿{batch.shipping_cost.toLocaleString()}</span>
                          </div>
                          <div className="p-2.5 bg-white border border-slate-100/80 rounded-xl shadow-2xs">
                            <span className="block text-[11px] text-slate-500 font-semibold mb-0.5">ค่าใช้จ่ายอื่น</span>
                            <span className="font-extrabold font-mono text-slate-800 text-xs">฿{batch.other_cost.toLocaleString()}</span>
                          </div>
                          <div className="p-2.5 bg-emerald-50/60 border border-emerald-100/35 rounded-xl">
                            <span className="block text-[11px] text-emerald-800 font-semibold mb-0.5">ค่าใช้จ่ายเฉลี่ย/ชิ้น</span>
                            <strong className="text-emerald-800 font-mono text-xs">
                              ฿{((batch.shipping_cost + batch.other_cost) / totalBatchQty).toLocaleString('th-TH', { maximumFractionDigits: 1 })}/ชิ้น
                            </strong>
                          </div>
                        </div>

                        {/* List items received */}
                        <div className="space-y-2">
                          <h4 className="font-extrabold text-slate-700 text-xs flex items-center gap-1.5">
                            <span className="w-1.5 h-3 bg-emerald-600 rounded-sm" />
                            รายการสินค้าในล็อตนี้
                          </h4>

                          {/* Desktop View Table */}
                          <div className="hidden md:block bg-white border border-slate-100 rounded-xl overflow-hidden shadow-2xs">
                            <table className="w-full text-left text-xs text-slate-600 border-collapse">
                              <thead>
                                <tr className="bg-slate-50/50 text-slate-400 border-b border-slate-100 font-semibold text-[10px]">
                                  <th className="py-2 px-3">ชื่อสินค้าย่อย (สี)</th>
                                  <th className="py-2 px-3 text-center">จำนวนนำเข้า</th>
                                  <th className="py-2 px-3 text-right">ราคาโรงงาน/ตัว</th>
                                  <th className="py-2 px-3 text-right font-bold text-emerald-800">ต้นทุนสะสมรวมค่าส่ง</th>
                                </tr>
                              </thead>
	                              <tbody>
	                                {batch.items.map((item, idx) => {
	                                  const variant = variantById.get(item.variant_id);
	                                  const model = variant ? modelById.get(variant.model_id) : null;
	                                  const brand = model ? brandById.get(model.brand_id) : null;
	                                  const itemImage = variant?.image || model?.image || '';
                                  const displayBrandName = brand?.name || item.brand_name_snapshot || 'อิสระ';
                                  const displayModelName = model?.name || item.model_name_snapshot || 'สินค้าเดิม';
                                  const displayVariantColor = variant?.color || item.variant_color_snapshot || 'ไม่ทราบสี';

                                  const overheadCalculated = (batch.shipping_cost + batch.other_cost) / totalBatchQty;
                                  const cost_loaded = item.unit_price + overheadCalculated;

                                  return (
                                    <tr key={idx} className="border-b last:border-none border-slate-100 hover:bg-slate-50/20">
                                      <td className="py-2.5 px-3 flex items-center gap-2.5">
                                        {itemImage ? (
                                          <img
                                            src={itemImage}
                                            className="w-8 h-8 rounded-lg object-cover border border-slate-200 shrink-0 cursor-zoom-in hover:scale-110 active:scale-95 transition-transform"
                                            referrerPolicy="no-referrer"
                                            title="คลิกเพื่อขยายดูรูปภาพ"
                                            onClick={() => {
                                              setPreviewImage(itemImage);
                                              setPreviewTitle(`${displayBrandName} ${displayModelName}`);
                                            }}
                                          />
                                        ) : (
                                          <div className="w-8 h-8 rounded-lg bg-slate-100 border border-slate-200 flex items-center justify-center shrink-0">
                                            <ImageIcon className="w-3.5 h-3.5 text-slate-300" />
                                          </div>
                                        )}
                                        <div className="min-w-0">
                                          <span className="text-slate-400 text-[10px] font-mono mr-1.5 uppercase bg-slate-100 px-1 rounded">{displayBrandName}</span>
                                          <strong>{displayModelName}</strong> - <span>{displayVariantColor}</span>
                                        </div>
                                      </td>
                                      <td className="py-2.5 px-3 text-center font-mono font-semibold text-slate-800">
                                        {item.qty} ตัว
                                      </td>
                                      <td className="py-2.5 px-3 text-right font-mono text-slate-500">
                                        ฿{item.unit_price.toLocaleString()}
                                      </td>
                                      <td className="py-2.5 px-3 text-right font-mono font-bold text-slate-700 bg-slate-50/10">
                                        ฿{cost_loaded.toLocaleString('th-TH', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                                      </td>
                                    </tr>
                                  );
                                })}
                              </tbody>
                            </table>
                          </div>

                          {/* Mobile View Card List */}
                          <div className="block md:hidden space-y-2">
	                            {batch.items.map((item, idx) => {
	                              const variant = variantById.get(item.variant_id);
	                              const model = variant ? modelById.get(variant.model_id) : null;
	                              const brand = model ? brandById.get(model.brand_id) : null;
	                              const itemImage = variant?.image || model?.image || '';
                              const displayBrandName = brand?.name || item.brand_name_snapshot || 'อิสระ';
                              const displayModelName = model?.name || item.model_name_snapshot || 'สินค้าเดิม';
                              const displayVariantColor = variant?.color || item.variant_color_snapshot || 'ไม่ทราบสี';

                              const overheadCalculated = (batch.shipping_cost + batch.other_cost) / totalBatchQty;
                              const cost_loaded = item.unit_price + overheadCalculated;

                              return (
                                <div
                                  key={idx}
                                  className="bg-white p-3 rounded-xl border border-slate-100 flex items-center justify-between gap-3 shadow-2xs"
                                  id={`batch-item-mobile-${idx}`}
                                >
                                  <div className="flex items-center gap-2.5 min-w-0">
                                    {itemImage ? (
                                      <img
                                        src={itemImage}
                                        className="w-10 h-10 rounded-lg object-cover border border-slate-200 shrink-0 cursor-zoom-in active:scale-95"
                                        referrerPolicy="no-referrer"
                                        title="คลิกเพื่อขยายดูรูปภาพ"
                                        onClick={() => {
                                          setPreviewImage(itemImage);
                                          setPreviewTitle(`${displayBrandName} ${displayModelName}`);
                                        }}
                                      />
                                    ) : (
                                      <div className="w-10 h-10 rounded-lg bg-slate-50 border border-slate-200 flex items-center justify-center shrink-0">
                                        <ImageIcon className="w-4 h-4 text-slate-300" />
                                      </div>
                                    )}
                                    <div className="min-w-0 space-y-0.5">
                                      <div className="flex items-center gap-1.5 flex-wrap">
                                        <span className="text-[9px] font-mono font-semibold uppercase bg-slate-100 text-slate-600 px-1 rounded">{displayBrandName}</span>
                                        <strong className="text-slate-800 text-[11px] truncate">{displayModelName}</strong>
                                      </div>
                                      <div className="text-[10px] text-slate-500">
                                        สี: <span className="font-semibold text-slate-700">{displayVariantColor}</span>
                                      </div>
                                    </div>
                                  </div>

                                  <div className="text-right shrink-0 space-y-0.5">
                                    <div className="text-[10px] text-slate-400">
                                      จำนวน <span className="font-bold text-slate-800 font-mono text-[11px]">{item.qty}</span> ตัว
                                    </div>
                                    <div className="text-[9px] text-slate-400">
                                      ราคา: <span className="font-mono text-slate-600">฿{item.unit_price.toLocaleString()}</span>
                                    </div>
                                    <div className="text-[9px] font-bold text-emerald-800">
                                      ต้นทุนสุทธิ: <span className="font-mono">฿{cost_loaded.toLocaleString('th-TH', { maximumFractionDigits: 1 })}</span>
                                    </div>
                                  </div>
                                </div>
                              );
                            })}
                          </div>
                        </div>
                      </div>
                    )}
                  </div>
                );
              })
            ) : historySearch.trim() ? (
              <div className="bg-white p-8 text-center border border-slate-200 rounded-2xl space-y-3">
                <Search className="w-8 h-8 text-slate-300 mx-auto" />
                <div>
                  <h3 className="text-sm font-extrabold text-slate-800">ไม่พบล็อตรับเข้าที่ค้นหา</h3>
                  <p className="text-xs text-slate-500 mt-1">ลองเปลี่ยนคำค้นหา หรือกดโหลดประวัติเพิ่มเติมด้านล่าง</p>
                </div>
                <button
                  type="button"
                  onClick={() => setHistorySearch('')}
                  className="text-xs font-bold text-emerald-700 hover:text-emerald-800"
                >
                  ล้างคำค้นหา
                </button>
              </div>
            ) : (
              <div className="bg-white p-8 md:p-12 text-center border border-slate-200 rounded-2xl space-y-3">
                <Truck className="w-9 h-9 text-slate-300 mx-auto" />
                <div>
                  <h3 className="text-sm font-extrabold text-slate-800">ยังไม่มีประวัติรับเข้า</h3>
                  <p className="text-xs text-slate-500 mt-1">บันทึกรับสินค้าล็อตแรกเพื่อเพิ่มสต็อกและคำนวณ WAC</p>
                </div>
                <button
                  type="button"
                  onClick={() => void handleStartAdding()}
                  className="inline-flex items-center gap-1.5 bg-emerald-700 hover:bg-emerald-800 text-white text-xs font-bold py-2.5 px-4 rounded-xl cursor-pointer"
                >
                  <Plus className="w-4 h-4" />
                  บันทึกรับสินค้าล็อตแรก
                </button>
	              </div>
	            )}
	          </div>

	          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 text-xs text-slate-500 bg-white border border-slate-100 rounded-2xl p-4">
	            <span>
	              แสดง {data.purchaseBatches.length.toLocaleString('th-TH')} จาก {purchaseTotalCount.toLocaleString('th-TH')} ล็อตรับเข้า
	            </span>
	            {purchaseHasMore && (
	              <button
	                type="button"
	                onClick={() => loadMorePurchaseBatches()}
	                disabled={loadingPurchase}
	                className="self-start sm:self-auto px-4 py-2 rounded-xl bg-slate-900 text-white font-bold disabled:bg-slate-300"
	              >
	                {loadingPurchase ? 'กำลังโหลด...' : 'โหลดประวัติรับเข้าเพิ่มเติม'}
	              </button>
	            )}
	          </div>
	        </div>
	      )}

      {/* --- IMAGE LIGHTBOX MODAL --- */}
      <ImageLightbox
        src={previewImage}
        title={previewTitle}
        onClose={() => setPreviewImage(null)}
      />
    </div>
  );
};
