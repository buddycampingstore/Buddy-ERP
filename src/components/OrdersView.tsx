/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useId, useRef, useState } from 'react';
import { getLocalDate } from '../lib/finance';
import { ProductPicker, getProductOptions, type ProductOption } from './ProductPicker';
import {
  AppData,
  Customer,
  OrderChannel,
  OrderStatus,
  Delivery,
  DeliveryStatus,
  DeliveryType,
  OrderPageFilters
} from '../types';
import { getOrderProfit, getOrderRevenue, getOrderSubtotal } from '../lib/finance';
import { SetupProgress, SetupTargetTab } from '../lib/setupProgress';
import { ImageLightbox } from './ImageLightbox';
import { useConfirm } from './ConfirmDialog';
import {
  Plus,
  Trash2,
  Edit3,
  Percent,
  Truck,
  Check,
  UserPlus,
  Search,
  ShoppingBag,
  Users,
  Image as ImageIcon,
  X
} from 'lucide-react';

function CustomerPicker({
  customers,
  value,
  onChange,
  onUpdateCustomer
}: {
  customers: Customer[];
  value: string;
  onChange: (value: string) => void;
  onUpdateCustomer: (id: string, customerData: Omit<Customer, 'id'>) => Promise<void>;
}) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const searchRef = useRef<HTMLInputElement>(null);
  const titleId = useId();
  const [query, setQuery] = useState('');
  const [editingCustomerId, setEditingCustomerId] = useState<string | null>(null);
  const [editDraft, setEditDraft] = useState<Omit<Customer, 'id'>>({ name: '', phone: '', facebook: '', note: '' });
  const [savingEdit, setSavingEdit] = useState(false);

  const selected = customers.find(c => c.id === value);
  const q = query.toLocaleLowerCase('th').trim();
  const matches = q
    ? customers.filter(c =>
        c.name.toLocaleLowerCase('th').includes(q) ||
        c.phone.toLocaleLowerCase('th').includes(q) ||
        c.facebook.toLocaleLowerCase('th').includes(q)
      )
    : customers;

  const open = () => {
    setQuery('');
    setEditingCustomerId(null);
    dialogRef.current?.showModal();
    searchRef.current?.focus();
  };

  const startEdit = (customer: Customer) => {
    setEditingCustomerId(customer.id);
    setEditDraft({
      name: customer.name,
      phone: customer.phone || '',
      facebook: customer.facebook || '',
      note: customer.note || ''
    });
  };

  const saveEdit = async (customerId: string) => {
    const trimmedName = editDraft.name.trim();
    if (!trimmedName) {
      alert('กรุณากรอกชื่อลูกค้า');
      return;
    }
    setSavingEdit(true);
    try {
      await onUpdateCustomer(customerId, { ...editDraft, name: trimmedName });
      setEditingCustomerId(null);
      alert('อัปเดตข้อมูลลูกค้าเรียบร้อยแล้ว');
    } catch (err: any) {
      alert(`แก้ไขข้อมูลลูกค้าไม่สำเร็จ: ${err.message || err}`);
    } finally {
      setSavingEdit(false);
    }
  };

  return (
    <>
      <button
        ref={triggerRef}
        type="button"
        onClick={open}
        aria-haspopup="dialog"
        className="flex min-h-11 min-w-0 flex-1 items-center gap-2 rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-left text-xs font-medium text-slate-800 transition-colors hover:border-emerald-700 hover:bg-white"
      >
        <Search className="size-4 shrink-0 text-slate-400" aria-hidden="true" />
        <span className="truncate">
          {selected ? `${selected.name}${selected.phone ? ` (${selected.phone})` : ''}` : 'ลูกค้าทั่วไป / ไม่ระบุชื่อ'}
        </span>
      </button>
      <dialog
        ref={dialogRef}
        aria-labelledby={titleId}
        onClose={() => { setEditingCustomerId(null); triggerRef.current?.focus(); }}
        onClick={e => { if (e.target === e.currentTarget) dialogRef.current?.close(); }}
        className="m-auto w-[calc(100%-2rem)] max-w-md max-h-[min(36rem,82dvh)] flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white text-slate-900 open:flex backdrop:bg-slate-950/50"
      >
        <div className="p-4">
          <div className="mb-3 flex items-center justify-between gap-2">
            <h2 id={titleId} className="text-base font-bold">เลือกลูกค้า</h2>
            <button
              type="button"
              onClick={() => dialogRef.current?.close()}
              aria-label="ปิดหน้าต่างเลือกลูกค้า"
              className="grid size-10 place-items-center rounded-lg text-slate-600 transition-colors hover:bg-slate-100"
            >
              <X className="size-5" aria-hidden="true" />
            </button>
          </div>
          <input
            ref={searchRef}
            type="search"
            inputMode="search"
            aria-label="ค้นหาชื่อ เบอร์โทร หรือ Facebook ลูกค้า"
            placeholder="ค้นหาชื่อ เบอร์โทร หรือ Facebook"
            value={query}
            onChange={e => setQuery(e.target.value)}
            onKeyDown={e => { if (e.key === 'Enter') e.preventDefault(); }}
            className="min-h-11 w-full rounded-lg border border-slate-300 px-3 text-sm placeholder:text-slate-500"
          />
        </div>
        <ul className="min-h-0 divide-y divide-slate-100 overflow-y-auto overscroll-contain border-t border-slate-100 px-2 py-1">
          <li>
            <button
              type="button"
              aria-pressed={value === 'general'}
              onClick={() => { onChange('general'); dialogRef.current?.close(); }}
              className="flex min-h-11 w-full items-center gap-2 rounded-lg px-3 py-2 text-left text-sm transition-colors hover:bg-slate-50 aria-pressed:bg-emerald-50"
            >
              {value === 'general' && <Check className="size-4 shrink-0 text-emerald-700" aria-hidden="true" />}
              <span className="font-medium">ลูกค้าทั่วไป / ไม่ระบุชื่อ</span>
            </button>
          </li>
          {matches.length === 0 ? (
            <li className="px-3 py-4 text-sm text-slate-500" role="status">ไม่พบลูกค้าที่ค้นหา</li>
          ) : matches.map(c => (
            <li key={c.id} className="py-0.5">
              {editingCustomerId === c.id ? (
                <div className="space-y-2 rounded-xl border border-emerald-200 bg-emerald-50/40 p-3">
                  <input
                    type="text"
                    value={editDraft.name}
                    onChange={e => setEditDraft(prev => ({ ...prev, name: e.target.value }))}
                    placeholder="ชื่อลูกค้า"
                    className="w-full rounded-lg border border-slate-200 bg-white p-2 text-xs"
                  />
                  <div className="grid grid-cols-2 gap-2">
                    <input
                      type="text"
                      value={editDraft.phone}
                      onChange={e => setEditDraft(prev => ({ ...prev, phone: e.target.value }))}
                      placeholder="เบอร์โทร"
                      className="w-full rounded-lg border border-slate-200 bg-white p-2 text-xs"
                    />
                    <input
                      type="text"
                      value={editDraft.facebook}
                      onChange={e => setEditDraft(prev => ({ ...prev, facebook: e.target.value }))}
                      placeholder="Facebook / ช่องทาง"
                      className="w-full rounded-lg border border-slate-200 bg-white p-2 text-xs"
                    />
                  </div>
                  <input
                    type="text"
                    value={editDraft.note}
                    onChange={e => setEditDraft(prev => ({ ...prev, note: e.target.value }))}
                    placeholder="หมายเหตุ"
                    className="w-full rounded-lg border border-slate-200 bg-white p-2 text-xs"
                  />
                  <div className="flex justify-end gap-2">
                    <button
                      type="button"
                      onClick={() => setEditingCustomerId(null)}
                      className="min-h-9 rounded-lg border border-slate-200 bg-white px-3 text-xs font-semibold text-slate-600"
                    >
                      ยกเลิก
                    </button>
                    <button
                      type="button"
                      disabled={savingEdit}
                      onClick={() => void saveEdit(c.id)}
                      className="min-h-9 rounded-lg bg-emerald-700 px-3 text-xs font-semibold text-white disabled:bg-slate-300"
                    >
                      {savingEdit ? 'กำลังบันทึก...' : 'บันทึก'}
                    </button>
                  </div>
                </div>
              ) : (
                <div className="flex items-center gap-1">
                  <button
                    type="button"
                    aria-pressed={value === c.id}
                    onClick={() => { onChange(c.id); dialogRef.current?.close(); }}
                    className="flex min-h-12 min-w-0 flex-1 items-center justify-between gap-2 rounded-lg px-3 py-2 text-left text-sm transition-colors hover:bg-slate-50 aria-pressed:bg-emerald-50"
                  >
                    <span className="flex min-w-0 items-center gap-2">
                      {value === c.id && <Check className="size-4 shrink-0 text-emerald-700" aria-hidden="true" />}
                      <span className="truncate font-medium text-slate-800">{c.name}</span>
                    </span>
                    {(c.phone || c.facebook) && (
                      <span className="shrink-0 text-xs text-slate-500 truncate max-w-32">
                        {c.phone || c.facebook}
                      </span>
                    )}
                  </button>
                  <button
                    type="button"
                    onClick={() => startEdit(c)}
                    aria-label={`แก้ไขข้อมูล ${c.name}`}
                    title="แก้ไขข้อมูลลูกค้า"
                    className="grid size-10 shrink-0 place-items-center rounded-lg text-slate-400 transition-colors hover:bg-slate-100 hover:text-emerald-700"
                  >
                    <Edit3 className="size-4" aria-hidden="true" />
                  </button>
                </div>
              )}
            </li>
          ))}
        </ul>
      </dialog>
    </>
  );
}

interface OrdersViewProps {
  data: AppData;
  setupProgress: SetupProgress;
  onNavigate: (tab: SetupTargetTab) => void;
  addCustomer: (customerData: Omit<Customer, 'id'>) => Promise<Customer>;
  updateCustomer: (id: string, customerData: Omit<Customer, 'id'>) => Promise<void>;
  createOrder: (orderData: {
    customer_id?: string | null;
    customer_name_snapshot?: string;
    date: string;
    channel: OrderChannel;
    status: OrderStatus;
    delivery_type: DeliveryType;
    discount: number;
    items: { variant_id: string; qty: number; sale_price: number; discount: number }[];
    shipping_fee?: number;
    shipping_cost?: number;
  }) => Promise<string>;
  updateOrder: (orderId: string, orderData: {
    customer_id?: string | null;
    customer_name_snapshot?: string;
    date: string;
    channel: OrderChannel;
    status: OrderStatus;
    delivery_type: DeliveryType;
    discount: number;
    items: { variant_id: string; qty: number; sale_price: number; discount: number }[];
    shipping_fee?: number;
    shipping_cost?: number;
  }) => Promise<string>;
  updateOrderStatus: (orderId: string, status: OrderStatus) => Promise<void>;
  deleteOrder: (orderId: string) => Promise<void>;
  updateDelivery: (orderId: string, updates: Partial<Delivery>) => Promise<void>;
  orderFilters: OrderPageFilters;
  setOrderFilters: (filters: OrderPageFilters) => void;
  loadMoreOrders: () => Promise<void>;
  ordersHasMore: boolean;
  ordersTotalCount: number;
  loadingOrders: boolean;
  ordersError: boolean;
  ensureProductsLoaded: () => Promise<void>;
  productsLoaded: boolean;
  loadingProducts: boolean;
  quickOpen?: boolean;
  onConsumeQuickOpen?: () => void;
  onDirtyChange?: (dirty: boolean) => void;
}

interface NewOrderItem {
  variant_id: string;
  qty: number;
  sale_price: number;
  discount: number;
}

export const OrdersView: React.FC<OrdersViewProps> = ({
  data,
  setupProgress,
  onNavigate,
  addCustomer,
  updateCustomer,
  createOrder,
  updateOrder,
  updateOrderStatus,
  deleteOrder,
  updateDelivery,
  orderFilters,
  setOrderFilters,
  loadMoreOrders,
  ordersHasMore,
  ordersTotalCount,
  loadingOrders,
  ordersError,
  ensureProductsLoaded,
  productsLoaded,
  loadingProducts,
  quickOpen,
  onConsumeQuickOpen,
  onDirtyChange
}) => {
  const { confirm, confirmDialog } = useConfirm();

  const brandById = React.useMemo(() => new Map(data.brands.map((brand) => [brand.id, brand])), [data.brands]);
  const modelById = React.useMemo(() => new Map(data.models.map((model) => [model.id, model])), [data.models]);
  const variantById = React.useMemo(() => new Map(data.variants.map((variant) => [variant.id, variant])), [data.variants]);
  const deliveryByOrderId = React.useMemo(() => new Map(data.deliveries.map((delivery) => [delivery.order_id, delivery])), [data.deliveries]);
  // Precompute per-order totals once instead of reducing over order.items on
  // every render of every card.
  const orderFinanceById = React.useMemo(
    () => new Map(data.orders.map((order) => [order.id, {
      subtotal: getOrderSubtotal(order),
      revenue: getOrderRevenue(order),
      profit: getOrderProfit(order)
    }])),
    [data.orders]
  );

  const productOptions = React.useMemo(
    () => getProductOptions(data),
    [data.brands, data.models, data.variants, data.stockSummary]
  );

  const [isAdding, setIsAdding] = useState(false);
  const [openingForm, setOpeningForm] = useState(false);
  const [pendingOpenAfterProducts, setPendingOpenAfterProducts] = useState(false);
  const [searchDraft, setSearchDraft] = useState(orderFilters.search);
  const [editingDeliveryOrderId, setEditingDeliveryOrderId] = useState<string | null>(null);
  const [trackingNo, setTrackingNo] = useState('');
  const [pickupDate, setPickupDate] = useState('');
  const [deliveryStatus, setDeliveryStatus] = useState<DeliveryStatus>('pending');

  // --- IMAGE LIGHTBOX STATE ---
  const [previewImage, setPreviewImage] = useState<string | null>(null);
  const [previewTitle, setPreviewTitle] = useState<string>('');

  React.useEffect(() => {
    setSearchDraft(orderFilters.search);
  }, [orderFilters.search]);

  React.useEffect(() => {
    const nextSearch = searchDraft.trim();
    if (nextSearch === orderFilters.search) return;

    const timer = window.setTimeout(() => {
      setOrderFilters({ status: orderFilters.status, search: nextSearch });
    }, 350);

    return () => window.clearTimeout(timer);
  }, [orderFilters.search, orderFilters.status, searchDraft, setOrderFilters]);

  // --- NEW SALES ORDER FORM STATE ---
  const [customerId, setCustomerId] = useState('general');
  const [date, setDate] = useState(getLocalDate);
  const [channel, setChannel] = useState<OrderChannel>('fb');
  const [status, setStatus] = useState<OrderStatus>('confirmed');
  const [deliveryType, setDeliveryType] = useState<DeliveryType>('shipping');
  const [globalDiscount, setGlobalDiscount] = useState<number>(0);
  const [shippingFee, setShippingFee] = useState<number>(0);
  const [shippingCost, setShippingCost] = useState<number>(0);
  const [showCustomerForm, setShowCustomerForm] = useState(false);
  const [savingCustomer, setSavingCustomer] = useState(false);
  const [savingOrder, setSavingOrder] = useState(false);
  const [saveError, setSaveError] = useState('');
  const savingOrderRef = React.useRef(false);
  const [savingDelivery, setSavingDelivery] = useState(false);
  const [updatingStatusOrderId, setUpdatingStatusOrderId] = useState<string | null>(null);
  const [editingOrder, setEditingOrder] = useState<AppData['orders'][number] | null>(null);
  const editingOrderId = editingOrder?.id;
  const [customerDraft, setCustomerDraft] = useState<Omit<Customer, 'id'>>({
    name: '',
    phone: '',
    facebook: '',
    note: ''
  });
  const [items, setItems] = useState<NewOrderItem[]>([
    { variant_id: '', qty: 1, sale_price: 0, discount: 0 }
  ]);

  const numberInputValue = (value: number) => value === 0 ? '' : value;

  const startEditDelivery = (orderId: string, presetStatus?: DeliveryStatus) => {
    const delivery = deliveryByOrderId.get(orderId);
    setEditingDeliveryOrderId(orderId);
    setTrackingNo(delivery?.tracking || '');
    setPickupDate(delivery?.pickup_datetime || '');
    setDeliveryStatus(presetStatus ?? delivery?.status ?? 'pending');
  };

  const handleSaveDeliveryInfo = async (orderId: string) => {
    if (savingDelivery) return;
    const currentStatus = deliveryByOrderId.get(orderId)?.status || 'pending';
    setSavingDelivery(true);
    try {
      await updateDelivery(orderId, {
        tracking: trackingNo.trim(),
        pickup_datetime: pickupDate,
        ...(deliveryStatus !== currentStatus ? { status: deliveryStatus } : {})
      });
      setEditingDeliveryOrderId(null);
      alert('อัปเดตข้อมูลจัดส่งเรียบร้อยแล้ว');
    } catch (err: any) {
      alert(`อัปเดตข้อมูลจัดส่งไม่สำเร็จ: ${err.message || err}`);
    } finally {
      setSavingDelivery(false);
    }
  };

  const STATUS_LABELS: Record<OrderStatus, string> = {
    pending: 'รอโอนเงิน',
    confirmed: 'ยืนยันแล้ว',
    shipped: 'ส่งของแล้ว',
    delivered: 'ส่งถึงมือแล้ว'
  };

  const handleQuickStatusChange = async (orderId: string, nextStatus: OrderStatus) => {
    if (updatingStatusOrderId) return;
    const ok = await confirm({
      title: 'เปลี่ยนสถานะออเดอร์',
      message: `ยืนยันเปลี่ยนสถานะออเดอร์เป็น "${STATUS_LABELS[nextStatus]}" ใช่หรือไม่?`,
      confirmLabel: STATUS_LABELS[nextStatus]
    });
    if (!ok) return;
    setUpdatingStatusOrderId(orderId);
    try {
      await updateOrderStatus(orderId, nextStatus);
      alert(`อัปเดตสถานะเป็น "${STATUS_LABELS[nextStatus]}" เรียบร้อยแล้ว`);
    } catch (err: any) {
      alert(`อัปเดตสถานะไม่สำเร็จ: ${err.message || err}`);
    } finally {
      setUpdatingStatusOrderId(null);
    }
  };

  const handleAddItemRow = () => {
    setItems(prev => [...prev, { variant_id: '', qty: 1, sale_price: 0, discount: 0 }]);
  };

  const handleRemoveItemRow = (index: number) => {
    if (items.length === 1) return;
    setItems(items.filter((_, i) => i !== index));
  };

  const handleUpdateItemRow = (index: number, field: keyof NewOrderItem, value: any) => {
    setItems(prev => prev.map((item, i) => {
      if (i === index) {
        const updated = {
          ...item,
          [field]: value
        };
        // Auto-fill standard sale price when variant is selected
        if (field === 'variant_id') {
          const v = variantById.get(value);
          if (v && v.standard_sale_price !== undefined) {
            updated.sale_price = v.standard_sale_price;
            if (item.variant_id !== value) updated.discount = 0;
          }
        }
        return updated;
      }
      return item;
    }));
  };

  const handleSaveCustomer = async () => {
    const draftName = customerDraft.name.trim();
    if (!draftName) {
      alert('กรุณากรอกชื่อลูกค้า');
      return;
    }
    const duplicate = data.customers.find(c => c.name.trim().toLowerCase() === draftName.toLowerCase());
    if (duplicate) {
      const ok = await confirm({
        title: 'พบชื่อลูกค้าซ้ำ',
        message: `มีลูกค้าชื่อ "${duplicate.name}" อยู่แล้ว ต้องการสร้างซ้ำอีกคนจริงหรือไม่?\n(ถ้าเป็นคนเดียวกัน กดยกเลิกแล้วเลือกจากรายชื่อเดิม)`,
        confirmLabel: 'สร้างซ้ำ'
      });
      if (!ok) return;
    }

    setSavingCustomer(true);
    try {
      const created = await addCustomer({ ...customerDraft, name: draftName });
      setCustomerId(created.id);
      setCustomerDraft({ name: '', phone: '', facebook: '', note: '' });
      setShowCustomerForm(false);
    } catch (err: any) {
      alert(`สร้างลูกค้าไม่สำเร็จ: ${err.message || err}`);
    } finally {
      setSavingCustomer(false);
    }
  };

  const resetOrderForm = () => {
    setEditingOrder(null);
    setSaveError('');
    setCustomerId('general');
    setDate(getLocalDate());
    setChannel('fb');
    setStatus('confirmed');
    setDeliveryType('shipping');
    setGlobalDiscount(0);
    setShippingFee(0);
    setShippingCost(0);
    setItems([{ variant_id: '', qty: 1, sale_price: 0, discount: 0 }]);
  };

  const closeOrderForm = () => {
    setIsAdding(false);
    resetOrderForm();
  };

  const handleStartEditOrder = (order: typeof data.orders[number]) => {
    // Stored order_items are one row per physical unit; collapse them back into
    // qty-based lines keyed by variant + price + item discount for the form.
    const lineMap = new Map<string, NewOrderItem>();
    order.items.forEach(oi => {
      const key = `${oi.variant_id}|${oi.sale_price}|${oi.discount}`;
      const existing = lineMap.get(key);
      if (existing) {
        existing.qty += 1;
      } else {
        lineMap.set(key, { variant_id: oi.variant_id, qty: 1, sale_price: oi.sale_price, discount: oi.discount });
      }
    });
    const lines = Array.from(lineMap.values());

    setEditingOrder(order);
    setSaveError('');
    setCustomerId(order.customer_id ?? 'general');
    setDate(order.date);
    setChannel(order.channel);
    setStatus(order.status);
    setDeliveryType(order.delivery_type);
    setGlobalDiscount(order.discount || 0);
    setShippingFee(order.shipping_fee || 0);
    setShippingCost(order.shipping_cost || 0);
    setItems(lines.length > 0 ? lines : [{ variant_id: '', qty: 1, sale_price: 0, discount: 0 }]);
    setIsAdding(true);
    if (typeof document !== 'undefined') {
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
  };

  const handleSaveOrder = async (e: React.FormEvent) => {
    e.preventDefault();
    if (savingOrderRef.current) return;
    setSaveError('');
    if (items.some(item => !item.variant_id)) {
      setSaveError('เลือกสินค้าให้ครบทุกแถว');
      return;
    }
    if (items.some(item => !Number.isSafeInteger(item.qty) || item.qty <= 0 || item.sale_price < 0 || item.discount < 0 || item.discount > item.sale_price)) {
      setSaveError('ตรวจจำนวน ราคา และส่วนลดต่อชิ้นของแต่ละรายการ');
      return;
    }

    // A bill-level discount typo (e.g. 20000 instead of 2000) used to slip
    // through and save a negative-revenue order silently.
    const subtotal = items.reduce((sum, item) => sum + item.qty * (item.sale_price - item.discount), 0)
      + (deliveryType === 'shipping' ? shippingFee : 0);
    if (globalDiscount > subtotal) {
      setSaveError('ส่วนลดท้ายบิลสูงกว่ายอดรวมหลังหักส่วนลดสินค้า');
      return;
    }
    if (!productsLoaded || loadingProducts) {
      setSaveError('รอให้โหลดสต็อกล่าสุดก่อนบันทึก');
      return;
    }
    if (calculatedItems.some(item => item.error)) {
      setSaveError('ตรวจสินค้าที่หมดสต็อกหรือมีจำนวนไม่เพียงพอ');
      return;
    }
    if (items.some(item => item.sale_price - item.discount === 0)) {
      const ok = await confirm({
        title: 'พบสินค้าราคา 0 บาท',
        message: 'มีสินค้าราคา 0 บาทในบิลนี้ ต้องการบันทึกเป็นของแถมจริงหรือไม่?',
        confirmLabel: 'บันทึกบิลนี้'
      });
      if (!ok) return;
    }

    savingOrderRef.current = true;
    setSavingOrder(true);
    try {
      const selectedCustomer = data.customers.find(customer => customer.id === customerId);
      const payload = {
        customer_id: customerId === 'general' ? null : customerId,
        customer_name_snapshot: selectedCustomer?.name || 'ลูกค้าทั่วไป',
        date,
        channel,
        status,
        delivery_type: deliveryType,
        discount: globalDiscount,
        items,
        shipping_fee: deliveryType === 'shipping' ? shippingFee : 0,
        shipping_cost: deliveryType === 'shipping' ? shippingCost : 0
      };

      if (editingOrderId) {
        await updateOrder(editingOrderId, payload);
        alert('แก้ไขออเดอร์และปรับสต็อกเรียบร้อยแล้ว!');
      } else {
        await createOrder(payload);
        alert('สร้างออเดอร์และตัดสต็อกเรียบร้อยแล้ว!');
      }
      closeOrderForm();
    } catch (err: any) {
      setSaveError('บันทึกออเดอร์ไม่สำเร็จ (' + (err.message || err) + ')');
    } finally {
      savingOrderRef.current = false;
      setSavingOrder(false);
    }
  };

  const handleStartAdding = async () => {
    if (productsLoaded && productOptions.length === 0) {
      onNavigate('products');
      return;
    }
    if (productsLoaded && setupProgress.activeStockQty === 0) {
      onNavigate('purchase');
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

  // When editing, the order already holds (consumed) stock. Those units read as
  // out of inventory, so add them back when checking availability — otherwise
  // keeping the same quantity would falsely flag "insufficient stock".
  const saleOptions: ProductOption[] = React.useMemo(() => {
    const held = new Map<string, number>();
    editingOrder?.items.forEach(item => held.set(item.variant_id, (held.get(item.variant_id) || 0) + 1));
    return productOptions.map(option => ({ ...option, stock: option.stock + (held.get(option.id) || 0) }));
  }, [editingOrder, productOptions]);
  const saleOptionById = new Map(saleOptions.map(option => [option.id, option] as const));
  const requestedByVariant = new Map<string, number>();
  for (const item of items) {
    requestedByVariant.set(item.variant_id, (requestedByVariant.get(item.variant_id) || 0) + item.qty);
  }

  // --- REAL-TIME CALCULATIONS ---
  const calculatedItems = items.map(item => {
    const variant = variantById.get(item.variant_id);
    const option = saleOptionById.get(item.variant_id);
    const wac = variant?.current_wac || 0;
    const itemTotal = (item.sale_price - item.discount) * item.qty;
    const costBasisTotal = wac * item.qty;
    const profitTotal = itemTotal - costBasisTotal;

    return {
      ...item,
      wac,
      itemTotal,
      profitTotal,
      error: Boolean(item.variant_id) && (!option || option.stock < (requestedByVariant.get(item.variant_id) || 0))
    };
  });

  const totalSale_สด = calculatedItems.reduce((sum, item) => sum + item.itemTotal, 0) + (deliveryType === 'shipping' ? shippingFee : 0) - globalDiscount;
  const totalCost_สด = calculatedItems.reduce((sum, item) => sum + (item.wac * item.qty), 0) + (deliveryType === 'shipping' ? shippingCost : 0);
  const totalProfit_สด = totalSale_สด - totalCost_สด;

  const visibleOrders = data.orders;
  const needsCatalogSetup = productsLoaded && productOptions.length === 0;
  const needsStockSetup = productsLoaded && productOptions.length > 0 && setupProgress.activeStockQty === 0;
  const hasActiveOrderFilter = orderFilters.status !== 'all' || orderFilters.search.trim().length > 0;

  React.useEffect(() => {
    if (!quickOpen) return;
    if (!productsLoaded) {
      if (!loadingProducts) void ensureProductsLoaded();
      return;
    }
    if (productOptions.length > 0 && setupProgress.activeStockQty > 0) {
      setIsAdding(true);
    }
    onConsumeQuickOpen?.();
  }, [
    ensureProductsLoaded,
    loadingProducts,
    onConsumeQuickOpen,
    productOptions.length,
    productsLoaded,
    quickOpen,
    setupProgress.activeStockQty
  ]);

  const isFormDirty = isAdding && (
    Boolean(editingOrder) ||
    items.some(i => i.variant_id !== '') ||
    globalDiscount > 0 ||
    shippingFee > 0 ||
    shippingCost > 0
  );

  React.useEffect(() => {
    onDirtyChange?.(isFormDirty);
    return () => onDirtyChange?.(false);
  }, [isFormDirty, onDirtyChange]);

  React.useEffect(() => {
    if (!pendingOpenAfterProducts || !productsLoaded || loadingProducts) return;
    setPendingOpenAfterProducts(false);
    if (productOptions.length > 0 && setupProgress.activeStockQty > 0) {
      setIsAdding(true);
    }
  }, [
    productOptions.length,
    loadingProducts,
    pendingOpenAfterProducts,
    productsLoaded,
    setupProgress.activeStockQty
  ]);

  const statusClassMap = {
    'pending': 'bg-slate-100 text-slate-600 border border-slate-200',
    'confirmed': 'bg-amber-50 text-amber-600 border border-amber-200',
    'shipped': 'bg-blue-50 text-blue-600 border border-blue-200',
    'delivered': 'bg-emerald-50 text-emerald-600 border border-emerald-200'
  };

  const statusTextMap = {
    'pending': 'รอยืนยัน',
    'confirmed': 'ค้างส่ง/พร้อมแพ็ค',
    'shipped': 'ส่งแล้ว/ระหว่างทาง',
    'delivered': 'ส่งสำเร็จ'
  };

  const channelTextMap = {
    'fb': 'Facebook',
    'ig': 'Instagram',
    'other': 'อื่นๆ'
  };

  return (
    <div className="space-y-6" id="orders-view-container">
      {/* Header bar */}
      <div className="flex flex-col md:flex-row md:items-center md:justify-between py-2 border-b border-slate-100">
        <div>
          <h1 className="text-2xl font-bold text-slate-800 tracking-tight" id="orders-view-title">
            {isAdding ? (editingOrderId ? 'แก้ไขออเดอร์' : 'สร้างออเดอร์') : 'ออเดอร์'}
          </h1>
          {!isAdding && <p className="text-slate-600 text-sm">ดูออเดอร์และอัปเดตการจัดส่ง</p>}
        </div>
        <div className="mt-2 md:mt-0">
          {!isAdding ? (
            <button
              onClick={() => void handleStartAdding()}
              disabled={openingForm || loadingProducts}
              className="bg-emerald-700 hover:bg-emerald-800 text-white text-xs font-semibold min-h-11 px-4 rounded-xl flex items-center gap-1.5 transition-colors cursor-pointer"
              id="start-order-btn"
            >
              <Plus className="w-4.5 h-4.5" />
              {openingForm || loadingProducts
                ? 'กำลังเตรียมข้อมูลสินค้า...'
                : needsCatalogSetup
                  ? 'ไปเพิ่มสินค้า/สีก่อน'
                  : needsStockSetup
                    ? 'ไปรับสินค้าเข้าคลังก่อน'
                    : 'สร้างออเดอร์'}
            </button>
          ) : (
            <button
              onClick={closeOrderForm}
              disabled={savingOrder}
              className="bg-slate-100 hover:bg-slate-200 text-slate-600 text-xs font-semibold min-h-11 px-4 rounded-xl transition-colors cursor-pointer"
            >
              กลับไปที่ออเดอร์
            </button>
          )}
        </div>
      </div>

      {isAdding ? (
        // ================== STATE: NEW SALES ORDER FORM ==================
        <form onSubmit={handleSaveOrder} className="space-y-6 animate-fade-in" id="new-order-form">
          <fieldset disabled={savingOrder} className="grid min-w-0 grid-cols-1 gap-6 lg:grid-cols-3">

            {/* Left Column: Meta info */}
            <div className="min-w-0 bg-white p-5 rounded-2xl border border-slate-200 shadow-xs space-y-4 lg:col-span-1">
              <div className="flex items-center justify-between pb-2 border-b border-slate-100">
                <h3 className="font-bold text-slate-700 text-sm flex items-center gap-2">
                  <ShoppingBag className="w-4.5 h-4.5 text-emerald-700" /> ข้อมูลการสั่งซื้อ
                </h3>
                {editingOrderId && (
                  <span className="text-[10px] font-bold text-amber-700 bg-amber-50 border border-amber-200 px-2 py-0.5 rounded-full">
                    กำลังแก้ไข #{editingOrderId.replace('ord-', '').slice(0, 8)}
                  </span>
                )}
              </div>

              {/* Order Date */}
              <div>
                <label htmlFor="order-date" className="block text-sm font-semibold text-slate-600 mb-1.5">วันที่ทำรายการ</label>
                <div className="erp-date-field">
                  <input
                    id="order-date"
                    type="date"
                    required
                    value={date}
                    onChange={(e) => setDate(e.target.value)}
                    className="text-xs p-2.5 bg-slate-50 outline-hidden border border-slate-200 rounded-xl text-slate-800"
                  />
                </div>
              </div>

              <div className="space-y-2">
                <label className="block text-xs font-semibold text-slate-500 uppercase mb-1.5">ลูกค้า</label>
                <div className="flex gap-2">
                  <CustomerPicker
                    customers={data.customers}
                    value={customerId}
                    onChange={setCustomerId}
                    onUpdateCustomer={updateCustomer}
                  />
                  <button
                    type="button"
                    onClick={() => setShowCustomerForm((value) => !value)}
                    className="shrink-0 min-h-11 px-3 rounded-xl bg-slate-900 text-white text-xs font-bold hover:bg-slate-800 flex items-center gap-1"
                    title="เพิ่มลูกค้าใหม่"
                  >
                    <UserPlus className="w-4 h-4" />
                    <span className="hidden sm:inline">เพิ่ม</span>
                  </button>
                </div>

                {showCustomerForm && (
                  <div className="p-3 bg-slate-50 border border-slate-200 rounded-xl space-y-2">
                    <input
                      type="text"
                      value={customerDraft.name}
                      onChange={(event) => setCustomerDraft((prev) => ({ ...prev, name: event.target.value }))}
                      placeholder="ชื่อลูกค้า"
                      className="w-full text-xs p-2.5 bg-white outline-hidden border border-slate-200 rounded-lg"
                    />
                    <div className="grid grid-cols-2 gap-2">
                      <input
                        type="text"
                        value={customerDraft.phone}
                        onChange={(event) => setCustomerDraft((prev) => ({ ...prev, phone: event.target.value }))}
                        placeholder="เบอร์โทร"
                        className="w-full text-xs p-2.5 bg-white outline-hidden border border-slate-200 rounded-lg"
                      />
                      <input
                        type="text"
                        value={customerDraft.facebook}
                        onChange={(event) => setCustomerDraft((prev) => ({ ...prev, facebook: event.target.value }))}
                        placeholder="Facebook/ช่องทางติดต่อ"
                        className="w-full text-xs p-2.5 bg-white outline-hidden border border-slate-200 rounded-lg"
                      />
                    </div>
                    <textarea
                      rows={2}
                      value={customerDraft.note}
                      onChange={(event) => setCustomerDraft((prev) => ({ ...prev, note: event.target.value }))}
                      placeholder="หมายเหตุ"
                      className="w-full text-xs p-2.5 bg-white outline-hidden border border-slate-200 rounded-lg"
                    />
                    <button
                      type="button"
                      onClick={handleSaveCustomer}
                      disabled={savingCustomer}
                      className="w-full py-2 rounded-lg bg-emerald-700 disabled:bg-slate-300 text-white text-xs font-bold"
                    >
                      {savingCustomer ? 'กำลังบันทึกลูกค้า...' : 'บันทึกลูกค้าใหม่'}
                    </button>
                  </div>
                )}
              </div>

              {/* Channel */}
              <div>
                <label className="block text-xs font-semibold text-slate-500 uppercase mb-1.5">ช่องทางสั่งซื้อ</label>
                <div className="grid grid-cols-3 gap-2" id="channel-tabs">
                  {['fb', 'ig', 'other'].map(ch => (
                    <button
                      key={ch}
                      type="button"
                      onClick={() => setChannel(ch as OrderChannel)}
                      className={`py-2 px-2.5 rounded-lg text-xs font-semibold border transition-all cursor-pointer ${
                        channel === ch
                          ? 'bg-emerald-700 text-white border-emerald-700'
                          : 'bg-slate-50 text-slate-600 border-slate-200 hover:bg-slate-100'
                      }`}
                    >
                      {ch === 'fb' ? 'Facebook' : ch === 'ig' ? 'Instagram' : 'อื่นๆ'}
                    </button>
                  ))}
                </div>
              </div>

              {/* Delivery Type */}
              <div>
                <label className="block text-xs font-semibold text-slate-500 uppercase mb-1.5">วิธีการจัดส่งสินค้า</label>
                <div className="grid grid-cols-2 gap-2" id="delivery-tabs">
                  <button
                    type="button"
                    onClick={() => setDeliveryType('shipping')}
                    className={`py-2 px-2.5 rounded-lg text-xs font-semibold border transition-all cursor-pointer ${
                      deliveryType === 'shipping'
                        ? 'bg-emerald-700 text-white border-emerald-700'
                        : 'bg-slate-50 text-slate-600 border-slate-200 hover:bg-slate-100'
                    }`}
                  >
                    ส่งพัสดุขนส่ง
                  </button>
                  <button
                    type="button"
                    onClick={() => setDeliveryType('pickup')}
                    className={`py-2 px-2.5 rounded-lg text-xs font-semibold border transition-all cursor-pointer ${
                      deliveryType === 'pickup'
                        ? 'bg-emerald-700 text-white border-emerald-700'
                        : 'bg-slate-50 text-slate-600 border-slate-200 hover:bg-slate-100'
                    }`}
                  >
                    นัดรับสินค้าที่ร้าน
                  </button>
                </div>
              </div>

              {/* Shipping fees (Conditional on deliveryType === 'shipping') */}
              {deliveryType === 'shipping' && (
                <div className="p-3 bg-slate-50 border border-slate-200 rounded-xl space-y-3 animate-fade-in" id="shipping-fee-inputs-block">
                  <span className="text-[10px] font-bold text-emerald-700 uppercase tracking-wider block border-b border-slate-200 pb-1 flex items-center gap-1">
                    <Truck className="w-3.5 h-3.5 text-emerald-600" /> รายละเอียดค่าจัดส่งพัสดุ
                  </span>
                  <div className="grid grid-cols-2 gap-2">
                    <div>
                      <label className="block text-[10px] font-semibold text-slate-500 mb-1 truncate">ค่าส่งเก็บจากลูกค้า</label>
                      <input
                        type="number"
                        min="0"
                        step="0.01"
                        value={numberInputValue(shippingFee)}
                        onChange={(e) => setShippingFee(Math.max(0, parseFloat(e.target.value) || 0))}
                        className="w-full text-xs p-2 bg-white outline-hidden border border-slate-200 rounded-lg text-slate-800 font-mono font-bold"
                        placeholder="0"
                      />
                    </div>
                    <div>
                      <label className="block text-[10px] font-semibold text-slate-500 mb-1 truncate">ต้นทุนค่าส่งจริง/ค่าแพ็ค</label>
                      <input
                        type="number"
                        min="0"
                        step="0.01"
                        value={numberInputValue(shippingCost)}
                        onChange={(e) => setShippingCost(Math.max(0, parseFloat(e.target.value) || 0))}
                        className="w-full text-xs p-2 bg-white outline-hidden border border-slate-200 rounded-lg text-slate-800 font-mono font-bold text-rose-600"
                        placeholder="0"
                      />
                    </div>
                  </div>
                  <p className="text-[10px] text-slate-400 leading-tight">
                    * ค่าส่งที่เก็บลูกค้าจะบวกเพิ่มในยอดรวม ส่วนต้นทุนค่าส่งจะนำไปหักออกจากประมาณการกำไรสุทธิ
                  </p>
                </div>
              )}

              <div>
                <label className="block text-xs font-semibold text-slate-500 uppercase mb-1.5">สถานะออเดอร์เริ่มต้น</label>
                <select
                  value={status}
                  onChange={(e) => setStatus(e.target.value as OrderStatus)}
                  className="w-full text-xs p-3 bg-slate-50 outline-hidden border border-slate-200 rounded-xl text-slate-800"
                >
                  <option value="pending">รอโอนเงิน / รอยืนยัน (Pending)</option>
                  <option value="confirmed">จ่ายแล้ว/พร้อมแพ็คส่ง (Confirmed)</option>
                  <option value="shipped">ส่งของแล้ว (Shipped)</option>
                  <option value="delivered">จัดส่งสำเร็จลุล่วง (Delivered)</option>
                </select>
              </div>
            </div>

            {/* Right Column: Order Lines and Real-time Profit Preview */}
            <div className="lg:col-span-2 space-y-6">

              {/* Items Card list */}
              <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-xs space-y-4">
                <div className="flex justify-between items-center pb-2 border-b border-slate-100">
                  <h3 className="font-bold text-slate-700 text-sm flex items-center gap-1.5">
                    <ShoppingBag className="w-4.5 h-4.5 text-emerald-700" />
                    สินค้าในออเดอร์
                  </h3>
                  <button
                    type="button"
                    onClick={handleAddItemRow}
                    className="text-emerald-700 hover:text-emerald-800 font-bold text-xs flex items-center gap-1 cursor-pointer"
                  >
                    <Plus className="w-3.5 h-3.5" /> เพิ่มสินค้า
                  </button>
                </div>

                {/* Rows mapped */}
                <div className="space-y-3">
                  {items.map((item, idx) => {
                    const variant = variantById.get(item.variant_id);
                    const option = saleOptionById.get(item.variant_id);
                    const stockOnHand = option?.stock || 0;
                    const error = calculatedItems[idx].error;

                    // Resolve current parent hierarchy for Brand -> Model -> Variant
                    const currentModel = variant ? modelById.get(variant.model_id) : null;
                    const currentBrand = currentModel ? brandById.get(currentModel.brand_id) : null;

                    const currentImage = variant?.image || currentModel?.image || '';
                    const previousItem = editingOrder?.items.find(line => line.variant_id === item.variant_id);
                    const optionName = previousItem && [previousItem.brand_name_snapshot, previousItem.model_name_snapshot, previousItem.variant_color_snapshot].filter(Boolean).join(' · ');

                    return (
                      <div key={idx} className={`p-3 md:p-4 border rounded-xl space-y-3 relative group transition-colors ${error ? 'bg-rose-50/40 border-rose-200' : 'bg-slate-50/50 border-slate-100'}`}>
                        <div className="flex flex-col md:flex-row md:items-end gap-3.5">
                          {/* Image Thumbnail Selection Preview */}
                          <div className="shrink-0 flex items-center justify-center" id={`order-row-image-container-${idx}`}>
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
                              <ProductPicker options={saleOptions} value={item.variant_id}
                                fallbackName={optionName} forSale
                                onChange={id => handleUpdateItemRow(idx, 'variant_id', id)} />
                            </div>

                            <div className="md:col-span-3">
                              <label className="block text-xs font-semibold text-slate-600 mb-1">จำนวน</label>
                              <input
                                type="number"
                                min="1"
                                aria-label={'จำนวน รายการที่ ' + (idx + 1)}
                                value={numberInputValue(item.qty)}
                                onChange={(e) => handleUpdateItemRow(idx, 'qty', Number(e.target.value))}
                                className="w-full text-xs p-2.5 md:p-2 bg-white outline-hidden border border-slate-200 rounded-lg text-slate-800 font-mono text-left md:text-center focus:border-emerald-700"
                                required
                              />
                            </div>

                            <div className="md:col-span-4">
                              <label className="block text-xs font-semibold text-slate-600 mb-1">ราคาต่อชิ้น (บาท)</label>
                              <input
                                type="number"
                                min="0"
                                step="0.01"
                                aria-label={'ราคาต่อชิ้น รายการที่ ' + (idx + 1)}
                                value={item.sale_price}
                                onChange={(e) => handleUpdateItemRow(idx, 'sale_price', Math.max(0, parseFloat(e.target.value) || 0))}
                                className="w-full text-xs p-2.5 md:p-2 bg-white outline-hidden border border-slate-200 rounded-lg text-slate-800 font-mono text-right focus:border-emerald-700"
                                required
                              />
                            </div>

                            <label className="block text-xs font-semibold text-slate-600 col-span-2 md:col-span-3">
                              ส่วนลด/ชิ้น (บาท)
                              <input type="number" min="0" step="0.01" placeholder="0"
                                aria-label={'ส่วนลดต่อชิ้น รายการที่ ' + (idx + 1)}
                                value={numberInputValue(item.discount)}
                                onChange={event => handleUpdateItemRow(idx, 'discount', Number(event.target.value))}
                                className="mt-1 w-full rounded-lg border border-slate-200 bg-white p-2.5 md:p-2 text-xs font-mono text-right tabular-nums" />
                            </label>

                            {/* Trash button */}
                            <div className="col-span-2 flex justify-end md:col-span-2">
                              <button
                                type="button"
                                onClick={() => handleRemoveItemRow(idx)}
                                disabled={items.length === 1}
                                className="w-full md:w-auto min-h-9 p-2 text-slate-500 hover:text-rose-500 hover:bg-rose-50 border border-slate-200 md:border-none rounded-lg transition-colors cursor-pointer disabled:opacity-30 flex items-center justify-center gap-1.5 text-xs font-semibold"
                                title="ลบแถวสินค้า"
                              >
                                <Trash2 className="w-4 h-4" />
                                <span className="md:hidden text-rose-500">ลบสินค้าชิ้นนี้</span>
                              </button>
                            </div>
                          </div>
                        </div>

                        {/* Detailed WAC Margin indicator */}
                        {item.variant_id && <div className="flex flex-wrap items-center justify-between gap-1 text-xs pt-2 border-t border-slate-200 text-slate-600">
                          <div className="flex items-center gap-1">
                            <span>สต็อกที่ใช้ได้</span>{' '}
                            <span className={`font-bold ${stockOnHand === 0 ? 'text-rose-500 font-bold' : stockOnHand < item.qty ? 'text-amber-500' : 'text-slate-800'}`}>
                              {stockOnHand} ตัว
                            </span>
                            {error && (
                              <span className="text-rose-500 font-bold ml-1 flex items-center gap-0.5 bg-rose-50 px-1.5 py-0.2 rounded">
                                {option ? 'สต็อกไม่พอสำหรับจำนวนรวมในบิล' : 'สินค้านี้ถูกซ่อนหรือไม่พร้อมขาย'}
                              </span>
                            )}
                          </div>
                          {variant && (
                            <div className="flex items-center gap-2">
                              <span>ต้นทุนเฉลี่ย (WAC): <strong className="font-mono text-slate-700">฿{variant.current_wac.toLocaleString()}</strong></span>
                              <span>•</span>
                              <span>
                                ประมาณการกำไรบรรทัดนี้:{' '}
                                <strong className={`font-mono text-xs ${(item.sale_price - item.discount - variant.current_wac) >= 0 ? 'text-emerald-700' : 'text-rose-600'}`}>
                                  ฿{Math.round(((item.sale_price - item.discount - variant.current_wac) * item.qty) * 100) / 100}
                                </strong>
                              </span>
                            </div>
                          )}
                        </div>}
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

                {/* ส่วนลดท้ายบิลเพิ่มเติม */}
                <div className="mt-4 bg-slate-50 p-4 border border-slate-200/60 rounded-xl flex items-center justify-between gap-4">
                  <div className="flex items-center gap-2 max-w-xs">
                    <Percent className="w-4 h-4 text-emerald-600" />
                    <div>
                      <label className="block text-[10px] font-semibold text-slate-500 uppercase">ส่วนลดท้ายบิลเพิ่มเติม (บาท)</label>
                      <input
                        type="number"
                        min="0"
                        step="0.01"
                        value={numberInputValue(globalDiscount)}
                        onChange={(e) => setGlobalDiscount(Math.max(0, parseFloat(e.target.value) || 0))}
                        placeholder="0"
                        className="text-xs p-1.5 mt-0.5 bg-white outline-hidden border border-slate-200 rounded-md text-slate-800 font-mono font-bold w-32 focus:border-emerald-600 focus:ring-1 focus:ring-emerald-500 transition-all"
                      />
                    </div>
                  </div>
                </div>

              </div>

              {/* Profit Real-time Preview Area (LEGENDARY UX) */}
              <div className="bg-slate-900 text-white p-5 rounded-2xl space-y-4 shadow-sm" id="profit-preview">
                <div className="flex justify-between items-center pb-2 border-b border-slate-800 text-xs">
                  <span className="text-slate-400 uppercase tracking-wider font-semibold">สรุปออเดอร์</span>
                </div>

                <div className="grid grid-cols-3 gap-4 pt-1">
                  <div>
                    <p className="text-[10px] text-slate-400">ยอดสุทธิ</p>
                    <h3 className="text-base md:text-xl font-bold font-mono text-white">
                      ฿{totalSale_สด.toLocaleString()}
                    </h3>
                  </div>
                  <div>
                    <p className="text-[10px] text-slate-400">ต้นทุนรวม</p>
                    <h3 className="text-base md:text-xl font-bold font-mono text-slate-300">
                      ฿{totalCost_สด.toLocaleString('th-TH', { maximumFractionDigits: 2 })}
                    </h3>
                  </div>
                  <div className="text-right">
                    <p className="text-[10px] text-emerald-400 font-bold">ประมาณการกำไรสุทธิ</p>
                    <h3 className={`text-lg md:text-2xl font-extrabold font-mono ${totalProfit_สด >= 0 ? 'text-emerald-400' : 'text-rose-400'}`}>
                      ฿{totalProfit_สด.toLocaleString('th-TH', { maximumFractionDigits: 2 })}
                    </h3>
                  </div>
                </div>

                {saveError && <p role="alert" className="rounded-lg bg-rose-50 p-3 text-sm text-rose-900">{saveError}</p>}
                <div className="flex flex-wrap justify-end gap-2 pt-3">
                  <button
                    type="button"
                    onClick={closeOrderForm}
                    className="px-4 py-2 text-xs font-semibold text-slate-400 hover:text-white"
                  >
                    ยกเลิกกลับ
                  </button>
                  <button
                    type="submit"
                    disabled={savingOrder || loadingProducts}
                    className="min-h-11 px-4 bg-emerald-700 hover:bg-emerald-800 text-white font-semibold text-sm rounded-lg flex items-center gap-1 disabled:bg-slate-700 disabled:text-slate-100 cursor-pointer transition-colors"
                  >
                    <Check className="w-4 h-4" /> {savingOrder ? 'กำลังบันทึก...' : editingOrderId ? 'บันทึกการแก้ไขออเดอร์' : 'บันทึกออเดอร์'}
                  </button>
                </div>
              </div>
            </div>
          </fieldset>
        </form>
      ) : needsCatalogSetup ? (
        <div className="bg-white border border-slate-100 rounded-2xl p-8 md:p-10 text-center space-y-4 animate-fade-in">
          <ShoppingBag className="w-10 h-10 text-slate-300 mx-auto" />
          <div>
            <h3 className="font-extrabold text-slate-800 text-sm">ยังไม่มีสินค้าให้เปิดบิลขาย</h3>
            <p className="text-xs text-slate-500 mt-1">
              ตั้งค่าแบรนด์ รุ่น และสี/SKU ในหน้าสินค้าก่อน ระบบจึงจะนำสินค้าเข้าบิลได้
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
      ) : needsStockSetup ? (
        <div className="bg-white border border-slate-100 rounded-2xl p-8 md:p-10 text-center space-y-4 animate-fade-in">
          <Truck className="w-10 h-10 text-slate-300 mx-auto" />
          <div>
            <h3 className="font-extrabold text-slate-800 text-sm">ยังไม่มีสต็อกพร้อมขาย</h3>
            <p className="text-xs text-slate-500 mt-1">
              รับสินค้าเข้าคลังก่อนเปิดบิลขาย เพื่อให้ระบบตัดสต็อกและคำนวณกำไรจาก WAC ได้ถูกต้อง
            </p>
          </div>
          <button
            type="button"
            onClick={() => onNavigate('purchase')}
            className="inline-flex items-center gap-1.5 bg-emerald-700 hover:bg-emerald-800 text-white text-xs font-bold py-2.5 px-4 rounded-xl cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            รับสินค้าเข้าคลัง
          </button>
        </div>
      ) : (
        // ================== STATE: ORDERS HISTORY VIEW ==================
        <div className="space-y-4 animate-fade-in" id="orders-list-view">
          {/* Filters Bar */}
          <div className="bg-white p-4 rounded-2xl border border-slate-100 shadow-xs flex flex-col md:flex-row gap-4 justify-between items-stretch md:items-center">
            {/* Left side Search */}
            <div className="flex items-center gap-2 bg-slate-50 border border-slate-200 px-3 py-1 rounded-xl flex-1 max-w-sm text-xs focus-within:border-emerald-700 focus-within:bg-white transition-colors">
              <Search className="w-4 h-4 text-slate-400 shrink-0" />
              <input
                type="text"
                aria-label="ค้นหาออเดอร์"
                placeholder="ค้นหาเลขบิล ลูกค้า หรือรุ่น"
                value={searchDraft}
                onChange={(e) => setSearchDraft(e.target.value)}
                className="min-h-9 bg-transparent outline-hidden w-full text-slate-700 text-xs"
              />
              {searchDraft && (
                <button
                  type="button"
                  onClick={() => {
                    setSearchDraft('');
                    setOrderFilters({ status: orderFilters.status, search: '' });
                  }}
                  aria-label="ล้างคำค้นหา"
                  className="grid size-8 shrink-0 place-items-center rounded-lg text-slate-400 hover:bg-slate-200/70 hover:text-slate-700"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              )}
            </div>

            {/* Right side status toggles */}
            <div className="flex flex-wrap gap-1 text-sm self-start" id="status-filter-group">
              {[
                { id: 'all', label: 'ทั้งหมด' },
                { id: 'pending', label: 'รอยืนยัน' },
                { id: 'confirmed', label: 'รอส่ง' },
                { id: 'shipped', label: 'ส่งแล้ว' },
                { id: 'delivered', label: 'สำเร็จ' }
	              ].map(f => (
	                <button
	                  key={f.id}
                    type="button"
                    aria-pressed={orderFilters.status === f.id}
	                  onClick={() => setOrderFilters({ status: f.id as OrderPageFilters['status'], search: searchDraft.trim() })}
	                  className={`min-h-11 px-3 rounded-lg border border-slate-200 font-semibold transition-colors cursor-pointer ${
	                    orderFilters.status === f.id
	                      ? 'bg-emerald-50 text-emerald-800 border-emerald-200'
	                      : 'text-slate-500 hover:text-slate-700'
                  }`}
                >
                  {f.label}
                </button>
              ))}
            </div>
          </div>

          {/* Orders timeline Cards */}
	          <div className="space-y-3" id="orders-grid">
              {loadingOrders && visibleOrders.length === 0 ? (
                <p role="status" className="rounded-xl border border-slate-200 bg-white p-5 text-sm text-slate-600">กำลังค้นหาออเดอร์…</p>
              ) : ordersError && visibleOrders.length === 0 ? null : visibleOrders.length > 0 ? (
	              visibleOrders.map(order => {
	                const finance = orderFinanceById.get(order.id);
                const orderSubTotal = finance?.subtotal ?? 0;
	                const orderNetAmount = finance?.revenue ?? 0;
	                const totalBatchProfit = finance?.profit ?? 0;
	                const delivery = deliveryByOrderId.get(order.id);
	                const isEditingDelivery = editingDeliveryOrderId === order.id;

                return (
                  <div
                    key={order.id}
                    className="flex flex-col justify-between gap-4 rounded-xl border border-slate-200 bg-white p-4 md:flex-row sm:p-5"
                  >
                    {/* Left Meta details */}
                    <div className="space-y-2.5 max-w-md text-xs">
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="font-mono font-bold text-slate-500 text-sm">
                          {order.id.replace('ord-', '#')}
                        </span>
                        <span className={`text-[10px] px-2.5 py-0.5 rounded-full font-bold ${statusClassMap[order.status]}`}>
                          {statusTextMap[order.status]}
                        </span>
                        <span className="text-[10px] bg-slate-100 border border-slate-200 text-slate-600 px-2 py-0.5 rounded font-mono font-medium">
                          ผ่าน {channelTextMap[order.channel]}
                        </span>
                        <span className="text-[10px] bg-slate-100 text-slate-600 px-2 border border-slate-200 py-0.5 rounded font-medium">
                          {order.delivery_type === 'shipping' ? 'ส่งพัสดุ' : 'นัดรับหน้าร้าน'}
                        </span>
                      </div>

                      {/* Date Info */}
                      <div>
                        <div className="text-[11px] text-slate-500 font-medium">
                          วันสั่งซื้อ: {order.date}
                        </div>
                      </div>

                      <div className="flex flex-wrap gap-2">
                        <button
                          onClick={() => handleStartEditOrder(order)}
                          type="button"
                          className="flex min-h-11 items-center gap-1.5 rounded-lg px-2.5 text-sm font-semibold text-slate-700 hover:bg-slate-100"
                          title="แก้ไขออเดอร์ (ปรับสต็อกให้อัตโนมัติ)"
                        >
                          <Edit3 className="size-4" aria-hidden="true" /> แก้ไขออเดอร์
                        </button>
                        <button
                          onClick={async () => {
                            const ok = await confirm({
                              title: `ลบออเดอร์ #${order.id.replace('ord-', '').slice(0, 8)}`,
                              message: `ต้องการลบออเดอร์นี้และคืนสต็อก ${order.items.length} ชิ้นกลับเข้าคลังหรือไม่?`,
                              confirmLabel: 'ลบออเดอร์และคืนสต็อก',
                              tone: 'danger'
                            });
                            if (!ok) return;
                            deleteOrder(order.id)
                              .then(() => alert('ลบออเดอร์และคืนสต็อกเรียบร้อยแล้ว'))
                              .catch((err: any) => alert(`ลบออเดอร์ไม่สำเร็จ: ${err.message || err}`));
                          }}
                          type="button"
                          className="flex min-h-11 items-center gap-1.5 rounded-lg px-2.5 text-sm font-semibold text-rose-700 hover:bg-rose-50"
                          title="ลบออเดอร์และคืนสต็อกของ"
                        >
                          <Trash2 className="size-4" aria-hidden="true" /> ลบ
                        </button>

                      </div>

                      {/* Line Items display */}
                      <div className="text-[11px] text-slate-500 font-medium flex items-center gap-1.5">
                        <Users className="w-3.5 h-3.5 text-slate-400" />
                        {order.customer_name_snapshot || 'ลูกค้าทั่วไป'}
                      </div>
                      <div className="bg-slate-50 p-3 rounded-xl border border-slate-100 text-xs space-y-1.5">
                        <strong className="text-slate-500 block mb-1 text-[11px]">รายการสินค้า ({order.items.length} ชิ้น):</strong>
                        {(() => {
                          const groupedLines: {
                            key: string;
                            sample: typeof order.items[number];
                            qty: number;
                            totalFinalPrice: number;
                            totalWac: number;
                          }[] = [];
                          const lineIndex = new Map<string, number>();
                          order.items.forEach(oi => {
                            const key = `${oi.variant_id}|${oi.final_price}|${oi.model_name_snapshot}|${oi.variant_color_snapshot}`;
                            const existingIdx = lineIndex.get(key);
                            if (existingIdx !== undefined) {
                              groupedLines[existingIdx].qty += 1;
                              groupedLines[existingIdx].totalFinalPrice += Number(oi.final_price || 0);
                              groupedLines[existingIdx].totalWac += Number(oi.wac_at_sale || 0);
                            } else {
                              lineIndex.set(key, groupedLines.length);
                              groupedLines.push({
                                key,
                                sample: oi,
                                qty: 1,
                                totalFinalPrice: Number(oi.final_price || 0),
                                totalWac: Number(oi.wac_at_sale || 0)
                              });
                            }
                          });

                          return groupedLines.map(({ key, sample: oi, qty, totalFinalPrice, totalWac }) => {
                            const variant = variantById.get(oi.variant_id);
                            const model = variant ? modelById.get(variant.model_id) : null;
                            const brand = model ? brandById.get(model.brand_id) : null;
                            const displayModelName = model?.name || oi.model_name_snapshot || 'สินค้าเดิม';
                            const displayVariantColor = variant?.color || oi.variant_color_snapshot || '-';
                            const displayBrandName = brand?.name || oi.brand_name_snapshot || 'สินค้า';
                            const itemImage = variant?.image || model?.image || '';
                            return (
                              <div key={key} className="flex items-center justify-between gap-3 text-slate-700 border-b border-slate-100 last:border-b-0 py-1.5 first:pt-0 last:pb-0">
                                <div className="flex items-center gap-2 min-w-0">
                                  {itemImage ? (
                                    <img
                                      src={itemImage}
                                      className="w-8 h-8 rounded-lg object-cover border border-slate-200 shrink-0 cursor-zoom-in active:scale-95 transition-transform"
                                      referrerPolicy="no-referrer"
                                      title="คลิกเพื่อขยายดูรูปภาพ"
                                      onClick={() => {
                                        setPreviewImage(itemImage);
                                        setPreviewTitle(`${displayBrandName} ${displayModelName}`);
                                      }}
                                    />
                                  ) : (
                                    <div className="w-8 h-8 rounded-lg bg-slate-100 border border-slate-200 flex items-center justify-center shrink-0">
                                      <ImageIcon className="w-4 h-4 text-slate-300" />
                                    </div>
                                  )}
                                  <div className="min-w-0">
                                    <div className="truncate font-medium">
                                      {displayModelName} <span className="text-slate-500">({displayVariantColor})</span>
                                      {qty > 1 && (
                                        <span className="ml-1.5 inline-block rounded bg-emerald-100 px-1.5 py-0.5 font-mono text-[11px] font-bold text-emerald-800">
                                          ×{qty}
                                        </span>
                                      )}
                                    </div>
                                  </div>
                                </div>
                                <span className="font-mono text-right shrink-0 tabular-nums">
                                  ฿{totalFinalPrice.toLocaleString()}
                                  <span className="text-slate-400 block text-[10px]">
                                    (ทุน WAC: ฿{Math.round(totalWac).toLocaleString()})
                                  </span>
                                </span>
                              </div>
                            );
                          });
                        })()}
                        {order.discount > 0 && (
                          <div className="text-rose-500 font-semibold text-right pt-1 border-t border-dashed border-slate-200">
                            ส่วนลดบิลเพิ่มเติม: -฿{order.discount.toLocaleString()}
                          </div>
                        )}
                        {order.delivery_type === 'shipping' && ((order.shipping_fee || 0) > 0 || (order.shipping_cost || 0) > 0) && (
                          <div className="text-slate-500 text-right pt-1 border-t border-dashed border-slate-200 space-y-0.5 font-mono text-[10px]">
                            {order.shipping_fee !== undefined && order.shipping_fee > 0 && (
                              <div className="text-emerald-700">ค่าส่งเก็บจากลูกค้า: +฿{order.shipping_fee.toLocaleString()}</div>
                            )}
                            {order.shipping_cost !== undefined && order.shipping_cost > 0 && (
                              <div className="text-rose-600">ต้นทุนค่าจัดส่งจริง: -฿{order.shipping_cost.toLocaleString()}</div>
                            )}
                          </div>
                        )}
                      </div>

                      <div className="bg-white border border-slate-100 rounded-xl p-3 text-[11px] space-y-2">
                        <div className="flex items-center justify-between gap-2">
                          <span className="font-bold text-slate-600 flex items-center gap-1">
                            <Truck className="w-3.5 h-3.5 text-emerald-700" />
                            {order.delivery_type === 'shipping' ? 'ข้อมูลจัดส่ง' : 'ข้อมูลนัดรับ'}
                          </span>
                          {!isEditingDelivery && (
                            <button
                              type="button"
                              onClick={() => startEditDelivery(order.id)}
                              className="min-h-11 px-2 text-sm font-semibold text-emerald-700 hover:text-emerald-900"
                            >
                              แก้ไข
                            </button>
                          )}
                        </div>

                        {isEditingDelivery ? (
                          <div className="space-y-2">
                            {order.delivery_type === 'shipping' ? (
                              <input
                                type="text"
                                value={trackingNo}
                                onChange={(event) => setTrackingNo(event.target.value)}
                                placeholder="เลขพัสดุ"
                                className="w-full text-xs p-2 bg-slate-50 border border-slate-200 rounded-lg outline-hidden"
                              />
                            ) : (
                              <div>
                                <label htmlFor="order-pickup-date" className="block text-sm font-semibold text-slate-600 mb-1.5">วันเวลานัดรับ</label>
                                <div className="erp-date-field">
                                  <input
                                    id="order-pickup-date"
                                    type="datetime-local"
                                    value={pickupDate}
                                    onChange={(event) => setPickupDate(event.target.value)}
                                    className="text-xs p-2.5 bg-slate-50 border border-slate-200 rounded-lg outline-hidden"
                                  />
                                </div>
                              </div>
                            )}
                            <select
                              value={deliveryStatus}
                              onChange={(event) => setDeliveryStatus(event.target.value as DeliveryStatus)}
                              className="w-full text-xs p-2 bg-slate-50 border border-slate-200 rounded-lg outline-hidden"
                            >
                              <option value="pending">รอดำเนินการ</option>
                              <option value="dispatched">ส่งแล้ว / นัดแล้ว</option>
                              <option value="delivered">สำเร็จ</option>
                            </select>
                            <div className="flex justify-end gap-2">
                              <button
                                type="button"
                                onClick={() => setEditingDeliveryOrderId(null)}
                                className="px-3 py-1.5 rounded-lg bg-slate-100 text-slate-600 font-semibold"
                              >
                                ยกเลิก
                              </button>
                              <button
                                type="button"
                                disabled={savingDelivery}
                                onClick={() => handleSaveDeliveryInfo(order.id)}
                                className="px-3 py-1.5 rounded-lg bg-emerald-700 text-white font-bold disabled:bg-slate-300"
                              >
                                {savingDelivery ? 'กำลังบันทึก...' : 'บันทึก'}
                              </button>
                            </div>
                          </div>
                        ) : (
                          <div className="text-slate-500 space-y-1">
                            {order.delivery_type === 'shipping' ? (
                              <div>เลขพัสดุ: <strong className="text-slate-700">{delivery?.tracking || '-'}</strong></div>
                            ) : (
                              <div>เวลานัดรับ: <strong className="text-slate-700">{delivery?.pickup_datetime || '-'}</strong></div>
                            )}
                            <div>
                              สถานะจัดส่ง: <strong className="text-slate-700">
                                {delivery?.status === 'delivered' ? 'สำเร็จ' : delivery?.status === 'dispatched' ? 'ส่งแล้ว / นัดแล้ว' : 'รอดำเนินการ'}
                              </strong>
                            </div>
                          </div>
                        )}
                      </div>
                    </div>

                    {/* Right Price details and fast action togglers */}
                    <div className="flex flex-row md:flex-col justify-between items-end gap-3 text-right">
                      {/* Pricing total */}
                      <div className="space-y-1">
                        <p className="text-[10px] text-slate-400 uppercase">ยอดบิลรวมสุทธิ</p>
                        <h4 className="text-base md:text-xl font-bold font-mono text-slate-800">
                          ฿{orderNetAmount.toLocaleString()}
                        </h4>
                        <span className="text-[9px] font-mono text-slate-400 block">
                          หักลดแล้ว {order.discount > 0 ? `(มีลดเพิ่ม ฿${order.discount})` : ''}
                          {order.shipping_fee !== undefined && order.shipping_fee > 0 ? ` (+ ค่าส่ง ฿${order.shipping_fee})` : ''}
                        </span>
                        <div className="text-[10px] mt-1 font-semibold flex items-center gap-1 justify-end">
                          <span className="text-slate-400">กำไรสุทธิออเดอร์:</span>
                          <span className={`font-mono text-xs ${totalBatchProfit >= 0 ? 'text-emerald-500' : 'text-rose-500'}`}>
                            ฿{totalBatchProfit.toLocaleString('th-TH', { maximumFractionDigits: 1 })}
                          </span>
                        </div>
                      </div>

                      {/* Fast status trigger updater */}
                      <div className="flex justify-end gap-2 self-end flex-wrap max-w-xs mt-2" id="quick-order-actions">
                        {order.status === 'pending' && (
                          <button
                            type="button"
                            disabled={updatingStatusOrderId === order.id}
                            onClick={() => handleQuickStatusChange(order.id, 'confirmed')}
                            className="min-h-10 text-xs bg-slate-900 text-white font-semibold py-2 px-3.5 rounded-xl hover:bg-slate-800 disabled:bg-slate-400 cursor-pointer transition-colors"
                          >
                            {updatingStatusOrderId === order.id ? 'กำลังอัปเดต...' : 'ยืนยันการโอนเงินแล้ว'}
                          </button>
                        )}
                        {order.status === 'confirmed' && (
                          <>
                            <button
                              type="button"
                              onClick={() => startEditDelivery(order.id, 'dispatched')}
                              className="min-h-10 text-xs bg-emerald-700 text-white font-semibold py-2 px-3.5 rounded-xl hover:bg-emerald-800 cursor-pointer flex items-center gap-1.5 transition-colors"
                            >
                              <Truck className="w-3.5 h-3.5" />
                              {order.delivery_type === 'shipping' ? 'ใส่เลขพัสดุ & ส่งแล้ว' : 'นัดรับ & ส่งแล้ว'}
                            </button>
                            <button
                              type="button"
                              disabled={updatingStatusOrderId === order.id}
                              onClick={() => handleQuickStatusChange(order.id, 'shipped')}
                              className="min-h-10 text-xs bg-slate-100 text-slate-700 border border-slate-200 font-semibold py-2 px-3 rounded-xl hover:bg-slate-200 disabled:opacity-50 cursor-pointer transition-colors"
                            >
                              {updatingStatusOrderId === order.id ? 'กำลังอัปเดต...' : 'ส่งแล้วเลย'}
                            </button>
                          </>
                        )}
                        {order.status === 'shipped' && (
                          <button
                            type="button"
                            disabled={updatingStatusOrderId === order.id}
                            onClick={() => handleQuickStatusChange(order.id, 'delivered')}
                            className="min-h-10 text-xs bg-emerald-700 text-white font-semibold py-2 px-3.5 rounded-xl hover:bg-emerald-800 disabled:bg-slate-400 cursor-pointer transition-colors"
                          >
                            {updatingStatusOrderId === order.id ? 'กำลังอัปเดต...' : 'ยืนยัน: ของส่งถึงมือแล้ว'}
                          </button>
                        )}
                        {order.status === 'delivered' && (
                          <span className="text-xs text-emerald-700 font-bold bg-emerald-50 border border-emerald-200 px-3 py-1.5 rounded-xl flex items-center gap-1">
                            <Check className="w-3.5 h-3.5" /> ส่งสำเร็จแล้ว
                          </span>
                        )}
                      </div>
                    </div>
                  </div>
                );
              })
            ) : (
              <div className="bg-white p-8 md:p-12 text-center border border-slate-200 rounded-2xl space-y-3">
                <ShoppingBag className="w-9 h-9 text-slate-300 mx-auto" />
                {setupProgress.hasSalesActivity || hasActiveOrderFilter ? (
                  <div>
                    <h3 className="text-sm font-extrabold text-slate-800">ไม่พบออเดอร์ตามตัวกรอง</h3>
                    <p className="text-xs text-slate-500 mt-1">ลองเปลี่ยนสถานะหรือคำค้นหาเพื่อดูบิลอื่น</p>
                  </div>
                ) : (
                  <>
                    <div>
                      <h3 className="text-sm font-extrabold text-slate-800">ยังไม่มีออเดอร์แรก</h3>
                      <p className="text-xs text-slate-500 mt-1">เปิดบิลขายจากสต็อกพร้อมขาย แล้วระบบจะตัดคลังและบันทึกกำไรให้</p>
                    </div>
                    <button
                      type="button"
                      onClick={() => void handleStartAdding()}
                      className="inline-flex items-center gap-1.5 bg-emerald-700 hover:bg-emerald-800 text-white text-xs font-bold py-2.5 px-4 rounded-xl cursor-pointer"
                    >
                      <Plus className="w-4 h-4" />
                      เปิดบิลขายแรก
                    </button>
                  </>
                )}
	              </div>
	            )}
	          </div>

	          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 text-xs text-slate-500 bg-white border border-slate-100 rounded-2xl p-4">
	            <span>
	              แสดง {visibleOrders.length.toLocaleString('th-TH')} จาก {ordersTotalCount.toLocaleString('th-TH')} บิล
	            </span>
	            {ordersHasMore && (
	              <button
	                type="button"
	                onClick={() => loadMoreOrders()}
	                disabled={loadingOrders}
	                className="self-start sm:self-auto px-4 py-2 rounded-xl bg-slate-900 text-white font-bold disabled:bg-slate-300"
	              >
	                {loadingOrders ? 'กำลังโหลด...' : 'โหลดออเดอร์เพิ่มเติม'}
	              </button>
	            )}
	          </div>
	        </div>
	      )}

      {/* Quick Customer modal removed */}

      {/* --- IMAGE LIGHTBOX MODAL --- */}
      <ImageLightbox
        src={previewImage}
        title={previewTitle}
        onClose={() => setPreviewImage(null)}
      />

      {confirmDialog}
    </div>
  );
};
