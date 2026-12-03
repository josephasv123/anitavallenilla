import React from 'react';
import { AlertTriangle } from 'lucide-react';
import { BottomSheetModal } from './BottomSheetModal';

interface ConfirmModalProps {
  open: boolean;
  onClose: () => void;
  onConfirm: () => void;
  title: string;
  description: string;
  confirmLabel?: string;
  cancelLabel?: string;
  variant?: 'danger' | 'warning' | 'brand';
  confirmDisabled?: boolean;
  children?: React.ReactNode;
}

export const ConfirmModal: React.FC<ConfirmModalProps> = ({
  open,
  onClose,
  onConfirm,
  title,
  description,
  confirmLabel = 'Confirmar',
  cancelLabel = 'Cancelar',
  variant = 'danger',
  confirmDisabled = false,
  children,
}) => {
  const btnClass =
    variant === 'danger'
      ? 'bg-red-600 hover:bg-red-700 text-white'
      : variant === 'warning'
      ? 'bg-amber-600 hover:bg-amber-700 text-white'
      : 'bg-brand hover:opacity-95';

  const iconBgClass =
    variant === 'danger'
      ? 'bg-red-100 text-red-600 dark:bg-red-950/60 dark:text-red-400'
      : variant === 'warning'
      ? 'bg-amber-100 text-amber-600 dark:bg-amber-950/60 dark:text-amber-400'
      : 'bg-brand-soft';

  return (
    <BottomSheetModal
      open={open}
      onClose={onClose}
      title={title}
      maxWidthClass="sm:max-w-md"
      footer={
        <div className="flex flex-col-reverse sm:flex-row sm:justify-end gap-2.5">
          <button
            type="button"
            onClick={onClose}
            className="min-h-[44px] w-full sm:w-auto rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-4 text-sm font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-700 transition-colors"
          >
            {cancelLabel}
          </button>
          <button
            type="button"
            disabled={confirmDisabled}
            onClick={() => {
              onConfirm();
              onClose();
            }}
            className={`min-h-[44px] w-full sm:w-auto rounded-xl px-5 text-sm font-semibold transition-all disabled:opacity-40 disabled:cursor-not-allowed ${btnClass}`}
          >
            {confirmLabel}
          </button>
        </div>
      }
    >
      <div className="flex items-start gap-3.5">
        <div className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl ${iconBgClass}`}>
          <AlertTriangle className="h-5 w-5" />
        </div>
        <div className="text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
          <p>{description}</p>
        </div>
      </div>
      {children && <div className="mt-4">{children}</div>}
    </BottomSheetModal>
  );
};
