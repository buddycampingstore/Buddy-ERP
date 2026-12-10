/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React from 'react';
import { DashboardSummary, OrderChannel, OrderStatus } from '../types';
import { SetupGuide } from './SetupGuide';
import { SetupProgress, SetupTargetTab } from '../lib/setupProgress';
import {
  TrendingUp,
  Package,
  ShoppingCart,
  DollarSign,
  Clock,
  TrendingDown,
  ChevronLeft,
  ChevronRight,
  ArrowUpRight,
  Plus,
  EyeOff
} from 'lucide-react';
import { getLocalYearMonth } from '../lib/finance';
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer
} from 'recharts';

export interface DashboardViewProps {
  summary: DashboardSummary | null;
  selectedMonth: string;
  loadingDashboard: boolean;
  onSelectMonth: (month: string) => void;
  setupProgress: SetupProgress;
  setupGuideReady: boolean;
  onNavigate: (tab: SetupTargetTab | 'dashboard') => void;
  onOpenPendingOrders: () => void;
  onOpenOrderById: (orderId: string) => void;
  onRestockVariant: (variantId: string) => void;
  onQuickCreateOrder: () => void;
  onQuickCreatePurchase: () => void;
  hideFinancials?: boolean;
}

const CARD_SURFACE_CLASS =
  'bg-paper rounded-2xl border border-bark/10 shadow-[0_1px_2px_rgba(54,36,15,0.06),0_4px_12px_-6px_rgba(54,36,15,0.08)]';

const CHANNEL_BAR_STYLES = [
  { bar: 'bg-copper', dot: 'bg-copper' },
  { bar: 'bg-bark', dot: 'bg-bark' },
  { bar: 'bg-tan', dot: 'bg-tan' },
  { bar: 'bg-muted', dot: 'bg-muted' }
];

const CHANNEL_LABELS: Record<OrderChannel, string> = {
  fb: 'Facebook',
  ig: 'Instagram',
  other: 'อื่นๆ'
};

const ORDER_STATUS_META: Record<OrderStatus, { label: string; className: string }> = {
  pending: {
    label: 'รอยืนยัน',
    className: 'bg-panel text-muted border border-bark/12'
  },
  confirmed: {
    label: 'แพ็คแล้ว/พร้อมส่ง',
    className: 'bg-copper/15 text-bark2 border border-copper/30'
  },
  shipped: {
    label: 'ส่งแล้ว',
    className: 'bg-caramel/15 text-bark2 border border-caramel/30'
  },
  delivered: {
    label: 'สำเร็จ',
    className: 'bg-moss/15 text-[#3f6212] border border-moss/35'
  }
};

const shiftYearMonth = (yearMonth: string, deltaMonths: number): string => {
  const [y, m] = yearMonth.split('-').map(Number);
  if (!y || !m) return getLocalYearMonth();
  const next = new Date(y, m - 1 + deltaMonths, 1);
  return getLocalYearMonth(next);
};

const formatThaiMonth = (yearMonth: string): string => {
  const [y, m] = yearMonth.split('-').map(Number);
  if (!y || !m) return yearMonth;
  return new Date(y, m - 1, 1).toLocaleDateString('th-TH', { month: 'short', year: 'numeric' });
};

const formatBaht = (amount: number): string => {
  const safeAmount = Number.isFinite(amount) ? amount : 0;
  return `฿${safeAmount.toLocaleString('th-TH', { minimumFractionDigits: 0, maximumFractionDigits: 0 })}`;
};

const formatYAxisTick = (value: number | string): string => {
  const num = Number(value);
  if (!Number.isFinite(num)) return String(value);
  const abs = Math.abs(num);
  if (abs >= 1000000) {
    const m = num / 1000000;
    return `${Number.isInteger(m) ? m : m.toFixed(1)}M`;
  }
  if (abs >= 1000) {
    const k = num / 1000;
    return `${Number.isInteger(k) ? k : k.toFixed(1)}k`;
  }
  return String(num);
};

interface TooltipEntry {
  name?: unknown;
  value?: unknown;
}

const toNumericValue = (value: unknown): number => {
  const first = Array.isArray(value) ? value[0] : value;
  const num = Number(first ?? 0);
  return Number.isFinite(num) ? num : 0;
};

interface SalesTooltipProps {
  active?: boolean;
  payload?: ReadonlyArray<TooltipEntry>;
  label?: React.ReactNode;
}

const SalesChartTooltip: React.FC<SalesTooltipProps> = ({ active, payload, label }) => {
  if (!active || !payload || payload.length === 0) return null;
  const rawValue = toNumericValue(payload[0]?.value);
  return (
    <div className="rounded-xl border border-bark2 bg-bark px-3 py-2 text-xs text-paper shadow-[0_12px_28px_-10px_rgba(54,36,15,0.45)]">
      <p className="font-medium text-sand tabular-nums">{label}</p>
      <p className="mt-0.5 text-sm font-bold text-paper tabular-nums">
        ยอดขาย {formatBaht(rawValue)}
      </p>
    </div>
  );
};

export const DashboardView: React.FC<DashboardViewProps> = ({
  summary,
  selectedMonth,
  loadingDashboard,
  onSelectMonth,
  setupProgress,
  setupGuideReady,
  onNavigate,
  onOpenPendingOrders,
  onOpenOrderById,
  onRestockVariant,
  onQuickCreateOrder,
  onQuickCreatePurchase,
  hideFinancials = false
}) => {
  const currentMonth = getLocalYearMonth();
  const isCurrentMonth = selectedMonth === currentMonth;

  if (!summary) {
    const skeletonBars = ['45%', '72%', '56%', '86%', '64%', '78%', '42%'];
    return (
      <div
        className="space-y-5 md:space-y-6"
        role="status"
        aria-live="polite"
        id="dashboard-skeleton"
      >
        <span className="sr-only">กำลังโหลดแดชบอร์ดภาพรวมร้าน...</span>

        {/* Header & Month Switcher Skeleton */}
        <div
          className="flex flex-col gap-3.5 md:flex-row md:items-end md:justify-between pb-3 border-b border-bark/10"
          aria-hidden="true"
        >
          <div className="space-y-2">
            <div className="h-7 w-36 rounded-xl erp-shimmer" />
            <div className="h-4 w-64 max-w-full rounded-lg erp-shimmer" />
          </div>
          <div className="h-[54px] w-full md:w-72 rounded-2xl border border-bark/10 bg-paper p-1.5 flex items-center justify-between gap-2 shadow-[0_1px_2px_rgba(54,36,15,0.06)]">
            <div className="h-9 w-20 rounded-xl erp-shimmer" />
            <div className="h-5 w-20 rounded-lg erp-shimmer" />
            <div className="h-9 w-20 rounded-xl erp-shimmer" />
          </div>
        </div>

        {/* Quick Actions Skeleton */}
        <div className="grid grid-cols-2 sm:flex sm:flex-wrap gap-2.5" aria-hidden="true">
          <div className="h-12 sm:w-44 rounded-xl erp-shimmer" />
          <div className="h-12 sm:w-44 rounded-xl border border-bark/10 bg-paper p-2 flex items-center justify-center shadow-[0_1px_2px_rgba(54,36,15,0.05)]">
            <div className="h-4 w-28 rounded-md erp-shimmer" />
          </div>
        </div>

        {/* KPI Cards Skeleton */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 md:gap-4" aria-hidden="true">
          {[0, 1, 2, 3].map(idx => (
            <div
              key={idx}
              className={`${CARD_SURFACE_CLASS} p-3.5 sm:p-4 md:p-5 flex flex-col justify-between gap-4 min-h-[124px]`}
            >
              <div className="flex items-start justify-between gap-2">
                <div className="h-3.5 w-24 max-w-[70%] rounded-md erp-shimmer" />
                <div className="size-8 rounded-xl erp-shimmer shrink-0" />
              </div>
              <div className="space-y-2">
                <div className="h-7 w-28 max-w-full rounded-lg erp-shimmer" />
                <div className="h-3 w-20 rounded-md erp-shimmer" />
              </div>
            </div>
          ))}
        </div>

        {/* Charts Skeleton */}
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-4 md:gap-6" aria-hidden="true">
          <div className={`${CARD_SURFACE_CLASS} p-4 md:p-5 lg:col-span-2 flex flex-col gap-4`}>
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <div className="size-7 rounded-lg erp-shimmer" />
                <div className="h-4 w-36 rounded-md erp-shimmer" />
              </div>
              <div className="h-3.5 w-16 rounded-md erp-shimmer" />
            </div>
            <div className="h-64 rounded-xl border border-bark/8 bg-cream/60 p-4 flex items-end gap-2.5">
              {skeletonBars.map((height, idx) => (
                <div
                  key={idx}
                  className="flex-1 rounded-t-lg erp-shimmer"
                  style={{ height }}
                />
              ))}
            </div>
          </div>

          <div className={`${CARD_SURFACE_CLASS} p-4 md:p-5 flex flex-col gap-4`}>
            <div className="flex items-center gap-2">
              <div className="size-7 rounded-lg erp-shimmer" />
              <div className="h-4 w-36 rounded-md erp-shimmer" />
            </div>
            <div className="h-3.5 w-full rounded-full erp-shimmer" />
            <div className="space-y-2.5">
              {[0, 1, 2].map(idx => (
                <div
                  key={idx}
                  className="flex items-center justify-between gap-2 rounded-xl border border-bark/8 bg-cream/60 px-3 py-2.5"
                >
                  <div className="flex items-center gap-2">
                    <div className="size-2.5 rounded-full erp-shimmer" />
                    <div className="h-3.5 w-20 rounded-md erp-shimmer" />
                  </div>
                  <div className="h-4 w-24 rounded-md erp-shimmer" />
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    );
  }

  const totalStockUnits = Number.isFinite(summary.stock_qty) ? summary.stock_qty : 0;
  const totalInventoryCost = Number.isFinite(summary.stock_value) ? summary.stock_value : 0;
  const monthSales = Number.isFinite(summary.month_sales) ? summary.month_sales : 0;
  const monthProfit = Number.isFinite(summary.month_profit) ? summary.month_profit : 0;
  const recentOrders = summary.recent_orders;
  const lowStockVariants = summary.low_stock_variants;
  const salesTrendData = summary.daily_sales;
  const channelItems = summary.channel_chart
    .map(item => ({
      name: item.name,
      value: Number.isFinite(item.value) ? Math.max(0, item.value) : 0
    }))
    .filter(item => item.value > 0)
    .sort((a, b) => b.value - a.value);
  const totalChannelSales = channelItems.reduce((acc, item) => acc + item.value, 0);
  const pendingOrdersCount = Number.isFinite(summary.pending_orders_count)
    ? summary.pending_orders_count
    : 0;
  const hasPendingOrders = pendingOrdersCount > 0;

  return (
    <div className="space-y-5 md:space-y-6" id="dashboard-container">
      {/* Header & Month Switcher */}
      <div className="flex flex-col gap-3.5 md:flex-row md:items-end md:justify-between pb-3 border-b border-bark/10">
        <div className="min-w-0">
          <h1 className="text-2xl font-bold text-ink tracking-tight" id="dashboard-title">
            ภาพรวมร้าน
          </h1>
          <p className="text-sm text-muted mt-0.5">
            ยอดขาย กำไร สต็อก และออเดอร์ที่ต้องจัดการ
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 w-full md:w-auto">
          <div className="inline-flex min-w-0 flex-1 md:flex-initial items-center justify-between rounded-2xl border border-bark/12 bg-paper p-1 shadow-[0_1px_2px_rgba(54,36,15,0.06)]">
            <button
              type="button"
              onClick={() => onSelectMonth(shiftYearMonth(selectedMonth, -1))}
              disabled={loadingDashboard}
              aria-label="เดือนก่อนหน้า"
              className="min-h-11 inline-flex items-center gap-1 rounded-xl px-2 sm:px-3 text-xs font-semibold text-bark whitespace-nowrap transition-colors duration-150 ease-out hover:bg-panel focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-copper disabled:opacity-35 disabled:cursor-not-allowed disabled:hover:bg-transparent"
            >
              <ChevronLeft className="size-4 shrink-0 text-copper" aria-hidden="true" />
              <span>เดือนก่อน</span>
            </button>

            <span className="min-w-0 flex-1 sm:flex-initial sm:min-w-28 px-1.5 text-center text-xs sm:text-sm font-bold text-ink tabular-nums truncate">
              {loadingDashboard ? 'กำลังโหลด…' : formatThaiMonth(selectedMonth)}
            </span>

            <button
              type="button"
              onClick={() => onSelectMonth(shiftYearMonth(selectedMonth, 1))}
              disabled={loadingDashboard || isCurrentMonth}
              aria-label="เดือนถัดไป"
              className="min-h-11 inline-flex items-center gap-1 rounded-xl px-2 sm:px-3 text-xs font-semibold text-bark whitespace-nowrap transition-colors duration-150 ease-out hover:bg-panel focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-copper disabled:opacity-35 disabled:cursor-not-allowed disabled:hover:bg-transparent"
            >
              <span>เดือนถัดไป</span>
              <ChevronRight className="size-4 shrink-0 text-copper" aria-hidden="true" />
            </button>
          </div>

          {!isCurrentMonth && (
            <button
              type="button"
              onClick={() => onSelectMonth(currentMonth)}
              disabled={loadingDashboard}
              className="min-h-11 rounded-2xl border border-copper/30 bg-panel px-4 text-xs font-semibold text-bark shadow-[0_1px_2px_rgba(54,36,15,0.05)] transition-colors duration-150 ease-out hover:bg-sand/45 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-copper disabled:opacity-40 disabled:cursor-not-allowed disabled:hover:bg-panel whitespace-nowrap"
            >
              เดือนนี้
            </button>
          )}
        </div>
      </div>

      {/* Quick Actions */}
      <div className="grid grid-cols-2 sm:flex sm:flex-wrap gap-2.5">
        <button
          type="button"
          onClick={onQuickCreateOrder}
          className="min-w-0 min-h-12 rounded-xl bg-copper hover:bg-bark2 text-white px-2.5 sm:px-4 text-xs sm:text-sm font-semibold shadow-[0_1px_2px_rgba(54,36,15,0.14),0_2px_8px_-3px_rgba(158,108,59,0.4)] transition-colors duration-150 ease-out focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-copper flex items-center justify-center gap-1.5 whitespace-nowrap"
        >
          <Plus className="size-4 shrink-0" aria-hidden="true" />
          <span className="truncate">สร้างออเดอร์ใหม่</span>
        </button>
        <button
          type="button"
          onClick={onQuickCreatePurchase}
          className="min-w-0 min-h-12 rounded-xl border border-bark/15 bg-paper text-bark hover:bg-panel px-2.5 sm:px-4 text-xs sm:text-sm font-semibold shadow-[0_1px_2px_rgba(54,36,15,0.06)] transition-colors duration-150 ease-out focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-copper flex items-center justify-center gap-1.5 whitespace-nowrap"
        >
          <Plus className="size-4 shrink-0 text-copper" aria-hidden="true" />
          <span className="truncate">รับสินค้าเข้าคลัง</span>
        </button>
      </div>

      {setupGuideReady && !setupProgress.isComplete && (
        <SetupGuide
          progress={setupProgress}
          onNavigate={onNavigate}
        />
      )}

      {/* KPI Cards Grid */}
      <div
        className={`grid grid-cols-2 lg:grid-cols-4 gap-3 md:gap-4 transition-opacity duration-200 ease-out ${
          loadingDashboard ? 'opacity-65' : 'opacity-100'
        }`}
        aria-busy={loadingDashboard || undefined}
        id="kpi-grid"
      >
        {/* Card 1: Monthly Sales */}
        <div
          className={`min-w-0 ${CARD_SURFACE_CLASS} p-3.5 sm:p-4 md:p-5 flex flex-col justify-between gap-3`}
          id="kpi-sales"
        >
          <div className="flex justify-between items-start gap-1.5">
            <span className="text-xs font-semibold text-muted leading-snug">ยอดขายเดือนนี้</span>
            <div className="p-2 bg-panel rounded-xl text-copper shrink-0">
              <TrendingUp className="size-4" aria-hidden="true" />
            </div>
          </div>
          <div className="min-w-0">
            <h3 className="text-lg sm:text-xl md:text-2xl font-bold text-ink tabular-nums tracking-tight truncate">
              {formatBaht(monthSales)}
            </h3>
            <p className="text-xs text-muted mt-1 tabular-nums truncate">
              ออเดอร์ในรอบ {summary.month}
            </p>
          </div>
        </div>

        {/* Card 2: Monthly Profit */}
        <div
          className={`min-w-0 ${CARD_SURFACE_CLASS} p-3.5 sm:p-4 md:p-5 flex flex-col justify-between gap-3`}
          id="kpi-profit"
        >
          <div className="flex justify-between items-start gap-1.5">
            <span className="text-xs font-semibold text-muted leading-snug">กำไรสุทธิเดือนนี้</span>
            <div
              className={`p-2 rounded-xl shrink-0 ${
                hideFinancials
                  ? 'bg-panel text-muted'
                  : monthProfit >= 0
                    ? 'bg-moss/15 text-[#3f6212]'
                    : 'bg-clay/10 text-clay'
              }`}
            >
              {hideFinancials ? (
                <EyeOff className="size-4" aria-hidden="true" />
              ) : (
                <DollarSign className="size-4" aria-hidden="true" />
              )}
            </div>
          </div>
          <div className="min-w-0">
            {hideFinancials ? (
              <>
                <h3
                  className="text-lg sm:text-xl md:text-2xl font-bold text-muted tracking-wider tabular-nums select-none"
                  aria-label="ซ่อนกำไรสุทธิ"
                >
                  ฿ •••••
                </h3>
                <p className="mt-1 inline-flex items-center gap-1 rounded-full bg-panel px-2 py-0.5 text-xs font-medium text-muted">
                  ซ่อนอยู่
                </p>
              </>
            ) : (
              <>
                <h3
                  className={`text-lg sm:text-xl md:text-2xl font-bold tabular-nums tracking-tight truncate ${
                    monthProfit >= 0 ? 'text-[#3f6212]' : 'text-clay'
                  }`}
                >
                  {formatBaht(monthProfit)}
                </h3>
                <p className="text-xs text-muted mt-1">หักต้นทุนเฉลี่ยแล้ว</p>
              </>
            )}
          </div>
        </div>

        {/* Card 3: Stock Value & Units */}
        <div
          className={`min-w-0 ${CARD_SURFACE_CLASS} p-3.5 sm:p-4 md:p-5 flex flex-col justify-between gap-3`}
          id="kpi-inventory"
        >
          <div className="flex justify-between items-start gap-1.5">
            <span className="text-xs font-semibold text-muted leading-snug">มูลค่าคลังสินค้าปัจจุบัน</span>
            <div className="p-2 bg-panel rounded-xl text-caramel shrink-0">
              <Package className="size-4" aria-hidden="true" />
            </div>
          </div>
          <div className="min-w-0">
            {hideFinancials ? (
              <div className="flex flex-wrap items-baseline gap-x-2 gap-y-1">
                <h3
                  className="text-lg sm:text-xl md:text-2xl font-bold text-muted tracking-wider tabular-nums select-none"
                  aria-label="ซ่อนมูลค่าคลังสินค้า"
                >
                  ฿ •••••
                </h3>
                <span className="rounded-full bg-panel px-2 py-0.5 text-xs font-medium text-muted">
                  ซ่อนอยู่
                </span>
              </div>
            ) : (
              <h3 className="text-lg sm:text-xl md:text-2xl font-bold text-ink tabular-nums tracking-tight truncate">
                {formatBaht(totalInventoryCost)}
              </h3>
            )}
            <p className="text-xs font-medium text-bark mt-1.5 tabular-nums">
              สะสม{' '}
              <span className="font-bold text-bark2 text-sm tabular-nums">
                {totalStockUnits.toLocaleString('th-TH')}
              </span>{' '}
              ชิ้นในคลัง
            </p>
          </div>
        </div>

        {/* Card 4: Pending Orders (Clickable) */}
        <button
          type="button"
          onClick={onOpenPendingOrders}
          className={`min-w-0 group p-3.5 sm:p-4 md:p-5 rounded-2xl border shadow-[0_1px_2px_rgba(54,36,15,0.06),0_4px_12px_-6px_rgba(54,36,15,0.08)] hover:shadow-[0_4px_14px_-4px_rgba(54,36,15,0.14)] flex flex-col justify-between gap-3 text-left transition-[background-color,border-color,box-shadow,transform] duration-150 ease-out active:scale-[0.99] motion-reduce:active:scale-100 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-copper min-h-[124px] ${
            hasPendingOrders
              ? 'bg-panel/75 border-copper/30 hover:border-copper/60 hover:bg-panel'
              : 'bg-paper border-bark/10 hover:border-copper/40 hover:bg-panel/50'
          }`}
          id="kpi-pending"
        >
          <div className="flex w-full justify-between items-start gap-1.5">
            <span className="text-xs font-semibold text-muted leading-snug">ออเดอร์รอดำเนินการ</span>
            <div
              className={`p-2 rounded-xl shrink-0 transition-colors duration-150 ease-out ${
                hasPendingOrders
                  ? 'bg-copper/15 text-copper group-hover:bg-copper group-hover:text-white'
                  : 'bg-panel text-copper group-hover:bg-copper/15'
              }`}
            >
              <Clock className="size-4" aria-hidden="true" />
            </div>
          </div>
          <div className="w-full min-w-0">
            <h3
              className={`text-lg sm:text-xl md:text-2xl font-bold tabular-nums tracking-tight truncate ${
                hasPendingOrders ? 'text-bark2' : 'text-ink'
              }`}
            >
              {pendingOrdersCount.toLocaleString('th-TH')} บิล
            </h3>
            <p className="text-xs text-bark mt-1 flex items-center gap-0.5 font-semibold group-hover:text-bark2 transition-colors duration-150 ease-out">
              ดูบิลที่ยังไม่สำเร็จ <ArrowUpRight className="size-3.5 shrink-0 text-copper" aria-hidden="true" />
            </p>
          </div>
        </button>
      </div>

      {/* Charts & Channel Breakdown Grid */}
      <div
        className={`grid grid-cols-1 lg:grid-cols-3 gap-4 md:gap-6 transition-opacity duration-200 ease-out ${
          loadingDashboard ? 'opacity-65' : 'opacity-100'
        }`}
        aria-busy={loadingDashboard || undefined}
        id="charts-grid"
      >
        {/* Daily Sales Trend BarChart */}
        <div
          className={`min-w-0 ${CARD_SURFACE_CLASS} p-4 md:p-5 lg:col-span-2 flex flex-col`}
          id="chart-trend-card"
        >
          <div className="flex items-center justify-between gap-2 mb-4">
            <h3 className="text-sm font-bold text-ink flex items-center gap-2 min-w-0">
              <span className="grid size-7 place-items-center rounded-lg bg-panel text-copper shrink-0">
                <TrendingUp className="size-4" aria-hidden="true" />
              </span>
              <span className="truncate">แนวโน้มยอดขายรายวัน</span>
            </h3>
            <span className="text-xs font-medium text-muted tabular-nums shrink-0">
              {formatThaiMonth(selectedMonth)}
            </span>
          </div>

          <div className="h-64 w-full flex-1">
            {salesTrendData.length > 0 ? (
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={salesTrendData} margin={{ top: 8, right: 8, left: 0, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#d8bf9d" strokeOpacity={0.55} />
                  <XAxis
                    dataKey="date"
                    stroke="#ac865f"
                    tick={{ fill: '#6f5c46', fontSize: 12 }}
                    tickLine={false}
                    axisLine={{ stroke: '#d8bf9d' }}
                  />
                  <YAxis
                    stroke="#ac865f"
                    tick={{ fill: '#6f5c46', fontSize: 12 }}
                    tickLine={false}
                    axisLine={false}
                    width={52}
                    tickFormatter={formatYAxisTick}
                  />
                  <Tooltip
                    cursor={{ fill: 'rgba(158, 108, 59, 0.10)' }}
                    content={({ active, payload, label }) => (
                      <SalesChartTooltip active={active} payload={payload} label={label} />
                    )}
                  />
                  <Bar
                    dataKey="ยอดขาย (บาท)"
                    fill="#9e6c3b"
                    activeBar={{ fill: '#36240f' }}
                    radius={[6, 6, 0, 0]}
                    maxBarSize={36}
                  />
                </BarChart>
              </ResponsiveContainer>
            ) : (
              <div className="h-full flex flex-col items-center justify-center text-center text-muted text-sm gap-3 rounded-xl bg-cream/80 border border-dashed border-bark/15 p-4">
                <p>
                  {setupProgress.hasSalesActivity
                    ? 'ยังไม่มีข้อมูลยอดขายในรอบนี้'
                    : 'ยอดขายจะแสดงหลังเปิดบิลแรก'}
                </p>
                {!isCurrentMonth ? (
                  <button
                    type="button"
                    onClick={() => onSelectMonth(currentMonth)}
                    className="min-h-11 rounded-xl border border-copper/30 bg-panel px-4 text-xs font-semibold text-bark transition-colors duration-150 ease-out hover:bg-sand/45 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-copper"
                  >
                    กลับไปเดือนนี้
                  </button>
                ) : setupProgress.activeStockQty > 0 ? (
                  <button
                    type="button"
                    onClick={onQuickCreateOrder}
                    className="min-h-11 rounded-xl bg-copper px-4 text-xs font-semibold text-white transition-colors duration-150 ease-out hover:bg-bark2 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-copper"
                  >
                    + สร้างออเดอร์ใหม่
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={onQuickCreatePurchase}
                    className="min-h-11 rounded-xl bg-panel px-4 text-xs font-semibold text-bark transition-colors duration-150 ease-out hover:bg-sand/50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-copper"
                  >
                    + รับสินค้าเข้าคลัง
                  </button>
                )}
              </div>
            )}
          </div>
        </div>

        {/* Channel Breakdown (Compact Stacked Proportion Bar) */}
        <div
          className={`min-w-0 ${CARD_SURFACE_CLASS} p-4 md:p-5 flex flex-col justify-between`}
          id="chart-channel-card"
        >
          <div>
            <div className="flex items-center justify-between gap-2 mb-4">
              <h3 className="text-sm font-bold text-ink flex items-center gap-2 min-w-0">
                <span className="grid size-7 place-items-center rounded-lg bg-panel text-copper shrink-0">
                  <ShoppingCart className="size-4" aria-hidden="true" />
                </span>
                <span className="truncate">สัดส่วนตามช่องทางขาย</span>
              </h3>
              {totalChannelSales > 0 && (
                <span className="text-xs font-semibold text-muted tabular-nums shrink-0">
                  รวม {formatBaht(totalChannelSales)}
                </span>
              )}
            </div>

            {channelItems.length > 0 && totalChannelSales > 0 ? (
              <div className="space-y-4">
                {/* Stacked horizontal proportion bar */}
                <div
                  className="flex h-3.5 w-full overflow-hidden rounded-full bg-panel gap-0.5"
                  role="img"
                  aria-label={channelItems
                    .map(item => {
                      const pct = Math.round((item.value / totalChannelSales) * 100);
                      return `${item.name} ${pct}% (${formatBaht(item.value)})`;
                    })
                    .join(', ')}
                >
                  {channelItems.map((item, index) => {
                    const style = CHANNEL_BAR_STYLES[index % CHANNEL_BAR_STYLES.length];
                    const widthPct = (item.value / totalChannelSales) * 100;
                    const displayPct = Math.round(widthPct);
                    return (
                      <div
                        key={`${item.name}-${index}`}
                        className={`h-full first:rounded-l-full last:rounded-r-full ${style.bar}`}
                        style={{ width: `${widthPct}%` }}
                        title={`${item.name} ${displayPct}% (${formatBaht(item.value)})`}
                      />
                    );
                  })}
                </div>

                {/* Compact breakdown rows */}
                <div className="space-y-2">
                  {channelItems.map((item, index) => {
                    const style = CHANNEL_BAR_STYLES[index % CHANNEL_BAR_STYLES.length];
                    const displayPct = Math.round((item.value / totalChannelSales) * 100);
                    return (
                      <div
                        key={`${item.name}-${index}`}
                        className="flex items-center justify-between gap-2 rounded-xl border border-bark/8 bg-cream/75 px-3 py-2.5"
                      >
                        <div className="flex items-center gap-2 min-w-0">
                          <span
                            className={`size-2.5 rounded-full shrink-0 ${style.dot}`}
                            aria-hidden="true"
                          />
                          <span className="text-xs font-semibold text-ink truncate">
                            {item.name}
                          </span>
                        </div>
                        <div className="flex items-center gap-2 shrink-0 tabular-nums">
                          <span className="rounded-full bg-panel px-2 py-0.5 text-xs font-bold text-bark">
                            {displayPct}%
                          </span>
                          <span className="text-xs font-semibold text-muted">
                            {formatBaht(item.value)}
                          </span>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            ) : (
              <div className="min-h-36 flex items-center justify-center rounded-xl bg-cream/80 border border-dashed border-bark/15 p-4 text-muted text-sm text-center">
                {setupProgress.hasSalesActivity
                  ? 'ยังไม่มีข้อมูลช่องทางขายในรอบนี้'
                  : 'ช่องทางขายจะแสดงหลังเปิดบิลแรก'}
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Recent Orders & Low Stock Alerts */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 md:gap-6" id="dashboard-activity-grid">
        {/* Recent Orders */}
        <div
          className={`min-w-0 ${CARD_SURFACE_CLASS} p-4 md:p-5 flex flex-col`}
          id="recent-orders-card"
        >
          <div className="flex justify-between items-center gap-2 mb-3">
            <h3 className="text-sm font-bold text-ink flex items-center gap-2 min-w-0">
              <span className="grid size-7 place-items-center rounded-lg bg-panel text-copper shrink-0">
                <Clock className="size-4" aria-hidden="true" />
              </span>
              <span className="truncate">ออเดอร์ล่าสุด</span>
            </h3>
            <button
              type="button"
              onClick={() => onNavigate('orders')}
              className="min-h-11 inline-flex items-center gap-1 rounded-xl px-3 -mr-2 text-xs font-semibold text-bark2 transition-colors duration-150 ease-out hover:bg-panel hover:text-ink focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-copper shrink-0"
            >
              <span>ดูทั้งหมด</span>
              <ArrowUpRight className="size-3.5 text-copper" aria-hidden="true" />
            </button>
          </div>

          {recentOrders.length > 0 ? (
            <>
              {/* Mobile compact card list */}
              <div className="space-y-2.5 md:hidden">
                {recentOrders.map(order => {
                  const statusMeta = ORDER_STATUS_META[order.status] ?? ORDER_STATUS_META.pending;
                  const channelLabel = CHANNEL_LABELS[order.channel] ?? 'อื่นๆ';
                  const shortId = order.id.replace('ord-', '#');
                  return (
                    <button
                      key={order.id}
                      type="button"
                      onClick={() => onOpenOrderById(order.id)}
                      className="w-full min-h-[64px] flex items-center justify-between gap-3 rounded-xl border border-bark/10 bg-cream/75 px-3.5 py-3 text-left transition-[background-color,border-color,transform] duration-150 ease-out hover:border-copper/40 hover:bg-panel/60 active:scale-[0.99] motion-reduce:active:scale-100 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-copper"
                    >
                      <div className="min-w-0 space-y-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="text-sm font-bold text-ink tabular-nums">
                            {order.date}
                          </span>
                          <span
                            className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-semibold whitespace-nowrap ${statusMeta.className}`}
                          >
                            {statusMeta.label}
                          </span>
                        </div>
                        <p className="text-xs text-muted truncate">
                          <span>ผ่าน {channelLabel}</span>
                          <span className="mx-1.5 text-tan" aria-hidden="true">·</span>
                          <span className="font-mono text-muted tabular-nums">{shortId}</span>
                        </p>
                      </div>
                      <div className="flex items-center gap-1.5 shrink-0">
                        <span className="text-sm font-bold text-ink tabular-nums">
                          {formatBaht(order.total)}
                        </span>
                        <ChevronRight className="size-4 text-tan" aria-hidden="true" />
                      </div>
                    </button>
                  );
                })}
              </div>

              {/* Desktop / Tablet table */}
              <div className="hidden md:block overflow-x-auto">
                <table className="w-full text-left text-xs text-muted border-collapse">
                  <thead>
                    <tr className="border-b border-bark/10 bg-panel/65 text-muted font-semibold">
                      <th className="py-2.5 px-3 rounded-l-xl">วันที่ / ช่องทาง</th>
                      <th className="py-2.5 px-3 text-right">ยอดรวม</th>
                      <th className="py-2.5 px-3 text-center rounded-r-xl">สถานะ</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-bark/8">
                    {recentOrders.map(order => {
                      const statusMeta = ORDER_STATUS_META[order.status] ?? ORDER_STATUS_META.pending;
                      const channelLabel = CHANNEL_LABELS[order.channel] ?? 'อื่นๆ';
                      const shortId = order.id.replace('ord-', '#');
                      return (
                        <tr
                          key={order.id}
                          tabIndex={0}
                          onClick={() => onOpenOrderById(order.id)}
                          onKeyDown={(e) => {
                            if (e.key === 'Enter' || e.key === ' ') {
                              e.preventDefault();
                              onOpenOrderById(order.id);
                            }
                          }}
                          className="hover:bg-panel/50 cursor-pointer transition-colors duration-150 ease-out focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-copper focus-visible:bg-panel/60"
                          title="คลิกเพื่อดูและจัดการบิลนี้"
                        >
                          <td className="py-3 px-3">
                            <div className="font-semibold text-ink tabular-nums">{order.date}</div>
                            <div className="text-xs text-muted flex items-center gap-1.5 mt-0.5">
                              <span>ผ่าน {channelLabel}</span>
                              <span className="text-tan" aria-hidden="true">·</span>
                              <span className="font-mono text-muted tabular-nums">{shortId}</span>
                            </div>
                          </td>
                          <td className="py-3 px-3 text-right text-sm font-bold text-ink tabular-nums whitespace-nowrap">
                            {formatBaht(order.total)}
                          </td>
                          <td className="py-3 px-3 text-center whitespace-nowrap">
                            <span
                              className={`inline-block rounded-full px-2.5 py-0.5 text-xs font-semibold ${statusMeta.className}`}
                            >
                              {statusMeta.label}
                            </span>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </>
          ) : (
            <div className="min-h-44 flex-1 flex flex-col items-center justify-center gap-3 rounded-xl border border-dashed border-bark/15 bg-cream/80 p-5 text-center text-sm text-muted">
              <p>
                {setupProgress.hasSalesActivity ? 'ยังไม่มีออเดอร์ล่าสุด' : 'ยังไม่มีออเดอร์แรก'}
              </p>
              {setupProgress.activeStockQty > 0 ? (
                <button
                  type="button"
                  onClick={onQuickCreateOrder}
                  className="min-h-11 rounded-xl bg-copper px-4 text-xs font-semibold text-white transition-colors duration-150 ease-out hover:bg-bark2 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-copper"
                >
                  + สร้างออเดอร์ใหม่
                </button>
              ) : (
                <button
                  type="button"
                  onClick={onQuickCreatePurchase}
                  className="min-h-11 rounded-xl bg-panel px-4 text-xs font-semibold text-bark transition-colors duration-150 ease-out hover:bg-sand/50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-copper"
                >
                  + รับสินค้าเข้าคลัง
                </button>
              )}
            </div>
          )}
        </div>

        {/* Low Stock Alerts */}
        <div
          className={`min-w-0 ${CARD_SURFACE_CLASS} p-4 md:p-5 flex flex-col`}
          id="low-stock-card"
        >
          <div className="flex flex-wrap items-center justify-between gap-2 mb-4">
            <h3 className="text-sm font-bold text-ink flex items-center gap-2 min-w-0">
              <span className="grid size-7 place-items-center rounded-lg bg-clay/12 text-clay shrink-0">
                <TrendingDown className="size-4" aria-hidden="true" />
              </span>
              <span className="truncate">แจ้งเตือนสต็อกเหลือน้อย (≤ 3 ชิ้น)</span>
            </h3>
            {lowStockVariants.length > 0 && (
              <span className="rounded-full bg-clay/12 px-2.5 py-0.5 text-xs font-bold text-clay tabular-nums shrink-0">
                {lowStockVariants.length} รายการ
              </span>
            )}
          </div>

          {lowStockVariants.length > 0 ? (
            <div className="space-y-2.5">
              {lowStockVariants.map(variant => {
                const isOutOfStock = variant.qty_in_stock === 0;
                return (
                  <div
                    key={variant.id}
                    className={`flex items-center justify-between gap-3 rounded-xl border p-3.5 ${
                      isOutOfStock
                        ? 'bg-clay/8 border-clay/25'
                        : 'bg-panel/80 border-copper/20'
                    }`}
                  >
                    <div className="min-w-0">
                      <p className="text-sm font-semibold text-ink truncate">{variant.name}</p>
                      <p
                        className={`text-xs font-bold mt-0.5 tabular-nums ${
                          isOutOfStock ? 'text-clay' : 'text-bark2'
                        }`}
                      >
                        {isOutOfStock
                          ? 'หมดสต็อก (0 ชิ้น)'
                          : `เหลือ ${variant.qty_in_stock.toLocaleString('th-TH')} ชิ้น`}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => onRestockVariant(variant.id)}
                      className="shrink-0 min-h-11 inline-flex items-center gap-1 rounded-xl border border-copper/30 bg-paper px-3.5 text-xs font-semibold text-bark shadow-[0_1px_2px_rgba(54,36,15,0.05)] transition-colors duration-150 ease-out hover:border-copper hover:bg-copper hover:text-white focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-copper"
                    >
                      <Plus className="size-3.5 shrink-0" aria-hidden="true" />
                      <span>รับเข้าเพิ่ม</span>
                    </button>
                  </div>
                );
              })}
            </div>
          ) : (
            <div className="min-h-44 flex-1 flex flex-col items-center justify-center text-center text-muted bg-cream/80 rounded-xl border border-dashed border-bark/15 p-5">
              <Package className="size-8 text-tan mb-2" aria-hidden="true" />
              {setupProgress.activeVariantCount === 0 ? (
                <>
                  <p className="text-sm font-medium text-muted">ยังไม่มีสินค้าให้ติดตามสต็อก</p>
                  <button
                    type="button"
                    onClick={() => onNavigate('products')}
                    className="mt-3 min-h-11 rounded-xl bg-panel px-4 text-xs font-semibold text-bark transition-colors duration-150 ease-out hover:bg-sand/50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-copper"
                  >
                    ไปเพิ่มสินค้า
                  </button>
                </>
              ) : setupProgress.activeStockQty === 0 ? (
                <>
                  <p className="text-sm font-medium text-muted">ยังไม่มีสต็อกพร้อมขาย</p>
                  <button
                    type="button"
                    onClick={onQuickCreatePurchase}
                    className="mt-3 min-h-11 rounded-xl bg-panel px-4 text-xs font-semibold text-bark transition-colors duration-150 ease-out hover:bg-sand/50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-copper"
                  >
                    รับสินค้าเข้าคลัง
                  </button>
                </>
              ) : (
                <p className="text-sm font-medium text-muted">สต็อกเพียงพอทุกรุ่น</p>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
