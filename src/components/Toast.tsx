import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';

export type ToastTone = 'neutral' | 'error';
interface ToastMessage {
  id: number;
  text: string;
  tone: ToastTone;
}
interface ToastApi {
  /** Show a short message in the polite live region ("Card saved", "Copied"). */
  showToast: (text: string, tone?: ToastTone) => void;
}

const ToastContext = createContext<ToastApi | null>(null);
export const TOAST_DURATION_MS = 5000;

/**
 * Hosts the app's single polite live region. The region is always in the DOM
 * so screen readers pick up messages added to it later.
 */
export function ToastProvider({ children }: { children: ReactNode }) {
  const [toast, setToast] = useState<ToastMessage | null>(null);
  const nextId = useRef(0);

  const showToast = useCallback((text: string, tone: ToastTone = 'neutral') => {
    nextId.current += 1;
    setToast({ id: nextId.current, text, tone });
  }, []);

  useEffect(() => {
    if (!toast) return;
    const timer = window.setTimeout(() => setToast(null), TOAST_DURATION_MS);
    return () => window.clearTimeout(timer);
  }, [toast]);

  const api = useMemo(() => ({ showToast }), [showToast]);

  return (
    <ToastContext.Provider value={api}>
      {children}
      <div
        role="status"
        aria-live="polite"
        aria-atomic="true"
        className="pointer-events-none fixed inset-x-0 bottom-4 z-50 flex justify-center px-4"
      >
        {toast ? (
          <p
            key={toast.id}
            className={`pointer-events-auto flex max-w-full animate-rise items-center gap-2 rounded-full px-5 py-3 text-[0.9375rem] font-medium shadow-dialog ${
              toast.tone === 'error' ? 'bg-danger text-white' : 'bg-ink text-paper'
            }`}
          >
            {toast.text}
          </p>
        ) : null}
      </div>
    </ToastContext.Provider>
  );
}

export function useToast(): ToastApi {
  const api = useContext(ToastContext);
  if (!api) throw new Error('useToast must be used inside ToastProvider');
  return api;
}
