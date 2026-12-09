import React, { useEffect, useId, useRef } from 'react';
import { X } from 'lucide-react';

export interface BottomSheetProps {
  open: boolean;
  onClose: () => void;
  title: string;
  subtitle?: string;
  headerExtra?: React.ReactNode;
  footer?: React.ReactNode;
  maxWidthClass?: string;
  children: React.ReactNode;
}

export const BottomSheet: React.FC<BottomSheetProps> = ({
  open,
  onClose,
  title,
  subtitle,
  headerExtra,
  footer,
  maxWidthClass = 'max-w-lg',
  children,
}) => {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const backdropPointerDownRef = useRef(false);
  const titleId = useId();

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;

    if (open) {
      if (!dialog.open) dialog.showModal();
    } else if (dialog.open) {
      dialog.close();
    }

    return () => {
      if (dialog.open) dialog.close();
    };
  }, [open]);

  if (!open) return null;

  return (
    <dialog
      ref={dialogRef}
      aria-labelledby={titleId}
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
      className={`erp erp-sheet fixed inset-x-0 bottom-0 top-auto mx-auto mb-0 max-h-[92dvh] w-full flex-col overflow-hidden rounded-t-3xl border border-b-0 border-bark/12 bg-paper p-0 font-sans text-ink shadow-[0_24px_48px_-20px_rgba(54,36,15,0.38)] open:flex backdrop:bg-bark/55 backdrop:backdrop-blur-[2px] md:inset-0 md:m-auto md:max-h-[88dvh] md:w-[calc(100%-2rem)] md:rounded-3xl md:border-b ${maxWidthClass}`}
    >
      <div className="shrink-0 border-b border-bark/10 bg-paper px-4 pt-2 pb-3.5 sm:px-6 md:pt-4">
        <div className="mb-2 flex justify-center md:hidden" aria-hidden="true">
          <span className="h-1.5 w-11 rounded-full bg-bark/20" />
        </div>
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0 flex-1 pt-0.5">
            <h2 id={titleId} className="text-base font-bold leading-snug text-ink sm:text-lg">
              {title}
            </h2>
            {subtitle && (
              <p className="mt-0.5 text-xs leading-relaxed text-muted">{subtitle}</p>
            )}
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="ปิดหน้าต่าง"
            className="grid size-11 shrink-0 place-items-center rounded-xl text-muted transition-colors duration-150 ease-out hover:bg-panel hover:text-ink disabled:cursor-not-allowed"
          >
            <X className="size-5" aria-hidden="true" />
          </button>
        </div>
        {headerExtra && <div className="mt-3">{headerExtra}</div>}
      </div>

      <div
        className={`min-h-0 flex-1 overflow-y-auto overscroll-contain px-4 py-4 sm:px-6 sm:py-5 ${
          footer ? '' : 'pb-[calc(1.25rem+env(safe-area-inset-bottom))] md:pb-5'
        }`}
      >
        {children}
      </div>

      {footer && (
        <div className="shrink-0 border-t border-bark/10 bg-cream/95 px-4 pt-3 pb-[calc(0.875rem+env(safe-area-inset-bottom))] sm:px-6 md:pb-4">
          {footer}
        </div>
      )}
    </dialog>
  );
};
