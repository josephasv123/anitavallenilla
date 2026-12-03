import React from 'react';
import { CheckCircle2, Info, XCircle } from 'lucide-react';
import { useApp } from '../../context/AppContext';

export const ToastContainer: React.FC = () => {
  const { toasts } = useApp();
  if (toasts.length === 0) return null;

  return (
    <div className="pointer-events-none fixed inset-x-4 bottom-[calc(86px+env(safe-area-inset-bottom,0px))] sm:bottom-6 sm:left-auto sm:right-6 sm:w-96 z-50 flex flex-col gap-2">
      {toasts.map((toast) => {
        const styles =
          toast.variant === 'error'
            ? 'bg-red-600 text-white'
            : toast.variant === 'info'
            ? 'bg-slate-900 dark:bg-slate-800 text-white border border-slate-700'
            : 'bg-emerald-600 text-white';

        const Icon =
          toast.variant === 'error'
            ? XCircle
            : toast.variant === 'info'
            ? Info
            : CheckCircle2;

        return (
          <div
            key={toast.id}
            className={`pointer-events-auto flex items-center gap-2.5 rounded-2xl px-4 py-3 text-sm font-medium shadow-xl animate-sheet-up ${styles}`}
          >
            <Icon className="h-4 w-4 shrink-0" />
            <span className="leading-snug">{toast.message}</span>
          </div>
        );
      })}
    </div>
  );
};
