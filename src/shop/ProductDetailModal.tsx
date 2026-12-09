import React, { useLayoutEffect, useMemo, useRef, useState } from 'react';
import { X, Image as ImageIcon, MessageCircle, Link2, Copy } from 'lucide-react';
import { motion } from 'motion/react';
import {
  FacebookButton, formatBaht, getDynamicColorStyles,
  imageLayers, variantImage, stockBadge,
} from './shared';
import { ModelCard } from './types';

/* Product detail overlay: a bottom sheet at every width, capped at 860px so it
   reads as a two-column dialog on desktop without losing the "slides up from
   the thumb" feel. Closes via the X button, backdrop click, Escape, or browser
   back (hash-driven — the parent owns open/close state and history). */
export const ProductDetailModal: React.FC<{
  card: ModelCard;
  initialVariantId?: string;
  onClose: () => void;
}> = ({ card, initialVariantId, onClose }) => {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const [copyStatus, setCopyStatus] = useState('');

  // Start from the colour the customer had selected on the card; otherwise
  // the first colour still in stock, matching the card's own default.
  const fallback = card.variants.find(v => v.qty_in_stock > 0) || card.variants[0];
  const initial = card.variants.find(v => v.id === initialVariantId) || fallback;
  const [selectedId, setSelectedId] = useState(initial?.id);
  const selected = card.variants.find(v => v.id === selectedId) || fallback;

  const layers = useMemo(() => imageLayers(card), [card]);
  const activeImage = variantImage(card, selected);
  const selectedOut = !selected || selected.qty_in_stock === 0;
  const badge = stockBadge(selected?.qty_in_stock ?? 0);
  const pricesVary = new Set(card.variants.map(v => v.standard_sale_price)).size > 1;

  useLayoutEffect(() => {
    const dialog = dialogRef.current;
    dialog?.showModal();
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      dialog?.close();
      document.body.style.overflow = prevOverflow;
    };
  }, []);

  // Ordering by message is easier than by product code, so hand the customer
  // the exact model + colour string to paste into the chat.
  const modelAndColorText = `${card.modelName}${selected?.color ? ` · สี${selected.color}` : ''}`;

  const copyModelAndColor = async () => {
    try {
      await navigator.clipboard.writeText(modelAndColorText);
      setCopyStatus(`คัดลอกแล้ว · ${modelAndColorText}`);
    } catch {
      setCopyStatus('คัดลอกไม่สำเร็จ พิมพ์ชื่อรุ่นและสีในแชทได้เลย');
    }
  };

  const copyProductLink = async () => {
    const shareUrl = `${window.location.origin}${window.location.pathname}${window.location.search}#p=${encodeURIComponent(card.modelId)}`;
    try {
      await navigator.clipboard.writeText(shareUrl);
      setCopyStatus('คัดลอกลิงก์สินค้าแล้ว แชร์หรือส่งเข้าแชทได้เลย');
    } catch {
      setCopyStatus('คัดลอกลิงก์ไม่สำเร็จ กรุณาคัดลอกจากแถบที่อยู่ด้านบน');
    }
  };

  return (
    <dialog
      ref={dialogRef}
      className="fixed inset-x-0 bottom-0 top-auto mx-auto mb-0 w-full max-w-[860px] max-h-[92dvh] overflow-y-auto overscroll-contain rounded-t-[24px] bg-paper p-0 text-ink backdrop:bg-bark/60"
      aria-label={card.modelName}
      onCancel={event => { event.preventDefault(); onClose(); }}
      onClick={event => { if (event.target === event.currentTarget) onClose(); }}
    >
      <div className="relative">
        <button
          autoFocus
          type="button"
          onClick={onClose}
          aria-label="ปิดหน้าต่างรายละเอียดสินค้า"
          className="absolute top-3 right-3 z-10 size-11 rounded-full bg-paper border border-bark/15 text-bark flex items-center justify-center cursor-pointer transition-colors hover:bg-panel active:scale-[0.98]"
        >
          <X className="w-4 h-4" />
        </button>

        <div>
          <div className="grid sm:grid-cols-2">
            {/* Image — cross-fades between colours, same layered stack as the card */}
            <div className="relative aspect-square bg-panel overflow-hidden">
              <div className="absolute inset-0 flex items-center justify-center" aria-hidden="true">
                <ImageIcon className="w-12 h-12 text-tan" />
              </div>
              {layers.map(url => {
                  const active = url === activeImage;
                  return (
                    <img
                      key={url}
                      src={url}
                      onError={event => { event.currentTarget.hidden = true; }}
                      alt={active ? `${card.modelName} ${selected?.color || ''}` : ''}
                      aria-hidden={!active}
                      referrerPolicy="no-referrer"
                      className={`absolute inset-0 w-full h-full object-cover transition-[opacity,transform,filter] duration-500 ease-out ${
                        active ? 'opacity-100 scale-100' : 'opacity-0 scale-105 pointer-events-none'
                      } ${selectedOut ? 'grayscale-[45%]' : ''}`}
                    />
                  );
              })}
              {badge && (
                <span
                  className={`absolute top-3 left-3 inline-flex items-center px-2.5 py-1 rounded-full text-[11px] font-bold text-white pointer-events-none shadow-[0_6px_14px_-8px_rgba(0,0,0,0.7)] ${
                    badge.out ? 'bg-clay' : 'bg-bark'
                  }`}
                >
                  {badge.text}
                </span>
              )}
            </div>

            {/* Details */}
            <div className="flex flex-col p-6 sm:p-7">
              {card.brandName && (
                <span className="self-start text-[11px] font-bold text-copper uppercase tracking-[0.14em]">
                  {card.brandName}
                </span>
              )}
              <h2 className="sf-display text-[25px] leading-snug text-bark mt-1.5">{card.modelName}</h2>

              <div className="mt-3 flex flex-wrap items-baseline gap-x-3 gap-y-1">
                <span className="text-[32px] font-bold text-bark tabular-nums tracking-tight leading-none">
                  {selected && selected.standard_sale_price > 0 ? formatBaht(selected.standard_sale_price) : 'สอบถามราคา'}
                </span>
                {selectedOut ? (
                  <span className="text-sm font-semibold text-clay">สินค้าหมด</span>
                ) : (
                  <span className="text-sm font-medium text-muted">
                    เหลือ <span className="font-bold text-copper">{selected!.qty_in_stock}</span> ชิ้น
                  </span>
                )}
              </div>

              {card.description && (
                <p className="text-sm text-muted mt-4 whitespace-pre-line leading-relaxed">
                  {card.description}
                </p>
              )}

              {/* Colour selector — larger than on the card, with remaining stock
                  and per-colour price when prices differ between colours */}
              <div className="mt-5 border-t border-bark/10 pt-4">
                <p className="text-[11px] font-bold text-muted uppercase tracking-[0.1em] mb-2.5">
                  เลือกสี
                  {selected && <span className="normal-case tracking-normal text-bark font-semibold ml-1.5">· {selected.color}</span>}
                </p>
                <div className="flex flex-wrap gap-2">
                  {card.variants.map(v => {
                    const vOut = v.qty_in_stock === 0;
                    const isSelected = v.id === selected?.id;
                    return (
                      <button
                        key={v.id}
                        type="button"
                          onClick={() => { setSelectedId(v.id); setCopyStatus(''); }}
                        aria-pressed={isSelected}
                        aria-label={`เลือกสี ${v.color}`}
                        className={`relative flex items-center gap-2 min-h-11 pl-2 pr-3.5 py-2 rounded-full border text-[13px] font-medium cursor-pointer transition-[color,border-color,transform] ${
                          isSelected ? 'border-transparent text-bark -translate-y-px' : 'border-bark/12 text-muted hover:border-tan'
                        } ${vOut ? 'opacity-55' : ''}`}
                      >
                        {isSelected && (
                          <motion.span
                            layoutId={`detail-swatch-${card.modelId}`}
                            transition={{ type: 'spring', stiffness: 500, damping: 34 }}
                            className="absolute inset-0 rounded-full bg-panel ring-[1.5px] ring-copper"
                          />
                        )}
                        <span
                          className={`relative w-5 h-5 rounded-full shadow-inner shrink-0 transition-transform ${
                            isSelected ? 'scale-110' : ''
                          } ${getDynamicColorStyles(v.color)}`}
                        />
                        <span className="relative">{v.color}</span>
                        {pricesVary && v.standard_sale_price > 0 && (
                          <span className="relative text-copper font-semibold tabular-nums">{formatBaht(v.standard_sale_price)}</span>
                        )}
                        <span className={`relative whitespace-nowrap text-xs font-semibold ${vOut ? 'text-clay' : 'text-tan'}`}>
                          {vOut ? 'หมด' : `เหลือ ${v.qty_in_stock}`}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* CTA */}
              <div className="mt-6 sm:mt-auto sm:pt-6 flex flex-col gap-2.5 pb-1">
                <FacebookButton
                  onClick={() => {
                    navigator.clipboard?.writeText(modelAndColorText)
                      .then(() => setCopyStatus(`คัดลอกแล้ว · ${modelAndColorText}`))
                      .catch(() => {});
                  }}
                  className="w-full min-h-12.5 text-[15px]"
                />
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={copyModelAndColor}
                    className="min-h-11 rounded-full border border-bark/15 bg-paper px-3 text-[13px] font-semibold text-bark cursor-pointer transition-[background-color,border-color] hover:bg-panel hover:border-copper flex items-center justify-center gap-1.5"
                  >
                    <Copy className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                    คัดลอกรุ่น/สี
                  </button>
                  <button
                    type="button"
                    onClick={copyProductLink}
                    className="min-h-11 rounded-full border border-bark/15 bg-paper px-3 text-[13px] font-semibold text-bark cursor-pointer transition-[background-color,border-color] hover:bg-panel hover:border-copper flex items-center justify-center gap-1.5"
                  >
                    <Link2 className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                    คัดลอกลิงก์
                  </button>
                </div>
                {copyStatus && <p role="status" className="text-xs font-medium text-bark text-center">{copyStatus}</p>}
                <p className="text-[11.5px] text-muted text-center leading-relaxed flex items-center justify-center gap-1 mt-1">
                  <MessageCircle className="w-3 h-3 text-tan shrink-0" />
                  ทักพร้อมแจ้งรุ่น "{card.modelName}" และสี{selected?.color || ''} ได้เลย
                </p>
              </div>
            </div>
          </div>
        </div>
      </div>
    </dialog>
  );
};
