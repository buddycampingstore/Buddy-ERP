/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useRef, useState } from 'react';
import {
  AppData,
  Brand,
  Model,
  Variant
} from '../types';
import { getVariantStockQty } from '../lib/finance';
import { SetupProgress, SetupStep, SetupTargetTab } from '../lib/setupProgress';
import { SetupGuide } from './SetupGuide';
import { ImageLightbox } from './ImageLightbox';
import { useConfirm } from './ConfirmDialog';
import { BottomSheet } from './BottomSheet';
import {
  Plus,
  Edit2,
  Trash2,
  Search,
  Package,
  PackagePlus,
  BookOpen,
  Palette,
  Image,
  Archive,
  RotateCcw,
  X,
  ChevronRight,
  ZoomIn,
  EyeOff,
  Link2
} from 'lucide-react';

interface ProductsViewProps {
  data: AppData;
  setupProgress: SetupProgress;
  onNavigate: (tab: SetupTargetTab) => void;
  addBrand: (name: string) => Promise<Brand>;
  updateBrand: (id: string, name: string) => Promise<void>;
  archiveBrand: (id: string) => Promise<void>;
  restoreBrand: (id: string) => Promise<void>;
  addModel: (brand_id: string, name: string, image?: string, description?: string) => Promise<Model>;
  updateModel: (id: string, name: string, brand_id: string, image?: string, description?: string) => Promise<void>;
  archiveModel: (id: string) => Promise<void>;
  restoreModel: (id: string) => Promise<void>;
  uploadVariantImage: (file: File) => Promise<string>;
  addVariant: (model_id: string, color: string, standard_sale_price?: number, image?: string) => Promise<Variant>;
  updateVariant: (id: string, color: string, model_id: string, standard_sale_price?: number, image?: string) => Promise<void>;
  archiveVariant: (id: string) => Promise<void>;
  restoreVariant: (id: string) => Promise<void>;
  ensureArchivedProductsLoaded: (force?: boolean) => Promise<void>;
  archivedProducts: { brands: Brand[]; models: Model[]; variants: Variant[] };
  loadingArchived: boolean;
  archivedError?: string;
  hideFinancials?: boolean;
  onRestockVariant?: (variantId: string) => void;
}

const MASKED_AMOUNT = '฿ •••••';

const formatBaht = (amount: number, decimals = 0) =>
  `฿${amount.toLocaleString('th-TH', {
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals
  })}`;

const getStockBadgeStyle = (qty: number) => {
  if (qty === 0) {
    return {
      label: 'หมดสต็อก',
      compactLabel: 'หมด',
      className: 'bg-clay/12 text-clay border-clay/25',
      dotClass: 'bg-clay'
    };
  }
  if (qty <= 3) {
    return {
      label: `เหลือน้อย · ${qty} ชิ้น`,
      compactLabel: `${qty} ชิ้น`,
      className: 'bg-amber-100/80 text-amber-900 border-amber-300/70',
      dotClass: 'bg-amber-600'
    };
  }
  return {
    label: `พร้อมขาย · ${qty} ชิ้น`,
    compactLabel: `${qty} ชิ้น`,
    className: 'bg-moss/20 text-[#2f4d14] border-moss/45',
    dotClass: 'bg-[#4d7c0f]'
  };
};

export const ProductsView: React.FC<ProductsViewProps> = ({
  data,
  setupProgress,
  onNavigate,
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
  archivedError,
  hideFinancials = false,
  onRestockVariant
}) => {
  const [subTab, setSubTab] = useState<'variants' | 'brands_models'>('variants');
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedBrandId, setSelectedBrandId] = useState<string>('all');
  const [stockFilter, setStockFilter] = useState<'all' | 'low' | 'out'>('all');

  // --- VARIANT DETAIL SHEET STATE ---
  const [detailVariantId, setDetailVariantId] = useState<string | null>(null);

  // --- IMAGE LIGHTBOX STATE ---
  const [previewImage, setPreviewImage] = useState<string | null>(null);
  const [previewTitle, setPreviewTitle] = useState<string>('');

  // --- ARCHIVED ("ซ่อน") ITEMS PANEL STATE ---
  const [showArchivedPanel, setShowArchivedPanel] = useState(false);
  const [restoringId, setRestoringId] = useState<string | null>(null);

  // --- BRAND FORM STATE ---
  const [showBrandForm, setShowBrandForm] = useState(false);
  const [brandEditId, setBrandEditId] = useState<string | null>(null);
  const [brandName, setBrandName] = useState('');

  // --- MODEL FORM STATE ---
  const [showModelForm, setShowModelForm] = useState(false);
  const [modelEditId, setModelEditId] = useState<string | null>(null);
  const [modelName, setModelName] = useState('');
  const [modelBrandId, setModelBrandId] = useState('');
  const [modelImage, setModelImage] = useState('');
  const [modelDescription, setModelDescription] = useState('');

  // --- VARIANT FORM STATE ---
  const [showVariantForm, setShowVariantForm] = useState(false);
  const [variantEditId, setVariantEditId] = useState<string | null>(null);
  const [variantColor, setVariantColor] = useState('');
  const [variantModelId, setVariantModelId] = useState('');
  const [variantStandardSalePrice, setVariantStandardSalePrice] = useState<string>('');
  const [variantImage, setVariantImage] = useState('');
  const [savingForm, setSavingForm] = useState<'brand' | 'model' | 'variant' | 'variant_next' | null>(null);
  const [uploadingImage, setUploadingImage] = useState(false);
  const variantFormRef = useRef<HTMLFormElement>(null);
  const variantColorInputRef = useRef<HTMLInputElement>(null);
  const { confirm, confirmDialog } = useConfirm();

  // Duplicate names fragment the catalog (two "Naturehike" trees, two SKUs of
  // the same physical colour) — warn before creating a same-name sibling.
  const isDuplicateName = (existing: { id: string; name: string }[], name: string, editingId: string | null) =>
    existing.some(item => item.id !== editingId && item.name.trim().toLowerCase() === name.toLowerCase());

  // --- FORM HANDLERS ---
  const handleSaveBrand = async (e: React.FormEvent) => {
    e.preventDefault();
    const name = brandName.trim();
    if (!name) return;
    if (isDuplicateName(data.brands, name, brandEditId)) {
      alert(`มีแบรนด์ชื่อ "${name}" อยู่แล้ว กรุณาใช้ชื่ออื่นหรือแก้ไขแบรนด์เดิม`);
      return;
    }
    setSavingForm('brand');
    try {
      if (brandEditId) {
        await updateBrand(brandEditId, name);
        alert('แก้ไขแบรนด์เรียบร้อยแล้ว');
      } else {
        await addBrand(name);
        alert('เพิ่มแบรนด์เรียบร้อยแล้ว');
      }
      setBrandName('');
      setBrandEditId(null);
      setShowBrandForm(false);
    } catch (err: any) {
      alert(`บันทึกแบรนด์ไม่สำเร็จ: ${err.message || err}`);
    } finally {
      setSavingForm(null);
    }
  };

  // Pasting a base64 data URI into the image URL field embeds megabytes of
  // image data in the DB row and blew the products payload up to ~38 MB
  // (statement timeouts). Only real links are allowed; uploads go to Storage.
  const isInlineImageData = (value: string) => value.trim().toLowerCase().startsWith('data:');
  const isInvalidImageUrl = (value: string) => {
    const trimmed = value.trim();
    return trimmed !== '' && !/^https?:\/\/\S+$/i.test(trimmed);
  };

  const handleSaveModel = async (e: React.FormEvent) => {
    e.preventDefault();
    const name = modelName.trim();
    if (!name || !modelBrandId) return;
    if (modelImage && isInlineImageData(modelImage)) {
      alert('ห้ามวางรูปแบบ base64 (data:...) ในช่องลิงก์ กรุณาใช้ปุ่ม "อัปโหลด" แทน ไม่งั้นระบบจะช้ามาก');
      return;
    }
    if (modelImage && isInvalidImageUrl(modelImage)) {
      alert('ลิงก์รูปภาพไม่ถูกต้อง ต้องขึ้นต้นด้วย http:// หรือ https:// เท่านั้น');
      return;
    }
    const siblingModels = data.models.filter(m => m.brand_id === modelBrandId);
    if (isDuplicateName(siblingModels, name, modelEditId)) {
      alert(`แบรนด์นี้มีรุ่นชื่อ "${name}" อยู่แล้ว กรุณาใช้ชื่ออื่นหรือแก้ไขรุ่นเดิม`);
      return;
    }
    setSavingForm('model');
    try {
      if (modelEditId) {
        await updateModel(modelEditId, name, modelBrandId, modelImage, modelDescription);
        alert('แก้ไขรุ่นสินค้าเรียบร้อยแล้ว');
      } else {
        await addModel(modelBrandId, name, modelImage, modelDescription);
        alert('เพิ่มรุ่นสินค้าเรียบร้อยแล้ว');
      }
      setModelName('');
      setModelBrandId('');
      setModelImage('');
      setModelDescription('');
      setModelEditId(null);
      setShowModelForm(false);
    } catch (err: any) {
      alert(`บันทึกรุ่นสินค้าไม่สำเร็จ: ${err.message || err}`);
    } finally {
      setSavingForm(null);
    }
  };

  const submitVariant = async (keepOpenForNext: boolean) => {
    if (savingForm || uploadingImage) return;
    const color = variantColor.trim();
    if (!color || !variantModelId) return;
    if (variantImage && isInlineImageData(variantImage)) {
      alert('ห้ามวางรูปแบบ base64 (data:...) ในช่องลิงก์ กรุณาใช้ปุ่ม "อัปโหลดรูปสีนี้" แทน ไม่งั้นระบบจะช้ามาก');
      return;
    }
    if (variantImage && isInvalidImageUrl(variantImage)) {
      alert('ลิงก์รูปภาพไม่ถูกต้อง ต้องขึ้นต้นด้วย http:// หรือ https:// เท่านั้น');
      return;
    }
    const siblingColors = data.variants
      .filter(v => v.model_id === variantModelId)
      .map(v => ({ id: v.id, name: v.color }));
    if (isDuplicateName(siblingColors, color, variantEditId)) {
      alert(`รุ่นนี้มีสี "${color}" อยู่แล้ว กรุณาใช้ชื่อสีอื่นหรือแก้ไขสีเดิม`);
      return;
    }
    const priceNum = variantStandardSalePrice ? parseFloat(variantStandardSalePrice) : 0;
    const saveAndAddNext = !variantEditId && keepOpenForNext;
    setSavingForm(saveAndAddNext ? 'variant_next' : 'variant');
    try {
      if (variantEditId) {
        await updateVariant(variantEditId, color, variantModelId, priceNum, variantImage);
        alert('แก้ไขข้อมูลสีเรียบร้อยแล้ว');
      } else {
        await addVariant(variantModelId, color, priceNum, variantImage);
        if (saveAndAddNext) {
          alert(`เพิ่มสี "${color}" แล้ว — กรอกสีถัดไปได้เลย`);
          setVariantColor('');
          setVariantImage('');
          requestAnimationFrame(() => variantColorInputRef.current?.focus());
          return;
        }
        alert('เพิ่มสีสินค้าเรียบร้อยแล้ว');
      }
      setVariantColor('');
      setVariantModelId('');
      setVariantStandardSalePrice('');
      setVariantImage('');
      setVariantEditId(null);
      setShowVariantForm(false);
    } catch (err: any) {
      alert(`บันทึกตัวเลือกสินค้าไม่สำเร็จ: ${err.message || err}`);
    } finally {
      setSavingForm(null);
    }
  };

  const handleSaveVariant = async (e: React.FormEvent) => {
    e.preventDefault();
    await submitVariant(false);
  };

  const handleSaveAndAddNextVariant = () => {
    if (!variantFormRef.current?.reportValidity()) return;
    void submitVariant(true);
  };

  const handleCopyStorefrontLink = async (modelId: string) => {
    const url = `${window.location.origin}${import.meta.env.DEV ? '/shop.html' : '/shop'}#p=${encodeURIComponent(modelId)}`;
    try {
      if (!navigator.clipboard?.writeText) {
        throw new Error('Clipboard API unavailable');
      }
      await navigator.clipboard.writeText(url);
      alert('คัดลอกลิงก์หน้าร้านแล้ว ส่งให้ลูกค้าในแชทได้เลย');
    } catch {
      alert(`คัดลอกอัตโนมัติไม่สำเร็จ กรุณาคัดลอกลิงก์นี้แทน: ${url}`);
    }
  };

  const handleConfirmDeleteBrand = async (id: string, name: string) => {
    const isUsed = data.models.some(m => m.brand_id === id);
    const ok = await confirm({
      title: `ซ่อนแบรนด์ "${name}"`,
      message: isUsed
        ? `แบรนด์ "${name}" มีรุ่นและสีผูกอยู่ การซ่อนจะซ่อนรุ่นและสีทั้งหมดใต้แบรนด์นี้ด้วย (สามารถกู้คืนได้ภายหลัง)`
        : `ต้องการซ่อนแบรนด์ "${name}" ออกจากรายการหลักหรือไม่? (สามารถกู้คืนได้ภายหลัง)`,
      confirmLabel: 'ซ่อนแบรนด์',
      tone: 'danger'
    });
    if (!ok) return;
    archiveBrand(id)
      .then(() => alert('ซ่อนแบรนด์เรียบร้อยแล้ว'))
      .catch((err: any) => alert(`ซ่อนแบรนด์ไม่สำเร็จ: ${err.message || err}`));
  };

  const handleConfirmDeleteModel = async (id: string, name: string) => {
    const isUsed = data.variants.some(v => v.model_id === id);
    const ok = await confirm({
      title: `ซ่อนรุ่น "${name}"`,
      message: isUsed
        ? `รุ่น "${name}" มีสีผูกอยู่ การซ่อนจะซ่อนสีทั้งหมดใต้รุ่นนี้ด้วย (สามารถกู้คืนได้ภายหลัง)`
        : `ต้องการซ่อนรุ่น "${name}" ออกจากรายการหลักหรือไม่? (สามารถกู้คืนได้ภายหลัง)`,
      confirmLabel: 'ซ่อนรุ่น',
      tone: 'danger'
    });
    if (!ok) return;
    archiveModel(id)
      .then(() => alert('ซ่อนรุ่นสินค้าเรียบร้อยแล้ว'))
      .catch((err: any) => alert(`ซ่อนรุ่นสินค้าไม่สำเร็จ: ${err.message || err}`));
  };

  const handleConfirmDeleteVariant = async (id: string, color: string, name: string) => {
    const count = getVariantStockQty(data.stockSummary, id);
    const ok = await confirm({
      title: `ซ่อนสี "${color}"`,
      message: count > 0
        ? `สี "${color}" ของ ${name} ยังมีสต็อกคงเหลือ ${count} ชิ้น ต้องการซ่อนสีนี้หรือไม่? (สามารถกู้คืนได้ภายหลัง)`
        : `ต้องการซ่อนสี "${color}" ของ ${name} หรือไม่? (สามารถกู้คืนได้ภายหลัง)`,
      confirmLabel: 'ซ่อนสีสินค้า',
      tone: 'danger'
    });
    if (!ok) return;
    archiveVariant(id)
      .then(() => {
        if (detailVariantId === id) {
          setDetailVariantId(null);
        }
        alert('ซ่อนสีสินค้าเรียบร้อยแล้ว');
      })
      .catch((err: any) => alert(`ซ่อนสีสินค้าไม่สำเร็จ: ${err.message || err}`));
  };

  const openArchivedPanel = () => {
    setShowArchivedPanel(true);
    void ensureArchivedProductsLoaded();
  };

  const handleRestoreBrand = async (id: string, name: string) => {
    setRestoringId(id);
    try {
      await restoreBrand(id);
      alert(`กู้คืนแบรนด์ "${name}" เรียบร้อยแล้ว (รุ่นและสีของแบรนด์นี้กู้คืนด้วย)`);
    } catch (err: any) {
      alert(`กู้คืนแบรนด์ไม่สำเร็จ: ${err.message || err}`);
    } finally {
      setRestoringId(null);
    }
  };

  const handleRestoreModel = async (id: string, name: string) => {
    setRestoringId(id);
    try {
      await restoreModel(id);
      alert(`กู้คืนรุ่น "${name}" เรียบร้อยแล้ว`);
    } catch (err: any) {
      alert(`กู้คืนรุ่นไม่สำเร็จ: ${err.message || err}`);
    } finally {
      setRestoringId(null);
    }
  };

  const handleRestoreVariant = async (id: string, color: string) => {
    setRestoringId(id);
    try {
      await restoreVariant(id);
      alert(`กู้คืนสี "${color}" เรียบร้อยแล้ว`);
    } catch (err: any) {
      alert(`กู้คืนสีไม่สำเร็จ: ${err.message || err}`);
    } finally {
      setRestoringId(null);
    }
  };

  const formatArchivedDate = (value?: string | null) => {
    if (!value) return '';
    try {
      return new Date(value).toLocaleDateString('th-TH', { day: 'numeric', month: 'short', year: 'numeric' });
    } catch {
      return '';
    }
  };

  // Archived rows only ship their own record — an archived model under a
  // still-active brand needs the brand name looked up from the active list.
  const allBrandsById = React.useMemo(
    () => new Map([...data.brands, ...archivedProducts.brands].map((b) => [b.id, b])),
    [data.brands, archivedProducts.brands]
  );
  const allModelsById = React.useMemo(
    () => new Map([...data.models, ...archivedProducts.models].map((m) => [m.id, m])),
    [data.models, archivedProducts.models]
  );

  const brandById = React.useMemo(() => new Map(data.brands.map((b) => [b.id, b])), [data.brands]);
  const modelById = React.useMemo(() => new Map(data.models.map((m) => [m.id, m])), [data.models]);

  const activeBrands = React.useMemo(
    () => data.brands.filter((brand) => brand.is_active !== false),
    [data.brands]
  );
  const activeModels = React.useMemo(
    () => data.models.filter((model) => {
      const brand = brandById.get(model.brand_id);
      return model.is_active !== false && brand?.is_active !== false;
    }),
    [brandById, data.models]
  );
  const activeVariants = React.useMemo(
    () => data.variants.filter((variant) => {
      const model = modelById.get(variant.model_id);
      const brand = model ? brandById.get(model.brand_id) : null;
      return variant.is_active !== false && model?.is_active !== false && brand?.is_active !== false;
    }),
    [brandById, data.variants, modelById]
  );

  // Precompute the model count per brand once so the filter chips don't
  // re-filter the whole model list for every button on every render.
  const modelCountByBrand = React.useMemo(() => {
    const counts = new Map<string, number>();
    activeModels.forEach(m => counts.set(m.brand_id, (counts.get(m.brand_id) || 0) + 1));
    return counts;
  }, [activeModels]);

  // Count active variants per model once for the model-management tab.
  const variantCountByModel = React.useMemo(() => {
    const counts = new Map<string, number>();
    activeVariants.forEach(v => counts.set(v.model_id, (counts.get(v.model_id) || 0) + 1));
    return counts;
  }, [activeVariants]);

  const lowStockCount = React.useMemo(
    () => activeVariants.filter(v => v.qty_in_stock > 0 && v.qty_in_stock <= 3).length,
    [activeVariants]
  );
  const outOfStockCount = React.useMemo(
    () => activeVariants.filter(v => v.qty_in_stock === 0).length,
    [activeVariants]
  );

  // --- LIVE VARIANT DETAIL DATA ---
  const detailVariant = React.useMemo(() => {
    if (!detailVariantId) return null;
    const variant = activeVariants.find((item) => item.id === detailVariantId);
    if (!variant) return null;
    const model = modelById.get(variant.model_id);
    const brand = model ? brandById.get(model.brand_id) : null;
    return {
      ...variant,
      modelName: model?.name || 'ไม่มีรุ่น',
      modelDescription: model?.description || '',
      brandName: brand?.name || 'ไม่มีแบรนด์',
      displayImage: variant.image || model?.image || ''
    };
  }, [activeVariants, brandById, detailVariantId, modelById]);

  // --- FILTERED VARIANTS ---
  const filteredVariants = React.useMemo(() => {
    return data.variants.map(v => {
      const model = modelById.get(v.model_id);
      const brand = model ? brandById.get(model.brand_id) : null;
      return {
        ...v,
        modelName: model?.name || 'ไม่มีรุ่น',
        brandName: brand?.name || 'ไม่มีแบรนด์',
        brandId: brand?.id || ''
      };
    }).filter(item => {
      if (item.is_active === false) {
        return false;
      }
      if (selectedBrandId !== 'all' && item.brandId !== selectedBrandId) {
        return false;
      }
      if (stockFilter === 'low' && !(item.qty_in_stock > 0 && item.qty_in_stock <= 3)) {
        return false;
      }
      if (stockFilter === 'out' && item.qty_in_stock !== 0) {
        return false;
      }
      const searchLow = searchQuery.toLowerCase().trim();
      if (!searchLow) return true;
      return (
        item.color.toLowerCase().includes(searchLow) ||
        item.modelName.toLowerCase().includes(searchLow) ||
        item.brandName.toLowerCase().includes(searchLow) ||
        item.id.toLowerCase().includes(searchLow)
      );
    });
  }, [brandById, data.variants, modelById, searchQuery, selectedBrandId, stockFilter]);

  const filteredTotalQty = React.useMemo(
    () => filteredVariants.reduce((sum, v) => sum + v.qty_in_stock, 0),
    [filteredVariants]
  );

  const filteredTotalWacValue = React.useMemo(
    () => filteredVariants.reduce((sum, v) => sum + (v.qty_in_stock * v.current_wac), 0),
    [filteredVariants]
  );

  const getDynamicColorStyles = (colorName: string) => {
    const low = colorName.toLowerCase();
    if (low.includes('khaki') || low.includes('กากี')) return 'bg-[#C3B091]';
    if (low.includes('cream') || low.includes('ครีม') || low.includes('ขาว')) return 'bg-[#FDFBF7] border border-bark/20';
    if (low.includes('black') || low.includes('ดำ')) return 'bg-[#1C1C1E]';
    if (low.includes('green') || low.includes('เขียว') || low.includes('olive')) return 'bg-[#556B2F]';
    if (low.includes('red') || low.includes('แดง')) return 'bg-[#C0392B]';
    if (low.includes('blue') || low.includes('น้ำเงิน') || low.includes('ฟ้า')) return 'bg-[#2980B9]';
    if (low.includes('gray') || low.includes('เทา')) return 'bg-[#7F8C8D]';
    if (low.includes('brown') || low.includes('น้ำตาล')) return 'bg-[#8B4513]';
    if (low.includes('yellow') || low.includes('เหลือง')) return 'bg-[#F1C40F]';
    return 'bg-linear-to-tr from-panel to-dune';
  };

  const groupedModels = React.useMemo(() => {
    const groups: {
      modelId: string;
      modelName: string;
      brandName: string;
      brandId: string;
      modelImage?: string;
      variants: typeof filteredVariants;
    }[] = [];

    // Index groups by modelId so this is O(variants) instead of O(variants²)
    // — this memo re-runs on every search keystroke.
    const groupByModelId = new Map<string, (typeof groups)[number]>();
    filteredVariants.forEach(v => {
      let existingGroup = groupByModelId.get(v.model_id);
      if (!existingGroup) {
        const modelObj = modelById.get(v.model_id);
        existingGroup = {
          modelId: v.model_id,
          modelName: v.modelName,
          brandName: v.brandName,
          brandId: modelObj?.brand_id || '',
          modelImage: v.image || modelObj?.image,
          variants: []
        };
        groupByModelId.set(v.model_id, existingGroup);
        groups.push(existingGroup);
      }
      existingGroup.variants.push(v);
    });

    return groups;
  }, [filteredVariants, modelById]);

  const groupedBrands = React.useMemo(() => {
    const brandGroups: {
      brandId: string;
      brandName: string;
      models: typeof groupedModels;
    }[] = [];

    const brandGroupById = new Map<string, (typeof brandGroups)[number]>();
    groupedModels.forEach(modelGroup => {
      const bId = modelGroup.brandId || 'none';
      const bName = modelGroup.brandName || 'ไม่ระบุแบรนด์';
      let existingBrand = brandGroupById.get(bId);
      if (!existingBrand) {
        existingBrand = {
          brandId: bId,
          brandName: bName,
          models: []
        };
        brandGroupById.set(bId, existingBrand);
        brandGroups.push(existingBrand);
      }
      existingBrand.models.push(modelGroup);
    });

    return brandGroups.sort((a, b) => {
      if (a.brandId === 'none') return 1;
      if (b.brandId === 'none') return -1;
      return a.brandName.localeCompare(b.brandName, 'th');
    });
  }, [groupedModels]);

  const groupedModelsByBrand = React.useMemo(() => {
    const brandGroups: {
      brandId: string;
      brandName: string;
      models: typeof activeModels;
    }[] = [];

    // Bucket models by brand in a single pass instead of filtering the whole
    // model list once per brand.
    const activeBrandIds = new Set(activeBrands.map(b => b.id));
    const modelsByBrandId = new Map<string, typeof activeModels>();
    const unbrandedModels: typeof activeModels = [];
    activeModels.forEach(m => {
      if (m.brand_id && activeBrandIds.has(m.brand_id)) {
        const list = modelsByBrandId.get(m.brand_id) || [];
        list.push(m);
        modelsByBrandId.set(m.brand_id, list);
      } else {
        unbrandedModels.push(m);
      }
    });

    activeBrands.forEach(brand => {
      brandGroups.push({
        brandId: brand.id,
        brandName: brand.name,
        models: modelsByBrandId.get(brand.id) || []
      });
    });

    if (unbrandedModels.length > 0) {
      brandGroups.push({
        brandId: 'unbranded',
        brandName: 'ไม่ระบุแบรนด์',
        models: unbrandedModels
      });
    }

    return brandGroups.sort((a, b) => {
      if (a.brandId === 'unbranded') return 1;
      if (b.brandId === 'unbranded') return -1;
      return a.brandName.localeCompare(b.brandName, 'th');
    });
  }, [activeBrands, activeModels]);

  const openBrandForm = () => {
    setBrandEditId(null);
    setBrandName('');
    setShowBrandForm(true);
  };

  const openModelForm = (brandId = activeBrands[0]?.id || '') => {
    if (!brandId) {
      openBrandForm();
      return;
    }
    setSubTab('brands_models');
    setModelEditId(null);
    setModelName('');
    setModelBrandId(brandId);
    setModelImage('');
    setModelDescription('');
    setShowModelForm(true);
  };

  const openModelEdit = (model: { id: string; name: string; brand_id: string; image?: string; description?: string | null }) => {
    setModelEditId(model.id);
    setModelName(model.name);
    setModelBrandId(model.brand_id);
    setModelImage(model.image || '');
    setModelDescription(model.description || '');
    setShowModelForm(true);
  };

  const openVariantForm = (modelId = activeModels[0]?.id || '') => {
    if (!modelId) {
      openModelForm();
      return;
    }
    setVariantEditId(null);
    setVariantColor('');
    setVariantStandardSalePrice('');
    setVariantImage('');
    setVariantModelId(modelId);
    setShowVariantForm(true);
  };

  const openVariantEdit = (v: Variant) => {
    setVariantEditId(v.id);
    setVariantColor(v.color);
    setVariantModelId(v.model_id);
    setVariantStandardSalePrice(v.standard_sale_price ? String(v.standard_sale_price) : '');
    setVariantImage(v.image || '');
    setShowVariantForm(true);
  };

  const handleRestockFromDetail = (variantId: string) => {
    setDetailVariantId(null);
    if (onRestockVariant) {
      onRestockVariant(variantId);
    } else {
      onNavigate('purchase');
    }
  };

  const handleSetupGuideAction = (step: SetupStep) => {
    if (step.id === 'brand') {
      openBrandForm();
      return;
    }
    if (step.id === 'model') {
      openModelForm();
      return;
    }
    if (step.id === 'variant') {
      openVariantForm();
      return;
    }
    onNavigate(step.targetTab);
  };

  const detailStockBadge = detailVariant ? getStockBadgeStyle(detailVariant.qty_in_stock) : null;
  const isSavingVariant = savingForm === 'variant' || savingForm === 'variant_next';

  return (
    <div className="space-y-5" id="products-view-container">
      {/* Title Header */}
      <div className="flex flex-col md:flex-row md:items-end md:justify-between gap-3 pb-3 border-b border-bark/10">
        <div>
          <h1 className="text-2xl font-bold text-ink tracking-tight" id="products-view-title">
            สินค้าและสต็อก
          </h1>
          <p className="text-muted text-sm mt-0.5">
            ค้นหาสินค้า ดูจำนวนคงเหลือ และจัดการข้อมูลสินค้า
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          {activeBrands.length > 0 && (
            <button
              type="button"
              onClick={openBrandForm}
              className="bg-paper hover:bg-panel text-bark border border-bark/15 text-sm font-semibold min-h-11 px-3.5 rounded-xl flex items-center gap-1.5 transition-colors cursor-pointer"
            >
              <Plus className="w-4 h-4 text-copper" /> เพิ่มแบรนด์
            </button>
          )}
          {activeModels.length > 0 && (
            <button
              type="button"
              onClick={() => openModelForm()}
              className="bg-paper hover:bg-panel text-bark border border-bark/15 text-sm font-semibold min-h-11 px-3.5 rounded-xl flex items-center gap-1.5 transition-colors cursor-pointer"
            >
              <Plus className="w-4 h-4 text-copper" /> เพิ่มรุ่น
            </button>
          )}
          <button
            type="button"
            onClick={() => openVariantForm()}
            className="bg-copper hover:bg-bark2 text-white text-sm font-semibold min-h-11 px-4 rounded-xl flex items-center gap-1.5 shadow-xs transition-colors cursor-pointer"
            id="add-variant-btn"
          >
            <Plus className="w-4 h-4" />
            {activeModels.length > 0 ? 'เพิ่มสีสินค้า' : activeBrands.length > 0 ? 'เพิ่มรุ่น' : 'เพิ่มแบรนด์'}
          </button>
          <button
            type="button"
            onClick={openArchivedPanel}
            className="bg-paper hover:bg-panel text-muted hover:text-bark border border-bark/15 text-sm font-semibold min-h-11 px-3.5 rounded-xl flex items-center gap-1.5 transition-colors cursor-pointer"
            id="view-archived-btn"
          >
            <Archive className="w-4 h-4" /> สินค้าที่ซ่อน
          </button>
        </div>
      </div>

      {!setupProgress.isComplete && (
        <SetupGuide
          progress={setupProgress}
          onNavigate={onNavigate}
          onAction={handleSetupGuideAction}
        />
      )}

      {/* Sub-tab switcher */}
      <div
        className="inline-flex bg-panel p-1 rounded-2xl gap-1 border border-bark/8"
        id="products-subtab-switcher"
      >
        <button
          type="button"
          onClick={() => setSubTab('variants')}
          aria-pressed={subTab === 'variants'}
          className={`px-4 min-h-11 rounded-xl text-sm font-semibold transition-colors cursor-pointer flex items-center gap-2 ${
            subTab === 'variants'
              ? 'bg-paper text-bark shadow-xs border border-bark/8'
              : 'text-muted hover:text-ink border border-transparent'
          }`}
        >
          <Palette className={`w-4 h-4 ${subTab === 'variants' ? 'text-copper' : 'text-tan'}`} />
          สต็อกตามสี
        </button>
        <button
          type="button"
          onClick={() => setSubTab('brands_models')}
          aria-pressed={subTab === 'brands_models'}
          className={`px-4 min-h-11 rounded-xl text-sm font-semibold transition-colors cursor-pointer flex items-center gap-2 ${
            subTab === 'brands_models'
              ? 'bg-paper text-bark shadow-xs border border-bark/8'
              : 'text-muted hover:text-ink border border-transparent'
          }`}
        >
          <BookOpen className={`w-4 h-4 ${subTab === 'brands_models' ? 'text-copper' : 'text-tan'}`} />
          แบรนด์และรุ่น
        </button>
      </div>

      {subTab === 'variants' ? (
        // ================== TAB: VARIANTS ==================
        <div className="space-y-4" id="variants-layout">
          {/* Search bar */}
          <div className="bg-paper px-4 py-1 rounded-2xl border border-bark/12 flex items-center gap-3 focus-within:border-copper focus-within:ring-2 focus-within:ring-copper/15 transition-all">
            <Search className="w-5 h-5 text-tan shrink-0" />
            <input
              type="text"
              aria-label="ค้นหาสินค้า"
              placeholder="ค้นหาแบรนด์ รุ่น หรือสี"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="min-h-11 text-sm text-ink outline-hidden w-full placeholder:text-muted/70 bg-transparent"
              id="variants-search-input"
            />
            {searchQuery && (
              <button
                type="button"
                onClick={() => setSearchQuery('')}
                aria-label="ล้างคำค้นหา"
                className="grid size-11 -mr-2 shrink-0 place-items-center rounded-xl text-muted hover:bg-panel hover:text-ink transition-colors"
              >
                <X className="w-4 h-4" />
              </button>
            )}
          </div>

          {/* Brand & Stock Quick Filters */}
          <div
            className="bg-paper p-4 rounded-2xl border border-bark/10 space-y-3.5"
            id="brand-filters-container"
          >
            <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2.5">
              <span className="text-xs font-semibold text-muted">กรองตามสต็อก</span>
              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  aria-pressed={stockFilter === 'all'}
                  onClick={() => setStockFilter('all')}
                  className={`min-h-11 px-3.5 rounded-full text-xs font-semibold tabular-nums transition-colors border ${
                    stockFilter === 'all'
                      ? 'bg-bark text-paper border-bark shadow-xs'
                      : 'bg-cream text-muted border-bark/12 hover:bg-panel hover:text-ink'
                  }`}
                >
                  ทุกสถานะ ({activeVariants.length})
                </button>
                <button
                  type="button"
                  aria-pressed={stockFilter === 'low'}
                  onClick={() => setStockFilter(stockFilter === 'low' ? 'all' : 'low')}
                  className={`min-h-11 px-3.5 rounded-full text-xs font-semibold tabular-nums transition-colors border ${
                    stockFilter === 'low'
                      ? 'bg-amber-700 text-white border-amber-700 shadow-xs'
                      : 'bg-amber-50 text-amber-900 border-amber-300/70 hover:bg-amber-100/80'
                  }`}
                >
                  เหลือน้อย ≤ 3 ({lowStockCount})
                </button>
                <button
                  type="button"
                  aria-pressed={stockFilter === 'out'}
                  onClick={() => setStockFilter(stockFilter === 'out' ? 'all' : 'out')}
                  className={`min-h-11 px-3.5 rounded-full text-xs font-semibold tabular-nums transition-colors border ${
                    stockFilter === 'out'
                      ? 'bg-clay text-white border-clay shadow-xs'
                      : 'bg-clay/10 text-clay border-clay/25 hover:bg-clay/15'
                  }`}
                >
                  หมดสต็อก ({outOfStockCount})
                </button>
              </div>
            </div>

            <div className="border-t border-bark/8 pt-3.5 space-y-2">
              <span className="text-xs font-semibold text-muted block">กรองตามแบรนด์</span>
              <div className="flex gap-2 overflow-x-auto pb-1 -mx-1 px-1 snap-x">
                <button
                  type="button"
                  aria-pressed={selectedBrandId === 'all'}
                  onClick={() => setSelectedBrandId('all')}
                  className={`min-h-11 px-3.5 rounded-full text-xs font-semibold whitespace-nowrap snap-start tabular-nums transition-colors cursor-pointer border ${
                    selectedBrandId === 'all'
                      ? 'bg-copper text-white border-copper shadow-xs'
                      : 'bg-cream text-ink border-bark/12 hover:bg-panel'
                  }`}
                >
                  ทั้งหมด ({activeModels.length} รุ่น)
                </button>
                {activeBrands.map(brand => {
                  const modelCount = modelCountByBrand.get(brand.id) || 0;
                  return (
                    <button
                      type="button"
                      aria-pressed={selectedBrandId === brand.id}
                      key={brand.id}
                      onClick={() => setSelectedBrandId(brand.id)}
                      className={`min-h-11 px-3.5 rounded-full text-xs font-semibold whitespace-nowrap snap-start tabular-nums transition-colors cursor-pointer border ${
                        selectedBrandId === brand.id
                          ? 'bg-copper text-white border-copper shadow-xs'
                          : 'bg-cream text-ink border-bark/12 hover:bg-panel'
                      }`}
                    >
                      {brand.name} ({modelCount} รุ่น)
                    </button>
                  );
                })}
              </div>
            </div>
          </div>

          {/* Variants Grouped Board (Grouped by Brand) */}
          <div className="space-y-6" id="grouped-variants-container">
            {groupedBrands.length > 0 ? (
              groupedBrands.map(brandGroup => (
                <div key={brandGroup.brandId} className="space-y-3.5" id={`brand-section-${brandGroup.brandId}`}>
                  {/* Brand Section Header */}
                  <div className="flex flex-wrap items-center justify-between gap-2 border-b border-bark/10 pb-2.5">
                    <div className="flex items-center gap-2.5">
                      <span className="w-1.5 h-5 bg-copper rounded-full shrink-0" />
                      <h2 className="text-base font-bold text-ink tracking-tight">
                        แบรนด์ {brandGroup.brandName}
                      </h2>
                      <span className="text-xs font-semibold text-bark bg-panel px-2.5 py-0.5 rounded-full border border-bark/10 tabular-nums">
                        {brandGroup.models.length} รุ่น
                      </span>
                    </div>
                    {brandGroup.brandId !== 'none' && (
                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => {
                            const brand = activeBrands.find(item => item.id === brandGroup.brandId);
                            if (!brand) return;
                            setBrandEditId(brand.id);
                            setBrandName(brand.name);
                            setShowBrandForm(true);
                          }}
                          className="min-h-11 text-xs font-semibold text-muted hover:text-bark bg-paper hover:bg-panel border border-bark/12 rounded-xl px-3 transition-colors"
                        >
                          แก้แบรนด์
                        </button>
                        <button
                          type="button"
                          onClick={() => handleConfirmDeleteBrand(brandGroup.brandId, brandGroup.brandName)}
                          className="min-h-11 text-xs font-semibold text-clay hover:bg-clay/10 bg-paper border border-clay/25 rounded-xl px-3 transition-colors"
                        >
                          ซ่อน
                        </button>
                      </div>
                    )}
                  </div>

                  {/* Models belonging to this brand */}
                  <div className="space-y-4">
                    {brandGroup.models.map(group => {
                      const totalQty = group.variants.reduce((sum, v) => sum + v.qty_in_stock, 0);
                      const totalWacValue = group.variants.reduce((sum, v) => sum + (v.qty_in_stock * v.current_wac), 0);
                      const modelObj = modelById.get(group.modelId);

                      return (
                        <div
                          key={group.modelId}
                          className="bg-paper rounded-2xl border border-bark/10 overflow-hidden shadow-xs"
                          id={`model-group-${group.modelId}`}
                        >
                          {/* Warm Model Header */}
                          <div className="bg-cream/90 p-4 border-b border-bark/10 flex flex-col lg:flex-row lg:items-center lg:justify-between gap-3.5">
                            <div className="flex items-center gap-3 min-w-0">
                              {group.modelImage ? (
                                <button
                                  type="button"
                                  onClick={() => {
                                    setPreviewImage(group.modelImage || null);
                                    setPreviewTitle(`${group.brandName} ${group.modelName}`);
                                  }}
                                  aria-label={`ดูรูป ${group.brandName} ${group.modelName}`}
                                  className="relative w-14 h-14 rounded-xl overflow-hidden border border-bark/12 shrink-0 cursor-zoom-in group"
                                >
                                  <img
                                    src={group.modelImage}
                                    alt={`${group.brandName} ${group.modelName}`}
                                    className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-200"
                                    referrerPolicy="no-referrer"
                                  />
                                </button>
                              ) : (
                                <div className="w-14 h-14 rounded-xl bg-panel border border-bark/10 flex items-center justify-center shrink-0">
                                  <Image className="w-6 h-6 text-tan" />
                                </div>
                              )}
                              <div className="min-w-0">
                                <div className="flex items-center gap-2 flex-wrap">
                                  <span className="text-xs bg-panel text-bark font-semibold px-2.5 py-0.5 rounded-lg border border-bark/10">
                                    {group.brandName}
                                  </span>
                                  <h3 className="font-bold text-ink text-base tracking-tight truncate">
                                    {group.modelName}
                                  </h3>
                                </div>
                                <p className="text-xs text-muted mt-1 flex items-center gap-1.5 tabular-nums">
                                  <span>ตัวเลือกสีทั้งหมด</span>
                                  <span className="font-semibold text-copper bg-copper/10 px-2 py-0.5 rounded-md">
                                    {group.variants.length} สี
                                  </span>
                                </p>
                              </div>
                            </div>

                            {/* Right: Aggregated Stats & Model Actions */}
                            <div className="flex flex-col sm:flex-row sm:items-center gap-3 pt-3 lg:pt-0 border-t lg:border-t-0 border-bark/8">
                              <div className="grid grid-cols-2 gap-3 sm:gap-5 bg-paper px-3.5 py-2.5 rounded-xl border border-bark/8">
                                <div>
                                  <span className="text-muted block text-xs font-medium">สต็อกรวม</span>
                                  <span
                                    className={`font-bold text-sm tabular-nums ${
                                      totalQty === 0
                                        ? 'text-clay'
                                        : totalQty <= 3
                                          ? 'text-amber-800'
                                          : 'text-ink'
                                    }`}
                                  >
                                    {totalQty.toLocaleString('th-TH')}{' '}
                                    <span className="text-xs text-muted font-normal">ชิ้น</span>
                                  </span>
                                </div>
                                <div>
                                  <span className="text-muted block text-xs font-medium">มูลค่าสต็อก</span>
                                  <span
                                    className={`font-bold text-sm tabular-nums ${
                                      hideFinancials ? 'text-muted' : 'text-bark'
                                    }`}
                                  >
                                    {hideFinancials ? MASKED_AMOUNT : formatBaht(totalWacValue, 0)}
                                  </span>
                                </div>
                              </div>

                              <div className="flex flex-wrap gap-1.5">
                                <button
                                  type="button"
                                  onClick={() => openVariantForm(group.modelId)}
                                  className="min-h-11 text-xs font-semibold text-copper hover:bg-copper/15 bg-copper/10 border border-copper/25 rounded-xl px-3 flex items-center gap-1 transition-colors"
                                >
                                  <Plus className="w-4 h-4" /> เพิ่มสี
                                </button>
                                <button
                                  type="button"
                                  onClick={() =>
                                    openModelEdit({
                                      id: group.modelId,
                                      name: group.modelName,
                                      brand_id: group.brandId,
                                      image: modelObj?.image || '',
                                      description: modelObj?.description || ''
                                    })
                                  }
                                  className="min-h-11 text-xs font-semibold text-bark hover:bg-panel bg-paper border border-bark/12 rounded-xl px-3 transition-colors"
                                >
                                  แก้รุ่น
                                </button>
                                <button
                                  type="button"
                                  onClick={() => handleConfirmDeleteModel(group.modelId, group.modelName)}
                                  className="min-h-11 text-xs font-semibold text-clay hover:bg-clay/10 bg-paper border border-clay/25 rounded-xl px-3 transition-colors"
                                >
                                  ซ่อนรุ่น
                                </button>
                              </div>
                            </div>
                          </div>

                          {/* Desktop Table View (Row click opens Detail BottomSheet) */}
                          <div className="overflow-x-auto hidden md:block">
                            <table className="w-full text-left text-xs text-muted border-collapse">
                              <thead>
                                <tr className="bg-panel/45 text-muted font-semibold border-b border-bark/10 text-xs">
                                  <th className="py-3 px-4 w-[30%]">สี / ตัวเลือก</th>
                                  <th className="py-3 px-4 text-right w-[15%]">คงเหลือ</th>
                                  <th className="py-3 px-4 text-right text-bark font-bold bg-cream/70 w-[14%]">ราคาขาย</th>
                                  <th className="py-3 px-4 text-right w-[14%]">ต้นทุน WAC</th>
                                  <th className="py-3 px-4 text-right w-[14%]">มูลค่าสต็อก</th>
                                  <th className="py-3 px-4 text-center w-[13%]">จัดการ</th>
                                </tr>
                              </thead>
                              <tbody className="divide-y divide-bark/8">
                                {group.variants.map(v => {
                                  const badge = getStockBadgeStyle(v.qty_in_stock);
                                  const thumb = v.image || group.modelImage;
                                  return (
                                    <tr
                                      key={v.id}
                                      onClick={() => setDetailVariantId(v.id)}
                                      className="hover:bg-cream/80 transition-colors cursor-pointer group"
                                    >
                                      <td className="py-3 px-4 font-semibold text-ink text-sm">
                                        <div className="flex items-center gap-3">
                                          {thumb ? (
                                            <button
                                              type="button"
                                              onClick={(e) => {
                                                e.stopPropagation();
                                                setPreviewImage(thumb);
                                                setPreviewTitle(`${group.brandName} ${group.modelName} ${v.color}`);
                                              }}
                                              aria-label={`ดูรูปสี ${v.color}`}
                                              className="relative shrink-0 cursor-zoom-in"
                                            >
                                              <img
                                                src={thumb}
                                                alt={v.color}
                                                className="w-10 h-10 rounded-xl object-cover border border-bark/12"
                                                referrerPolicy="no-referrer"
                                              />
                                              <span
                                                className={`absolute -bottom-0.5 -right-0.5 w-3.5 h-3.5 rounded-full ring-2 ring-paper ${getDynamicColorStyles(v.color)}`}
                                              />
                                            </button>
                                          ) : (
                                            <div className="w-10 h-10 rounded-xl bg-panel border border-bark/10 flex items-center justify-center shrink-0">
                                              <span className={`w-4 h-4 rounded-full shadow-inner ${getDynamicColorStyles(v.color)}`} />
                                            </div>
                                          )}
                                          <span className="group-hover:text-copper transition-colors">{v.color}</span>
                                        </div>
                                      </td>
                                      <td className="py-3 px-4 text-right">
                                        <span
                                          className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-semibold border tabular-nums ${badge.className}`}
                                        >
                                          <span className={`w-1.5 h-1.5 rounded-full ${badge.dotClass}`} />
                                          {v.qty_in_stock.toLocaleString('th-TH')} ชิ้น
                                        </span>
                                      </td>
                                      <td className="py-3 px-4 text-right font-bold text-bark text-sm tabular-nums bg-cream/40">
                                        {formatBaht(v.standard_sale_price || 0, 0)}
                                      </td>
                                      <td className="py-3 px-4 text-right font-semibold text-muted tabular-nums">
                                        {hideFinancials ? MASKED_AMOUNT : formatBaht(v.current_wac, 1)}
                                      </td>
                                      <td className="py-3 px-4 text-right font-semibold text-ink tabular-nums">
                                        {hideFinancials ? MASKED_AMOUNT : formatBaht(v.qty_in_stock * v.current_wac, 1)}
                                      </td>
                                      <td
                                        className="py-3 px-4 text-center"
                                        onClick={(e) => e.stopPropagation()}
                                      >
                                        <div className="flex items-center justify-center gap-1.5">
                                          <button
                                            type="button"
                                            onClick={() => openVariantEdit(v)}
                                            className="min-h-11 px-2.5 text-muted hover:text-bark hover:bg-panel rounded-xl transition-colors cursor-pointer flex items-center gap-1 text-xs font-semibold"
                                            title="แก้ไขข้อมูลสี"
                                          >
                                            <Edit2 className="w-3.5 h-3.5" /> <span>แก้</span>
                                          </button>
                                          <button
                                            type="button"
                                            onClick={() => handleConfirmDeleteVariant(v.id, v.color, `${v.brandName} ${v.modelName}`)}
                                            className="min-h-11 px-2.5 text-clay/80 hover:text-clay hover:bg-clay/10 rounded-xl transition-colors cursor-pointer flex items-center gap-1 text-xs font-semibold"
                                            title="ซ่อนสีนี้"
                                          >
                                            <Trash2 className="w-3.5 h-3.5" /> <span>ซ่อน</span>
                                          </button>
                                        </div>
                                      </td>
                                    </tr>
                                  );
                                })}
                              </tbody>
                            </table>
                          </div>

                          {/* Mobile 1-Glance Compact List (Tap row to open Detail BottomSheet) */}
                          <div className="block md:hidden divide-y divide-bark/8 bg-paper">
                            {group.variants.map(v => {
                              const badge = getStockBadgeStyle(v.qty_in_stock);
                              const thumb = v.image || group.modelImage;
                              return (
                                <button
                                  key={v.id}
                                  type="button"
                                  onClick={() => setDetailVariantId(v.id)}
                                  className="w-full text-left px-4 py-3.5 flex items-center gap-3 hover:bg-cream/80 active:bg-panel/60 transition-colors min-h-[72px]"
                                >
                                  {/* Thumbnail or color swatch */}
                                  {thumb ? (
                                    <div className="relative shrink-0">
                                      <img
                                        src={thumb}
                                        alt={v.color}
                                        className="w-12 h-12 rounded-xl object-cover border border-bark/12"
                                        referrerPolicy="no-referrer"
                                      />
                                      <span
                                        className={`absolute -bottom-0.5 -right-0.5 w-3.5 h-3.5 rounded-full ring-2 ring-paper ${getDynamicColorStyles(v.color)}`}
                                      />
                                    </div>
                                  ) : (
                                    <div className="w-12 h-12 rounded-xl bg-panel border border-bark/10 flex items-center justify-center shrink-0">
                                      <span className={`w-5 h-5 rounded-full shadow-inner ${getDynamicColorStyles(v.color)}`} />
                                    </div>
                                  )}

                                  {/* Color name, stock badge, optional WAC pill */}
                                  <div className="min-w-0 flex-1 space-y-1.5">
                                    <div className="font-bold text-ink text-sm truncate">
                                      {v.color}
                                    </div>
                                    <div className="flex items-center flex-wrap gap-1.5">
                                      <span
                                        className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-xs font-semibold border tabular-nums ${badge.className}`}
                                      >
                                        <span className={`w-1.5 h-1.5 rounded-full ${badge.dotClass}`} />
                                        {badge.compactLabel}
                                      </span>
                                      {!hideFinancials && (
                                        <span className="inline-flex items-center px-2 py-0.5 rounded-full text-xs font-medium bg-panel text-muted tabular-nums">
                                          ทุน {formatBaht(Math.round(v.current_wac), 0)}
                                        </span>
                                      )}
                                    </div>
                                  </div>

                                  {/* Prominent Sale Price + Chevron */}
                                  <div className="shrink-0 flex items-center gap-1.5">
                                    <div className="text-right">
                                      <div className="text-base font-bold text-bark tabular-nums leading-tight">
                                        {formatBaht(v.standard_sale_price || 0, 0)}
                                      </div>
                                      <div className="text-xs text-muted">ราคาขาย</div>
                                    </div>
                                    <ChevronRight className="w-4 h-4 text-tan shrink-0" aria-hidden="true" />
                                  </div>
                                </button>
                              );
                            })}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              ))
            ) : (
              <div className="bg-paper rounded-2xl border border-bark/10 p-8 text-center text-sm">
                {activeVariants.length === 0 ? (
                  <div className="max-w-sm mx-auto space-y-3">
                    <Package className="w-10 h-10 text-tan mx-auto" />
                    <div>
                      <h3 className="font-bold text-ink text-base">ยังไม่มีสีหรือ SKU สินค้า</h3>
                      <p className="text-muted text-sm mt-1">
                        เพิ่มแบรนด์และรุ่นก่อน แล้วค่อยสร้างสี/SKU เพื่อใช้รับเข้าและเปิดบิลขาย
                      </p>
                    </div>
                    {setupProgress.currentStep && (
                      <button
                        type="button"
                        onClick={() => handleSetupGuideAction(setupProgress.currentStep!)}
                        className="inline-flex items-center justify-center gap-1.5 bg-copper hover:bg-bark2 text-white font-semibold min-h-11 px-4 rounded-xl cursor-pointer transition-colors"
                      >
                        <Plus className="w-4 h-4" />
                        {setupProgress.currentStep.ctaLabel}
                      </button>
                    )}
                  </div>
                ) : (
                  <div className="max-w-sm mx-auto space-y-3 text-muted">
                    <Search className="w-9 h-9 text-tan mx-auto" />
                    <p>ไม่พบสินค้าตามคำค้นหาหรือตัวกรองที่เลือก</p>
                    <button
                      type="button"
                      onClick={() => {
                        setSearchQuery('');
                        setSelectedBrandId('all');
                        setStockFilter('all');
                      }}
                      className="min-h-11 px-4 rounded-xl bg-panel hover:bg-bark/10 text-bark font-semibold text-sm transition-colors"
                    >
                      ล้างตัวกรอง
                    </button>
                  </div>
                )}
              </div>
            )}

            {/* Total Global Summary Bar */}
            <div className="bg-bark text-paper p-4 sm:px-5 rounded-2xl border border-bark2 shadow-sm flex flex-col sm:flex-row justify-between items-start sm:items-center text-sm gap-2.5">
              <div className="flex flex-wrap items-center gap-x-2 gap-y-1 tabular-nums">
                <span>
                  พบ <strong className="text-moss font-bold">{filteredVariants.length.toLocaleString('th-TH')}</strong> รายการสี
                </span>
                <span className="text-sand text-xs">
                  ({filteredTotalQty.toLocaleString('th-TH')} ชิ้นในคลัง)
                </span>
              </div>
              <div className="flex items-center gap-2 tabular-nums">
                <span className="text-sand text-xs font-medium">มูลค่าสต็อกตามตัวกรอง</span>
                {hideFinancials ? (
                  <span className="text-sand text-base font-bold inline-flex items-center gap-1.5">
                    <EyeOff className="w-4 h-4 text-dune" aria-hidden="true" />
                    {MASKED_AMOUNT}
                  </span>
                ) : (
                  <span className="text-moss text-base font-bold">
                    {formatBaht(filteredTotalWacValue, 1)}
                  </span>
                )}
              </div>
            </div>
          </div>
        </div>
      ) : (
        // ================== TAB: BRANDS & MODELS ==================
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6" id="brands-models-layout">
          {/* Brand Card Column */}
          <div className="space-y-4" id="brand-column">
            <div className="bg-paper p-4 rounded-2xl border border-bark/10 flex justify-between items-center gap-3 shadow-xs">
              <div>
                <h3 className="font-bold text-ink text-base">รายชื่อแบรนด์สินค้า</h3>
                <p className="text-muted text-xs mt-0.5">แบรนด์หลักที่ผูกอยู่ในคลังทั้งหมด</p>
              </div>
              <button
                type="button"
                onClick={openBrandForm}
                className="bg-panel hover:bg-bark/10 text-bark border border-bark/10 text-xs font-semibold min-h-11 px-3.5 rounded-xl flex items-center gap-1.5 cursor-pointer shrink-0 transition-colors"
                id="add-brand-btn"
              >
                <Plus className="w-4 h-4 text-copper" /> เพิ่มแบรนด์
              </button>
            </div>

            {/* Desktop Table View for Brands */}
            <div className="bg-paper rounded-2xl border border-bark/10 overflow-hidden shadow-xs hidden md:block">
              <table className="w-full text-left text-xs text-muted">
                <thead>
                  <tr className="bg-panel/45 border-b border-bark/10 font-semibold text-muted">
                    <th className="py-3 px-4">ชื่อแบรนด์</th>
                    <th className="py-3 px-4 text-center">รหัสอ้างอิง</th>
                    <th className="py-3 px-4 text-center">จำนวนรุ่นย่อย</th>
                    <th className="py-3 px-4 text-right">ดำเนินการ</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-bark/8">
                  {activeBrands.length > 0 ? (
                    activeBrands.map(brand => {
                      const counts = modelCountByBrand.get(brand.id) || 0;
                      return (
                        <tr key={brand.id} className="hover:bg-cream/70 transition-colors">
                          <td className="py-3 px-4 font-bold text-ink text-sm">
                            {brand.name}
                          </td>
                          <td className="py-3 px-4 text-center font-mono text-xs text-muted tabular-nums">
                            {brand.id}
                          </td>
                          <td className="py-3 px-4 text-center text-bark font-semibold text-xs tabular-nums">
                            {counts} รุ่นย่อย
                          </td>
                          <td className="py-3 px-4 text-right">
                            <div className="flex justify-end gap-1.5">
                              <button
                                type="button"
                                onClick={() => {
                                  setBrandEditId(brand.id);
                                  setBrandName(brand.name);
                                  setShowBrandForm(true);
                                }}
                                aria-label={`แก้ไขแบรนด์ ${brand.name}`}
                                className="min-h-11 min-w-11 grid place-items-center text-muted hover:text-bark hover:bg-panel rounded-xl cursor-pointer transition-colors"
                              >
                                <Edit2 className="w-4 h-4" />
                              </button>
                              <button
                                type="button"
                                onClick={() => handleConfirmDeleteBrand(brand.id, brand.name)}
                                aria-label={`ซ่อนแบรนด์ ${brand.name}`}
                                className="min-h-11 min-w-11 grid place-items-center text-clay/80 hover:text-clay hover:bg-clay/10 rounded-xl cursor-pointer transition-colors"
                              >
                                <Trash2 className="w-4 h-4" />
                              </button>
                            </div>
                          </td>
                        </tr>
                      );
                    })
                  ) : (
                    <tr>
                      <td colSpan={4} className="text-center py-8">
                        <div className="inline-flex flex-col items-center gap-2 text-muted text-sm">
                          <span>ยังไม่มีแบรนด์สินค้า</span>
                          <button
                            type="button"
                            onClick={openBrandForm}
                            className="min-h-11 px-4 rounded-xl bg-copper hover:bg-bark2 text-white font-semibold text-xs transition-colors"
                          >
                            เพิ่มแบรนด์แรก
                          </button>
                        </div>
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>

            {/* Mobile Card Layout for Brands */}
            <div className="block md:hidden space-y-2.5">
              {activeBrands.length > 0 ? (
                activeBrands.map(brand => {
                  const counts = modelCountByBrand.get(brand.id) || 0;
                  return (
                    <div
                      key={brand.id}
                      className="bg-paper p-4 rounded-2xl border border-bark/10 flex items-center justify-between gap-3 shadow-xs"
                    >
                      <div className="space-y-1.5 min-w-0">
                        <span className="font-bold text-ink text-sm block truncate">{brand.name}</span>
                        <div className="flex items-center flex-wrap gap-2 text-xs text-muted">
                          <span className="font-mono bg-cream px-2 py-0.5 rounded-lg border border-bark/10 tabular-nums">
                            ID: {brand.id}
                          </span>
                          <span className="bg-panel text-bark px-2 py-0.5 rounded-lg font-semibold tabular-nums">
                            {counts} รุ่นย่อย
                          </span>
                        </div>
                      </div>
                      <div className="flex items-center gap-1.5 shrink-0">
                        <button
                          type="button"
                          onClick={() => {
                            setBrandEditId(brand.id);
                            setBrandName(brand.name);
                            setShowBrandForm(true);
                          }}
                          aria-label={`แก้ไขแบรนด์ ${brand.name}`}
                          className="size-11 grid place-items-center text-muted hover:text-bark hover:bg-panel rounded-xl border border-bark/12 cursor-pointer transition-colors"
                        >
                          <Edit2 className="w-4 h-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() => handleConfirmDeleteBrand(brand.id, brand.name)}
                          aria-label={`ซ่อนแบรนด์ ${brand.name}`}
                          className="size-11 grid place-items-center text-clay hover:bg-clay/10 rounded-xl border border-clay/25 cursor-pointer transition-colors"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </div>
                  );
                })
              ) : (
                <div className="bg-paper rounded-2xl border border-bark/10 p-8 text-center text-sm space-y-3">
                  <p className="text-muted">ยังไม่มีแบรนด์สินค้า</p>
                  <button
                    type="button"
                    onClick={openBrandForm}
                    className="min-h-11 px-4 rounded-xl bg-copper hover:bg-bark2 text-white font-semibold text-xs transition-colors"
                  >
                    เพิ่มแบรนด์แรก
                  </button>
                </div>
              )}
            </div>
          </div>

          {/* Model Card Column */}
          <div className="space-y-4" id="model-column">
            <div className="bg-paper p-4 rounded-2xl border border-bark/10 flex justify-between items-center gap-3 shadow-xs">
              <div>
                <h3 className="font-bold text-ink text-base">โมเดลรุ่นสินค้า</h3>
                <p className="text-muted text-xs mt-0.5">รุ่นโมเดลและรูปสินค้าที่จัดเรียงสีสินค้าพ่วงไว้</p>
              </div>
              <button
                type="button"
                onClick={() => openModelForm()}
                className="bg-panel hover:bg-bark/10 text-bark border border-bark/10 text-xs font-semibold min-h-11 px-3.5 rounded-xl flex items-center gap-1.5 cursor-pointer shrink-0 transition-colors"
                id="add-model-btn"
              >
                <Plus className="w-4 h-4 text-copper" /> เพิ่มโมเดลรุ่น
              </button>
            </div>

            {/* Grouped Models list */}
            <div className="space-y-4" id="grouped-models-list">
              {groupedModelsByBrand.length > 0 ? (
                groupedModelsByBrand.map(brandGroup => {
                  const hasModels = brandGroup.models.length > 0;
                  return (
                    <div
                      key={brandGroup.brandId}
                      className="bg-panel/45 p-4 rounded-2xl border border-bark/10 space-y-3"
                      id={`model-brand-group-${brandGroup.brandId}`}
                    >
                      {/* Brand Group Title & Stats */}
                      <div className="flex items-center justify-between gap-2 pb-1">
                        <div className="flex items-center gap-2 min-w-0">
                          <span className="w-1.5 h-4 bg-copper rounded-full shrink-0" />
                          <h4 className="font-bold text-ink text-sm tracking-tight truncate">
                            แบรนด์ {brandGroup.brandName}
                          </h4>
                        </div>
                        <span className="text-xs font-semibold text-bark bg-paper px-2.5 py-0.5 rounded-full border border-bark/10 tabular-nums shrink-0">
                          {brandGroup.models.length} รุ่น
                        </span>
                      </div>

                      {/* Models List */}
                      {hasModels ? (
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                          {brandGroup.models.map(model => {
                            const activeVariantsForModel = variantCountByModel.get(model.id) || 0;
                            return (
                              <div
                                key={model.id}
                                className="bg-paper p-3 rounded-xl border border-bark/10 flex items-center justify-between gap-3 shadow-xs hover:border-copper/40 transition-colors"
                                id={`model-item-${model.id}`}
                              >
                                <div className="flex items-center gap-3 min-w-0">
                                  {model.image ? (
                                    <button
                                      type="button"
                                      onClick={() => {
                                        const brand = activeBrands.find(b => b.id === model.brand_id);
                                        setPreviewImage(model.image || null);
                                        setPreviewTitle(`${brand?.name || 'สินค้า'} ${model.name}`);
                                      }}
                                      aria-label={`ดูรูป ${model.name}`}
                                      className="w-12 h-12 rounded-xl overflow-hidden border border-bark/12 shrink-0 cursor-zoom-in"
                                    >
                                      <img
                                        src={model.image}
                                        alt={model.name}
                                        className="w-full h-full object-cover"
                                        referrerPolicy="no-referrer"
                                      />
                                    </button>
                                  ) : (
                                    <div className="w-12 h-12 rounded-xl bg-cream border border-bark/10 flex items-center justify-center shrink-0">
                                      <Image className="w-5 h-5 text-tan" />
                                    </div>
                                  )}
                                  <div className="space-y-1 min-w-0">
                                    <span className="font-bold text-ink text-sm block truncate">
                                      {model.name}
                                    </span>
                                    <div className="flex items-center gap-1.5 text-xs flex-wrap">
                                      <span className="bg-copper/10 text-copper px-2 py-0.5 rounded-md font-semibold tabular-nums">
                                        {activeVariantsForModel} สี
                                      </span>
                                    </div>
                                  </div>
                                </div>

                                <div className="flex items-center gap-1 shrink-0">
                                  <button
                                    type="button"
                                    onClick={() => openModelEdit(model)}
                                    className="size-11 grid place-items-center text-muted hover:text-bark hover:bg-panel rounded-xl border border-bark/10 transition-colors cursor-pointer"
                                    title="แก้ไขรุ่น"
                                    aria-label={`แก้ไขรุ่น ${model.name}`}
                                  >
                                    <Edit2 className="w-4 h-4" />
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => handleConfirmDeleteModel(model.id, model.name)}
                                    className="size-11 grid place-items-center text-clay hover:bg-clay/10 rounded-xl border border-clay/20 transition-colors cursor-pointer"
                                    title="ซ่อนรุ่น"
                                    aria-label={`ซ่อนรุ่น ${model.name}`}
                                  >
                                    <Trash2 className="w-4 h-4" />
                                  </button>
                                </div>
                              </div>
                            );
                          })}
                        </div>
                      ) : (
                        <div className="text-center py-5 bg-paper rounded-xl border border-dashed border-bark/20 text-xs space-y-2.5">
                          <p className="text-muted">ยังไม่มีรุ่นสินค้าของแบรนด์นี้</p>
                          {brandGroup.brandId !== 'unbranded' && (
                            <button
                              type="button"
                              onClick={() => openModelForm(brandGroup.brandId)}
                              className="min-h-11 px-4 rounded-xl bg-copper/10 hover:bg-copper/15 text-copper font-semibold transition-colors"
                            >
                              + เพิ่มรุ่นให้ {brandGroup.brandName}
                            </button>
                          )}
                        </div>
                      )}
                    </div>
                  );
                })
              ) : (
                <div className="bg-paper rounded-2xl border border-bark/10 p-8 text-center text-sm space-y-3">
                  <BookOpen className="w-9 h-9 text-tan mx-auto" />
                  <div>
                    <h3 className="font-bold text-ink text-base">ยังไม่มีรุ่นสินค้า</h3>
                    <p className="text-muted text-sm mt-1">
                      {activeBrands.length === 0
                        ? 'สร้างแบรนด์ก่อน แล้วค่อยเพิ่มรุ่นสินค้าใต้แบรนด์นั้น'
                        : 'เพิ่มรุ่นสินค้าใต้แบรนด์ที่มีอยู่ เพื่อใช้ผูกสีและ SKU'}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => activeBrands.length === 0 ? openBrandForm() : openModelForm()}
                    className="inline-flex items-center gap-1.5 bg-copper hover:bg-bark2 text-white font-semibold min-h-11 px-4 rounded-xl cursor-pointer transition-colors"
                  >
                    <Plus className="w-4 h-4" />
                    {activeBrands.length === 0 ? 'เพิ่มแบรนด์แรก' : 'เพิ่มรุ่นสินค้า'}
                  </button>
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* ================== BOTTOM SHEETS ================== */}

      {/* 0. VARIANT DETAIL BOTTOM SHEET */}
      <BottomSheet
        open={Boolean(detailVariant)}
        onClose={() => setDetailVariantId(null)}
        title={detailVariant ? detailVariant.color : ''}
        subtitle={detailVariant ? `${detailVariant.brandName} · ${detailVariant.modelName}` : undefined}
        headerExtra={
          detailVariant && detailStockBadge ? (
            <div className="flex flex-wrap items-center gap-2">
              <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-semibold bg-cream text-ink border border-bark/10">
                <span className={`w-3.5 h-3.5 rounded-full shadow-inner ${getDynamicColorStyles(detailVariant.color)}`} />
                {detailVariant.color}
              </span>
              <span
                className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-semibold border tabular-nums ${detailStockBadge.className}`}
              >
                <span className={`w-1.5 h-1.5 rounded-full ${detailStockBadge.dotClass}`} />
                {detailStockBadge.label}
              </span>
            </div>
          ) : undefined
        }
        footer={
          detailVariant ? (
            <div className="space-y-2.5">
              <button
                type="button"
                onClick={() => handleRestockFromDetail(detailVariant.id)}
                className="w-full min-h-12 bg-copper hover:bg-bark2 text-white rounded-xl text-sm font-bold flex items-center justify-center gap-2 shadow-xs transition-colors"
              >
                <PackagePlus className="w-4 h-4" /> + รับเข้าเพิ่ม
              </button>
              <div className="grid grid-cols-2 gap-2.5">
                <button
                  type="button"
                  onClick={() => {
                    const target = detailVariant;
                    setDetailVariantId(null);
                    openVariantEdit(target);
                  }}
                  className="min-h-11 bg-panel hover:bg-bark/10 text-bark border border-bark/12 rounded-xl text-sm font-semibold flex items-center justify-center gap-1.5 transition-colors"
                >
                  <Edit2 className="w-4 h-4" /> แก้ไขสีนี้
                </button>
                <button
                  type="button"
                  onClick={() =>
                    handleConfirmDeleteVariant(
                      detailVariant.id,
                      detailVariant.color,
                      `${detailVariant.brandName} ${detailVariant.modelName}`
                    )
                  }
                  className="min-h-11 bg-paper hover:bg-clay/10 text-clay border border-clay/30 rounded-xl text-sm font-semibold flex items-center justify-center gap-1.5 transition-colors"
                >
                  <Trash2 className="w-4 h-4" /> ซ่อนสีนี้
                </button>
              </div>
            </div>
          ) : undefined
        }
      >
        {detailVariant && detailStockBadge && (
          <div className="space-y-4">
            {/* Photo / Swatch Hero */}
            {detailVariant.displayImage ? (
              <button
                type="button"
                onClick={() => {
                  setPreviewImage(detailVariant.displayImage);
                  setPreviewTitle(`${detailVariant.brandName} ${detailVariant.modelName} ${detailVariant.color}`);
                }}
                className="relative w-full h-56 rounded-2xl overflow-hidden border border-bark/12 bg-cream cursor-zoom-in group block"
                aria-label="แตะเพื่อขยายดูรูปสินค้า"
              >
                <img
                  src={detailVariant.displayImage}
                  alt={`${detailVariant.brandName} ${detailVariant.modelName} ${detailVariant.color}`}
                  className="w-full h-full object-cover group-hover:scale-[1.02] transition-transform duration-200"
                  referrerPolicy="no-referrer"
                />
                <span className="absolute bottom-3 right-3 inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-bark/80 text-paper text-xs font-semibold backdrop-blur-xs shadow-sm">
                  <ZoomIn className="w-3.5 h-3.5" /> แตะเพื่อขยาย
                </span>
              </button>
            ) : (
              <div className="w-full py-7 rounded-2xl border border-dashed border-bark/18 bg-cream flex flex-col items-center justify-center gap-2 text-muted">
                <span className={`w-10 h-10 rounded-full shadow-inner ${getDynamicColorStyles(detailVariant.color)}`} />
                <span className="text-xs">ยังไม่มีรูปภาพสำหรับสีนี้</span>
              </div>
            )}

            {/* 4 Key Metrics Grid */}
            <div className="grid grid-cols-2 gap-3">
              <div className="bg-cream rounded-2xl border border-bark/10 p-3.5">
                <span className="text-xs text-muted block">สต็อกคงเหลือ</span>
                <p
                  className={`text-xl font-bold tabular-nums mt-1 ${
                    detailVariant.qty_in_stock === 0
                      ? 'text-clay'
                      : detailVariant.qty_in_stock <= 3
                        ? 'text-amber-800'
                        : 'text-ink'
                  }`}
                >
                  {detailVariant.qty_in_stock.toLocaleString('th-TH')}{' '}
                  <span className="text-xs font-normal text-muted">ชิ้น</span>
                </p>
              </div>

              <div className="bg-cream rounded-2xl border border-bark/10 p-3.5">
                <span className="text-xs text-muted block">ราคาขายตั้งต้น</span>
                <p className="text-xl font-bold text-copper tabular-nums mt-1">
                  {formatBaht(detailVariant.standard_sale_price || 0, 0)}
                </p>
              </div>

              <div className="bg-panel/60 rounded-2xl border border-bark/8 p-3.5">
                <span className="text-xs text-muted block">ต้นทุนเฉลี่ย (WAC)</span>
                <p className={`text-base font-bold tabular-nums mt-1 ${hideFinancials ? 'text-muted' : 'text-ink'}`}>
                  {hideFinancials ? MASKED_AMOUNT : formatBaht(detailVariant.current_wac, 1)}
                </p>
                {hideFinancials && (
                  <span className="text-xs text-muted inline-flex items-center gap-1 mt-0.5">
                    <EyeOff className="w-3.5 h-3.5" /> ซ่อนต้นทุนอยู่
                  </span>
                )}
              </div>

              <div className="bg-panel/60 rounded-2xl border border-bark/8 p-3.5">
                <span className="text-xs text-muted block">มูลค่าสต็อกสีนี้</span>
                <p className={`text-base font-bold tabular-nums mt-1 ${hideFinancials ? 'text-muted' : 'text-ink'}`}>
                  {hideFinancials
                    ? MASKED_AMOUNT
                    : formatBaht(detailVariant.qty_in_stock * detailVariant.current_wac, 1)}
                </p>
                {hideFinancials && (
                  <span className="text-xs text-muted inline-flex items-center gap-1 mt-0.5">
                    <EyeOff className="w-3.5 h-3.5" /> ซ่อนต้นทุนอยู่
                  </span>
                )}
              </div>
            </div>

            {/* Copy Storefront Link CTA */}
            <button
              type="button"
              onClick={() => void handleCopyStorefrontLink(detailVariant.model_id)}
              className="w-full min-h-11 px-4 bg-cream hover:bg-panel text-bark border border-bark/15 rounded-xl text-sm font-semibold flex items-center justify-center gap-2 transition-colors"
            >
              <Link2 className="w-4 h-4 text-copper" aria-hidden="true" />
              คัดลอกลิงก์หน้าร้าน
            </button>

            {detailVariant.modelDescription && (
              <div className="bg-cream/80 rounded-2xl border border-bark/8 p-3.5 space-y-1">
                <span className="text-xs font-semibold text-muted block">รายละเอียดรุ่น</span>
                <p className="text-sm text-ink whitespace-pre-line leading-relaxed">
                  {detailVariant.modelDescription}
                </p>
              </div>
            )}
          </div>
        )}
      </BottomSheet>

      {/* 1. BRAND BOTTOM SHEET */}
      <BottomSheet
        open={showBrandForm}
        onClose={() => {
          if (!savingForm) setShowBrandForm(false);
        }}
        title={brandEditId ? 'แก้ไขข้อมูลแบรนด์' : 'เพิ่มแบรนด์ใหม่'}
        subtitle="ใช้จัดกลุ่มรุ่นสินค้าและตัวเลือกสีในคลัง"
        footer={
          <div className="flex gap-2.5 justify-end">
            <button
              type="button"
              onClick={() => setShowBrandForm(false)}
              disabled={savingForm === 'brand'}
              className="min-h-11 px-4 text-sm font-semibold text-muted hover:text-ink hover:bg-panel rounded-xl transition-colors"
            >
              ยกเลิก
            </button>
            <button
              type="submit"
              form="brand-form"
              disabled={savingForm === 'brand'}
              className="min-h-11 px-5 text-sm font-semibold bg-copper hover:bg-bark2 disabled:bg-tan/40 text-white rounded-xl transition-colors"
            >
              {savingForm === 'brand' ? 'กำลังบันทึก...' : 'บันทึกแบรนด์'}
            </button>
          </div>
        }
      >
        <form id="brand-form" onSubmit={handleSaveBrand} className="space-y-4">
          <div>
            <label htmlFor="brand-name-input" className="block text-xs font-semibold text-muted mb-1.5">
              ชื่อแบรนด์สินค้า
            </label>
            <input
              id="brand-name-input"
              type="text"
              required
              autoFocus
              placeholder="เช่น Naturehike, DOD, Helinox"
              value={brandName}
              onChange={(e) => setBrandName(e.target.value)}
              className="w-full min-h-11 text-sm px-3.5 py-2.5 bg-cream outline-hidden border border-bark/15 rounded-xl focus:border-copper focus:bg-paper text-ink placeholder:text-muted/60"
            />
          </div>
        </form>
      </BottomSheet>

      {/* 2. MODEL BOTTOM SHEET */}
      <BottomSheet
        open={showModelForm}
        onClose={() => {
          if (!savingForm && !uploadingImage) setShowModelForm(false);
        }}
        title={modelEditId ? 'แก้ไขข้อมูลรุ่นสินค้า' : 'เพิ่มรุ่นสินค้าใหม่'}
        subtitle="กำหนดแบรนด์ สเปคสินค้า และรูปหลักของรุ่น"
        footer={
          <div className="flex gap-2.5 justify-end">
            <button
              type="button"
              onClick={() => setShowModelForm(false)}
              disabled={savingForm === 'model' || uploadingImage}
              className="min-h-11 px-4 text-sm font-semibold text-muted hover:text-ink hover:bg-panel rounded-xl transition-colors"
            >
              ยกเลิก
            </button>
            <button
              type="submit"
              form="model-form"
              disabled={savingForm === 'model' || uploadingImage}
              className="min-h-11 px-5 text-sm font-semibold bg-copper hover:bg-bark2 disabled:bg-tan/40 text-white rounded-xl transition-colors"
            >
              {savingForm === 'model' ? 'กำลังบันทึก...' : 'บันทึกรุ่นสินค้า'}
            </button>
          </div>
        }
      >
        <form id="model-form" onSubmit={handleSaveModel} className="space-y-4">
          <div>
            <label htmlFor="model-brand-select" className="block text-xs font-semibold text-muted mb-1.5">
              เลือกแบรนด์
            </label>
            <select
              id="model-brand-select"
              value={modelBrandId}
              onChange={(e) => setModelBrandId(e.target.value)}
              className="w-full min-h-11 text-sm px-3.5 py-2.5 bg-cream outline-hidden border border-bark/15 rounded-xl focus:border-copper focus:bg-paper text-ink"
              required
            >
              {activeBrands.map(b => (
                <option key={b.id} value={b.id}>{b.name}</option>
              ))}
            </select>
          </div>
          <div>
            <label htmlFor="model-name-input" className="block text-xs font-semibold text-muted mb-1.5">
              ชื่อรุ่นสินค้า
            </label>
            <input
              id="model-name-input"
              type="text"
              required
              autoFocus
              placeholder="เช่น Folding Wooden Chair, Sugoi Chair"
              value={modelName}
              onChange={(e) => setModelName(e.target.value)}
              className="w-full min-h-11 text-sm px-3.5 py-2.5 bg-cream outline-hidden border border-bark/15 rounded-xl focus:border-copper focus:bg-paper text-ink placeholder:text-muted/60"
            />
          </div>
          <div>
            <label htmlFor="model-description-input" className="block text-xs font-semibold text-muted mb-1.5">
              สเปค / รายละเอียดสินค้า <span className="text-muted/80 font-normal">(ไม่บังคับ · แสดงบนหน้าร้าน)</span>
            </label>
            <textarea
              id="model-description-input"
              rows={3}
              placeholder="เช่น วัสดุอลูมิเนียม รับน้ำหนัก 120 กก. น้ำหนัก 1.1 กก. พับเก็บได้ พร้อมถุงพกพา"
              value={modelDescription}
              onChange={(e) => setModelDescription(e.target.value)}
              className="w-full text-sm px-3.5 py-2.5 bg-cream outline-hidden border border-bark/15 rounded-xl focus:border-copper focus:bg-paper text-ink placeholder:text-muted/60 resize-y"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-muted mb-1.5">
              รูปหลักของรุ่น <span className="text-muted/80 font-normal">(ใช้เป็นรูปตั้งต้นถ้าสียังไม่มีรูปแยก)</span>
            </label>
            {modelImage ? (
              <div className="relative w-28 h-28 rounded-xl overflow-hidden border border-bark/15 mb-2.5 bg-cream">
                <img src={modelImage} alt="ตัวอย่างรูปรุ่น" className="w-full h-full object-cover" referrerPolicy="no-referrer" />
                <button
                  type="button"
                  onClick={() => setModelImage('')}
                  aria-label="ลบรูปภาพ"
                  className="absolute top-1.5 right-1.5 grid size-7 place-items-center bg-clay hover:bg-clay/90 text-white rounded-full text-xs shadow-md"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            ) : (
              <div className="w-28 h-28 rounded-xl border border-dashed border-bark/25 mb-2.5 bg-cream flex flex-col items-center justify-center text-muted gap-1">
                <Image className="w-5 h-5 text-tan" />
                <span className="text-xs">ไม่มีรูปภาพ</span>
              </div>
            )}
            <div className="space-y-2">
              <input
                type="text"
                placeholder="วางลิงก์รูปภาพหลัก (URL)"
                value={modelImage}
                onChange={(e) => setModelImage(e.target.value)}
                className="w-full min-h-11 text-sm px-3.5 py-2 bg-cream outline-hidden border border-bark/15 rounded-xl focus:border-copper focus:bg-paper text-ink placeholder:text-muted/60"
              />
              <div>
                <input
                  type="file"
                  accept="image/*"
                  id="model-image-file"
                  className="hidden"
                  disabled={uploadingImage}
                  onChange={async (e) => {
                    const file = e.target.files?.[0];
                    e.target.value = '';
                    if (!file) return;
                    if (file.size > 2 * 1024 * 1024) {
                      alert('ขนาดไฟล์ภาพใหญ่เกินไป กรุณาเลือกไม่เกิน 2MB');
                      return;
                    }
                    setUploadingImage(true);
                    try {
                      const url = await uploadVariantImage(file);
                      setModelImage(url);
                    } catch (err: any) {
                      alert(`อัปโหลดรูปสินค้าไม่สำเร็จ: ${err.message || err}`);
                    } finally {
                      setUploadingImage(false);
                    }
                  }}
                />
                <label
                  htmlFor="model-image-file"
                  className="flex min-h-11 items-center justify-center cursor-pointer border border-bark/15 bg-panel/60 hover:bg-panel text-bark font-semibold px-3 text-xs rounded-xl transition-colors"
                >
                  {uploadingImage ? 'กำลังอัปโหลดรูป...' : 'อัปโหลดรูปรุ่นสินค้า'}
                </label>
              </div>
            </div>
          </div>
        </form>
      </BottomSheet>

      {/* 3. VARIANT BOTTOM SHEET */}
      <BottomSheet
        open={showVariantForm}
        onClose={() => {
          if (!savingForm && !uploadingImage) setShowVariantForm(false);
        }}
        title={variantEditId ? 'แก้ไขตัวเลือกสี/สินค้า' : 'เพิ่มตัวเลือกสีสินค้าใหม่'}
        subtitle="ตั้งชื่อสี ราคาขายตั้งต้น และรูปของสีนี้"
        footer={
          <div className="flex flex-col-reverse sm:flex-row sm:justify-end gap-2">
            <button
              type="button"
              onClick={() => setShowVariantForm(false)}
              disabled={isSavingVariant || uploadingImage}
              className="min-h-11 px-4 text-sm font-semibold text-muted hover:text-ink hover:bg-panel rounded-xl transition-colors"
            >
              ยกเลิก
            </button>
            {!variantEditId && (
              <button
                type="button"
                onClick={handleSaveAndAddNextVariant}
                disabled={activeModels.length === 0 || isSavingVariant || uploadingImage}
                className="min-h-11 px-4 text-sm font-semibold bg-panel hover:bg-bark/10 text-bark border border-bark/15 disabled:opacity-50 rounded-xl transition-colors"
              >
                {savingForm === 'variant_next' ? 'กำลังบันทึก...' : 'บันทึกและเพิ่มสีถัดไป'}
              </button>
            )}
            <button
              type="submit"
              form="variant-form"
              disabled={activeModels.length === 0 || isSavingVariant || uploadingImage}
              className="min-h-11 px-5 text-sm font-semibold bg-copper hover:bg-bark2 disabled:bg-tan/40 text-white rounded-xl transition-colors"
            >
              {savingForm === 'variant' ? 'กำลังบันทึก...' : 'บันทึกข้อมูลสินค้า'}
            </button>
          </div>
        }
      >
        <form ref={variantFormRef} id="variant-form" onSubmit={handleSaveVariant} className="space-y-4">
          {activeModels.length === 0 ? (
            <div className="text-amber-950 text-xs font-medium bg-amber-50 border border-amber-300/70 p-4 rounded-xl space-y-2.5">
              <p>ยังไม่มีรุ่นสินค้า ต้องสร้างแบรนด์และรุ่นก่อนเพิ่มสี/SKU</p>
              <button
                type="button"
                onClick={() => {
                  setShowVariantForm(false);
                  openModelForm();
                }}
                className="min-h-11 px-4 rounded-xl bg-copper hover:bg-bark2 text-white font-semibold transition-colors"
              >
                ไปเพิ่มรุ่นสินค้า
              </button>
            </div>
          ) : (
            <>
              <div>
                <label htmlFor="variant-model-select" className="block text-xs font-semibold text-muted mb-1.5">
                  เลือกแบรนด์และรุ่น
                </label>
                <select
                  id="variant-model-select"
                  value={variantModelId}
                  onChange={(e) => setVariantModelId(e.target.value)}
                  className="w-full min-h-11 text-sm px-3.5 py-2.5 bg-cream outline-hidden border border-bark/15 rounded-xl focus:border-copper focus:bg-paper text-ink"
                  required
                >
                  {activeModels.map(m => {
                    const brand = activeBrands.find(b => b.id === m.brand_id);
                    return (
                      <option key={m.id} value={m.id}>
                        [{brand?.name || 'ไม่มีแบรนด์'}] - {m.name}
                      </option>
                    );
                  })}
                </select>
              </div>
              <div>
                <label htmlFor="variant-color-input" className="block text-xs font-semibold text-muted mb-1.5">
                  ชื่อสี / ตัวเลือกสินค้า
                </label>
                <input
                  ref={variantColorInputRef}
                  id="variant-color-input"
                  type="text"
                  required
                  autoFocus
                  placeholder="เช่น สีกากี (Khaki), สีครีม, สีดำ"
                  value={variantColor}
                  onChange={(e) => setVariantColor(e.target.value)}
                  className="w-full min-h-11 text-sm px-3.5 py-2.5 bg-cream outline-hidden border border-bark/15 rounded-xl focus:border-copper focus:bg-paper text-ink placeholder:text-muted/60"
                />
              </div>
              <div>
                <label htmlFor="variant-price-input" className="block text-xs font-semibold text-muted mb-1.5">
                  ราคาขายตั้งต้น (บาท)
                </label>
                <input
                  id="variant-price-input"
                  type="number"
                  required
                  min="0"
                  step="any"
                  placeholder="เช่น 2400"
                  value={variantStandardSalePrice}
                  onChange={(e) => setVariantStandardSalePrice(e.target.value)}
                  className="w-full min-h-11 text-sm px-3.5 py-2.5 bg-cream outline-hidden border border-bark/15 rounded-xl focus:border-copper focus:bg-paper text-ink tabular-nums placeholder:text-muted/60"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-muted mb-1.5">รูปของสีนี้</label>
                {variantImage ? (
                  <div className="relative w-28 h-28 rounded-xl overflow-hidden border border-bark/15 mb-2.5 bg-cream flex items-center justify-center">
                    <img src={variantImage} alt="ตัวอย่างรูปสีสินค้า" className="w-full h-full object-cover" referrerPolicy="no-referrer" />
                    <button
                      type="button"
                      onClick={() => setVariantImage('')}
                      aria-label="ลบรูปภาพ"
                      className="absolute top-1.5 right-1.5 grid size-7 place-items-center bg-clay hover:bg-clay/90 text-white rounded-full text-xs cursor-pointer shadow-md"
                    >
                      <X className="w-4 h-4" />
                    </button>
                  </div>
                ) : (
                  <div className="w-28 h-28 rounded-xl border border-dashed border-bark/25 mb-2.5 bg-cream flex flex-col items-center justify-center text-muted gap-1">
                    <Image className="w-5 h-5 text-tan" />
                    <span className="text-xs">ไม่มีรูปภาพ</span>
                  </div>
                )}
                <div className="space-y-2">
                  <input
                    type="text"
                    placeholder="วางลิงก์รูปภาพของสีนี้ (URL)"
                    value={variantImage}
                    onChange={(e) => setVariantImage(e.target.value)}
                    className="w-full min-h-11 text-sm px-3.5 py-2 bg-cream outline-hidden border border-bark/15 rounded-xl focus:border-copper focus:bg-paper text-ink placeholder:text-muted/60"
                  />
                  <div className="relative">
                    <input
                      type="file"
                      accept="image/*"
                      id="variant-image-file"
                      className="hidden"
                      disabled={uploadingImage}
                      onChange={async (e) => {
                        const file = e.target.files?.[0];
                        e.target.value = '';
                        if (!file) return;
                        if (file.size > 2 * 1024 * 1024) {
                          alert('ขนาดไฟล์ภาพใหญ่เกินไป กรุณาเลือกไม่เกิน 2MB');
                          return;
                        }
                        setUploadingImage(true);
                        try {
                          const url = await uploadVariantImage(file);
                          setVariantImage(url);
                        } catch (err: any) {
                          alert(`อัปโหลดรูปสินค้าไม่สำเร็จ: ${err.message || err}`);
                        } finally {
                          setUploadingImage(false);
                        }
                      }}
                    />
                    <label
                      htmlFor="variant-image-file"
                      className="flex min-h-11 items-center justify-center cursor-pointer border border-bark/15 bg-panel/60 hover:bg-panel text-bark font-semibold px-3 text-xs rounded-xl transition-colors"
                    >
                      {uploadingImage ? 'กำลังอัปโหลดรูป...' : 'อัปโหลดรูปสีนี้'}
                    </label>
                  </div>
                </div>
              </div>
            </>
          )}
        </form>
      </BottomSheet>

      {/* 4. IMAGE LIGHTBOX MODAL */}
      <ImageLightbox
        src={previewImage}
        title={previewTitle}
        onClose={() => setPreviewImage(null)}
      />

      {confirmDialog}

      {/* 5. ARCHIVED ("ซ่อน") ITEMS BOTTOM SHEET */}
      <BottomSheet
        open={showArchivedPanel}
        onClose={() => setShowArchivedPanel(false)}
        title="สินค้าที่ซ่อนไว้"
        subtitle="กู้คืนแบรนด์ รุ่น หรือสีที่ซ่อนไว้กลับเข้าสู่รายการหลัก"
        maxWidthClass="max-w-2xl"
      >
        <div className="space-y-5" id="archived-products-modal">
          {loadingArchived ? (
            <p role="status" className="text-center text-muted text-sm py-8">
              กำลังโหลดสินค้าที่ซ่อน…
            </p>
          ) : archivedError ? (
            <div className="space-y-3 rounded-2xl bg-clay/10 border border-clay/25 p-4 text-sm text-clay">
              <p role="alert" className="font-semibold">โหลดสินค้าที่ซ่อนไม่สำเร็จ</p>
              <button
                type="button"
                onClick={() => void ensureArchivedProductsLoaded(true)}
                className="min-h-11 rounded-xl border border-clay/30 bg-paper hover:bg-cream px-4 text-xs font-semibold text-clay transition-colors"
              >
                โหลดใหม่
              </button>
            </div>
          ) : (
            <>
              {archivedProducts.brands.length === 0
                && archivedProducts.models.length === 0
                && archivedProducts.variants.length === 0 && (
                <div className="text-center py-10 space-y-2 text-muted">
                  <Archive className="w-9 h-9 text-tan mx-auto" />
                  <p className="text-sm">ไม่มีสินค้าที่ซ่อนไว้</p>
                </div>
              )}

              {archivedProducts.brands.length > 0 && (
                <div className="space-y-2">
                  <h4 className="text-xs font-bold text-muted tracking-wide tabular-nums">
                    แบรนด์ที่ซ่อน ({archivedProducts.brands.length})
                  </h4>
                  {archivedProducts.brands.map((brand) => (
                    <div
                      key={brand.id}
                      className="flex items-center justify-between gap-3 bg-cream border border-bark/10 rounded-xl p-3.5"
                    >
                      <div className="min-w-0">
                        <p className="font-bold text-ink text-sm truncate">{brand.name}</p>
                        <p className="text-xs text-muted mt-0.5">
                          ซ่อนเมื่อ {formatArchivedDate(brand.archived_at)}
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() => handleRestoreBrand(brand.id, brand.name)}
                        disabled={restoringId === brand.id}
                        className="shrink-0 min-h-11 flex items-center gap-1.5 text-xs font-semibold text-copper bg-paper border border-copper/30 hover:bg-panel disabled:opacity-50 px-3.5 rounded-xl cursor-pointer transition-colors"
                      >
                        <RotateCcw className="w-4 h-4" />
                        {restoringId === brand.id ? 'กำลังกู้คืน...' : 'กู้คืน'}
                      </button>
                    </div>
                  ))}
                </div>
              )}

              {archivedProducts.models.length > 0 && (
                <div className="space-y-2">
                  <h4 className="text-xs font-bold text-muted tracking-wide tabular-nums">
                    รุ่นที่ซ่อน ({archivedProducts.models.length})
                  </h4>
                  {archivedProducts.models.map((model) => (
                    <div
                      key={model.id}
                      className="flex items-center justify-between gap-3 bg-cream border border-bark/10 rounded-xl p-3.5"
                    >
                      <div className="min-w-0">
                        <p className="font-bold text-ink text-sm truncate">
                          {allBrandsById.get(model.brand_id)?.name || 'ไม่มีแบรนด์'} — {model.name}
                        </p>
                        <p className="text-xs text-muted mt-0.5">
                          ซ่อนเมื่อ {formatArchivedDate(model.archived_at)}
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() => handleRestoreModel(model.id, model.name)}
                        disabled={restoringId === model.id}
                        className="shrink-0 min-h-11 flex items-center gap-1.5 text-xs font-semibold text-copper bg-paper border border-copper/30 hover:bg-panel disabled:opacity-50 px-3.5 rounded-xl cursor-pointer transition-colors"
                      >
                        <RotateCcw className="w-4 h-4" />
                        {restoringId === model.id ? 'กำลังกู้คืน...' : 'กู้คืน'}
                      </button>
                    </div>
                  ))}
                </div>
              )}

              {archivedProducts.variants.length > 0 && (
                <div className="space-y-2">
                  <h4 className="text-xs font-bold text-muted tracking-wide tabular-nums">
                    สีสินค้าที่ซ่อน ({archivedProducts.variants.length})
                  </h4>
                  {archivedProducts.variants.map((variant) => {
                    const model = allModelsById.get(variant.model_id);
                    const brand = model ? allBrandsById.get(model.brand_id) : null;
                    return (
                      <div
                        key={variant.id}
                        className="flex items-center justify-between gap-3 bg-cream border border-bark/10 rounded-xl p-3.5"
                      >
                        <div className="min-w-0">
                          <p className="font-bold text-ink text-sm truncate">
                            {brand?.name || 'ไม่มีแบรนด์'} {model?.name || 'ไม่มีรุ่น'} — {variant.color}
                          </p>
                          <p className="text-xs text-muted mt-0.5">
                            ซ่อนเมื่อ {formatArchivedDate(variant.archived_at)}
                          </p>
                        </div>
                        <button
                          type="button"
                          onClick={() => handleRestoreVariant(variant.id, variant.color)}
                          disabled={restoringId === variant.id}
                          className="shrink-0 min-h-11 flex items-center gap-1.5 text-xs font-semibold text-copper bg-paper border border-copper/30 hover:bg-panel disabled:opacity-50 px-3.5 rounded-xl cursor-pointer transition-colors"
                        >
                          <RotateCcw className="w-4 h-4" />
                          {restoringId === variant.id ? 'กำลังกู้คืน...' : 'กู้คืน'}
                        </button>
                      </div>
                    );
                  })}
                </div>
              )}
            </>
          )}
        </div>
      </BottomSheet>
    </div>
  );
};
