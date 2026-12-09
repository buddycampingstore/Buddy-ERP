/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { Suspense, useCallback, useMemo, useRef, useState } from 'react';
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
  ExternalLink
} from 'lucide-react';
import { supabase } from './lib/supabase';

type TabType = 'dashboard' | SetupTargetTab;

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
  const [prefillPurchaseVariantId, setPrefillPurchaseVariantId] = useState<string | null>(null);
  const [quickOpenPurchase, setQuickOpenPurchase] = useState(false);
  const [quickOpenOrder, setQuickOpenOrder] = useState(false);
  const [logoutError, setLogoutError] = useState(false);
  const [signingOut, setSigningOut] = useState(false);
  const hasUnsavedFormRef = useRef(false);
  const { confirm, confirmDialog } = useConfirm();
  const storefrontHref = import.meta.env.DEV ? '/shop.html' : '/shop';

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

  const openTab = useCallback((tab: TabType) => {
    if (tab === activeTab) return;
    if (hasUnsavedFormRef.current) {
      void confirm({
        title: 'มีข้อมูลที่ยังไม่ได้บันทึก',
        message: 'หากเปลี่ยนหน้าตอนนี้ ข้อมูลที่กำลังกรอกอยู่ในฟอร์มจะหายไป ต้องการเปลี่ยนหน้าหรือไม่?',
        confirmLabel: 'เปลี่ยนหน้า',
        cancelLabel: 'อยู่หน้าเดิม',
        tone: 'danger'
      }).then((ok) => {
        if (ok) switchTabImmediate(tab);
      });
      return;
    }
    switchTabImmediate(tab);
  }, [activeTab, confirm, switchTabImmediate]);

  const handleSelectMonth = useCallback((month: string) => {
    setSelectedMonth(month);
    void loadDashboard(month);
  }, [loadDashboard]);

  const handleOpenPendingOrders = useCallback(() => {
    setOrderFilters({ status: 'confirmed', search: '' });
    openTab('orders');
  }, [openTab, setOrderFilters]);

  const handleOpenOrderById = useCallback((orderId: string) => {
    setOrderFilters({ status: 'all', search: orderId });
    openTab('orders');
  }, [openTab, setOrderFilters]);

  const handleRestockVariant = useCallback((variantId: string) => {
    setPrefillPurchaseVariantId(variantId);
    openTab('purchase');
  }, [openTab]);

  const handleQuickCreatePurchase = useCallback(() => {
    setQuickOpenPurchase(true);
    openTab('purchase');
  }, [openTab]);

  const handleQuickCreateOrder = useCallback(() => {
    setQuickOpenOrder(true);
    openTab('orders');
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
    const sliceLoading = (label: string) => (
      <div role="status" className="rounded-xl border border-slate-200 bg-white p-6 text-sm text-slate-600">
        {label}
      </div>
    );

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
          />
        );
      default:
        return null;
    }
  };

    const logoutButton = (className: string) => (
    <button type="button" onClick={handleLogout} disabled={signingOut}
      className={`flex min-h-11 items-center gap-2 rounded-lg px-3 text-sm font-medium text-slate-600 transition-colors hover:bg-slate-100 hover:text-slate-900 disabled:opacity-50 ${className}`}>
      <LogOut className="size-4 shrink-0" aria-hidden="true" />
      <span>{signingOut ? 'กำลังออก…' : 'ออกจากระบบ'}</span>
    </button>
  );

  return (
    <div className="erp min-h-dvh bg-slate-50 text-slate-900 font-sans md:flex" id="app-viewport">
      <a href="#main-content-display" className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-3 focus:z-50 focus:rounded-lg focus:bg-white focus:p-3">
        ข้ามไปยังเนื้อหา
      </a>
      <aside className="hidden w-52 shrink-0 border-r border-slate-200 bg-white md:sticky md:top-0 md:flex md:h-dvh md:flex-col lg:w-60" id="desktop-sidebar">
        <div className="flex items-center gap-3 border-b border-slate-100 px-5 py-5">
          <img src={logoImg} alt="" className="size-10 shrink-0 rounded-lg border border-slate-200 object-cover" />
          <span className="text-base font-bold">Buddy ERP</span>
        </div>
        <nav className="flex-1 space-y-1 overflow-y-auto p-3" aria-label="เมนูหลัก" id="desktop-navigation">
          {menuItems.map(({id, label, icon: Icon}) => (
            <button type="button" key={id} onClick={() => openTab(id)}
              aria-current={activeTab === id ? 'page' : undefined}
              className={`flex min-h-11 w-full items-center gap-3 rounded-lg px-3 text-sm font-semibold transition-colors ${activeTab === id
                ? 'bg-emerald-50 text-emerald-800' : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'}`}>
              <Icon className="size-5 shrink-0" aria-hidden="true" />
              {label}
            </button>
          ))}
        </nav>
        <div className="space-y-1 border-t border-slate-100 p-3">
          <a
            href={storefrontHref}
            target="_blank"
            rel="noopener noreferrer"
            className="flex min-h-11 w-full items-center gap-2 rounded-lg px-3 text-sm font-medium text-emerald-700 transition-colors hover:bg-emerald-50"
          >
            <ExternalLink className="size-4 shrink-0" aria-hidden="true" />
            <span>เปิดดูหน้าร้าน</span>
          </a>
          {logoutButton('w-full')}
        </div>
      </aside>

      <header className="flex items-center justify-between gap-2 border-b border-slate-200 bg-white px-4 py-2 md:hidden" id="mobile-header">
        <div className="flex min-w-0 items-center gap-2">
          <img src={logoImg} alt="" className="size-8 shrink-0 rounded-lg border border-slate-200 object-cover" />
          <span className="truncate text-sm font-bold">Buddy ERP</span>
        </div>
        <div className="flex items-center gap-1 shrink-0">
          <a
            href={storefrontHref}
            target="_blank"
            rel="noopener noreferrer"
            className="flex min-h-11 items-center gap-1.5 rounded-lg px-2.5 text-xs font-semibold text-emerald-700 transition-colors hover:bg-emerald-50"
          >
            <ExternalLink className="size-4 shrink-0" aria-hidden="true" />
            <span>หน้าร้าน</span>
          </a>
          {logoutButton('shrink-0')}
        </div>
      </header>

      <main className="erp-main min-w-0 flex-1 px-4 pt-6 md:px-6 md:py-8 lg:px-8" id="main-content-display" tabIndex={-1}>
        <div className="mx-auto max-w-6xl">
          {logoutError && <p role="alert" className="mb-4 rounded-lg border border-rose-200 bg-rose-50 p-3 text-sm text-rose-800">ออกจากระบบไม่สำเร็จ กรุณาลองอีกครั้ง</p>}
          {errorTargets.map(target => loadErrors[target] && (
            <div key={target} className="mb-4 flex flex-wrap items-center justify-between gap-2 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-900">
              <div>
                <p role="alert" className="font-semibold">โหลดข้อมูล{menuItems.find(item => item.id === target)?.label}ไม่สำเร็จ</p>
                <details className="mt-1 text-xs">
                  <summary className="cursor-pointer">รายละเอียด</summary>
                  <p className="mt-1 wrap-anywhere">{loadErrors[target]}</p>
                </details>
              </div>
              <button type="button" onClick={() => void retry[target]()}
                className="min-h-11 rounded-lg border border-rose-200 bg-white px-3 font-semibold transition-colors hover:bg-rose-100">
                โหลดข้อมูลใหม่
              </button>
            </div>
          ))}
          <Suspense fallback={<div role="status" className="p-4 text-sm text-slate-600">กำลังเปิดหน้า…</div>}>
            {renderActiveView()}
          </Suspense>
        </div>
      </main>

      <nav className="erp-mobile-nav fixed inset-x-0 bottom-0 z-30 grid grid-cols-4 gap-1 border-t border-slate-200 bg-white px-2 pt-1.5 md:hidden" aria-label="เมนูหลัก" id="mobile-bottom-nav">
        {menuItems.map(({id, label, icon: Icon}) => (
          <button type="button" key={id} onClick={() => openTab(id)}
            aria-current={activeTab === id ? 'page' : undefined}
            className={`flex min-h-12 flex-col items-center justify-center gap-0.5 rounded-lg text-xs font-semibold transition-colors ${activeTab === id
              ? 'bg-emerald-50 text-emerald-800' : 'text-slate-600 hover:bg-slate-100'}`}>
            <Icon className="size-5 shrink-0" aria-hidden="true" />
            {label}
          </button>
        ))}
      </nav>
      {confirmDialog}
    </div>
  );
}
