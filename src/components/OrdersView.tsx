/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useEffect, useRef, useState } from 'react';
import { getLocalDate, getOrderCogs, getOrderProfit, getOrderRevenue, getOrderSubtotal } from '../lib/finance';
import { ProductPicker, getProductOptions, type ProductOption } from './ProductPicker';
import { BottomSheet } from './BottomSheet';
import {
  AppData,
  Customer,
  Order,
  OrderChannel,
  OrderStatus,
  Delivery,
  DeliveryType,
  OrderPageFilters
} from '../types';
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
  X,
  ChevronRight,
  Package,
  Calendar,
  EyeOff,
  Copy,
  Minus
} from 'lucide-react';

const MASKED_AMOUNT = '฿ •••••';

const ORDER_PROGRESS_STEPS: { status: OrderStatus; label: string }[] = [
  { status: 'pending', label: 'รอยืนยัน' },
  { status: 'confirmed', label: 'รอส่ง' },
  { status: 'shipped', label: 'ส่งแล้ว' },
  { status: 'delivered', label: 'สำเร็จ' }
];

const getProfitMarginPct = (profit: number, revenue: number): number =>
  revenue > 0 && Number.isFinite(profit) && Number.isFinite(revenue)
    ? Math.round((profit / revenue) * 100)
    : 0;

async function copyTextToClipboard(text: string): Promise<boolean> {
  if (typeof navigator !== 'undefined' && navigator.clipboard?.writeText) {
    try {
      await navigator.clipboard.writeText(text);
      return true;
    } catch {
      // Fallback below
    }
  }
  if (typeof document !== 'undefined') {
    try {
      const textarea = document.createElement('textarea');
      textarea.value = text;
      textarea.setAttribute('readonly', '');
      textarea.style.position = 'fixed';
      textarea.style.opacity = '0';
      document.body.appendChild(textarea);
      textarea.select();
      const copied = document.execCommand('copy');
      document.body.removeChild(textarea);
      return copied;
    } catch {
      return false;
    }
  }
  return false;
}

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
  const triggerRef = useRef<HTMLButtonElement>(null);
  const searchRef = useRef<HTMLInputElement>(null);
  const [isOpen, setIsOpen] = useState(false);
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

  useEffect(() => {
    if (!isOpen) return;
    const timer = window.setTimeout(() => {
      searchRef.current?.focus();
    }, 60);
    return () => window.clearTimeout(timer);
  }, [isOpen]);

  const open = () => {
    setQuery('');
    setEditingCustomerId(null);
    setIsOpen(true);
  };

  const close = () => {
    setIsOpen(false);
    setEditingCustomerId(null);
    window.setTimeout(() => triggerRef.current?.focus(), 0);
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
      alert('อัปเดตข้อมูลลูกค้าแล้ว');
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
        aria-expanded={isOpen}
        className="flex min-h-11 min-w-0 flex-1 items-center gap-2 rounded-xl border border-bark/15 bg-cream px-3 py-2 text-left text-sm font-medium text-ink transition-colors duration-150 ease-out hover:border-copper hover:bg-paper"
      >
        <Search className="size-4 shrink-0 text-muted" aria-hidden="true" />
        <span className="truncate">
          {selected ? `${selected.name}${selected.phone ? ` (${selected.phone})` : ''}` : 'ลูกค้าทั่วไป / ไม่ระบุชื่อ'}
        </span>
      </button>

      <BottomSheet
        open={isOpen}
        onClose={close}
        title="เลือกลูกค้า"
        subtitle={`รายชื่อลูกค้าทั้งหมด ${customers.length.toLocaleString('th-TH')} ราย`}
        maxWidthClass="max-w-lg"
        headerExtra={
          <div className="relative">
            <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted" aria-hidden="true" />
            <input
              ref={searchRef}
              type="search"
              inputMode="search"
              aria-label="ค้นหาชื่อ เบอร์โทร หรือ Facebook ลูกค้า"
              placeholder="ค้นหาชื่อ เบอร์โทร หรือ Facebook"
              value={query}
              onChange={e => setQuery(e.target.value)}
              onKeyDown={e => { if (e.key === 'Enter') e.preventDefault(); }}
              className="min-h-11 w-full rounded-xl border border-bark/15 bg-cream pl-9 pr-3 text-sm text-ink placeholder:text-muted outline-hidden focus:border-copper focus:bg-paper"
            />
          </div>
        }
      >
        <ul className="divide-y divide-bark/10 overscroll-contain rounded-2xl border border-bark/10 bg-paper">
            <li>
              <button
                type="button"
                aria-pressed={value === 'general'}
                onClick={() => { onChange('general'); close(); }}
                className="flex min-h-12 w-full items-center gap-2.5 rounded-t-2xl px-3.5 py-2.5 text-left text-sm transition-colors hover:bg-cream aria-pressed:bg-panel"
              >
                {value === 'general' && <Check className="size-4 shrink-0 text-copper" aria-hidden="true" />}
                <span className="font-semibold text-ink">ลูกค้าทั่วไป / ไม่ระบุชื่อ</span>
              </button>
            </li>
            {matches.length === 0 ? (
              <li className="px-4 py-6 text-center text-sm text-muted" role="status">ไม่พบลูกค้าที่ค้นหา</li>
            ) : matches.map(c => (
              <li key={c.id} className="p-1.5">
                {editingCustomerId === c.id ? (
                  <div className="space-y-2.5 rounded-xl border border-copper/30 bg-panel/70 p-3">
                    <input
                      type="text"
                      value={editDraft.name}
                      onChange={e => setEditDraft(prev => ({ ...prev, name: e.target.value }))}
                      placeholder="ชื่อลูกค้า"
                      className="min-h-11 w-full rounded-xl border border-bark/15 bg-paper px-3 text-sm text-ink outline-hidden focus:border-copper"
                    />
                    <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                      <input
                        type="text"
                        value={editDraft.phone}
                        onChange={e => setEditDraft(prev => ({ ...prev, phone: e.target.value }))}
                        placeholder="เบอร์โทร"
                        className="min-h-11 w-full rounded-xl border border-bark/15 bg-paper px-3 text-sm text-ink outline-hidden focus:border-copper"
                      />
                      <input
                        type="text"
                        value={editDraft.facebook}
                        onChange={e => setEditDraft(prev => ({ ...prev, facebook: e.target.value }))}
                        placeholder="Facebook / ช่องทาง"
                        className="min-h-11 w-full rounded-xl border border-bark/15 bg-paper px-3 text-sm text-ink outline-hidden focus:border-copper"
                      />
                    </div>
                    <input
                      type="text"
                      value={editDraft.note}
                      onChange={e => setEditDraft(prev => ({ ...prev, note: e.target.value }))}
                      placeholder="หมายเหตุ"
                      className="min-h-11 w-full rounded-xl border border-bark/15 bg-paper px-3 text-sm text-ink outline-hidden focus:border-copper"
                    />
                    <div className="flex justify-end gap-2 pt-1">
                      <button
                        type="button"
                        onClick={() => setEditingCustomerId(null)}
                        className="min-h-11 rounded-xl border border-bark/15 bg-paper px-3.5 text-xs font-semibold text-muted hover:bg-cream hover:text-ink"
                      >
                        ยกเลิก
                      </button>
                      <button
                        type="button"
                        disabled={savingEdit}
                        onClick={() => void saveEdit(c.id)}
                        className="min-h-11 min-w-24 rounded-xl bg-copper px-4 text-xs font-bold text-white transition-colors duration-150 ease-out hover:bg-bark2 disabled:cursor-not-allowed disabled:opacity-50"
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
                      onClick={() => { onChange(c.id); close(); }}
                      className="flex min-h-12 min-w-0 flex-1 items-center justify-between gap-2 rounded-xl px-3 py-2 text-left text-sm transition-colors hover:bg-cream aria-pressed:bg-panel"
                    >
                      <span className="flex min-w-0 items-center gap-2">
                        {value === c.id && <Check className="size-4 shrink-0 text-copper" aria-hidden="true" />}
                        <span className="truncate font-semibold text-ink">{c.name}</span>
                      </span>
                      {(c.phone || c.facebook) && (
                        <span className="max-w-36 shrink-0 truncate text-xs text-muted tabular-nums">
                          {c.phone || c.facebook}
                        </span>
                      )}
                    </button>
                    <button
                      type="button"
                      onClick={() => startEdit(c)}
                      aria-label={`แก้ไขข้อมูล ${c.name}`}
                      title="แก้ไขข้อมูลลูกค้า"
                      className="grid size-11 shrink-0 place-items-center rounded-xl text-muted transition-colors hover:bg-panel hover:text-copper"
                    >
                      <Edit3 className="size-4" aria-hidden="true" />
                    </button>
                  </div>
                )}
              </li>
            ))}
          </ul>
      </BottomSheet>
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
  hideFinancials?: boolean;
}

interface NewOrderItem {
  variant_id: string;
  qty: number;
  sale_price: number;
  discount: number;
}

interface GroupedOrderLine {
  key: string;
  sample: Order['items'][number];
  qty: number;
  totalFinalPrice: number;
  totalWac: number;
  displayBrandName: string;
  displayModelName: string;
  displayVariantColor: string;
  itemImage: string;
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
  onDirtyChange,
  hideFinancials = false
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
      cogs: getOrderCogs(order),
      profit: getOrderProfit(order)
    }])),
    [data.orders]
  );

  const productOptions = React.useMemo(
    () => getProductOptions(data),
    [data.brands, data.models, data.variants, data.stockSummary]
  );

  const groupOrderItems = React.useCallback((order: Order): GroupedOrderLine[] => {
    const groupedLines: GroupedOrderLine[] = [];
    const lineIndex = new Map<string, number>();

    order.items.forEach(oi => {
      const key = `${oi.variant_id}|${oi.final_price}|${oi.model_name_snapshot}|${oi.variant_color_snapshot}`;
      const existingIdx = lineIndex.get(key);
      if (existingIdx !== undefined) {
        groupedLines[existingIdx].qty += 1;
        groupedLines[existingIdx].totalFinalPrice += Number(oi.final_price || 0);
        groupedLines[existingIdx].totalWac += Number(oi.wac_at_sale || 0);
      } else {
        const variant = variantById.get(oi.variant_id);
        const model = variant ? modelById.get(variant.model_id) : null;
        const brand = model ? brandById.get(model.brand_id) : null;
        lineIndex.set(key, groupedLines.length);
        groupedLines.push({
          key,
          sample: oi,
          qty: 1,
          totalFinalPrice: Number(oi.final_price || 0),
          totalWac: Number(oi.wac_at_sale || 0),
          displayBrandName: brand?.name || oi.brand_name_snapshot || 'สินค้า',
          displayModelName: model?.name || oi.model_name_snapshot || 'สินค้าเดิม',
          displayVariantColor: variant?.color || oi.variant_color_snapshot || '-',
          itemImage: variant?.image || model?.image || ''
        });
      }
    });

    return groupedLines;
  }, [brandById, modelById, variantById]);

  const [isAdding, setIsAdding] = useState(false);
  const [openingForm, setOpeningForm] = useState(false);
  const [pendingOpenAfterProducts, setPendingOpenAfterProducts] = useState(false);
  const [searchDraft, setSearchDraft] = useState(orderFilters.search);

  // --- ORDER DETAIL BOTTOM SHEET STATE ---
  const [selectedOrderId, setSelectedOrderId] = useState<string | null>(null);
  const [editingDeliveryOrderId, setEditingDeliveryOrderId] = useState<string | null>(null);
  const [trackingNo, setTrackingNo] = useState('');
  const [pickupDate, setPickupDate] = useState('');
  const deliverySectionRef = useRef<HTMLDivElement>(null);

  // --- IMAGE LIGHTBOX STATE ---
  const [previewImage, setPreviewImage] = useState<string | null>(null);
  const [previewTitle, setPreviewTitle] = useState<string>('');

  const selectedOrder = React.useMemo(
    () => (selectedOrderId ? data.orders.find(o => o.id === selectedOrderId) ?? null : null),
    [data.orders, selectedOrderId]
  );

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
  const [submittedWithError, setSubmittedWithError] = useState(false);
  const savingOrderRef = React.useRef(false);
  const itemRowRefs = useRef<(HTMLDivElement | null)[]>([]);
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
  const [expandedDiscountRows, setExpandedDiscountRows] = useState<Set<number>>(() => new Set());

  const numberInputValue = (value: number) => (!Number.isFinite(value) || value === 0 ? '' : value);

  const startEditDelivery = (orderId: string) => {
    const delivery = deliveryByOrderId.get(orderId);
    setEditingDeliveryOrderId(orderId);
    setTrackingNo(delivery?.tracking || '');
    setPickupDate(delivery?.pickup_datetime || '');
  };

  const openOrderDetail = (orderId: string) => {
    setSelectedOrderId(orderId);
    setEditingDeliveryOrderId(null);
  };

  const openOrderDetailForDispatch = (orderId: string) => {
    setSelectedOrderId(orderId);
    startEditDelivery(orderId);
    window.setTimeout(() => {
      deliverySectionRef.current?.scrollIntoView({ behavior: 'smooth', block: 'center' });
    }, 120);
  };

  const closeOrderDetail = () => {
    setSelectedOrderId(null);
    setEditingDeliveryOrderId(null);
  };

  const handleSaveDeliveryInfo = async (orderId: string, markDispatched = false) => {
    if (savingDelivery) return;
    setSavingDelivery(true);
    try {
      await updateDelivery(orderId, {
        tracking: trackingNo.trim(),
        pickup_datetime: pickupDate,
        ...(markDispatched ? { status: 'dispatched' as const } : {})
      });
      setEditingDeliveryOrderId(null);
      alert(markDispatched ? 'บันทึกข้อมูลจัดส่งและเปลี่ยนสถานะเป็นส่งแล้ว' : 'บันทึกข้อมูลจัดส่งแล้ว');
    } catch (err: any) {
      alert(`บันทึกข้อมูลจัดส่งไม่สำเร็จ: ${err.message || err}`);
    } finally {
      setSavingDelivery(false);
    }
  };

  const STATUS_LABELS: Record<OrderStatus, string> = {
    pending: 'รอยืนยัน',
    confirmed: 'รอส่ง',
    shipped: 'ส่งแล้ว',
    delivered: 'ส่งสำเร็จ'
  };

  const handleQuickStatusChange = async (orderId: string, nextStatus: OrderStatus) => {
    if (updatingStatusOrderId) return;
    const ok = await confirm({
      title: 'เปลี่ยนสถานะออเดอร์',
      message: `ยืนยันเปลี่ยนสถานะออเดอร์เป็น "${STATUS_LABELS[nextStatus]}" ใช่หรือไม่?`,
      confirmLabel: `เปลี่ยนเป็น${STATUS_LABELS[nextStatus]}`
    });
    if (!ok) return;
    setUpdatingStatusOrderId(orderId);
    try {
      await updateOrderStatus(orderId, nextStatus);
      alert(`เปลี่ยนสถานะเป็น "${STATUS_LABELS[nextStatus]}" แล้ว`);
    } catch (err: any) {
      alert(`เปลี่ยนสถานะไม่สำเร็จ: ${err.message || err}`);
    } finally {
      setUpdatingStatusOrderId(null);
    }
  };

  const handleDeleteOrder = async (order: Order) => {
    const ok = await confirm({
      title: `ลบออเดอร์ #${order.id.replace('ord-', '').slice(0, 8)}`,
      message: `ต้องการลบออเดอร์นี้และคืนสต็อก ${order.items.length} ชิ้นกลับเข้าคลังหรือไม่?`,
      confirmLabel: 'ลบออเดอร์และคืนสต็อก',
      tone: 'danger'
    });
    if (!ok) return;
    try {
      await deleteOrder(order.id);
      if (selectedOrderId === order.id) {
        closeOrderDetail();
      }
      alert('ลบออเดอร์และคืนสต็อกแล้ว');
    } catch (err: any) {
      alert(`ลบออเดอร์ไม่สำเร็จ: ${err.message || err}`);
    }
  };

  const scrollToItemRow = (index: number) => {
    window.setTimeout(() => {
      itemRowRefs.current[index]?.scrollIntoView({ behavior: 'smooth', block: 'center' });
    }, 60);
  };

  const handleAddItemRow = () => {
    const nextIdx = items.length;
    setSubmittedWithError(false);
    setItems(prev => [...prev, { variant_id: '', qty: 1, sale_price: 0, discount: 0 }]);
    scrollToItemRow(nextIdx);
  };

  const handleRemoveItemRow = (index: number) => {
    if (items.length === 1) return;
    setSubmittedWithError(false);
    setItems(prev => prev.filter((_, i) => i !== index));
    setExpandedDiscountRows(prev => {
      const next = new Set<number>();
      prev.forEach(rowIdx => {
        if (rowIdx < index) next.add(rowIdx);
        else if (rowIdx > index) next.add(rowIdx - 1);
      });
      return next;
    });
  };

  const handleUpdateItemRow = (index: number, field: keyof NewOrderItem, value: any) => {
    setSubmittedWithError(false);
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

  const resetOrderForm = React.useCallback(() => {
    setEditingOrder(null);
    setSaveError('');
    setSubmittedWithError(false);
    setCustomerId('general');
    setDate(getLocalDate());
    setChannel('fb');
    setStatus('confirmed');
    setDeliveryType('shipping');
    setGlobalDiscount(0);
    setShippingFee(0);
    setShippingCost(0);
    setShowCustomerForm(false);
    setExpandedDiscountRows(new Set());
    setItems([{ variant_id: '', qty: 1, sale_price: 0, discount: 0 }]);
  }, []);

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

    if (!productsLoaded && !loadingProducts) {
      void ensureProductsLoaded();
    }

    closeOrderDetail();
    setEditingOrder(order);
    setSaveError('');
    setSubmittedWithError(false);
    setCustomerId(order.customer_id ?? 'general');
    setDate(order.date);
    setChannel(order.channel);
    setStatus(order.status);
    setDeliveryType(order.delivery_type);
    setGlobalDiscount(order.discount || 0);
    setShippingFee(order.shipping_fee || 0);
    setShippingCost(order.shipping_cost || 0);
    setExpandedDiscountRows(
      new Set(lines.reduce<number[]>((acc, line, i) => (line.discount > 0 ? [...acc, i] : acc), []))
    );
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
    if (!date) {
      setSaveError('กรุณาเลือกวันที่ทำรายการ');
      return;
    }
    const missingVariantIdx = items.findIndex(item => !item.variant_id);
    if (missingVariantIdx !== -1) {
      setSubmittedWithError(true);
      setSaveError('เลือกสินค้าให้ครบทุกแถว');
      scrollToItemRow(missingVariantIdx);
      return;
    }
    const invalidNumbersIdx = items.findIndex(
      item => !Number.isSafeInteger(item.qty) || item.qty <= 0 || item.sale_price < 0 || item.discount < 0 || item.discount > item.sale_price
    );
    if (invalidNumbersIdx !== -1) {
      setSubmittedWithError(true);
      setSaveError('ตรวจจำนวน ราคา และส่วนลดต่อชิ้นของแต่ละรายการ');
      scrollToItemRow(invalidNumbersIdx);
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
    const stockErrorIdx = calculatedItems.findIndex(item => item.error);
    if (stockErrorIdx !== -1) {
      setSubmittedWithError(true);
      setSaveError('ตรวจสินค้าที่หมดสต็อกหรือมีจำนวนไม่เพียงพอ');
      scrollToItemRow(stockErrorIdx);
      return;
    }
    setSubmittedWithError(false);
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
      const preservedSnapshot =
        editingOrder && !editingOrder.customer_id && customerId === 'general'
          ? editingOrder.customer_name_snapshot
          : undefined;
      const payload = {
        customer_id: customerId === 'general' ? null : customerId,
        customer_name_snapshot: selectedCustomer?.name || preservedSnapshot || 'ลูกค้าทั่วไป',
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
        alert('บันทึกการแก้ไขออเดอร์และปรับสต็อกแล้ว');
      } else {
        await createOrder(payload);
        alert('บันทึกออเดอร์และตัดสต็อกแล้ว');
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
    const safeQty = Number.isFinite(item.qty) && item.qty > 0 ? item.qty : 0;
    requestedByVariant.set(item.variant_id, (requestedByVariant.get(item.variant_id) || 0) + safeQty);
  }

  // --- REAL-TIME CALCULATIONS ---
  const calculatedItems = items.map(item => {
    const variant = variantById.get(item.variant_id);
    const option = saleOptionById.get(item.variant_id);
    const wac = Number.isFinite(variant?.current_wac) ? (variant?.current_wac || 0) : 0;
    const safeQty = Number.isFinite(item.qty) && item.qty > 0 ? item.qty : 0;
    const safePrice = Number.isFinite(item.sale_price) ? item.sale_price : 0;
    const safeDiscount = Number.isFinite(item.discount) ? item.discount : 0;
    const itemTotal = (safePrice - safeDiscount) * safeQty;
    const costBasisTotal = wac * safeQty;
    const profitTotal = itemTotal - costBasisTotal;

    return {
      ...item,
      wac,
      itemTotal,
      profitTotal,
      error: Boolean(item.variant_id) && (!option || option.stock < (requestedByVariant.get(item.variant_id) || 0))
    };
  });

  const safeShippingFee = Number.isFinite(shippingFee) ? shippingFee : 0;
  const safeShippingCost = Number.isFinite(shippingCost) ? shippingCost : 0;
  const safeGlobalDiscount = Number.isFinite(globalDiscount) ? globalDiscount : 0;
  const totalSale_สด = calculatedItems.reduce((sum, item) => sum + item.itemTotal, 0) + (deliveryType === 'shipping' ? safeShippingFee : 0) - safeGlobalDiscount;
  const totalCost_สด = calculatedItems.reduce((sum, item) => sum + (item.wac * (Number.isFinite(item.qty) && item.qty > 0 ? item.qty : 0)), 0) + (deliveryType === 'shipping' ? safeShippingCost : 0);
  const totalProfit_สด = totalSale_สด - totalCost_สด;
  const formMarginPct = getProfitMarginPct(totalProfit_สด, totalSale_สด);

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
      resetOrderForm();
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
    resetOrderForm,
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

  const statusClassMap: Record<OrderStatus, string> = {
    pending: 'bg-panel text-muted border border-bark/15',
    confirmed: 'bg-caramel/20 text-bark border border-caramel/45',
    shipped: 'bg-copper/20 text-bark border border-copper/45',
    delivered: 'bg-moss/25 text-bark border border-moss/50'
  };

  const statusTextMap: Record<OrderStatus, string> = {
    pending: 'รอยืนยัน',
    confirmed: 'รอส่ง',
    shipped: 'ส่งแล้ว',
    delivered: 'ส่งสำเร็จ'
  };

  const channelTextMap: Record<OrderChannel, string> = {
    fb: 'Facebook',
    ig: 'Instagram',
    other: 'อื่นๆ'
  };

  // Precompute details for currently open Order Detail BottomSheet
  const selectedOrderFinance = selectedOrder ? orderFinanceById.get(selectedOrder.id) : undefined;
  const selectedOrderSubtotal = selectedOrderFinance?.subtotal ?? 0;
  const selectedOrderNet = selectedOrderFinance?.revenue ?? 0;
  const selectedOrderCogs = selectedOrderFinance?.cogs ?? 0;
  const selectedOrderProfit = selectedOrderFinance?.profit ?? 0;
  const selectedOrderMarginPct = getProfitMarginPct(selectedOrderProfit, selectedOrderNet);
  const selectedOrderDelivery = selectedOrder ? deliveryByOrderId.get(selectedOrder.id) : undefined;
  const selectedOrderLines = React.useMemo(
    () => (selectedOrder ? groupOrderItems(selectedOrder) : []),
    [groupOrderItems, selectedOrder]
  );
  const isEditingSelectedDelivery = Boolean(selectedOrder && editingDeliveryOrderId === selectedOrder.id);

  // Customer-facing summary text for chat — strictly excludes WAC, shipping_cost, and profit.
  const handleCopyOrderSummary = async (order: Order, groupedLines: GroupedOrderLine[], netAmount: number, delivery?: Delivery) => {
    const orderCode = order.id.replace('ord-', '#');
    const customerName = order.customer_name_snapshot?.trim();
    const lines: string[] = [
      `สรุปรายการสั่งซื้อ ${orderCode}`,
      `วันที่ ${order.date}`
    ];
    if (customerName && customerName !== 'ลูกค้าทั่วไป') {
      lines.push(`คุณ ${customerName}`);
    }
    lines.push('');
    groupedLines.forEach(line => {
      lines.push(`• ${line.displayModelName} (${line.displayVariantColor}) ×${line.qty} — ฿${line.totalFinalPrice.toLocaleString()}`);
    });
    lines.push('');
    if (order.delivery_type === 'shipping' && (order.shipping_fee || 0) > 0) {
      lines.push(`ค่าจัดส่ง: ฿${(order.shipping_fee || 0).toLocaleString()}`);
    }
    if (order.discount > 0) {
      lines.push(`ส่วนลด: -฿${order.discount.toLocaleString()}`);
    }
    lines.push(`ยอดรวมสุทธิ ฿${netAmount.toLocaleString()}`);
    const tracking = delivery?.tracking?.trim();
    if (tracking) {
      lines.push(`เลขพัสดุ: ${tracking}`);
    }

    const copied = await copyTextToClipboard(lines.join('\n'));
    if (copied) {
      alert('คัดลอกสรุปบิลแล้ว วางในแชทลูกค้าได้เลย');
    } else {
      alert('ไม่สามารถคัดลอกข้อความได้ กรุณาลองใหม่อีกครั้ง');
    }
  };

  const handleCopyTracking = async (tracking: string) => {
    const trimmed = tracking.trim();
    if (!trimmed) return;
    const copied = await copyTextToClipboard(trimmed);
    if (copied) {
      alert('คัดลอกเลขพัสดุแล้ว');
    } else {
      alert('ไม่สามารถคัดลอกเลขพัสดุได้ กรุณาลองใหม่อีกครั้ง');
    }
  };

  return (
    <div className="space-y-5" id="orders-view-container">
      {/* Header bar */}
      <div className="flex flex-col gap-3 border-b border-bark/10 pb-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-ink" id="orders-view-title">
            {isAdding ? (editingOrderId ? 'แก้ไขออเดอร์' : 'สร้างออเดอร์') : 'ออเดอร์'}
          </h1>
          {!isAdding && (
            <p className="mt-0.5 text-sm text-muted">
              ติดตามสถานะบิล จัดส่งพัสดุ และอัปเดตออเดอร์
            </p>
          )}
        </div>
        <div>
          {!isAdding ? (
            <button
              type="button"
              onClick={() => void handleStartAdding()}
              disabled={openingForm || loadingProducts}
              className="flex min-h-11 w-full items-center justify-center gap-1.5 rounded-xl bg-copper px-4 text-sm font-semibold text-white shadow-[0_1px_2px_rgba(54,36,15,0.12)] transition-colors duration-150 ease-out hover:bg-bark2 disabled:cursor-not-allowed disabled:opacity-60 sm:w-auto sm:min-w-36"
              id="start-order-btn"
            >
              <Plus className="size-4.5" aria-hidden="true" />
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
              type="button"
              onClick={closeOrderForm}
              disabled={savingOrder}
              className="min-h-11 rounded-xl border border-bark/15 bg-panel px-4 text-sm font-semibold text-ink transition-colors duration-150 ease-out hover:bg-bark/10 disabled:cursor-not-allowed disabled:opacity-50"
            >
              กลับไปที่ออเดอร์
            </button>
          )}
        </div>
      </div>

      {isAdding ? (
        // ================== STATE: NEW / EDIT SALES ORDER FORM ==================
        <form onSubmit={handleSaveOrder} noValidate className="space-y-5 pb-24 md:pb-6" id="new-order-form">
          <fieldset disabled={savingOrder} className="grid min-w-0 grid-cols-1 gap-5 pb-4 lg:grid-cols-3">

            {/* Left Column: Meta info */}
            <div className="min-w-0 space-y-4 rounded-2xl border border-bark/10 bg-paper p-4 shadow-[0_1px_2px_rgba(54,36,15,0.05),0_4px_12px_-6px_rgba(54,36,15,0.08)] sm:p-5 lg:col-span-1">
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-bark/10 pb-3">
                <h2 className="flex items-center gap-2 text-sm font-bold text-ink">
                  <ShoppingBag className="size-4.5 text-copper" aria-hidden="true" /> ข้อมูลการสั่งซื้อ
                </h2>
                {editingOrderId && (
                  <span className="rounded-full border border-copper/35 bg-panel px-2.5 py-0.5 font-mono text-xs font-bold text-bark tabular-nums">
                    กำลังแก้ไข #{editingOrderId.replace('ord-', '').slice(0, 8)}
                  </span>
                )}
              </div>

              {/* Order Date */}
              <div>
                <label htmlFor="order-date" className="mb-1.5 block text-xs font-semibold text-muted">วันที่ทำรายการ</label>
                <div className="erp-date-field">
                  <input
                    id="order-date"
                    type="date"
                    required
                    value={date}
                    onChange={(e) => setDate(e.target.value)}
                    className="rounded-xl border border-bark/15 bg-cream px-3 py-2 text-sm text-ink outline-hidden focus:border-copper focus:bg-paper tabular-nums"
                  />
                </div>
              </div>

              {/* Customer Picker + Inline Add */}
              <div className="space-y-2">
                <label className="block text-xs font-semibold text-muted">ลูกค้า</label>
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
                    className="flex min-h-11 shrink-0 items-center gap-1.5 rounded-xl bg-bark px-3.5 text-xs font-bold text-paper transition-colors hover:bg-bark2"
                    title="เพิ่มลูกค้าใหม่"
                  >
                    <UserPlus className="size-4" aria-hidden="true" />
                    <span className="hidden sm:inline">เพิ่ม</span>
                  </button>
                </div>

                {showCustomerForm && (
                  <div className="space-y-2.5 rounded-xl border border-bark/15 bg-panel/60 p-3">
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-bold text-ink">เพิ่มลูกค้าใหม่</span>
                      <button
                        type="button"
                        onClick={() => setShowCustomerForm(false)}
                        aria-label="ปิดฟอร์มเพิ่มลูกค้า"
                        className="grid size-11 place-items-center rounded-xl text-muted hover:bg-bark/10 hover:text-ink"
                      >
                        <X className="size-4" aria-hidden="true" />
                      </button>
                    </div>
                    <input
                      type="text"
                      value={customerDraft.name}
                      onChange={(event) => setCustomerDraft((prev) => ({ ...prev, name: event.target.value }))}
                      placeholder="ชื่อลูกค้า"
                      className="min-h-11 w-full rounded-xl border border-bark/15 bg-paper px-3 text-sm text-ink outline-hidden focus:border-copper"
                    />
                    <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                      <input
                        type="text"
                        value={customerDraft.phone}
                        onChange={(event) => setCustomerDraft((prev) => ({ ...prev, phone: event.target.value }))}
                        placeholder="เบอร์โทร"
                        className="min-h-11 w-full rounded-xl border border-bark/15 bg-paper px-3 text-sm text-ink outline-hidden focus:border-copper"
                      />
                      <input
                        type="text"
                        value={customerDraft.facebook}
                        onChange={(event) => setCustomerDraft((prev) => ({ ...prev, facebook: event.target.value }))}
                        placeholder="Facebook / ช่องทาง"
                        className="min-h-11 w-full rounded-xl border border-bark/15 bg-paper px-3 text-sm text-ink outline-hidden focus:border-copper"
                      />
                    </div>
                    <textarea
                      rows={2}
                      value={customerDraft.note}
                      onChange={(event) => setCustomerDraft((prev) => ({ ...prev, note: event.target.value }))}
                      placeholder="หมายเหตุ"
                      className="w-full rounded-xl border border-bark/15 bg-paper p-3 text-sm text-ink outline-hidden focus:border-copper"
                    />
                    <button
                      type="button"
                      onClick={handleSaveCustomer}
                      disabled={savingCustomer}
                      className="min-h-11 w-full rounded-xl bg-copper text-xs font-bold text-white transition-colors duration-150 ease-out hover:bg-bark2 disabled:cursor-not-allowed disabled:opacity-50"
                    >
                      {savingCustomer ? 'กำลังบันทึกลูกค้า...' : 'บันทึกลูกค้าใหม่'}
                    </button>
                  </div>
                )}
              </div>

              {/* Channel */}
              <div>
                <label className="mb-1.5 block text-xs font-semibold text-muted">ช่องทางสั่งซื้อ</label>
                <div className="grid grid-cols-3 gap-2" id="channel-tabs">
                  {(['fb', 'ig', 'other'] as OrderChannel[]).map(ch => (
                    <button
                      key={ch}
                      type="button"
                      aria-pressed={channel === ch}
                      onClick={() => setChannel(ch)}
                      className={`min-h-11 rounded-xl border px-2.5 text-xs font-semibold transition-colors ${
                        channel === ch
                          ? 'border-bark bg-bark text-paper'
                          : 'border-bark/15 bg-cream text-muted hover:bg-panel hover:text-ink'
                      }`}
                    >
                      {channelTextMap[ch]}
                    </button>
                  ))}
                </div>
              </div>

              {/* Delivery Type */}
              <div>
                <label className="mb-1.5 block text-xs font-semibold text-muted">วิธีการจัดส่งสินค้า</label>
                <div className="grid grid-cols-2 gap-2" id="delivery-tabs">
                  <button
                    type="button"
                    aria-pressed={deliveryType === 'shipping'}
                    onClick={() => setDeliveryType('shipping')}
                    className={`min-h-11 rounded-xl border px-2.5 text-xs font-semibold transition-colors ${
                      deliveryType === 'shipping'
                        ? 'border-bark bg-bark text-paper'
                        : 'border-bark/15 bg-cream text-muted hover:bg-panel hover:text-ink'
                    }`}
                  >
                    ส่งพัสดุขนส่ง
                  </button>
                  <button
                    type="button"
                    aria-pressed={deliveryType === 'pickup'}
                    onClick={() => setDeliveryType('pickup')}
                    className={`min-h-11 rounded-xl border px-2.5 text-xs font-semibold transition-colors ${
                      deliveryType === 'pickup'
                        ? 'border-bark bg-bark text-paper'
                        : 'border-bark/15 bg-cream text-muted hover:bg-panel hover:text-ink'
                    }`}
                  >
                    นัดรับสินค้าที่ร้าน
                  </button>
                </div>
              </div>

              {/* Shipping fees (Conditional on deliveryType === 'shipping') */}
              {deliveryType === 'shipping' && (
                <div className="space-y-3 rounded-xl border border-bark/10 bg-cream p-3.5" id="shipping-fee-inputs-block">
                  <span className="flex items-center gap-1.5 border-b border-bark/10 pb-2 text-xs font-bold text-bark">
                    <Truck className="size-4 text-copper" aria-hidden="true" /> รายละเอียดค่าจัดส่งพัสดุ
                  </span>
                  <div className="space-y-3">
                    <div>
                      <label htmlFor="order-shipping-fee" className="mb-1 block text-xs font-semibold text-muted">
                        ลูกค้าจ่ายค่าส่ง (บาท)
                      </label>
                      <input
                        id="order-shipping-fee"
                        type="number"
                        min="0"
                        step="0.01"
                        value={numberInputValue(shippingFee)}
                        onChange={(e) => {
                          const parsed = parseFloat(e.target.value);
                          setShippingFee(Number.isFinite(parsed) ? Math.max(0, parsed) : 0);
                        }}
                        className="min-h-11 w-full rounded-xl border border-bark/15 bg-paper px-3 font-mono text-sm font-bold text-ink outline-hidden focus:border-copper tabular-nums"
                        placeholder="0"
                      />
                    </div>
                    <div>
                      <label htmlFor="order-shipping-cost" className="mb-1 block text-xs font-semibold text-muted">
                        ร้านจ่ายขนส่งจริง (บาท)
                      </label>
                      {hideFinancials ? (
                        <div className="flex min-h-11 items-center gap-1.5 rounded-xl border border-bark/15 bg-panel/70 px-3 font-mono text-sm font-bold text-muted tabular-nums">
                          <EyeOff className="size-3.5 shrink-0 text-muted" aria-hidden="true" />
                          <span>{MASKED_AMOUNT}</span>
                        </div>
                      ) : (
                        <div className="flex items-center gap-2">
                          <input
                            id="order-shipping-cost"
                            type="number"
                            min="0"
                            step="0.01"
                            value={numberInputValue(shippingCost)}
                            onChange={(e) => {
                              const parsed = parseFloat(e.target.value);
                              setShippingCost(Number.isFinite(parsed) ? Math.max(0, parsed) : 0);
                            }}
                            className="min-h-11 min-w-0 flex-1 rounded-xl border border-bark/15 bg-paper px-3 font-mono text-sm font-bold text-clay outline-hidden focus:border-copper tabular-nums"
                            placeholder="0"
                          />
                          <button
                            type="button"
                            disabled={shippingFee <= 0 || shippingCost === shippingFee}
                            onClick={() => setShippingCost(shippingFee)}
                            className="min-h-11 shrink-0 rounded-xl border border-copper/35 bg-panel px-3 text-xs font-bold text-bark transition-colors duration-150 ease-out hover:bg-bark/10 disabled:cursor-not-allowed disabled:opacity-45"
                          >
                            เท่าที่เก็บลูกค้า
                          </button>
                        </div>
                      )}
                    </div>
                  </div>
                  <p className="text-xs leading-relaxed text-muted">
                    ค่าส่งที่ลูกค้าจ่ายจะบวกเพิ่มในยอดรวม ส่วนค่าขนส่งที่ร้านจ่ายจริงจะนำไปหักออกจากประมาณการกำไรสุทธิ
                  </p>
                </div>
              )}

              {/* Order Status */}
              <div>
                <label htmlFor="order-status-select" className="mb-1.5 block text-xs font-semibold text-muted">
                  สถานะออเดอร์เริ่มต้น
                </label>
                <select
                  id="order-status-select"
                  value={status}
                  onChange={(e) => setStatus(e.target.value as OrderStatus)}
                  className="min-h-11 w-full rounded-xl border border-bark/15 bg-cream px-3 text-sm font-medium text-ink outline-hidden focus:border-copper focus:bg-paper"
                >
                  <option value="pending">รอโอนเงิน / รอยืนยัน (Pending)</option>
                  <option value="confirmed">จ่ายแล้ว / พร้อมแพ็คส่ง (Confirmed)</option>
                  <option value="shipped">ส่งของแล้ว (Shipped)</option>
                  <option value="delivered">จัดส่งสำเร็จลุล่วง (Delivered)</option>
                </select>
              </div>
            </div>

            {/* Right Column: Order Lines */}
            <div className="space-y-5 lg:col-span-2">
              <div className="space-y-4 rounded-2xl border border-bark/10 bg-paper p-4 shadow-[0_1px_2px_rgba(54,36,15,0.05),0_4px_12px_-6px_rgba(54,36,15,0.08)] sm:p-5">
                <div className="flex items-center justify-between border-b border-bark/10 pb-3">
                  <h2 className="flex items-center gap-2 text-sm font-bold text-ink">
                    <Package className="size-4.5 text-copper" aria-hidden="true" />
                    สินค้าในออเดอร์ ({items.length} รายการ)
                  </h2>
                  <button
                    type="button"
                    onClick={handleAddItemRow}
                    className="flex min-h-11 items-center gap-1 rounded-xl px-3 text-xs font-bold text-bark transition-colors duration-150 ease-out hover:bg-panel"
                  >
                    <Plus className="size-4 text-copper" aria-hidden="true" /> เพิ่มสินค้า
                  </button>
                </div>

                {/* Rows mapped */}
                <div className="space-y-3">
                  {items.map((item, idx) => {
                    const variant = variantById.get(item.variant_id);
                    const option = saleOptionById.get(item.variant_id);
                    const stockOnHand = option?.stock || 0;
                    const error = calculatedItems[idx].error;
                    const missingVariantErr = submittedWithError && !item.variant_id;
                    const invalidNumberErr = submittedWithError && (
                      !Number.isSafeInteger(item.qty) ||
                      item.qty <= 0 ||
                      item.sale_price < 0 ||
                      item.discount < 0 ||
                      item.discount > item.sale_price
                    );
                    const rowHasError = Boolean(error) || missingVariantErr || invalidNumberErr;
                    const requestedForVariant = requestedByVariant.get(item.variant_id) || 0;
                    const cannotIncrementQty = Boolean(item.variant_id) && (!option || requestedForVariant >= option.stock);
                    const showItemDiscount = item.discount !== 0 || expandedDiscountRows.has(idx);

                    // Resolve current parent hierarchy for Brand -> Model -> Variant
                    const currentModel = variant ? modelById.get(variant.model_id) : null;
                    const currentBrand = currentModel ? brandById.get(currentModel.brand_id) : null;

                    const currentImage = variant?.image || currentModel?.image || '';
                    const previousItem = editingOrder?.items.find(line => line.variant_id === item.variant_id);
                    const optionName = previousItem && [previousItem.brand_name_snapshot, previousItem.model_name_snapshot, previousItem.variant_color_snapshot].filter(Boolean).join(' · ');
                    const lineProfit = Math.round(calculatedItems[idx].profitTotal * 100) / 100;

                    return (
                      <div
                        key={idx}
                        ref={(el) => { itemRowRefs.current[idx] = el; }}
                        className={`scroll-my-28 space-y-3 rounded-2xl border p-3.5 transition-colors sm:p-4 ${
                          rowHasError
                            ? 'border-clay bg-clay/5'
                            : 'border-bark/10 bg-cream/70'
                        }`}
                      >
                        <div className="flex flex-col gap-3 md:flex-row md:items-start">
                          {/* Image Thumbnail Selection Preview */}
                          <div className="flex shrink-0 items-center justify-between gap-3 md:block" id={`order-row-image-container-${idx}`}>
                            {currentImage ? (
                              <img
                                src={currentImage}
                                alt={`${currentBrand?.name || 'สินค้า'} ${currentModel?.name || ''}`}
                                className="size-14 cursor-zoom-in rounded-xl border border-bark/15 object-cover shadow-[0_1px_2px_rgba(54,36,15,0.08)] transition-transform duration-150 ease-out hover:scale-105 active:scale-95 motion-reduce:transform-none md:size-16"
                                referrerPolicy="no-referrer"
                                title="คลิกเพื่อขยายดูรูปภาพ"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  setPreviewImage(currentImage);
                                  setPreviewTitle(`${currentBrand?.name || 'สินค้า'} ${currentModel?.name || ''}`.trim());
                                }}
                              />
                            ) : (
                              <div className="flex size-14 flex-col items-center justify-center rounded-xl border border-bark/10 bg-panel text-muted md:size-16">
                                <ImageIcon className="mb-0.5 size-5 text-tan" aria-hidden="true" />
                                <span className="text-xs font-medium">ไม่มีรูป</span>
                              </div>
                            )}

                            {/* Line Total Quick Tag on mobile */}
                            <div className="text-right md:hidden">
                              <span className="block text-xs text-muted">รวมบรรทัดนี้</span>
                              <span className="font-mono text-base font-bold text-ink tabular-nums">
                                ฿{calculatedItems[idx].itemTotal.toLocaleString()}
                              </span>
                            </div>
                          </div>

                          <div className="grid min-w-0 grow grid-cols-2 gap-3 md:grid-cols-12 md:items-end">
                            <div className="col-span-2 min-w-0 md:col-span-12">
                              <ProductPicker
                                options={saleOptions}
                                value={item.variant_id}
                                fallbackName={optionName}
                                forSale
                                onChange={id => handleUpdateItemRow(idx, 'variant_id', id)}
                              />
                            </div>

                            <div className="col-span-2 md:col-span-5">
                              <label className="mb-1 block text-xs font-semibold text-muted">จำนวน</label>
                              <div className="flex items-center gap-1.5">
                                <button
                                  type="button"
                                  disabled={!Number.isFinite(item.qty) || item.qty <= 1}
                                  aria-label={'ลดจำนวน รายการที่ ' + (idx + 1)}
                                  onClick={() => handleUpdateItemRow(idx, 'qty', Math.max(1, (Number(item.qty) || 1) - 1))}
                                  className="grid size-11 shrink-0 place-items-center rounded-xl border border-bark/15 bg-paper text-ink transition-colors duration-150 ease-out hover:bg-panel disabled:cursor-not-allowed disabled:opacity-35"
                                >
                                  <Minus className="size-4" aria-hidden="true" />
                                </button>
                                <input
                                  type="number"
                                  min="1"
                                  aria-label={'จำนวน รายการที่ ' + (idx + 1)}
                                  value={numberInputValue(item.qty)}
                                  onChange={(e) => {
                                    const raw = e.target.value;
                                    if (raw === '') {
                                      handleUpdateItemRow(idx, 'qty', 0);
                                      return;
                                    }
                                    const parsed = parseInt(raw, 10);
                                    if (!Number.isNaN(parsed)) {
                                      handleUpdateItemRow(idx, 'qty', Math.max(0, parsed));
                                    }
                                  }}
                                  className="min-h-11 min-w-0 flex-1 rounded-xl border border-bark/15 bg-paper px-2 text-center font-mono text-sm font-semibold text-ink outline-hidden focus:border-copper tabular-nums"
                                  required
                                />
                                <button
                                  type="button"
                                  disabled={cannotIncrementQty}
                                  aria-label={'เพิ่มจำนวน รายการที่ ' + (idx + 1)}
                                  onClick={() => handleUpdateItemRow(idx, 'qty', Math.max(1, (Number(item.qty) || 0) + 1))}
                                  className="grid size-11 shrink-0 place-items-center rounded-xl border border-bark/15 bg-paper text-ink transition-colors duration-150 ease-out hover:bg-panel disabled:cursor-not-allowed disabled:opacity-35"
                                >
                                  <Plus className="size-4" aria-hidden="true" />
                                </button>
                              </div>
                            </div>

                            <div className="col-span-2 md:col-span-5">
                              <label className="mb-1 block text-xs font-semibold text-muted">ราคาต่อชิ้น (บาท)</label>
                              <input
                                type="number"
                                min="0"
                                step="0.01"
                                placeholder="0"
                                aria-label={'ราคาต่อชิ้น รายการที่ ' + (idx + 1)}
                                value={numberInputValue(item.sale_price)}
                                onChange={(e) => {
                                  const parsed = parseFloat(e.target.value);
                                  handleUpdateItemRow(idx, 'sale_price', Number.isFinite(parsed) ? Math.max(0, parsed) : 0);
                                }}
                                className="min-h-11 w-full rounded-xl border border-bark/15 bg-paper px-3 text-right font-mono text-sm font-semibold text-ink outline-hidden focus:border-copper tabular-nums"
                                required
                              />
                            </div>

                            {/* Trash button */}
                            <div className="col-span-2 flex items-center justify-between gap-2 md:col-span-2 md:justify-end">
                              {!showItemDiscount ? (
                                <button
                                  type="button"
                                  onClick={() => {
                                    setExpandedDiscountRows(prev => {
                                      const next = new Set(prev);
                                      next.add(idx);
                                      return next;
                                    });
                                  }}
                                  className="inline-flex min-h-11 items-center gap-1 rounded-xl px-2.5 text-xs font-semibold text-bark transition-colors duration-150 ease-out hover:bg-panel md:hidden"
                                >
                                  <Percent className="size-3.5 text-copper" aria-hidden="true" /> + ลดราคาชิ้นนี้
                                </button>
                              ) : (
                                <span className="md:hidden" />
                              )}
                              <button
                                type="button"
                                onClick={() => handleRemoveItemRow(idx)}
                                disabled={items.length === 1}
                                className="flex min-h-11 items-center justify-center gap-1.5 rounded-xl border border-clay/25 bg-paper px-3 text-xs font-semibold text-clay transition-colors duration-150 ease-out hover:bg-clay/10 disabled:cursor-not-allowed disabled:opacity-35 md:w-11 md:border-transparent md:bg-transparent md:px-0"
                                title="ลบแถวสินค้า"
                              >
                                <Trash2 className="size-4" aria-hidden="true" />
                                <span className="md:hidden">ลบแถวนี้</span>
                              </button>
                            </div>

                            {/* Folded per-item discount row */}
                            {showItemDiscount ? (
                              <div className="col-span-2 flex flex-wrap items-end gap-2 rounded-xl border border-bark/10 bg-paper/80 p-2.5 md:col-span-12">
                                <label className="min-w-0 flex-1 text-xs font-semibold text-muted">
                                  ส่วนลด/ชิ้น (บาท)
                                  <input
                                    type="number"
                                    min="0"
                                    step="0.01"
                                    placeholder="0"
                                    aria-label={'ส่วนลดต่อชิ้น รายการที่ ' + (idx + 1)}
                                    value={numberInputValue(item.discount)}
                                    onChange={event => {
                                      const parsed = parseFloat(event.target.value);
                                      handleUpdateItemRow(idx, 'discount', Number.isFinite(parsed) ? Math.max(0, parsed) : 0);
                                    }}
                                    className="mt-1 min-h-11 w-full rounded-xl border border-bark/15 bg-cream px-3 text-right font-mono text-sm font-semibold text-ink outline-hidden focus:border-copper focus:bg-paper tabular-nums"
                                  />
                                </label>
                                <button
                                  type="button"
                                  onClick={() => {
                                    handleUpdateItemRow(idx, 'discount', 0);
                                    setExpandedDiscountRows(prev => {
                                      const next = new Set(prev);
                                      next.delete(idx);
                                      return next;
                                    });
                                  }}
                                  className="min-h-11 shrink-0 rounded-xl border border-bark/15 bg-cream px-3 text-xs font-semibold text-muted transition-colors hover:bg-panel hover:text-ink"
                                >
                                  ล้างส่วนลด
                                </button>
                              </div>
                            ) : (
                              <div className="hidden md:col-span-12 md:flex md:items-center">
                                <button
                                  type="button"
                                  onClick={() => {
                                    setExpandedDiscountRows(prev => {
                                      const next = new Set(prev);
                                      next.add(idx);
                                      return next;
                                    });
                                  }}
                                  className="inline-flex min-h-11 items-center gap-1 rounded-xl px-2.5 text-xs font-semibold text-bark transition-colors duration-150 ease-out hover:bg-panel"
                                >
                                  <Percent className="size-3.5 text-copper" aria-hidden="true" /> + ลดราคาชิ้นนี้
                                </button>
                              </div>
                            )}
                          </div>
                        </div>

                        {(missingVariantErr || invalidNumberErr) && (
                          <div className="rounded-xl bg-clay/15 px-3 py-1.5 text-xs font-bold text-clay">
                            {missingVariantErr
                              ? 'กรุณาเลือกสินค้าในแถวนี้ก่อนบันทึก'
                              : 'กรุณาตรวจสอบจำนวน ราคาขาย หรือส่วนลดต่อชิ้นให้ถูกต้อง'}
                          </div>
                        )}

                        {/* Detailed Stock & Average Cost Margin indicator */}
                        {item.variant_id && (
                          <div className="flex flex-wrap items-center justify-between gap-2 border-t border-bark/10 pt-2.5 text-xs text-muted">
                            <div className="flex flex-wrap items-center gap-1.5">
                              <span>สต็อกที่ใช้ได้</span>
                              <span className={`font-bold tabular-nums ${stockOnHand === 0 || stockOnHand < item.qty ? 'text-clay' : 'text-ink'}`}>
                                {stockOnHand.toLocaleString('th-TH')} ชิ้น
                              </span>
                              {error && (
                                <span className="rounded-md bg-clay/15 px-2 py-0.5 font-bold text-clay">
                                  {option ? 'สต็อกไม่พอสำหรับจำนวนรวมในบิล' : 'สินค้านี้ถูกซ่อนหรือไม่พร้อมขาย'}
                                </span>
                              )}
                            </div>

                            {variant && (
                              <div className="flex flex-wrap items-center gap-x-3 gap-y-1 tabular-nums">
                                <span>
                                  ต้นทุนเฉลี่ย:{' '}
                                  <strong className="font-mono text-ink">
                                    {hideFinancials ? MASKED_AMOUNT : `฿${variant.current_wac.toLocaleString()}`}
                                  </strong>
                                </span>
                                <span>
                                  กำไรบรรทัดนี้:{' '}
                                  <strong
                                    className={`font-mono ${
                                      hideFinancials
                                        ? 'text-muted'
                                        : lineProfit >= 0
                                          ? 'text-ink'
                                          : 'text-clay'
                                    }`}
                                  >
                                    {hideFinancials ? MASKED_AMOUNT : `฿${lineProfit.toLocaleString('th-TH', { maximumFractionDigits: 2 })}`}
                                  </strong>
                                </span>
                              </div>
                            )}
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>

                <button
                  type="button"
                  onClick={handleAddItemRow}
                  className="flex min-h-11 w-full items-center justify-center gap-1.5 rounded-xl border border-dashed border-copper/50 bg-cream text-sm font-bold text-bark transition-colors duration-150 ease-out hover:bg-panel"
                >
                  <Plus className="size-4 text-copper" aria-hidden="true" /> เพิ่มสินค้าอีกรายการ
                </button>

                {/* ส่วนลดท้ายบิลเพิ่มเติม */}
                <div className="flex flex-col gap-3 rounded-xl border border-bark/10 bg-cream p-4 sm:flex-row sm:items-center sm:justify-between">
                  <div className="flex items-center gap-2.5">
                    <div className="grid size-10 shrink-0 place-items-center rounded-xl bg-panel text-copper">
                      <Percent className="size-4.5" aria-hidden="true" />
                    </div>
                    <div>
                      <label htmlFor="order-global-discount" className="block text-xs font-bold text-ink">
                        ส่วนลดท้ายบิลเพิ่มเติม (บาท)
                      </label>
                      <p className="text-xs text-muted">หักจากยอดรวมสินค้าและค่าส่งทั้งหมด</p>
                    </div>
                  </div>
                  <input
                    id="order-global-discount"
                    type="number"
                    min="0"
                    step="0.01"
                    value={numberInputValue(globalDiscount)}
                    onChange={(e) => {
                      const parsed = parseFloat(e.target.value);
                      setGlobalDiscount(Number.isFinite(parsed) ? Math.max(0, parsed) : 0);
                    }}
                    placeholder="0"
                    className="min-h-11 w-full rounded-xl border border-bark/15 bg-paper px-3 text-right font-mono text-sm font-bold text-ink outline-hidden focus:border-copper sm:w-40 tabular-nums"
                  />
                </div>
              </div>
            </div>
          </fieldset>

          {/* Sticky Bottom Summary + Save Bar */}
          <div
            id="profit-preview"
            className="sticky bottom-[calc(4.5rem+env(safe-area-inset-bottom))] z-20 space-y-3 rounded-2xl border border-bark2 bg-bark p-3.5 text-paper shadow-[0_16px_36px_-12px_rgba(54,36,15,0.48)] sm:p-4 md:bottom-4"
          >
            {saveError && (
              <p
                role="alert"
                className="rounded-xl border border-clay/60 bg-clay/25 px-3 py-2 text-xs font-semibold text-paper"
              >
                {saveError}
              </p>
            )}

            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex flex-wrap items-center gap-4 sm:gap-6">
                <div>
                  <p className="text-xs text-sand">ยอดสุทธิ</p>
                  <p className="font-mono text-lg font-extrabold text-paper sm:text-xl tabular-nums">
                    ฿{totalSale_สด.toLocaleString()}
                  </p>
                </div>

                <div className="hidden sm:block">
                  <p className="text-xs text-sand">ต้นทุนรวม</p>
                  <p className="font-mono text-sm font-bold text-sand tabular-nums">
                    {hideFinancials
                      ? MASKED_AMOUNT
                      : `฿${totalCost_สด.toLocaleString('th-TH', { maximumFractionDigits: 2 })}`}
                  </p>
                </div>

                <div>
                  <p className="text-xs text-sand">ประมาณการกำไร</p>
                  {hideFinancials ? (
                    <p className="font-mono text-base font-bold text-sand sm:text-lg tabular-nums">
                      {MASKED_AMOUNT}
                    </p>
                  ) : totalProfit_สด < 0 ? (
                    <span className="mt-0.5 inline-block rounded-lg bg-clay px-2 py-0.5 font-mono text-sm font-extrabold text-paper sm:text-base tabular-nums">
                      ฿{totalProfit_สด.toLocaleString('th-TH', { maximumFractionDigits: 2 })} ({formMarginPct}%)
                    </span>
                  ) : totalSale_สด > 0 && formMarginPct < 10 ? (
                    <span className="mt-0.5 inline-block rounded-lg border border-clay/70 bg-clay/30 px-2 py-0.5 font-mono text-sm font-extrabold text-paper sm:text-base tabular-nums">
                      ฿{totalProfit_สด.toLocaleString('th-TH', { maximumFractionDigits: 2 })} ({formMarginPct}%)
                    </span>
                  ) : (
                    <p className="font-mono text-base font-extrabold text-moss sm:text-lg tabular-nums">
                      ฿{totalProfit_สด.toLocaleString('th-TH', { maximumFractionDigits: 2 })}{' '}
                      <span className="text-xs font-bold text-sand sm:text-sm">({formMarginPct}%)</span>
                    </p>
                  )}
                </div>
              </div>

              <div className="ml-auto flex items-center gap-2">
                <button
                  type="button"
                  onClick={closeOrderForm}
                  disabled={savingOrder}
                  className="min-h-11 rounded-xl px-3.5 text-xs font-semibold text-sand transition-colors duration-150 ease-out hover:bg-bark2 hover:text-paper disabled:cursor-not-allowed disabled:opacity-50"
                >
                  ยกเลิก
                </button>
                <button
                  type="submit"
                  disabled={savingOrder || loadingProducts}
                  className="flex min-h-11 min-w-36 items-center justify-center gap-1.5 rounded-xl bg-copper px-5 text-sm font-bold text-white shadow-[0_1px_2px_rgba(0,0,0,0.2)] transition-colors duration-150 ease-out hover:bg-bark2 disabled:cursor-not-allowed disabled:opacity-50"
                >
                  <Check className="size-4" aria-hidden="true" />
                  {savingOrder
                    ? 'กำลังบันทึก...'
                    : editingOrderId
                      ? 'บันทึกการแก้ไข'
                      : 'บันทึกออเดอร์'}
                </button>
              </div>
            </div>
          </div>
        </form>
      ) : needsCatalogSetup ? (
        <div className="space-y-4 rounded-2xl border border-bark/10 bg-paper p-8 text-center shadow-[0_1px_2px_rgba(54,36,15,0.05),0_4px_12px_-6px_rgba(54,36,15,0.08)] md:p-10">
          <div className="mx-auto grid size-12 place-items-center rounded-2xl bg-panel text-copper">
            <ShoppingBag className="size-6" aria-hidden="true" />
          </div>
          <div>
            <h2 className="text-base font-bold text-ink">ยังไม่มีสินค้าให้เปิดบิลขาย</h2>
            <p className="mt-1 text-sm text-muted">
              ตั้งค่าแบรนด์ รุ่น และสี/SKU ในหน้าสินค้าก่อน ระบบจึงจะนำสินค้าเข้าบิลได้
            </p>
          </div>
          <button
            type="button"
            onClick={() => onNavigate('products')}
            className="inline-flex min-h-11 items-center gap-1.5 rounded-xl bg-copper px-5 text-sm font-bold text-white transition-colors duration-150 ease-out hover:bg-bark2"
          >
            <Plus className="size-4" aria-hidden="true" />
            ไปตั้งค่าสินค้า
          </button>
        </div>
      ) : needsStockSetup ? (
        <div className="space-y-4 rounded-2xl border border-bark/10 bg-paper p-8 text-center shadow-[0_1px_2px_rgba(54,36,15,0.05),0_4px_12px_-6px_rgba(54,36,15,0.08)] md:p-10">
          <div className="mx-auto grid size-12 place-items-center rounded-2xl bg-panel text-copper">
            <Truck className="size-6" aria-hidden="true" />
          </div>
          <div>
            <h2 className="text-base font-bold text-ink">ยังไม่มีสต็อกพร้อมขาย</h2>
            <p className="mt-1 text-sm text-muted">
              รับสินค้าเข้าคลังก่อนเปิดบิลขาย เพื่อให้ระบบตัดสต็อกและคำนวณกำไรจากต้นทุนเฉลี่ยได้ถูกต้อง
            </p>
          </div>
          <button
            type="button"
            onClick={() => onNavigate('purchase')}
            className="inline-flex min-h-11 items-center gap-1.5 rounded-xl bg-copper px-5 text-sm font-bold text-white transition-colors duration-150 ease-out hover:bg-bark2"
          >
            <Plus className="size-4" aria-hidden="true" />
            รับสินค้าเข้าคลัง
          </button>
        </div>
      ) : (
        // ================== STATE: ORDERS HISTORY VIEW ==================
        <div className="space-y-4" id="orders-list-view">
          {/* Filters Bar */}
          <div className="flex flex-col gap-3 rounded-2xl border border-bark/10 bg-paper p-3.5 shadow-[0_1px_2px_rgba(54,36,15,0.05),0_4px_12px_-6px_rgba(54,36,15,0.08)] sm:p-4 md:flex-row md:items-center md:justify-between">
            {/* Search */}
            <div className="flex min-h-11 flex-1 items-center gap-2 rounded-xl border border-bark/15 bg-cream px-3 transition-colors focus-within:border-copper focus-within:bg-paper md:max-w-sm">
              <Search className="size-4 shrink-0 text-muted" aria-hidden="true" />
              <input
                type="text"
                aria-label="ค้นหาออเดอร์"
                placeholder="ค้นหาเลขบิล ลูกค้า หรือรุ่น"
                value={searchDraft}
                onChange={(e) => setSearchDraft(e.target.value)}
                className="min-h-10 w-full bg-transparent text-sm text-ink placeholder:text-muted outline-hidden"
              />
              {searchDraft && (
                <button
                  type="button"
                  onClick={() => {
                    setSearchDraft('');
                    setOrderFilters({ status: orderFilters.status, search: '' });
                  }}
                  aria-label="ล้างคำค้นหา"
                  className="grid size-11 shrink-0 place-items-center rounded-xl text-muted hover:bg-panel hover:text-ink"
                >
                  <X className="size-4" aria-hidden="true" />
                </button>
              )}
            </div>

            {/* Status filter tabs */}
            <div className="flex flex-wrap gap-1.5" id="status-filter-group">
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
                  className={`min-h-11 rounded-xl border px-3.5 text-xs font-semibold transition-colors ${
                    orderFilters.status === f.id
                      ? 'border-bark bg-bark text-paper'
                      : 'border-bark/10 bg-cream text-muted hover:bg-panel hover:text-ink'
                  }`}
                >
                  {f.label}
                </button>
              ))}
            </div>
          </div>

          {/* Compact 1-glance Order Summary Cards */}
          <div className="space-y-3" id="orders-grid">
            {loadingOrders && visibleOrders.length === 0 ? (
              <div role="status" className="space-y-3" aria-label="กำลังโหลดรายการออเดอร์">
                <span className="sr-only">กำลังค้นหาและโหลดรายการออเดอร์…</span>
                {[0, 1, 2].map((skeletonIdx) => (
                  <div
                    key={skeletonIdx}
                    aria-hidden="true"
                    className="space-y-3 rounded-2xl border border-bark/10 bg-paper p-4 shadow-[0_1px_2px_rgba(54,36,15,0.05),0_4px_12px_-6px_rgba(54,36,15,0.08)]"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-2">
                        <div className="erp-shimmer h-5 w-24 rounded-lg" />
                        <div className="erp-shimmer h-5 w-16 rounded-full" />
                      </div>
                      <div className="erp-shimmer h-5 w-28 rounded-md" />
                    </div>
                    <div className="flex items-center gap-3">
                      <div className="erp-shimmer size-11 shrink-0 rounded-xl" />
                      <div className="flex-1 space-y-2">
                        <div className="erp-shimmer h-4 w-40 rounded-md" />
                        <div className="erp-shimmer h-3.5 w-3/4 rounded-md" />
                      </div>
                    </div>
                    <div className="flex items-center justify-between border-t border-bark/10 pt-3">
                      <div className="erp-shimmer h-6 w-24 rounded-lg" />
                      <div className="erp-shimmer h-11 w-24 rounded-xl" />
                    </div>
                  </div>
                ))}
              </div>
            ) : ordersError && visibleOrders.length === 0 ? null : visibleOrders.length > 0 ? (
              visibleOrders.map(order => {
                const finance = orderFinanceById.get(order.id);
                const orderNetAmount = finance?.revenue ?? 0;
                const totalBatchProfit = finance?.profit ?? 0;
                const delivery = deliveryByOrderId.get(order.id);
                const groupedLines = groupOrderItems(order);
                const firstLine = groupedLines[0];
                const extraLinesCount = groupedLines.length > 1 ? groupedLines.length - 1 : 0;
                const itemSummaryText = firstLine
                  ? `${firstLine.displayModelName} (${firstLine.displayVariantColor}) ×${firstLine.qty}${extraLinesCount > 0 ? ` + ${extraLinesCount} รายการ` : ''}`
                  : 'ไม่มีรายการสินค้า';

                return (
                  <div
                    key={order.id}
                    role="button"
                    tabIndex={0}
                    onClick={() => openOrderDetail(order.id)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' || e.key === ' ') {
                        e.preventDefault();
                        openOrderDetail(order.id);
                      }
                    }}
                    className="group cursor-pointer rounded-2xl border border-bark/10 bg-paper p-4 shadow-[0_1px_2px_rgba(54,36,15,0.05),0_4px_12px_-6px_rgba(54,36,15,0.08)] transition-[border-color,box-shadow,background-color] duration-150 ease-out hover:border-copper/45 hover:shadow-[0_2px_6px_rgba(54,36,15,0.07),0_10px_20px_-10px_rgba(54,36,15,0.14)]"
                  >
                    {/* Top Row: Customer Name + Status pill + Date */}
                    <div className="flex items-start justify-between gap-2">
                      <div className="flex min-w-0 flex-wrap items-center gap-2">
                        <span className="flex min-w-0 items-center gap-1.5 text-base font-bold text-ink">
                          <Users className="size-4 shrink-0 text-copper" aria-hidden="true" />
                          <span className="truncate">{order.customer_name_snapshot || 'ลูกค้าทั่วไป'}</span>
                        </span>
                        <span className={`inline-flex shrink-0 items-center gap-1 rounded-full px-2.5 py-0.5 text-xs font-bold ${statusClassMap[order.status]}`}>
                          {order.status === 'delivered' && <Check className="size-3.5 text-bark" aria-hidden="true" />}
                          {statusTextMap[order.status]}
                        </span>
                      </div>
                      <span className="shrink-0 pt-0.5 text-xs font-medium text-muted tabular-nums">
                        {order.date}
                      </span>
                    </div>

                    {/* Middle Row: Thumbnail + 1-line item summary + subtle metadata (#id, channel, delivery, tracking) */}
                    <div className="mt-3 flex items-center gap-3">
                      {firstLine?.itemImage ? (
                        <img
                          src={firstLine.itemImage}
                          alt={firstLine.displayModelName}
                          className="size-11 shrink-0 rounded-xl border border-bark/10 object-cover"
                          referrerPolicy="no-referrer"
                        />
                      ) : (
                        <div className="grid size-11 shrink-0 place-items-center rounded-xl border border-bark/10 bg-panel text-tan">
                          <Package className="size-5" aria-hidden="true" />
                        </div>
                      )}

                      <div className="min-w-0 flex-1 space-y-1.5">
                        <p className="truncate text-sm font-medium text-ink">
                          {itemSummaryText}
                        </p>
                        <div className="flex flex-wrap items-center gap-1.5 text-xs text-muted">
                          <span className="font-mono text-muted tabular-nums">
                            {order.id.replace('ord-', '#')}
                          </span>
                          <span className="rounded-md border border-bark/10 bg-cream px-2 py-0.5 font-medium text-muted">
                            {channelTextMap[order.channel]}
                          </span>
                          <span className="rounded-md border border-bark/10 bg-cream px-2 py-0.5 font-medium text-muted">
                            {order.delivery_type === 'shipping' ? 'ส่งพัสดุ' : 'นัดรับ'}
                          </span>
                          {delivery?.tracking?.trim() && (
                            <span className="inline-flex items-center gap-1 rounded-md border border-bark/10 bg-panel px-2 py-0.5 font-mono text-xs font-semibold text-ink tabular-nums">
                              <Truck className="size-3 text-copper" aria-hidden="true" />
                              {delivery.tracking.trim()}
                            </span>
                          )}
                        </div>
                      </div>

                      <ChevronRight
                        className="hidden size-5 shrink-0 text-tan transition-transform duration-150 ease-out group-hover:translate-x-0.5 group-hover:text-copper motion-reduce:transform-none sm:block"
                        aria-hidden="true"
                      />
                    </div>

                    {/* Bottom Row: Prominent Net Total (+ subtle profit badge if !hideFinancials) & 1 primary CTA */}
                    <div className="mt-3.5 flex flex-wrap items-center justify-between gap-3 border-t border-bark/10 pt-3">
                      <div className="flex flex-wrap items-baseline gap-2">
                        <span className="font-mono text-lg font-extrabold text-ink tabular-nums">
                          ฿{orderNetAmount.toLocaleString()}
                        </span>
                        {!hideFinancials && (
                          <span
                            className={`rounded-full px-2 py-0.5 font-mono text-xs font-semibold tabular-nums ${
                              totalBatchProfit >= 0
                                ? 'bg-moss/20 text-bark'
                                : 'bg-clay/15 text-clay'
                            }`}
                          >
                            กำไร ฿{totalBatchProfit.toLocaleString('th-TH', { maximumFractionDigits: 1 })}
                          </span>
                        )}
                      </div>

                      <div
                        className="flex items-center gap-2"
                        onClick={(e) => e.stopPropagation()}
                        onKeyDown={(e) => e.stopPropagation()}
                      >
                        {order.status === 'pending' && (
                          <button
                            type="button"
                            disabled={updatingStatusOrderId === order.id}
                            onClick={() => void handleQuickStatusChange(order.id, 'confirmed')}
                            className="min-h-11 min-w-28 rounded-xl bg-bark px-4 text-xs font-bold text-paper transition-colors duration-150 ease-out hover:bg-bark2 disabled:cursor-not-allowed disabled:opacity-50"
                          >
                            {updatingStatusOrderId === order.id ? 'กำลังอัปเดต...' : 'ยืนยันโอน'}
                          </button>
                        )}
                        {order.status === 'confirmed' && (
                          <button
                            type="button"
                            onClick={() => openOrderDetailForDispatch(order.id)}
                            className="flex min-h-11 min-w-28 items-center justify-center gap-1.5 rounded-xl bg-copper px-4 text-xs font-bold text-white transition-colors duration-150 ease-out hover:bg-bark2"
                          >
                            <Truck className="size-4" aria-hidden="true" />
                            {order.delivery_type === 'shipping' ? 'ส่งพัสดุ' : 'นัดรับ/ส่ง'}
                          </button>
                        )}
                        {order.status === 'shipped' && (
                          <button
                            type="button"
                            disabled={updatingStatusOrderId === order.id}
                            onClick={() => void handleQuickStatusChange(order.id, 'delivered')}
                            className="min-h-11 min-w-28 rounded-xl bg-copper px-4 text-xs font-bold text-white transition-colors duration-150 ease-out hover:bg-bark2 disabled:cursor-not-allowed disabled:opacity-50"
                          >
                            {updatingStatusOrderId === order.id ? 'กำลังอัปเดต...' : 'ถึงมือแล้ว'}
                          </button>
                        )}
                        {order.status === 'delivered' && (
                          <span className="inline-flex min-h-11 items-center gap-1 rounded-xl border border-moss/50 bg-moss/20 px-3.5 text-xs font-bold text-bark">
                            <Check className="size-4" aria-hidden="true" /> ส่งสำเร็จ
                          </span>
                        )}
                      </div>
                    </div>
                  </div>
                );
              })
            ) : (
              <div className="space-y-3 rounded-2xl border border-bark/10 bg-paper p-8 text-center shadow-[0_1px_2px_rgba(54,36,15,0.05),0_4px_12px_-6px_rgba(54,36,15,0.08)] md:p-12">
                <div className="mx-auto grid size-12 place-items-center rounded-2xl bg-panel text-tan">
                  <ShoppingBag className="size-6" aria-hidden="true" />
                </div>
                {setupProgress.hasSalesActivity || hasActiveOrderFilter ? (
                  <>
                    <div>
                      <h2 className="text-base font-bold text-ink">ไม่พบออเดอร์ตามตัวกรอง</h2>
                      <p className="mt-1 text-sm text-muted">ลองเปลี่ยนสถานะหรือคำค้นหาเพื่อดูบิลอื่น</p>
                    </div>
                    {hasActiveOrderFilter && (
                      <button
                        type="button"
                        onClick={() => {
                          setSearchDraft('');
                          setOrderFilters({ status: 'all', search: '' });
                        }}
                        className="inline-flex min-h-11 items-center gap-1.5 rounded-xl border border-bark/15 bg-panel px-4 text-sm font-bold text-ink transition-colors duration-150 ease-out hover:bg-bark/10"
                      >
                        <X className="size-4" aria-hidden="true" />
                        ล้างตัวกรองทั้งหมด
                      </button>
                    )}
                  </>
                ) : (
                  <>
                    <div>
                      <h2 className="text-base font-bold text-ink">ยังไม่มีออเดอร์แรก</h2>
                      <p className="mt-1 text-sm text-muted">
                        เปิดบิลขายจากสต็อกพร้อมขาย แล้วระบบจะตัดคลังและบันทึกกำไรให้
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => void handleStartAdding()}
                      className="inline-flex min-h-11 items-center gap-1.5 rounded-xl bg-copper px-5 text-sm font-bold text-white transition-colors duration-150 ease-out hover:bg-bark2"
                    >
                      <Plus className="size-4" aria-hidden="true" />
                      เปิดบิลขายแรก
                    </button>
                  </>
                )}
              </div>
            )}
          </div>

          {/* Pagination Footer */}
          <div className="flex flex-col gap-3 rounded-2xl border border-bark/10 bg-paper p-4 text-xs text-muted shadow-[0_1px_2px_rgba(54,36,15,0.04)] sm:flex-row sm:items-center sm:justify-between">
            <span className="tabular-nums">
              แสดง {visibleOrders.length.toLocaleString('th-TH')} จาก {ordersTotalCount.toLocaleString('th-TH')} บิล
            </span>
            {ordersHasMore && (
              <button
                type="button"
                onClick={() => void loadMoreOrders()}
                disabled={loadingOrders}
                className="min-h-11 self-start rounded-xl bg-bark px-4 text-xs font-bold text-paper transition-colors duration-150 ease-out hover:bg-bark2 disabled:cursor-not-allowed disabled:opacity-50 sm:self-auto"
              >
                {loadingOrders ? 'กำลังโหลด...' : 'โหลดออเดอร์เพิ่มเติม'}
              </button>
            )}
          </div>
        </div>
      )}

      {/* --- ORDER DETAIL BOTTOM SHEET --- */}
      <BottomSheet
        open={Boolean(selectedOrder)}
        onClose={closeOrderDetail}
        title={selectedOrder ? `ออเดอร์ ${selectedOrder.id.replace('ord-', '#')}` : 'รายละเอียดออเดอร์'}
        subtitle={selectedOrder ? `${selectedOrder.customer_name_snapshot || 'ลูกค้าทั่วไป'} · ${selectedOrder.date}` : undefined}
        headerExtra={
          selectedOrder ? (
            <span className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-xs font-bold ${statusClassMap[selectedOrder.status]}`}>
              {selectedOrder.status === 'delivered' && <Check className="size-3.5" aria-hidden="true" />}
              {statusTextMap[selectedOrder.status]}
            </span>
          ) : undefined
        }
        maxWidthClass="max-w-xl"
        footer={
          selectedOrder ? (
            <div className="space-y-2.5">
              {/* Primary Status Action(s) */}
              {selectedOrder.status === 'pending' && (
                <button
                  type="button"
                  disabled={updatingStatusOrderId === selectedOrder.id}
                  onClick={() => void handleQuickStatusChange(selectedOrder.id, 'confirmed')}
                  className="min-h-11 w-full rounded-xl bg-bark px-4 text-sm font-bold text-paper transition-colors duration-150 ease-out hover:bg-bark2 disabled:cursor-not-allowed disabled:opacity-50"
                >
                  {updatingStatusOrderId === selectedOrder.id ? 'กำลังอัปเดต...' : 'ยืนยันโอนเงินแล้ว'}
                </button>
              )}

              {selectedOrder.status === 'confirmed' && !isEditingSelectedDelivery && (
                <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                  <button
                    type="button"
                    onClick={() => {
                      startEditDelivery(selectedOrder.id);
                      window.setTimeout(() => {
                        deliverySectionRef.current?.scrollIntoView({ behavior: 'smooth', block: 'center' });
                      }, 80);
                    }}
                    className="flex min-h-11 items-center justify-center gap-1.5 rounded-xl bg-copper px-4 text-sm font-bold text-white transition-colors duration-150 ease-out hover:bg-bark2"
                  >
                    <Truck className="size-4" aria-hidden="true" />
                    {selectedOrder.delivery_type === 'shipping' ? 'ใส่เลขพัสดุ & ส่งแล้ว' : 'นัดรับ & ส่งแล้ว'}
                  </button>
                  <button
                    type="button"
                    disabled={updatingStatusOrderId === selectedOrder.id}
                    onClick={() => void handleQuickStatusChange(selectedOrder.id, 'shipped')}
                    className="min-h-11 rounded-xl border border-bark/15 bg-panel px-4 text-sm font-bold text-ink transition-colors duration-150 ease-out hover:bg-bark/10 disabled:cursor-not-allowed disabled:opacity-50"
                  >
                    {updatingStatusOrderId === selectedOrder.id ? 'กำลังอัปเดต...' : 'ส่งแล้วเลย'}
                  </button>
                </div>
              )}

              {selectedOrder.status === 'shipped' && (
                <button
                  type="button"
                  disabled={updatingStatusOrderId === selectedOrder.id}
                  onClick={() => void handleQuickStatusChange(selectedOrder.id, 'delivered')}
                  className="min-h-11 w-full rounded-xl bg-copper px-4 text-sm font-bold text-white transition-colors duration-150 ease-out hover:bg-bark2 disabled:cursor-not-allowed disabled:opacity-50"
                >
                  {updatingStatusOrderId === selectedOrder.id ? 'กำลังอัปเดต...' : 'ยืนยันส่งสำเร็จ'}
                </button>
              )}

              {/* Edit & Delete Actions */}
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => handleStartEditOrder(selectedOrder)}
                  className="flex min-h-11 items-center justify-center gap-1.5 rounded-xl border border-bark/15 bg-paper px-3 text-sm font-semibold text-ink transition-colors hover:bg-cream"
                >
                  <Edit3 className="size-4 text-copper" aria-hidden="true" />
                  แก้ไขออเดอร์
                </button>
                <button
                  type="button"
                  onClick={() => void handleDeleteOrder(selectedOrder)}
                  className="flex min-h-11 items-center justify-center gap-1.5 rounded-xl border border-clay/30 bg-clay/5 px-3 text-sm font-semibold text-clay transition-colors hover:bg-clay/15"
                >
                  <Trash2 className="size-4" aria-hidden="true" />
                  ลบออเดอร์
                </button>
              </div>
            </div>
          ) : undefined
        }
      >
        {selectedOrder && (
          <div className="space-y-4">
            {/* 4-Step Order Progress Stepper */}
            {(() => {
              const currentStepIdx = ORDER_PROGRESS_STEPS.findIndex(s => s.status === selectedOrder.status);
              const isAllDone = selectedOrder.status === 'delivered';
              return (
                <div className="rounded-2xl border border-bark/10 bg-cream px-3 py-3.5 sm:px-4">
                  <ol className="grid grid-cols-4 gap-1" aria-label="ความคืบหน้าสถานะออเดอร์">
                    {ORDER_PROGRESS_STEPS.map((step, idx) => {
                      const isCompleted = idx < currentStepIdx || (isAllDone && idx === currentStepIdx);
                      const isCurrent = idx === currentStepIdx;
                      const connectorDone = idx < currentStepIdx;
                      return (
                        <li
                          key={step.status}
                          aria-current={isCurrent ? 'step' : undefined}
                          className="relative flex flex-col items-center text-center"
                        >
                          {idx < ORDER_PROGRESS_STEPS.length - 1 && (
                            <span
                              aria-hidden="true"
                              className={`absolute left-1/2 top-3.5 h-0.5 w-full ${
                                connectorDone
                                  ? isAllDone
                                    ? 'bg-moss'
                                    : 'bg-copper'
                                  : 'bg-bark/15'
                              }`}
                            />
                          )}
                          <span
                            className={`relative z-10 grid size-7 place-items-center rounded-full text-xs font-bold tabular-nums transition-colors ${
                              isAllDone
                                ? isCurrent
                                  ? 'bg-moss text-bark ring-4 ring-moss/25'
                                  : 'bg-moss text-bark'
                                : isCurrent
                                  ? 'bg-bark text-paper ring-4 ring-copper/20'
                                  : isCompleted
                                    ? 'bg-copper text-white'
                                    : 'border-2 border-bark/20 bg-paper text-muted'
                            }`}
                          >
                            {isCompleted ? <Check className="size-3.5" aria-hidden="true" /> : idx + 1}
                          </span>
                          <span
                            className={`mt-1.5 text-xs leading-tight ${
                              isCurrent
                                ? 'font-bold text-ink'
                                : isCompleted
                                  ? 'font-semibold text-ink'
                                  : 'font-medium text-muted'
                            }`}
                          >
                            {step.label}
                          </span>
                        </li>
                      );
                    })}
                  </ol>
                </div>
              );
            })()}

            {/* Chat-Ready One-Tap Copy Button */}
            <button
              type="button"
              onClick={() => void handleCopyOrderSummary(selectedOrder, selectedOrderLines, selectedOrderNet, selectedOrderDelivery)}
              className="flex min-h-11 w-full items-center justify-center gap-2 rounded-xl border border-copper/35 bg-panel px-4 text-sm font-bold text-bark transition-colors hover:bg-bark/10"
            >
              <Copy className="size-4 text-copper" aria-hidden="true" />
              คัดลอกสรุปบิลส่งลูกค้า
            </button>

            {/* Metadata Pills */}
            <div className="flex flex-wrap items-center gap-2 text-xs">
              <span className="inline-flex items-center gap-1.5 rounded-lg border border-bark/10 bg-cream px-2.5 py-1 font-medium text-ink">
                <Users className="size-3.5 text-copper" aria-hidden="true" />
                {selectedOrder.customer_name_snapshot || 'ลูกค้าทั่วไป'}
              </span>
              <span className="inline-flex items-center gap-1.5 rounded-lg border border-bark/10 bg-cream px-2.5 py-1 font-medium text-muted tabular-nums">
                <Calendar className="size-3.5 text-tan" aria-hidden="true" />
                {selectedOrder.date}
              </span>
              <span className="rounded-lg border border-bark/10 bg-cream px-2.5 py-1 font-medium text-muted">
                ผ่าน {channelTextMap[selectedOrder.channel]}
              </span>
              <span className="rounded-lg border border-bark/10 bg-cream px-2.5 py-1 font-medium text-muted">
                {selectedOrder.delivery_type === 'shipping' ? 'ส่งพัสดุ' : 'นัดรับหน้าร้าน'}
              </span>
            </div>

            {/* Grouped Item List */}
            <div className="space-y-2.5 rounded-2xl border border-bark/10 bg-cream p-3.5">
              <div className="flex items-center justify-between border-b border-bark/10 pb-2 text-xs font-bold text-muted">
                <span>รายการสินค้า ({selectedOrder.items.length} ชิ้น)</span>
                <span>ยอดรวม</span>
              </div>
              <div className="divide-y divide-bark/10">
                {selectedOrderLines.map(({
                  key,
                  qty,
                  totalFinalPrice,
                  totalWac,
                  displayBrandName,
                  displayModelName,
                  displayVariantColor,
                  itemImage
                }) => (
                  <div key={key} className="flex items-center justify-between gap-3 py-2.5 first:pt-0 last:pb-0">
                    <div className="flex min-w-0 items-center gap-2.5">
                      {itemImage ? (
                        <img
                          src={itemImage}
                          alt={`${displayBrandName} ${displayModelName}`}
                          className="size-12 shrink-0 cursor-zoom-in rounded-xl border border-bark/15 object-cover transition-transform active:scale-95"
                          referrerPolicy="no-referrer"
                          title="คลิกเพื่อขยายดูรูปภาพ"
                          onClick={(e) => {
                            e.stopPropagation();
                            setPreviewImage(itemImage);
                            setPreviewTitle(`${displayBrandName} ${displayModelName}`);
                          }}
                        />
                      ) : (
                        <div className="grid size-12 shrink-0 place-items-center rounded-xl border border-bark/10 bg-panel text-tan">
                          <ImageIcon className="size-5" aria-hidden="true" />
                        </div>
                      )}
                      <div className="min-w-0">
                        <p className="truncate text-sm font-semibold text-ink">
                          {displayModelName}
                        </p>
                        <div className="mt-0.5 flex flex-wrap items-center gap-1.5 text-xs text-muted">
                          <span>สี {displayVariantColor}</span>
                          <span className="rounded-md bg-panel px-1.5 py-0.5 font-mono text-xs font-bold text-bark tabular-nums">
                            ×{qty}
                          </span>
                        </div>
                      </div>
                    </div>

                    <div className="shrink-0 text-right font-mono tabular-nums">
                      <div className="text-sm font-bold text-ink">
                        ฿{totalFinalPrice.toLocaleString()}
                      </div>
                      <div className="text-xs text-muted">
                        ต้นทุนเฉลี่ย: {hideFinancials ? MASKED_AMOUNT : `฿${Math.round(totalWac).toLocaleString()}`}
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </div>

            {/* Financial Breakdown */}
            <div className="space-y-2 rounded-2xl border border-bark/10 bg-cream p-4 text-sm">
              <div className="flex items-center justify-between text-muted">
                <span>ยอดรวมสินค้า</span>
                <span className="font-mono font-semibold text-ink tabular-nums">
                  ฿{selectedOrderSubtotal.toLocaleString()}
                </span>
              </div>

              {selectedOrder.discount > 0 && (
                <div className="flex items-center justify-between text-clay">
                  <span>ส่วนลดท้ายบิล</span>
                  <span className="font-mono font-semibold tabular-nums">
                    -฿{selectedOrder.discount.toLocaleString()}
                  </span>
                </div>
              )}

              {selectedOrder.delivery_type === 'shipping' && (selectedOrder.shipping_fee || 0) > 0 && (
                <div className="flex items-center justify-between text-muted">
                  <span>ลูกค้าจ่ายค่าส่ง</span>
                  <span className="font-mono font-semibold text-ink tabular-nums">
                    +฿{(selectedOrder.shipping_fee || 0).toLocaleString()}
                  </span>
                </div>
              )}

              <div className="flex items-center justify-between border-t border-bark/10 pt-2.5">
                <span className="font-bold text-ink">ยอดบิลรวมสุทธิ</span>
                <span className="font-mono text-lg font-extrabold text-ink tabular-nums">
                  ฿{selectedOrderNet.toLocaleString()}
                </span>
              </div>

              {/* Internal Cost & Profit block */}
              <div className="mt-2 space-y-1.5 rounded-xl border border-bark/10 bg-panel/60 p-3 text-xs">
                {selectedOrder.delivery_type === 'shipping' && (selectedOrder.shipping_cost || 0) > 0 && (
                  <div className="flex items-center justify-between text-muted">
                    <span>ร้านจ่ายขนส่งจริง</span>
                    <span className={`font-mono font-semibold tabular-nums ${hideFinancials ? 'text-muted' : 'text-clay'}`}>
                      {hideFinancials ? MASKED_AMOUNT : `-฿${(selectedOrder.shipping_cost || 0).toLocaleString()}`}
                    </span>
                  </div>
                )}
                <div className="flex items-center justify-between text-muted">
                  <span>ต้นทุนเฉลี่ยรวม</span>
                  <span className="font-mono font-semibold text-ink tabular-nums">
                    {hideFinancials ? MASKED_AMOUNT : `฿${Math.round(selectedOrderCogs).toLocaleString()}`}
                  </span>
                </div>
                <div className="flex items-center justify-between border-t border-bark/10 pt-1.5 text-sm font-bold">
                  <span className="text-ink">กำไรสุทธิออเดอร์</span>
                  <span
                    className={`font-mono tabular-nums ${
                      hideFinancials
                        ? 'text-muted'
                        : selectedOrderProfit < 0
                          ? 'text-clay'
                          : 'text-ink'
                    }`}
                  >
                    {hideFinancials
                      ? MASKED_AMOUNT
                      : `฿${selectedOrderProfit.toLocaleString('th-TH', { maximumFractionDigits: 1 })} (${selectedOrderMarginPct}%)`}
                  </span>
                </div>
              </div>
            </div>

            {/* Delivery / Pickup Section with Inline Editor */}
            <div ref={deliverySectionRef} className="space-y-3 rounded-2xl border border-bark/10 bg-paper p-4">
              <div className="flex items-center justify-between gap-2">
                <span className="flex items-center gap-1.5 text-sm font-bold text-ink">
                  <Truck className="size-4 text-copper" aria-hidden="true" />
                  {selectedOrder.delivery_type === 'shipping' ? 'ข้อมูลจัดส่งพัสดุ' : 'ข้อมูลนัดรับสินค้า'}
                </span>
                {!isEditingSelectedDelivery && (
                  <button
                    type="button"
                    onClick={() => startEditDelivery(selectedOrder.id)}
                    className="min-h-11 rounded-xl border border-bark/15 bg-cream px-3 text-xs font-bold text-bark transition-colors duration-150 ease-out hover:bg-panel"
                  >
                    แก้ไข
                  </button>
                )}
              </div>

              {isEditingSelectedDelivery ? (
                <div className="space-y-3 rounded-xl border border-copper/30 bg-cream p-3.5">
                  {selectedOrder.delivery_type === 'shipping' ? (
                    <div>
                      <label htmlFor="sheet-tracking-no" className="mb-1 block text-xs font-semibold text-muted">
                        เลขพัสดุ (Tracking Number)
                      </label>
                      <input
                        id="sheet-tracking-no"
                        type="text"
                        value={trackingNo}
                        onChange={(event) => setTrackingNo(event.target.value)}
                        placeholder="กรอกเลขพัสดุ เช่น TH0123456789"
                        className="min-h-11 w-full rounded-xl border border-bark/15 bg-paper px-3 font-mono text-sm text-ink outline-hidden focus:border-copper"
                      />
                    </div>
                  ) : (
                    <div>
                      <label htmlFor="order-pickup-date" className="mb-1 block text-xs font-semibold text-muted">
                        วันเวลานัดรับ
                      </label>
                      <div className="erp-date-field">
                        <input
                          id="order-pickup-date"
                          type="datetime-local"
                          value={pickupDate}
                          onChange={(event) => setPickupDate(event.target.value)}
                          className="rounded-xl border border-bark/15 bg-paper px-3 py-2 text-sm text-ink outline-hidden focus:border-copper"
                        />
                      </div>
                    </div>
                  )}

                  {selectedOrder.status === 'pending' || selectedOrder.status === 'confirmed' ? (
                    <div className="space-y-2 pt-1">
                      <button
                        type="button"
                        disabled={savingDelivery}
                        onClick={() => void handleSaveDeliveryInfo(selectedOrder.id, true)}
                        className="min-h-11 w-full rounded-xl bg-copper px-4 text-xs font-bold text-white transition-colors duration-150 ease-out hover:bg-bark2 disabled:cursor-not-allowed disabled:opacity-50"
                      >
                        {savingDelivery ? 'กำลังบันทึก...' : 'บันทึก & เปลี่ยนเป็นส่งแล้ว'}
                      </button>
                      <div className="grid grid-cols-2 gap-2">
                        <button
                          type="button"
                          onClick={() => setEditingDeliveryOrderId(null)}
                          className="min-h-11 rounded-xl border border-bark/15 bg-paper px-3 text-xs font-semibold text-muted transition-colors duration-150 ease-out hover:bg-panel hover:text-ink"
                        >
                          ยกเลิก
                        </button>
                        <button
                          type="button"
                          disabled={savingDelivery}
                          onClick={() => void handleSaveDeliveryInfo(selectedOrder.id, false)}
                          className="min-h-11 rounded-xl border border-bark/15 bg-panel px-3 text-xs font-bold text-ink transition-colors duration-150 ease-out hover:bg-bark/10 disabled:cursor-not-allowed disabled:opacity-50"
                        >
                          {savingDelivery ? 'กำลังบันทึก...' : 'บันทึกข้อมูลอย่างเดียว'}
                        </button>
                      </div>
                    </div>
                  ) : (
                    <div className="flex justify-end gap-2 pt-1">
                      <button
                        type="button"
                        onClick={() => setEditingDeliveryOrderId(null)}
                        className="min-h-11 rounded-xl border border-bark/15 bg-paper px-4 text-xs font-semibold text-muted transition-colors duration-150 ease-out hover:bg-panel hover:text-ink"
                      >
                        ยกเลิก
                      </button>
                      <button
                        type="button"
                        disabled={savingDelivery}
                        onClick={() => void handleSaveDeliveryInfo(selectedOrder.id, false)}
                        className="min-h-11 rounded-xl bg-copper px-5 text-xs font-bold text-white transition-colors duration-150 ease-out hover:bg-bark2 disabled:cursor-not-allowed disabled:opacity-50"
                      >
                        {savingDelivery ? 'กำลังบันทึก...' : 'บันทึกข้อมูลจัดส่ง'}
                      </button>
                    </div>
                  )}
                </div>
              ) : (
                <div className="space-y-2 text-sm text-muted">
                  {selectedOrder.delivery_type === 'shipping' ? (
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span>เลขพัสดุ</span>
                      <div className="flex items-center gap-2">
                        <strong className="font-mono text-ink tabular-nums">
                          {selectedOrderDelivery?.tracking?.trim() || '-'}
                        </strong>
                        {selectedOrderDelivery?.tracking?.trim() && (
                          <button
                            type="button"
                            onClick={() => void handleCopyTracking(selectedOrderDelivery.tracking)}
                            className="inline-flex min-h-11 items-center gap-1 rounded-xl border border-bark/15 bg-cream px-3 text-xs font-semibold text-bark transition-colors hover:bg-panel"
                          >
                            <Copy className="size-3.5 text-copper" aria-hidden="true" />
                            คัดลอก
                          </button>
                        )}
                      </div>
                    </div>
                  ) : (
                    <div className="flex items-center justify-between gap-2">
                      <span>เวลานัดรับ</span>
                      <strong className="font-mono text-ink tabular-nums">
                        {selectedOrderDelivery?.pickup_datetime || '-'}
                      </strong>
                    </div>
                  )}
                </div>
              )}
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

      {confirmDialog}
    </div>
  );
};
