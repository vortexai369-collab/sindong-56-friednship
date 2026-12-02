import React, { createContext, useCallback, useContext, useRef, useState } from 'react';
import { AlertCircle, CheckCircle2, Info, X } from 'lucide-react';

export type ToastTone = 'success' | 'error' | 'info';

interface ToastItem {
  id: number;
  message: string;
  tone: ToastTone;
}

interface ToastContextValue {
  showToast: (message: string, tone?: ToastTone) => void;
}

const ToastContext = createContext<ToastContextValue>({
  showToast: () => {},
});

export const ToastProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [toasts, setToasts] = useState<ToastItem[]>([]);
  const nextId = useRef(1);

  const dismiss = useCallback((id: number) => {
    setToasts((prev) => prev.filter((item) => item.id !== id));
  }, []);

  const showToast = useCallback(
    (message: string, tone: ToastTone = 'info') => {
      const id = nextId.current++;
      setToasts((prev) => [...prev.slice(-2), { id, message, tone }]);
      window.setTimeout(() => {
        dismiss(id);
      }, 3200);
    },
    [dismiss]
  );

  return (
    <ToastContext.Provider value={{ showToast }}>
      {children}
      <div
        aria-live="polite"
        aria-atomic="true"
        className="fixed bottom-5 right-5 z-[75] flex flex-col gap-2 max-w-sm w-[calc(100vw-2.5rem)] pointer-events-none no-print"
      >
        {toasts.map((toast) => {
          const styleMap: Record<ToastTone, string> = {
            success: 'bg-[#18181B] text-white border-white/10',
            info: 'bg-[#18181B] text-white border-white/10',
            error: 'bg-rose-600 text-white border-rose-500/40',
          };
          const iconColorMap: Record<ToastTone, string> = {
            success: 'text-lime-400',
            info: 'text-violet-300',
            error: 'text-white',
          };
          const Icon =
            toast.tone === 'success'
              ? CheckCircle2
              : toast.tone === 'error'
              ? AlertCircle
              : Info;
          return (
            <div
              key={toast.id}
              role="status"
              className={`pointer-events-auto animate-toast-enter flex items-center gap-2.5 px-4 py-3 rounded-2xl border shadow-[0_18px_36px_-10px_rgba(0,0,0,0.4)] text-[13px] font-medium ${styleMap[toast.tone]}`}
            >
              <Icon className={`w-4 h-4 shrink-0 ${iconColorMap[toast.tone]}`} />
              <span className="flex-1 leading-snug">{toast.message}</span>
              <button
                type="button"
                onClick={() => dismiss(toast.id)}
                aria-label="알림 닫기"
                className="p-1 rounded-full hover:bg-white/15 cursor-pointer shrink-0"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
          );
        })}
      </div>
    </ToastContext.Provider>
  );
};

export function useToast() {
  return useContext(ToastContext);
}
