import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import App from './App.tsx';
import { AuthGate } from './components/AuthGate.tsx';
import './index.css';

// Native alert is replaced by a non-blocking toast because embedded previews
// can block modal dialogs. The message is always written as text content.
type ToastType = 'success' | 'error' | 'warning';

// Infer the toast tone from the message text so genuine failures don't render
// with a success checkmark. Error phrases are checked first because "สำเร็จ"
// is a substring of "ไม่สำเร็จ".
const ERROR_KEYWORDS = ['ไม่สำเร็จ', 'ไม่สามารถ', 'ผิดพลาด', 'ล้มเหลว', 'เกินไป', 'error', 'Error'];
const WARNING_KEYWORDS = ['กรุณา', 'ก่อน'];

const classifyToast = (message: string): ToastType => {
  if (ERROR_KEYWORDS.some(k => message.includes(k))) return 'error';
  if (WARNING_KEYWORDS.some(k => message.includes(k))) return 'warning';
  return 'success';
};

const TOAST_STYLES: Record<ToastType, { icon: string; iconClass: string }> = {
  success: { icon: '✓', iconClass: 'bg-moss/20 text-moss' },
  error: { icon: '✕', iconClass: 'bg-paper/95 text-clay' },
  warning: { icon: '⚠', iconClass: 'bg-dune/20 text-dune' },
};

type PopoverElement = HTMLElement & {
  showPopover?: () => void;
  hidePopover?: () => void;
};

const renderToast = (message?: unknown, type?: ToastType) => {
  console.info('[ALERT SHIELDED]:', message);
  try {
    const text = String(message ?? '');
    const tone = type ?? classifyToast(text);
    const { icon: iconChar, iconClass } = TOAST_STYLES[tone];

    const containerId = 'safe-toast-holder';
    let container = document.getElementById(containerId);
    if (!container) {
      container = document.createElement('div');
      container.id = containerId;
      container.setAttribute('popover', 'manual');
      container.className = 'fixed top-auto inset-x-4 bottom-[calc(4.75rem+env(safe-area-inset-bottom))] z-100 m-0 h-auto w-auto max-h-none max-w-none overflow-visible border-0 bg-transparent p-0 outline-none flex flex-col gap-2 pointer-events-none sm:left-auto sm:max-w-sm md:bottom-4';
      document.body.appendChild(container);
    }

    const toast = document.createElement('div');
    const baseClass = 'bg-bark border border-bark2 text-paper px-4 py-3 rounded-2xl shadow-[0_16px_36px_-14px_rgba(54,36,15,0.45)] font-medium text-sm flex items-center gap-2.5 transition-[opacity,transform] ease-out motion-reduce:transition-none';
    toast.setAttribute('role', tone === 'error' ? 'alert' : 'status');
    toast.className = `${baseClass} duration-200 translate-y-2 opacity-0`;

    const icon = document.createElement('span');
    icon.className = `${iconClass} grid size-5 shrink-0 place-items-center rounded-full font-bold select-none text-xs`;
    icon.setAttribute('aria-hidden', 'true');
    icon.textContent = iconChar;

    const body = document.createElement('span');
    body.className = 'flex-1 leading-snug';
    body.textContent = text;

    toast.append(icon, body);
    container.appendChild(toast);

    // Re-promote toast holder to the topmost Top Layer slot so toasts appear
    // above any open modal <dialog> (BottomSheet, ConfirmDialog, ImageLightbox).
    const popover = container as PopoverElement;
    try {
      if (typeof popover.showPopover === 'function') {
        if (container.matches(':popover-open')) {
          popover.hidePopover?.();
        }
        popover.showPopover();
      } else {
        container.removeAttribute('popover');
      }
    } catch {
      container.removeAttribute('popover');
    }

    requestAnimationFrame(() => {
      toast.className = `${baseClass} duration-200 translate-y-0 opacity-100`;
    });

    setTimeout(() => {
      toast.className = `${baseClass} duration-150 translate-y-2 opacity-0`;
      setTimeout(() => {
        toast.remove();
        if (container && container.childElementCount === 0) {
          try {
            if (container.hasAttribute('popover') && container.matches(':popover-open')) {
              (container as PopoverElement).hidePopover?.();
            }
          } catch {
            // Ignore cleanup errors on older browsers.
          }
        }
      }, 180);
    }, 4500);
  } catch (e) {
    console.warn('Could not render toast payload:', e);
  }
};

if (typeof window !== 'undefined') {
  window.alert = (message?: unknown) => renderToast(message);
  // Optional explicit API for callers that want to force a tone.
  (window as unknown as { notify?: (m: unknown, t?: ToastType) => void }).notify = renderToast;
}

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <AuthGate>
      <App />
    </AuthGate>
  </StrictMode>,
);
