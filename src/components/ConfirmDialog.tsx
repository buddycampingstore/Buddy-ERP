import React, { useCallback, useEffect, useId, useRef, useState } from 'react';
import { AlertTriangle } from 'lucide-react';

export interface ConfirmOptions {
  title: string;
  message: string;
  confirmLabel?: string;
  cancelLabel?: string;
  tone?: 'default' | 'danger';
}

interface PendingConfirm extends ConfirmOptions {
  resolve: (value: boolean) => void;
}

export function useConfirm() {
  const [pending, setPending] = useState<PendingConfirm | null>(null);
  const pendingRef = useRef<PendingConfirm | null>(null);
  const dialogRef = useRef<HTMLDialogElement>(null);
  const backdropPointerDownRef = useRef(false);
  const titleId = useId();
  const messageId = useId();

  pendingRef.current = pending;

  useEffect(() => {
    return () => {
      pendingRef.current?.resolve(false);
    };
  }, []);

  const confirm = useCallback((options: ConfirmOptions): Promise<boolean> => {
    return new Promise<boolean>((resolve) => {
      setPending((prev) => {
        prev?.resolve(false);
        return { ...options, resolve };
      });
    });
  }, []);

  const settle = useCallback((result: boolean) => {
    setPending((current) => {
      if (current) current.resolve(result);
      return null;
    });
  }, []);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    if (pending) {
      // Re-calling showModal ensures ConfirmDialog sits above any open BottomSheet.
      if (dialog.open) dialog.close();
      dialog.showModal();
    } else if (dialog.open) {
      dialog.close();
    }

    return () => {
      if (dialog.open) dialog.close();
    };
  }, [pending]);

  const confirmDialog = pending ? (
    <dialog
      ref={dialogRef}
      aria-labelledby={titleId}
      aria-describedby={messageId}
      onCancel={(event) => {
        event.preventDefault();
        event.stopPropagation();
        settle(false);
      }}
      onPointerDown={(event) => {
        backdropPointerDownRef.current = event.target === event.currentTarget;
      }}
      onClick={(event) => {
        event.stopPropagation();
        const startedOnBackdrop = backdropPointerDownRef.current;
        backdropPointerDownRef.current = false;
        if (startedOnBackdrop && event.target === event.currentTarget) settle(false);
      }}
      className="erp erp-dialog fixed inset-0 m-auto w-[calc(100%-2rem)] max-w-sm overflow-hidden overscroll-contain rounded-3xl border border-bark/12 bg-paper p-0 font-sans text-ink shadow-[0_24px_48px_-20px_rgba(54,36,15,0.38)] backdrop:bg-bark/55 backdrop:backdrop-blur-[2px]"
    >
      <div className="space-y-5 p-5 sm:p-6">
        <div className="flex items-start gap-3.5">
          {pending.tone === 'danger' && (
            <div className="grid size-11 shrink-0 place-items-center rounded-2xl bg-clay/12 text-clay">
              <AlertTriangle className="size-5" aria-hidden="true" />
            </div>
          )}
          <div className="min-w-0 space-y-1.5">
            <h2 id={titleId} className="text-base font-bold text-ink">
              {pending.title}
            </h2>
            <p id={messageId} className="whitespace-pre-line text-sm leading-relaxed text-muted">
              {pending.message}
            </p>
          </div>
        </div>

        <div className="flex justify-end gap-2.5 pt-1">
          <button
            type="button"
            onClick={() => settle(false)}
            className="min-h-11 rounded-xl border border-bark/15 bg-cream px-4 text-sm font-semibold text-ink transition-colors duration-150 ease-out hover:bg-panel disabled:cursor-not-allowed"
          >
            {pending.cancelLabel || 'ยกเลิก'}
          </button>
          <button
            type="button"
            autoFocus
            onClick={() => settle(true)}
            className={`min-h-11 rounded-xl px-4 text-sm font-semibold text-white transition-colors duration-150 ease-out disabled:cursor-not-allowed ${
              pending.tone === 'danger'
                ? 'bg-clay hover:bg-clay/90'
                : 'bg-copper hover:bg-bark2'
            }`}
          >
            {pending.confirmLabel || 'ยืนยัน'}
          </button>
        </div>
      </div>
    </dialog>
  ) : null;

  return { confirm, confirmDialog };
}
