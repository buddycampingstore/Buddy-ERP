/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React from 'react';
import { DashboardSummary } from '../types';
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
  Plus
} from 'lucide-react';
import { getLocalYearMonth } from '../lib/finance';
import { 
  BarChart, 
  Bar, 
  XAxis, 
  YAxis, 
  Tooltip, 
  ResponsiveContainer, 
  PieChart, 
  Pie, 
  Cell,
  Legend
} from 'recharts';

interface DashboardViewProps {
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
}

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
  onQuickCreatePurchase
}) => {
  const COLORS = ['#047857', '#10b981', '#6ee7b7'];
  const currentMonth = getLocalYearMonth();
  const isCurrentMonth = selectedMonth === currentMonth;

  if (!summary) {
    return (
      <div className="min-h-[360px] flex items-center justify-center text-sm font-semibold text-slate-500">
        กำลังโหลดแดชบอร์ด...
      </div>
    );
  }

  const totalStockUnits = summary.stock_qty;
  const totalInventoryCost = summary.stock_value;
  const monthSales = summary.month_sales;
  const monthProfit = summary.month_profit;
  const recentOrders = summary.recent_orders;
  const lowStockVariants = summary.low_stock_variants;
  const channelChartData = summary.channel_chart;
  const salesTrendData = summary.daily_sales;

  return (
    <div className="space-y-6" id="dashboard-container">
      {/* Page Title */}
      <div className="flex flex-col gap-3 md:flex-row md:items-center md:justify-between py-2 border-b border-slate-100">
        <div>
          <h1 className="text-2xl font-bold text-slate-800 tracking-tight" id="dashboard-title">
            ภาพรวมร้าน
          </h1>
          <p className="text-slate-600 text-sm">ยอดขาย กำไร สต็อก และออเดอร์ที่ต้องจัดการ</p>
        </div>
        <div className="flex flex-wrap items-center gap-1.5 self-start md:self-auto">
          <div className="inline-flex items-center rounded-xl border border-slate-200 bg-white p-1 shadow-2xs">
            <button
              type="button"
              onClick={() => onSelectMonth(shiftYearMonth(selectedMonth, -1))}
              disabled={loadingDashboard}
              aria-label="เดือนก่อนหน้า"
              className="grid size-9 place-items-center rounded-lg text-slate-600 transition-colors hover:bg-slate-100 disabled:opacity-40"
            >
              <ChevronLeft className="size-4" aria-hidden="true" />
            </button>
            <span className="min-w-28 px-2 text-center text-xs font-bold text-slate-800 tabular-nums">
              {loadingDashboard ? 'กำลังโหลด…' : formatThaiMonth(selectedMonth)}
            </span>
            <button
              type="button"
              onClick={() => onSelectMonth(shiftYearMonth(selectedMonth, 1))}
              disabled={loadingDashboard || isCurrentMonth}
              aria-label="เดือนถัดไป"
              className="grid size-9 place-items-center rounded-lg text-slate-600 transition-colors hover:bg-slate-100 disabled:opacity-30"
            >
              <ChevronRight className="size-4" aria-hidden="true" />
            </button>
          </div>
          {!isCurrentMonth && (
            <button
              type="button"
              onClick={() => onSelectMonth(currentMonth)}
              disabled={loadingDashboard}
              className="min-h-11 rounded-xl border border-emerald-200 bg-emerald-50 px-3 text-xs font-semibold text-emerald-800 transition-colors hover:bg-emerald-100"
            >
              เดือนนี้
            </button>
          )}
        </div>
      </div>

      {/* Quick Actions */}
      <div className="flex flex-wrap gap-2">
        <button
          type="button"
          onClick={onQuickCreateOrder}
          className="min-h-11 rounded-xl bg-emerald-700 px-4 text-xs font-semibold text-white shadow-2xs transition-colors hover:bg-emerald-800 flex items-center gap-1.5"
        >
          <Plus className="size-4" aria-hidden="true" /> สร้างออเดอร์ใหม่
        </button>
        <button
          type="button"
          onClick={onQuickCreatePurchase}
          className="min-h-11 rounded-xl border border-slate-200 bg-white px-4 text-xs font-semibold text-slate-700 shadow-2xs transition-colors hover:bg-slate-50 flex items-center gap-1.5"
        >
          <Plus className="size-4" aria-hidden="true" /> รับสินค้าเข้าคลัง
        </button>
      </div>

      {setupGuideReady && !setupProgress.isComplete && (
        <SetupGuide
          progress={setupProgress}
          onNavigate={onNavigate}
        />
      )}

      {/* KPI Cards Grid */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4" id="kpi-grid">
        {/* Card 1: Monthly Sales */}
        <div className="bg-white p-4 rounded-2xl shadow-xs border border-slate-100 flex flex-col justify-between" id="kpi-sales">
          <div className="flex justify-between items-start">
            <span className="text-slate-500 text-xs font-medium">ยอดขายเดือนนี้</span>
            <div className="p-2 bg-emerald-50 rounded-lg text-emerald-600">
              <TrendingUp className="w-4 h-4" />
            </div>
          </div>
          <div className="mt-3">
            <h3 className="text-lg md:text-2xl font-bold text-slate-800">
              ฿{monthSales.toLocaleString('th-TH', { minimumFractionDigits: 0, maximumFractionDigits: 0 })}
            </h3>
            <p className="text-xs text-slate-400 mt-1">ออเดอร์ในรอบ {summary.month}</p>
          </div>
        </div>

        {/* Card 2: Monthly Profit */}
        <div className="bg-white p-4 rounded-2xl shadow-xs border border-slate-100 flex flex-col justify-between" id="kpi-profit">
          <div className="flex justify-between items-start">
            <span className="text-slate-500 text-xs font-medium">กำไรสุทธิเดือนนี้</span>
            <div className="p-2 bg-emerald-50 rounded-lg text-emerald-700">
              <DollarSign className="w-4 h-4" />
            </div>
          </div>
          <div className="mt-3">
            <h3 className={`text-lg md:text-2xl font-bold ${monthProfit >= 0 ? 'text-emerald-700' : 'text-rose-600'}`}>
              ฿{monthProfit.toLocaleString('th-TH', { minimumFractionDigits: 0, maximumFractionDigits: 0 })}
            </h3>
            <p className="text-xs text-slate-400 mt-1">หักต้นทุน WAC ในบิลเรียบร้อย</p>
          </div>
        </div>

        {/* Card 3: Stock Value */}
        <div className="bg-white p-4 rounded-2xl shadow-xs border border-slate-100 flex flex-col justify-between" id="kpi-inventory">
          <div className="flex justify-between items-start">
            <span className="text-slate-500 text-xs font-medium">มูลค่าคลังสินค้าปัจจุบัน</span>
            <div className="p-2 bg-amber-50 rounded-lg text-amber-600">
              <Package className="w-4 h-4" />
            </div>
          </div>
          <div className="mt-3">
            <h3 className="text-lg md:text-2xl font-bold text-slate-800">
              ฿{totalInventoryCost.toLocaleString('th-TH', { minimumFractionDigits: 0, maximumFractionDigits: 0 })}
            </h3>
            <p className="text-xs text-slate-500 mt-1">
              สะสม <span className="font-bold text-amber-600">{totalStockUnits}</span> ตัวในคลัง
            </p>
          </div>
        </div>

        {/* Card 4: Pending Task (Clickable) */}
        <button
          type="button"
          onClick={onOpenPendingOrders}
          className="group bg-white p-4 rounded-2xl shadow-xs border border-slate-100 hover:border-amber-300 hover:bg-amber-50/30 flex flex-col justify-between text-left transition-colors"
          id="kpi-pending"
        >
          <div className="flex w-full justify-between items-start">
            <span className="text-slate-500 text-xs font-medium">ออเดอร์รอดำเนินการ</span>
            <div className="p-2 bg-amber-50 rounded-lg text-amber-700 group-hover:bg-amber-100 transition-colors">
              <Clock className="w-4 h-4" />
            </div>
          </div>
          <div className="mt-3 w-full">
            <h3 className="text-lg md:text-2xl font-bold text-amber-800">
              {summary.pending_orders_count} บิล
            </h3>
            <p className="text-xs text-amber-700/80 mt-1 flex items-center gap-0.5 font-medium">
              ดูรายการรอส่ง <ArrowUpRight className="size-3.5" aria-hidden="true" />
            </p>
          </div>
        </button>
      </div>

      {/* Charts Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6" id="charts-grid">
        {/* Trend chart card */}
        <div className="bg-white p-5 rounded-2xl border border-slate-100 shadow-xs lg:col-span-2 flex flex-col" id="chart-trend-card">
          <h3 className="text-sm font-semibold text-slate-700 mb-4 flex items-center gap-2">
            <TrendingUp className="w-4 h-4 text-emerald-700" />
            แนวโน้มยอดขายรายวัน
          </h3>
          <div className="h-64 w-full flex-1">
            {salesTrendData.length > 0 ? (
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={salesTrendData} margin={{ top: 10, right: 10, left: 0, bottom: 0 }}>
                  <XAxis dataKey="date" stroke="#94a3b8" fontSize={11} tickLine={false} />
                  <YAxis stroke="#94a3b8" fontSize={11} tickLine={false} />
                  <Tooltip formatter={(value) => [`฿${value.toLocaleString()}`, 'ยอดขาย']} />
                  <Bar dataKey="ยอดขาย (บาท)" fill="#047857" radius={[4, 4, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            ) : (
              <div className="h-full flex flex-col items-center justify-center text-center text-slate-400 text-sm gap-2">
                <p>{setupProgress.hasSalesActivity ? 'ยังไม่มีข้อมูลยอดขายในรอบนี้' : 'ยอดขายจะแสดงหลังเปิดบิลแรก'}</p>
                {!setupProgress.hasSalesActivity && setupProgress.activeStockQty > 0 && (
                  <button
                    type="button"
                    onClick={() => onNavigate('orders')}
                    className="text-xs font-bold text-emerald-700 hover:text-emerald-800"
                  >
                    เปิดบิลขาย
                  </button>
                )}
              </div>
            )}
          </div>
        </div>

        {/* Channel break down */}
        <div className="bg-white p-5 rounded-2xl border border-slate-100 shadow-xs flex flex-col" id="chart-channel-card">
          <h3 className="text-sm font-semibold text-slate-700 mb-4 flex items-center gap-2">
            <ShoppingCart className="w-4 h-4 text-pink-500" />
            สัดส่วนตามช่องทางขาย
          </h3>
          <div className="h-48 w-full flex-1 flex items-center justify-center">
            {channelChartData.length > 0 ? (
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie
                    data={channelChartData}
                    cx="50%"
                    cy="50%"
                    innerRadius={45}
                    outerRadius={65}
                    paddingAngle={3}
                    dataKey="value"
                  >
                    {channelChartData.map((entry, index) => (
                      <Cell key={`cell-${index}`} fill={COLORS[index % COLORS.length]} />
                    ))}
                  </Pie>
                  <Tooltip formatter={(value) => [`฿${value.toLocaleString()}`, 'ยอดขาย']} />
                  <Legend verticalAlign="bottom" height={36} iconSize={8} wrapperStyle={{ fontSize: '11px' }} />
                </PieChart>
              </ResponsiveContainer>
            ) : (
              <div className="text-slate-400 text-sm text-center">
                {setupProgress.hasSalesActivity ? 'ยังไม่มีข้อมูลช่องทางขายในรอบนี้' : 'ช่องทางขายจะแสดงหลังเปิดบิลแรก'}
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Grid for Table Activity & Low stock */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6" id="dashboard-activity-grid">
        {/* Recent Orders Table */}
        <div className="bg-white p-5 rounded-2xl border border-slate-100 shadow-xs" id="recent-orders-card">
          <div className="flex justify-between items-center mb-4">
            <h3 className="text-sm font-semibold text-slate-700 flex items-center gap-2">
              <Clock className="w-4 h-4 text-emerald-700" />
              ออเดอร์ล่าสุด
            </h3>
            <button 
              onClick={() => onNavigate('orders')}
              className="text-xs text-emerald-700 hover:underline hover:text-emerald-800 font-medium"
            >
              ดูทั้งหมด
            </button>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs text-slate-600 border-collapse">
              <thead>
                <tr className="border-b border-slate-100 text-slate-400 font-medium bg-slate-50/50">
                  <th className="py-2 px-3 rounded-l-lg">รหัสบิล</th>
                  <th className="py-2 px-3">วันที่ / ช่องทาง</th>
                  <th className="py-2 px-3 text-right">ยอดรวม</th>
                  <th className="py-2 px-3 text-center rounded-r-lg">สถานะ</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {recentOrders.length > 0 ? (
                  recentOrders.map(order => {
                    const totalVal = order.total;
                    
                    // State coloring
                    const statusClassMap = {
                      'pending': 'bg-slate-100 text-slate-600',
                      'confirmed': 'bg-amber-50 text-amber-600 border border-amber-100',
                      'shipped': 'bg-blue-50 text-blue-600 border border-blue-100',
                      'delivered': 'bg-emerald-50 text-emerald-600 border border-emerald-100'
                    };

                    const statusTextMap = {
                      'pending': 'รอยืนยัน',
                      'confirmed': 'แพ็คแล้ว/พร้อมส่ง',
                      'shipped': 'ส่งแล้ว',
                      'delivered': 'สำเร็จ'
                    };

                    return (
                      <tr
                        key={order.id}
                        onClick={() => onOpenOrderById(order.id)}
                        className="hover:bg-emerald-50/40 cursor-pointer transition-colors"
                        title="คลิกเพื่อดูและจัดการบิลนี้"
                      >
                        <td className="py-3 px-3 font-mono text-[11px] font-semibold text-emerald-800">
                          {order.id.replace('ord-', '#')}
                        </td>
                        <td className="py-3 px-3">
                          <div className="font-semibold text-slate-700">{order.date}</div>
                          <div className="text-[11px] text-slate-500">ผ่าน {order.channel === 'fb' ? 'Facebook' : order.channel === 'ig' ? 'Instagram' : 'อื่นๆ'}</div>
                        </td>
                        <td className="py-3 px-3 text-right font-semibold text-slate-800 tabular-nums">
                          ฿{totalVal.toLocaleString()}
                        </td>
                        <td className="py-3 px-3 text-center">
                          <span className={`inline-block text-[11px] px-2.5 py-0.5 rounded-full font-medium ${statusClassMap[order.status]}`}>
                            {statusTextMap[order.status]}
                          </span>
                        </td>
                      </tr>
                    );
                  })
                ) : (
                  <tr>
                    <td colSpan={4} className="text-center py-6 text-slate-400">
                      {setupProgress.hasSalesActivity ? 'ยังไม่มีออเดอร์ล่าสุด' : 'ยังไม่มีออเดอร์แรก'}
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>

        {/* Low Stock Alerts */}
        <div className="bg-white p-5 rounded-2xl border border-slate-100 shadow-xs" id="low-stock-card">
          <h3 className="text-sm font-semibold text-slate-700 mb-4 flex items-center gap-2">
            <TrendingDown className="w-4 h-4 text-rose-500" />
            แจ้งเตือนสต็อกเหลือน้อย (≤ 3 ตัว)
          </h3>
          {lowStockVariants.length > 0 ? (
            <div className="space-y-3">
              {lowStockVariants.map(variant => (
                <div 
                  key={variant.id} 
                  className="flex items-center justify-between gap-3 p-3 bg-rose-50/40 border border-rose-100/70 rounded-xl"
                >
                  <div className="min-w-0 text-xs">
                    <p className="font-semibold text-slate-800 truncate">{variant.name}</p>
                    <p className="text-[11px] text-rose-600 font-semibold mt-0.5">
                      {variant.qty_in_stock === 0 ? 'หมดสต็อก' : `เหลือ ${variant.qty_in_stock} ชิ้น`}
                    </p>
                  </div>
                  <button 
                    type="button"
                    onClick={() => onRestockVariant(variant.id)}
                    className="shrink-0 min-h-9 rounded-lg border border-emerald-200 bg-white px-3 text-xs font-semibold text-emerald-700 transition-colors hover:bg-emerald-50"
                  >
                    + รับเข้าเพิ่ม
                  </button>
                </div>
              ))}
            </div>
          ) : (
            <div className="h-44 flex flex-col items-center justify-center text-center text-slate-400 bg-slate-50/50 rounded-xl border border-dashed border-slate-100">
              <Package className="w-8 h-8 text-slate-300 mb-2" />
              {setupProgress.activeVariantCount === 0 ? (
                <>
                  <p className="text-xs">ยังไม่มีสินค้าให้ติดตามสต็อก</p>
                  <button
                    type="button"
                    onClick={() => onNavigate('products')}
                    className="text-[11px] text-emerald-700 hover:text-emerald-800 font-bold mt-1"
                  >
                    ไปเพิ่มสินค้า
                  </button>
                </>
              ) : setupProgress.activeStockQty === 0 ? (
                <>
                  <p className="text-xs">ยังไม่มีสต็อกพร้อมขาย</p>
                  <button
                    type="button"
                    onClick={() => onNavigate('purchase')}
                    className="text-[11px] text-emerald-700 hover:text-emerald-800 font-bold mt-1"
                  >
                    รับสินค้าเข้าคลัง
                  </button>
                </>
              ) : (
                <p className="text-xs">สต็อกเพียงพอทุกโมเดล</p>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
