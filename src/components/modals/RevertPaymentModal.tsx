import React, { useEffect, useState } from 'react';
import { RotateCcw } from 'lucide-react';
import { useApp } from '../../context/AppContext';
import type { Payment } from '../../types';
import { formatDateShort, formatUsd, PAYMENT_METHOD_LABELS } from '../../utils/billing';
import { BottomSheetModal } from '../ui/BottomSheetModal';

interface RevertPaymentModalProps {
  payment: Payment | null;
  onClose: () => void;
}

export const RevertPaymentModal: React.FC<RevertPaymentModalProps> = ({ payment, onClose }) => {
  const { db, revertPayment, showToast } = useApp();
  const [reason, setReason] = useState('');

  useEffect(() => {
    if (payment) setReason('');
  }, [payment]);

  if (!payment) return null;

  const student = db.students.find((s) => s.id === payment.studentId);

  const handleConfirm = () => {
    revertPayment(payment.id, reason.trim() || 'Reversión administrativa por corrección');
    showToast('Pago revertido. El saldo de la alumna fue restaurado.', 'info');
    onClose();
  };

  return (
    <BottomSheetModal
      open={Boolean(payment)}
      onClose={onClose}
      title="Revertir / Restablecer Pago"
      subtitle="Esta acción devolverá el saldo pendiente a la alumna."
      maxWidthClass="sm:max-w-md"
      footer={
        <div className="flex flex-col-reverse sm:flex-row sm:justify-end gap-2.5">
          <button
            type="button"
            onClick={onClose}
            className="min-h-[44px] w-full sm:w-auto rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-4 text-sm font-semibold text-slate-700 dark:text-slate-200"
          >
            Cancelar
          </button>
          <button
            type="button"
            onClick={handleConfirm}
            className="inline-flex min-h-[44px] w-full sm:w-auto items-center justify-center gap-2 rounded-xl bg-red-600 px-5 text-sm font-semibold text-white hover:bg-red-700 transition-colors"
          >
            <RotateCcw className="h-4 w-4" />
            Revertir Pago ({formatUsd(payment.amountUsd)})
          </button>
        </div>
      }
    >
      <div className="space-y-4">
        <div className="rounded-2xl border border-red-200 dark:border-red-900/70 bg-red-50/70 dark:bg-red-950/30 p-3.5 text-sm">
          <p className="font-bold text-slate-900 dark:text-slate-100">
            {student ? `${student.firstName} ${student.lastName}` : 'Alumna'}
          </p>
          <p className="mt-1 text-xs text-slate-600 dark:text-slate-300">
            Monto: <strong className="text-red-600 dark:text-red-400">{formatUsd(payment.amountUsd)}</strong> •{' '}
            {PAYMENT_METHOD_LABELS[payment.method]} • Ref: {payment.reference || 'N/A'} •{' '}
            {formatDateShort(payment.paymentDate)}
          </p>
        </div>

        <div>
          <label className="block text-xs font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400 mb-1.5">
            Motivo de la reversión
          </label>
          <textarea
            rows={2}
            placeholder="Ej. Aprobado por error, referencia no acreditada en banco, monto incorrecto..."
            value={reason}
            onChange={(e) => setReason(e.target.value)}
            className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-sm text-slate-900 dark:text-slate-100 ring-brand"
          />
          <p className="mt-1.5 text-xs text-slate-500 dark:text-slate-400">
            El registro no se borra por completo: quedará marcado como <strong>Revertido</strong> en el historial con fecha y motivo.
          </p>
        </div>
      </div>
    </BottomSheetModal>
  );
};
