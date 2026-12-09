import React, { useEffect, useRef } from 'react';
import { X } from 'lucide-react';

interface ImageLightboxProps {
  src: string | null;
  title?: string;
  onClose: () => void;
}

export const ImageLightbox: React.FC<ImageLightboxProps> = ({ src, title, onClose }) => {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const backdropPointerDownRef = useRef(false);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    if (src) {
      // Re-calling showModal guarantees top-layer placement above any open BottomSheet.
      if (dialog.open) dialog.close();
      dialog.showModal();
    } else if (dialog.open) {
      dialog.close();
    }

    return () => {
      if (dialog.open) dialog.close();
    };
  }, [src]);

  if (!src) return null;

  return (
    <dialog
      ref={dialogRef}
      aria-label={title || 'ขยายรูปภาพ'}
      onCancel={(event) => {
        event.preventDefault();
        event.stopPropagation();
        onClose();
      }}
      onPointerDown={(event) => {
        backdropPointerDownRef.current = event.target === event.currentTarget;
      }}
      onClick={(event) => {
        event.stopPropagation();
        const startedOnBackdrop = backdropPointerDownRef.current;
        backdropPointerDownRef.current = false;
        if (startedOnBackdrop && event.target === event.currentTarget) onClose();
      }}
      className="erp erp-dialog fixed inset-0 m-auto w-[calc(100%-2rem)] max-w-2xl overflow-visible bg-transparent p-0 font-sans text-paper backdrop:bg-bark/85 backdrop:backdrop-blur-xs"
    >
      <div className="flex flex-col items-center">
        <div className="mb-3 flex w-full items-center justify-between gap-2 px-1">
          <span className="truncate rounded-full bg-copper px-3.5 py-1.5 text-xs font-bold text-white shadow-sm">
            {title || 'ขยายรูปภาพ'}
          </span>
          <button
            type="button"
            autoFocus
            onClick={onClose}
            aria-label="ปิดหน้าต่างดูรูปภาพ"
            className="grid size-11 shrink-0 place-items-center rounded-full bg-paper/15 text-paper transition-colors duration-150 ease-out hover:bg-paper/25 disabled:cursor-not-allowed"
          >
            <X className="size-5" aria-hidden="true" />
          </button>
        </div>

        <div className="flex max-h-[75dvh] w-full items-center justify-center overflow-hidden rounded-3xl border border-sand/20 bg-bark/90 shadow-[0_24px_48px_-20px_rgba(54,36,15,0.55)]">
          <img
            src={src}
            alt={title || 'รูปภาพสินค้า'}
            className="max-h-[75dvh] max-w-full select-none object-contain"
            referrerPolicy="no-referrer"
          />
        </div>

        <p className="mt-3 select-none text-xs text-sand">
          กด Esc หรือคลิกพื้นที่ด้านนอกเพื่อปิด
        </p>
      </div>
    </dialog>
  );
};
