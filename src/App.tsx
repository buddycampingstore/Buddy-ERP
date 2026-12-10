/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { Suspense, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useAppData } from './hooks/useAppData';
import logoImg from './assets/images/logo_1782269852938.jpg';
import { getSetupProgress, type SetupTargetTab } from './lib/setupProgress';
import { getLocalYearMonth } from './lib/finance';
import { useConfirm } from './components/ConfirmDialog';
import {
  BarChart2,
  Package,
  PlusSquare,
  ShoppingBag,
  LogOut,
  ExternalLink,
  Eye,
  EyeOff
} from 'lucide-react';
import { supabase } from './lib/supabase';

type TabType = 'dashboard' | SetupTargetTab;

const HIDE_FINANCIALS_STORAGE_KEY = 'buddy-erp.hide-financials';

const readHideFinancialsPreference = (): boolean => {
  if (typeof window === 'undefined') return false;
  try {
    return window.localStorage.getItem(HIDE_FINANCIALS_STORAGE_KEY) === 'true';
  } catch {
    return false;
  }
};

const menuItems = [
  { id: 'dashboard', label: 'ภาพรวม', icon: BarChart2 },
  { id: 'products', label: 'สินค้า', icon: Package },
  { id: 'purchase', label: 'รับเข้า', icon: PlusSquare },
  { id: 'orders', label: 'ออเดอร์', icon: ShoppingBag },
] as const;

const DashboardView = React.lazy(() =>
  import('./components/DashboardView').then((module) => ({ default: module.DashboardView }))
);

const ProductsView = React.lazy(() =>
  import('./components/ProductsView').then((module) => ({ default: module.ProductsView }))
);

const PurchaseView = React.lazy(() =>
  import('./components/PurchaseView').then((module) => ({ default: module.PurchaseView }))
);

const OrdersView = React.lazy(() =>
  import('./components/OrdersView').then((module) => ({ default: module.OrdersView }))
);

function SliceLoadingSkeleton({ label }: { label: string }) {
  return (
    <div role="status" className="space-y-4">
      <span className="sr-only">{label}</span>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="space-y-2">
          <div className="erp-shimmer h-6 w-40 rounded-lg" />
          <div className="erp-shimmer h-4 w-56 rounded-lg" />
        </div>
        <div className="erp-shimmer h-11 w-32 rounded-xl" />
      </div>

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        {[0, 1, 2, 3].map((idx) => (
          <div
            key={idx}
            className="space-y-2.5 rounded-2xl border border-bark/10 bg-paper p-4 shadow-[0_1px_2px_rgba(54,36,15,0.06)]"
          >
            <div className="erp-shimmer h-3.5 w-20 rounded-md" />
            <div className="erp-shimmer h-7 w-28 rounded-lg" />
            <div className="erp-shimmer h-3 w-16 rounded-md" />
          </div>
        ))}
      </div>

      <div className="space-y-3">
        {[0, 1, 2].map((idx) => (
          <div
            key={idx}
            className="space-y-3 rounded-2xl border border-bark/10 bg-paper p-4 shadow-[0_1px_2px_rgba(54,36,15,0.06)]"
          >
            <div className="flex items-center justify-between gap-3">
              <div className="erp-shimmer h-4 w-36 rounded-md" />
              <div className="erp-shimmer h-6 w-20 rounded-full" />
            </div>
            <div className="erp-shimmer h-4 w-3/4 rounded-md" />
            <div className="flex items-center justify-between gap-3 pt-1">
              <div className="erp-shimmer h-5 w-24 rounded-md" />
              <div className="erp-shimmer h-9 w-24 rounded-xl" />
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

export default function App() {
  const {
    data,
    dashboardSummary,
    addBrand,
    updateBrand,
    archiveBrand,
    restoreBrand,
    addModel,
    updateModel,
    archiveModel,
    restoreModel,
    uploadVariantImage,
    addVariant,
    updateVariant,
    archiveVariant,
    restoreVariant,
    ensureArchivedProductsLoaded,
    archivedProducts,
    loadingArchived,
    addPurchaseBatch,
    addCustomer,
    updateCustomer,
    createOrder,
    updateOrder,
    updateOrderStatus,
    deleteOrder,
    updateDelivery,
    loadingDashboard,
    loadingSlices,
    loadedSlices,
    orderFilters,
    ordersTotalCount,
    ordersHasMore,
    purchaseTotalCount,
    purchaseHasMore,
    ensureProductsLoaded,
    ensurePurchaseLoaded,
    ensureOrdersLoaded,
    loadMoreOrders,
    loadMorePurchaseBatches,
    setOrderFilters,
    loadDashboard,
    loadErrors
  } = useAppData();

  const [activeTab, setActiveTab] = useState<TabType>('dashboard');
  const [selectedMonth, setSelectedMonth] = useState<string>(() => getLocalYearMonth());
  const [hideFinancials, setHideFinancials] = useState<boolean>(readHideFinancialsPreference);
  const [prefillPurchaseVariantId, setPrefillPurchaseVariantId] = useState<string | null>(null);
  const [quickOpenPurchase, setQuickOpenPurchase] = useState(false);
  const [quickOpenOrder, setQuickOpenOrder] = useState(false);
  const [logoutError, setLogoutError] = useState(false);
  const [signingOut, setSigningOut] = useState(false);
  const hasUnsavedFormRef = useRef(false);
  const { confirm, confirmDialog } = useConfirm();
  const storefrontHref = import.meta.env.DEV ? '/shop.html' : '/shop';

  useEffect(() => {
    try {
      window.localStorage.setItem(HIDE_FINANCIALS_STORAGE_KEY, String(hideFinancials));
    } catch {
      // Ignore storage quota or private browsing errors.
    }
  }, [hideFinancials]);

  const toggleHideFinancials = useCallback(() => {
    setHideFinancials((prev) => !prev);
  }, []);

  const handleDirtyChange = useCallback((dirty: boolean) => {
    hasUnsavedFormRef.current = dirty;
  }, []);

  const setupProgress = useMemo(
    () => getSetupProgress({
      ...data,
      dashboardSummary,
      purchaseTotalCount,
      ordersTotalCount
    }),
    [dashboardSummary, data, ordersTotalCount, purchaseTotalCount]
  );

  const handleLogout = async () => {
    setLogoutError(false);
    setSigningOut(true);
    try {
      const { error } = await supabase.auth.signOut();
      setLogoutError(Boolean(error));
    } catch {
      setLogoutError(true);
    } finally {
      setSigningOut(false);
    }
  };

  const switchTabImmediate = useCallback((tab: TabType) => {
    hasUnsavedFormRef.current = false;
    setActiveTab(tab);
    window.scrollTo({ top: 0, behavior: 'instant' });

    if (tab === 'products' && !loadingSlices.products) void ensureProductsLoaded();
    if (tab === 'purchase' && !loadingSlices.purchase) void ensurePurchaseLoaded();
    if (tab === 'orders' && !loadingSlices.orders) void ensureOrdersLoaded();
  }, [
    ensureOrdersLoaded,
    ensureProductsLoaded,
    ensurePurchaseLoaded,
    loadingSlices
  ]);

  const openTab = useCallback((tab: TabType, afterSwitch?: () => void) => {
    if (tab === activeTab && !hasUnsavedFormRef.current) {
      afterSwitch?.();
      return;
    }
    if (hasUnsavedFormRef.current) {
      if (tab === activeTab && !afterSwitch) return;
      void confirm({
        title: 'มีข้อมูลที่ยังไม่ได้บันทึก',
        message: 'หากเปลี่ยนหน้าตอนนี้ ข้อมูลที่กำลังกรอกอยู่ในฟอร์มจะหายไป ต้องการดำเนินการต่อหรือไม่?',
        confirmLabel: tab === activeTab ? 'ดำเนินการต่อ' : 'เปลี่ยนหน้า',
        cancelLabel: 'อยู่หน้าเดิม',
        tone: 'danger'
      }).then((ok) => {
        if (ok) {
          switchTabImmediate(tab);
          afterSwitch?.();
        }
      });
      return;
    }
    switchTabImmediate(tab);
    afterSwitch?.();
  }, [activeTab, confirm, switchTabImmediate]);

  const handleSelectMonth = useCallback((month: string) => {
    setSelectedMonth(month);
    void loadDashboard(month);
  }, [loadDashboard]);

  const handleOpenPendingOrders = useCallback(() => {
    openTab('orders', () => {
      const knownStatuses = new Set<string>([
        ...data.orders.map((order) => order.status),
        ...(dashboardSummary?.recent_orders.map((order) => order.status) ?? []),
      ]);
      const targetStatus = knownStatuses.has('confirmed')
        ? 'confirmed'
        : knownStatuses.has('pending')
          ? 'pending'
          : knownStatuses.has('shipped')
            ? 'shipped'
            : 'all';
      setOrderFilters({ status: targetStatus, search: '' });
    });
  }, [dashboardSummary, data.orders, openTab, setOrderFilters]);

  const handleOpenOrderById = useCallback((orderId: string) => {
    openTab('orders', () => {
      setOrderFilters({ status: 'all', search: orderId });
    });
  }, [openTab, setOrderFilters]);

  const handleRestockVariant = useCallback((variantId: string) => {
    openTab('purchase', () => {
      setPrefillPurchaseVariantId(variantId);
    });
  }, [openTab]);

  const handleQuickCreatePurchase = useCallback(() => {
    openTab('purchase', () => {
      setQuickOpenPurchase(true);
    });
  }, [openTab]);

  const handleQuickCreateOrder = useCallback(() => {
    openTab('orders', () => {
      setQuickOpenOrder(true);
    });
  }, [openTab]);

  const retry = {
    dashboard: () => loadDashboard(selectedMonth),
    products: () => ensureProductsLoaded(true),
    purchase: () => ensurePurchaseLoaded(true),
    orders: () => ensureOrdersLoaded(true),
  };
  const errorTargets = activeTab === 'purchase' || activeTab === 'orders'
    ? [activeTab, 'products'] as const
    : [activeTab];

  const renderActiveView = () => {
    const sliceLoading = (label: string) => <SliceLoadingSkeleton label={label} />;

    if (activeTab === 'dashboard' && !dashboardSummary) {
      return loadingDashboard ? sliceLoading('กำลังโหลดภาพรวม…') : null;
    }
    if (activeTab !== 'dashboard' && !loadedSlices[activeTab] && loadErrors[activeTab]) return null;

    switch (activeTab) {
      case 'dashboard':
        return (
          <DashboardView
            summary={dashboardSummary}
            selectedMonth={selectedMonth}
            loadingDashboard={loadingDashboard}
            onSelectMonth={handleSelectMonth}
            setupProgress={setupProgress}
            setupGuideReady={loadedSlices.products}
            onNavigate={openTab}
            onOpenPendingOrders={handleOpenPendingOrders}
            onOpenOrderById={handleOpenOrderById}
            onRestockVariant={handleRestockVariant}
            onQuickCreateOrder={handleQuickCreateOrder}
            onQuickCreatePurchase={handleQuickCreatePurchase}
            hideFinancials={hideFinancials}
          />
        );
      case 'products':
        if (loadingSlices.products && !loadedSlices.products) return sliceLoading('กำลังโหลดข้อมูลสินค้า...');
        return (
          <ProductsView
            data={data}
            setupProgress={setupProgress}
            onNavigate={openTab}
            addBrand={addBrand}
            updateBrand={updateBrand}
            archiveBrand={archiveBrand}
            restoreBrand={restoreBrand}
            addModel={addModel}
            updateModel={updateModel}
            archiveModel={archiveModel}
            restoreModel={restoreModel}
            uploadVariantImage={uploadVariantImage}
            addVariant={addVariant}
            updateVariant={updateVariant}
            archiveVariant={archiveVariant}
            restoreVariant={restoreVariant}
            ensureArchivedProductsLoaded={ensureArchivedProductsLoaded}
            archivedProducts={archivedProducts}
            loadingArchived={loadingArchived}
            archivedError={loadErrors.archived}
            onRestockVariant={handleRestockVariant}
            hideFinancials={hideFinancials}
          />
        );
      case 'purchase':
        if (loadingSlices.purchase && !loadedSlices.purchase) return sliceLoading('กำลังโหลดข้อมูลรับเข้าคลัง...');
        return (
          <PurchaseView
            data={data}
            setupProgress={setupProgress}
            onNavigate={openTab}
            addPurchaseBatch={addPurchaseBatch}
            loadMorePurchaseBatches={loadMorePurchaseBatches}
            purchaseHasMore={purchaseHasMore}
            purchaseTotalCount={purchaseTotalCount}
            loadingPurchase={loadingSlices.purchase}
            ensureProductsLoaded={() => ensureProductsLoaded(Boolean(loadErrors.products))}
            productsLoaded={loadedSlices.products && !loadErrors.products}
            loadingProducts={loadingSlices.products}
            prefillVariantId={prefillPurchaseVariantId}
            onClearPrefill={() => setPrefillPurchaseVariantId(null)}
            quickOpen={quickOpenPurchase}
            onConsumeQuickOpen={() => setQuickOpenPurchase(false)}
            onDirtyChange={handleDirtyChange}
            hideFinancials={hideFinancials}
          />
        );
      case 'orders':
        if (loadingSlices.orders && !loadedSlices.orders) return sliceLoading('กำลังโหลดข้อมูลออเดอร์...');
        return (
          <OrdersView
            data={data}
            setupProgress={setupProgress}
            onNavigate={openTab}
            addCustomer={addCustomer}
            updateCustomer={updateCustomer}
            createOrder={createOrder}
            updateOrder={updateOrder}
            updateOrderStatus={updateOrderStatus}
            deleteOrder={deleteOrder}
            updateDelivery={updateDelivery}
            orderFilters={orderFilters}
            setOrderFilters={setOrderFilters}
            loadMoreOrders={loadMoreOrders}
            ordersHasMore={ordersHasMore}
            ordersTotalCount={ordersTotalCount}
            loadingOrders={loadingSlices.orders}
            ordersError={Boolean(loadErrors.orders)}
            ensureProductsLoaded={() => ensureProductsLoaded(Boolean(loadErrors.products))}
            productsLoaded={loadedSlices.products && !loadErrors.products}
            loadingProducts={loadingSlices.products}
            quickOpen={quickOpenOrder}
            onConsumeQuickOpen={() => setQuickOpenOrder(false)}
            onDirtyChange={handleDirtyChange}
            hideFinancials={hideFinancials}
          />
        );
      default:
        return null;
    }
  };

  const FinancialsIcon = hideFinancials ? EyeOff : Eye;
  const financialsLabel = hideFinancials ? 'แสดงต้นทุน' : 'ซ่อนต้นทุน';
  const pendingOrdersCount = dashboardSummary?.pending_orders_count || 0;
  const pendingOrdersBadge = pendingOrdersCount > 99 ? '99+' : String(pendingOrdersCount);

  return (
    <div className="erp min-h-dvh bg-cream font-sans text-ink md:flex" id="app-viewport">
      <a
        href="#main-content-display"
        className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-3 focus:z-50 focus:rounded-xl focus:border focus:border-bark/15 focus:bg-paper focus:px-4 focus:py-3 focus:text-sm focus:font-semibold focus:text-ink focus:shadow-lg"
      >
        ข้ามไปยังเนื้อหา
      </a>

      <aside
        className="hidden w-56 shrink-0 border-r border-bark2 bg-bark text-paper md:sticky md:top-0 md:flex md:h-dvh md:flex-col lg:w-64"
        id="desktop-sidebar"
      >
        <div className="flex items-center gap-3 border-b border-white/10 px-5 py-5">
          <img
            src={logoImg}
            alt=""
            className="size-10 shrink-0 rounded-xl border border-white/15 object-cover shadow-xs"
          />
          <div className="min-w-0">
            <span className="block truncate text-base font-bold tracking-tight text-paper">Buddy ERP</span>
            <span className="block truncate text-xs text-sand">Buddy Camping</span>
          </div>
        </div>

        <nav className="flex-1 space-y-1 overflow-y-auto p-3" aria-label="เมนูหลัก" id="desktop-navigation">
          {menuItems.map(({ id, label, icon: Icon }) => {
            const isActive = activeTab === id;
            const showPendingBadge = id === 'orders' && pendingOrdersCount > 0;
            return (
              <button
                type="button"
                key={id}
                onClick={() => openTab(id)}
                aria-current={isActive ? 'page' : undefined}
                className={`flex min-h-11 w-full items-center gap-3 rounded-xl px-3.5 text-sm font-semibold transition-colors duration-150 ease-out ${
                  isActive
                    ? 'bg-copper text-white shadow-[0_1px_2px_rgba(54,36,15,0.2)]'
                    : 'text-sand hover:bg-white/10 hover:text-paper'
                }`}
              >
                <Icon className="size-5 shrink-0" aria-hidden="true" />
                <span className="flex-1 text-left">{label}</span>
                {showPendingBadge && (
                  <>
                    <span
                      aria-hidden="true"
                      className={`inline-flex h-5 min-w-5 shrink-0 items-center justify-center rounded-full px-1.5 text-xs font-bold leading-none tabular-nums ${
                        isActive ? 'bg-paper text-bark' : 'bg-clay text-white'
                      }`}
                    >
                      {pendingOrdersBadge}
                    </span>
                    <span className="sr-only"> (รอดำเนินการ {pendingOrdersCount} รายการ)</span>
                  </>
                )}
              </button>
            );
          })}
        </nav>

        <div className="space-y-1.5 border-t border-white/10 p-3">
          <button
            type="button"
            onClick={toggleHideFinancials}
            aria-pressed={hideFinancials}
            className={`flex min-h-11 w-full items-center gap-2.5 rounded-xl px-3.5 text-sm font-medium transition-colors duration-150 ease-out ${
              hideFinancials
                ? 'bg-white/14 text-paper ring-1 ring-copper/60'
                : 'text-sand hover:bg-white/10 hover:text-paper'
            }`}
          >
            <FinancialsIcon className="size-4 shrink-0 text-dune" aria-hidden="true" />
            <span>{financialsLabel}</span>
          </button>

          <a
            href={storefrontHref}
            target="_blank"
            rel="noopener noreferrer"
            className="flex min-h-11 w-full items-center gap-2.5 rounded-xl px-3.5 text-sm font-medium text-sand transition-colors duration-150 ease-out hover:bg-white/10 hover:text-paper"
          >
            <ExternalLink className="size-4 shrink-0 text-dune" aria-hidden="true" />
            <span>เปิดดูหน้าร้าน</span>
          </a>

          <button
            type="button"
            onClick={handleLogout}
            disabled={signingOut}
            aria-busy={signingOut}
            className="flex min-h-11 w-full items-center gap-2.5 rounded-xl px-3.5 text-sm font-medium text-sand transition-colors duration-150 ease-out hover:bg-white/10 hover:text-paper disabled:cursor-not-allowed disabled:opacity-50"
          >
            <LogOut className="size-4 shrink-0" aria-hidden="true" />
            <span>{signingOut ? 'กำลังออก…' : 'ออกจากระบบ'}</span>
          </button>
        </div>
      </aside>

      <header
        className="sticky top-0 z-30 flex items-center justify-between gap-1.5 border-b border-bark/10 bg-paper/95 px-3 py-2 backdrop-blur-md md:hidden"
        id="mobile-header"
      >
        <div className="flex min-w-0 items-center gap-1.5">
          <img
            src={logoImg}
            alt=""
            className="size-8 shrink-0 rounded-lg border border-bark/12 object-cover"
          />
          <span className="truncate text-sm font-bold text-ink">Buddy ERP</span>
        </div>

        <div className="flex shrink-0 items-center gap-1">
          <button
            type="button"
            onClick={toggleHideFinancials}
            aria-pressed={hideFinancials}
            className={`flex min-h-11 items-center gap-1 rounded-xl px-2 text-xs font-semibold transition-colors duration-150 ease-out ${
              hideFinancials
                ? 'bg-panel text-bark ring-1 ring-copper/45'
                : 'text-muted hover:bg-panel hover:text-ink'
            }`}
          >
            <FinancialsIcon className="size-4 shrink-0 text-copper" aria-hidden="true" />
            <span>{financialsLabel}</span>
          </button>

          <a
            href={storefrontHref}
            target="_blank"
            rel="noopener noreferrer"
            className="flex min-h-11 items-center gap-1 rounded-xl px-2 text-xs font-semibold text-bark2 transition-colors duration-150 ease-out hover:bg-panel"
          >
            <ExternalLink className="size-4 shrink-0 text-copper" aria-hidden="true" />
            <span>หน้าร้าน</span>
          </a>

          <button
            type="button"
            onClick={handleLogout}
            disabled={signingOut}
            aria-busy={signingOut}
            aria-label={signingOut ? 'กำลังออกจากระบบ' : 'ออกจากระบบ'}
            title="ออกจากระบบ"
            className="flex min-h-11 min-w-11 items-center justify-center gap-1.5 rounded-xl px-2 text-xs font-medium text-muted transition-colors duration-150 ease-out hover:bg-panel hover:text-ink disabled:cursor-not-allowed disabled:opacity-50 sm:min-w-[6.75rem] sm:px-3"
          >
            <LogOut className="size-4 shrink-0" aria-hidden="true" />
            <span className="hidden sm:inline">{signingOut ? 'กำลังออก…' : 'ออกจากระบบ'}</span>
          </button>
        </div>
      </header>

      <main
        className="erp-main min-w-0 flex-1 px-4 pt-5 md:px-6 md:py-8 lg:px-8"
        id="main-content-display"
        tabIndex={-1}
      >
        <div className="mx-auto max-w-6xl">
          {logoutError && (
            <p
              role="alert"
              className="mb-4 rounded-xl border border-clay/25 bg-clay/8 p-3.5 text-sm font-medium text-clay"
            >
              ออกจากระบบไม่สำเร็จ กรุณาลองอีกครั้ง
            </p>
          )}
          {errorTargets.map((target) => loadErrors[target] && (
            <div
              key={target}
              className="mb-4 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-clay/25 bg-clay/8 px-4 py-3.5 text-sm text-ink"
            >
              <div>
                <p role="alert" className="font-semibold text-clay">
                  โหลดข้อมูล{menuItems.find((item) => item.id === target)?.label}ไม่สำเร็จ
                </p>
                <details className="mt-1 text-xs text-muted">
                  <summary className="cursor-pointer font-medium">รายละเอียด</summary>
                  <p className="mt-1 wrap-anywhere">{loadErrors[target]}</p>
                </details>
              </div>
              <button
                type="button"
                onClick={() => void retry[target]()}
                className="min-h-11 rounded-xl border border-clay/30 bg-paper px-3.5 text-sm font-semibold text-clay shadow-[0_1px_2px_rgba(54,36,15,0.06)] transition-colors duration-150 ease-out hover:bg-panel disabled:cursor-not-allowed"
              >
                โหลดข้อมูลใหม่
              </button>
            </div>
          ))}
          <Suspense fallback={<SliceLoadingSkeleton label="กำลังเปิดหน้า…" />}>
            {renderActiveView()}
          </Suspense>
        </div>
      </main>

      <nav
        className="erp-mobile-nav fixed inset-x-0 bottom-0 z-30 grid grid-cols-4 gap-1 border-t border-bark/10 bg-paper/95 px-2 pt-1.5 backdrop-blur-md md:hidden"
        aria-label="เมนูหลัก"
        id="mobile-bottom-nav"
      >
        {menuItems.map(({ id, label, icon: Icon }) => {
          const isActive = activeTab === id;
          const showPendingBadge = id === 'orders' && pendingOrdersCount > 0;
          return (
            <button
              type="button"
              key={id}
              onClick={() => openTab(id)}
              aria-current={isActive ? 'page' : undefined}
              className={`relative flex min-h-12 flex-col items-center justify-center gap-0.5 rounded-xl text-xs font-semibold transition-colors duration-150 ease-out ${
                isActive
                  ? 'bg-panel text-bark'
                  : 'text-muted hover:bg-panel/60 hover:text-ink'
              }`}
            >
              <span className="relative inline-flex items-center justify-center">
                <Icon
                  className={`size-5 shrink-0 ${isActive ? 'text-copper' : 'text-muted'}`}
                  aria-hidden="true"
                />
                {showPendingBadge && (
                  <span
                    aria-hidden="true"
                    className={`absolute -top-1.5 left-3.5 inline-flex h-5 min-w-5 items-center justify-center rounded-full bg-clay px-1.5 text-xs font-bold leading-none tabular-nums text-white ring-2 ${
                      isActive ? 'ring-panel' : 'ring-paper'
                    }`}
                  >
                    {pendingOrdersBadge}
                  </span>
                )}
              </span>
              <span>{label}</span>
              {showPendingBadge && (
                <span className="sr-only"> (รอดำเนินการ {pendingOrdersCount} รายการ)</span>
              )}
            </button>
          );
        })}
      </nav>
      {confirmDialog}
    </div>
  );
}
