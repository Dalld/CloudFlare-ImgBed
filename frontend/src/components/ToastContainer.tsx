import { Check, AlertCircle, Info, X } from 'lucide-react';
import { useApp } from '../context/AppContext';

export function ToastContainer() {
  const { toasts, dismissToast } = useApp();
  if (toasts.length === 0) return null;

  return (
    <div className="fixed bottom-5 right-5 z-[100] flex flex-col gap-2 pointer-events-none">
      {toasts.map((toast) => (
        <div
          key={toast.id}
          className="animate-toast pointer-events-auto flex items-center gap-2.5 rounded-full border border-zinc-200/80 bg-zinc-950/95 px-4 py-2.5 text-[13px] font-medium text-white shadow-lg shadow-black/10 backdrop-blur-md dark:border-white/10 dark:bg-zinc-100/95 dark:text-zinc-950"
        >
          {toast.type === 'success' && <Check className="h-3.5 w-3.5 text-emerald-400 dark:text-emerald-600 shrink-0" />}
          {toast.type === 'error' && <AlertCircle className="h-3.5 w-3.5 text-rose-400 dark:text-rose-600 shrink-0" />}
          {toast.type === 'default' && <Info className="h-3.5 w-3.5 text-zinc-400 dark:text-zinc-500 shrink-0" />}
          <span className="max-w-[300px] truncate">{toast.text}</span>
          <button
            onClick={() => dismissToast(toast.id)}
            className="ml-1 opacity-50 hover:opacity-100 transition-opacity"
            aria-label="Close"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        </div>
      ))}
    </div>
  );
}
