import React, { useEffect, useMemo, useState } from 'react';
import { CheckCircle2, DollarSign, ShieldAlert } from 'lucide-react';
import { useApp } from '../../context/AppContext';
import type {
  Payment,
  PaymentCurrency,
  PaymentMethod,
  PaymentTargetType,
} from '../../types';
import {
  computeCostumeStudentSummary,
  computeStudentMonthlySummary,
  formatMonthLabel,
  formatUsd,
  getCurrentMonthStr,
  getTodayStr,
  PAYMENT_METHOD_LABELS,
} from '../../utils/billing';
import { BottomSheetModal } from '../ui/BottomSheetModal';

interface PaymentFormModalProps {
  open: boolean;
  onClose: () => void;
  initialStudentId?: string;
  initialTargetType?: PaymentTargetType;
  initialBillingMonth?: string;
  initialEventId?: string;
  initialCostumeId?: string;
  editingPayment?: Payment | null;
}

export const PaymentFormModal: React.FC<PaymentFormModalProps> = ({
  open,
  onClose,
  initialStudentId,
  initialTargetType = 'tuition',
  initialBillingMonth,
  initialEventId,
  initialCostumeId,
  editingPayment = null,
}) => {
  const { db, addPayment, editPayment, showToast, selectedBranchId } = useApp();

  const visibleStudents = useMemo(() => {
    const list =
      selectedBranchId === 'all'
        ? db.students
        : db.students.filter((s) => s.branchId === selectedBranchId);
    return [...list].sort((a, b) =>
      `${a.firstName} ${a.lastName}`.localeCompare(`${b.firstName} ${b.lastName}`)
    );
  }, [db.students, selectedBranchId]);

  const [studentId, setStudentId] = useState('');
  const [targetType, setTargetType] = useState<PaymentTargetType>('tuition');
  const [billingMonth, setBillingMonth] = useState(getCurrentMonthStr());
  const [eventId, setEventId] = useState('');
  const [costumeId, setCostumeId] = useState('');
  const [currency, setCurrency] = useState<PaymentCurrency>('USD');
  const [amountUsdStr, setAmountUsdStr] = useState('');
  const [localAmountStr, setLocalAmountStr] = useState('');
  const [exchangeRateStr, setExchangeRateStr] = useState(String(db.settings.defaultExchangeRate));
  const [method, setMethod] = useState<PaymentMethod>('pago_movil');
  const [reference, setReference] = useState('');
  const [paymentDate, setPaymentDate] = useState(getTodayStr());
  const [notes, setNotes] = useState('');
  const [sendToVerification, setSendToVerification] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!open) return;
    setError('');
    if (editingPayment) {
      setStudentId(editingPayment.studentId);
      setTargetType(editingPayment.targetType);
      setBillingMonth(editingPayment.billingMonth || getCurrentMonthStr());
      setEventId(editingPayment.eventId || '');
      setCostumeId(editingPayment.costumeId || '');
      setCurrency(editingPayment.currency);
      setAmountUsdStr(String(editingPayment.amountUsd));
      setLocalAmountStr(
        editingPayment.localAmount !== undefined ? String(editingPayment.localAmount) : ''
      );
      setExchangeRateStr(
        String(editingPayment.exchangeRate || db.settings.defaultExchangeRate)
      );
      setMethod(editingPayment.method);
      setReference(editingPayment.reference);
      setPaymentDate(editingPayment.paymentDate);
      setNotes(editingPayment.notes || '');
      return;
    }

    const defaultStu =
      initialStudentId ||
      visibleStudents[0]?.id ||
      db.students[0]?.id ||
      '';
    setStudentId(defaultStu);
    setTargetType(initialTargetType);
    setBillingMonth(initialBillingMonth || getCurrentMonthStr());

    const activeEvents = db.events.filter((e) => !e.archived);
    const chosenEvent =
      initialEventId || activeEvents[0]?.id || db.events[0]?.id || '';
    setEventId(chosenEvent);

    const matchingCostumes = db.costumes.filter((c) => c.eventId === chosenEvent);
    const chosenCostume =
      initialCostumeId ||
      matchingCostumes.find((c) => c.assignedStudentIds.includes(defaultStu))?.id ||
      matchingCostumes[0]?.id ||
      '';
    setCostumeId(chosenCostume);

    setCurrency('USD');
    setExchangeRateStr(String(db.settings.defaultExchangeRate || 50));
    setLocalAmountStr('');
    setAmountUsdStr('');
    setMethod('pago_movil');
    setReference('');
    setPaymentDate(getTodayStr());
    setNotes('');
    setSendToVerification(true);
  }, [
    open,
    editingPayment,
    initialStudentId,
    initialTargetType,
    initialBillingMonth,
    initialEventId,
    initialCostumeId,
    visibleStudents,
    db.students,
    db.events,
    db.costumes,
    db.settings.defaultExchangeRate,
  ]);

  const selectedStudent = db.students.find((s) => s.id === studentId);
  const availableCostumes = useMemo(
    () => db.costumes.filter((c) => c.eventId === eventId),
    [db.costumes, eventId]
  );

  const targetHint = useMemo(() => {
    if (!selectedStudent) return null;
    if (targetType === 'tuition') {
      const summary = computeStudentMonthlySummary(
        selectedStudent,
        billingMonth,
        db.payments
      );
      return {
        label: `Mensualidad ${formatMonthLabel(billingMonth)}`,
        total: summary.feeUsd,
        paid: summary.paidUsd,
        remaining: summary.remainingUsd,
        pendingVerify: summary.pendingVerificationUsd,
      };
    }
    const costume = db.costumes.find((c) => c.id === costumeId);
    if (!costume) return null;
    const summary = computeCostumeStudentSummary(selectedStudent, costume, db.payments);
    return {
      label: costume.name,
      total: summary.unitCostUsd,
      paid: summary.paidUsd,
      remaining: summary.remainingUsd,
      pendingVerify: summary.pendingVerificationUsd,
    };
  }, [selectedStudent, targetType, billingMonth, costumeId, db.payments, db.costumes]);

  const handleLocalChange = (val: string) => {
    setLocalAmountStr(val);
    const localNum = parseFloat(val);
    const rateNum = parseFloat(exchangeRateStr);
    if (!Number.isNaN(localNum) && !Number.isNaN(rateNum) && rateNum > 0) {
      setAmountUsdStr((Math.round((localNum / rateNum) * 100) / 100).toString());
    }
  };

  const handleRateChange = (val: string) => {
    setExchangeRateStr(val);
    if (currency === 'LOCAL') {
      const localNum = parseFloat(localAmountStr);
      const rateNum = parseFloat(val);
      if (!Number.isNaN(localNum) && !Number.isNaN(rateNum) && rateNum > 0) {
        setAmountUsdStr((Math.round((localNum / rateNum) * 100) / 100).toString());
      }
    }
  };

  const fillAmountUsd = (usd: number) => {
    const clean = Math.max(0, Math.round(usd * 100) / 100);
    setAmountUsdStr(String(clean));
    if (currency === 'LOCAL') {
      const rate = parseFloat(exchangeRateStr) || 1;
      setLocalAmountStr(String(Math.round(clean * rate * 100) / 100));
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedStudent) {
      setError('Selecciona una alumna.');
      return;
    }
    const parsedUsd = parseFloat(amountUsdStr);
    if (Number.isNaN(parsedUsd) || parsedUsd <= 0) {
      setError('Ingresa un monto válido mayor a $0.');
      return;
    }
    if (targetType === 'tuition' && !billingMonth) {
      setError('Selecciona el mes de la mensualidad.');
      return;
    }
    if (targetType === 'costume' && (!eventId || !costumeId)) {
      setError('Selecciona un evento y un traje específico.');
      return;
    }
    if (method !== 'efectivo' && !reference.trim()) {
      setError('Ingresa el número de referencia bancaria para facilitar la verificación.');
      return;
    }

    const cleanUsd = Math.round(parsedUsd * 100) / 100;
    const localNum = currency === 'LOCAL' ? parseFloat(localAmountStr) || undefined : undefined;
    const rateNum = currency === 'LOCAL' ? parseFloat(exchangeRateStr) || undefined : undefined;

    if (editingPayment) {
      editPayment(editingPayment.id, {
        amountUsd: cleanUsd,
        currency,
        localAmount: localNum,
        exchangeRate: rateNum,
        method,
        reference: reference.trim() || 'EFECTIVO',
        paymentDate,
        notes: notes.trim() || undefined,
        billingMonth: targetType === 'tuition' ? billingMonth : undefined,
        eventId: targetType === 'costume' ? eventId : undefined,
        costumeId: targetType === 'costume' ? costumeId : undefined,
      });
      showToast('Pago actualizado y registrado en historial de auditoría.');
      onClose();
      return;
    }

    addPayment({
      studentId: selectedStudent.id,
      branchId: selectedStudent.branchId,
      targetType,
      billingMonth: targetType === 'tuition' ? billingMonth : undefined,
      eventId: targetType === 'costume' ? eventId : undefined,
      costumeId: targetType === 'costume' ? costumeId : undefined,
      amountUsd: cleanUsd,
      currency,
      localAmount: localNum,
      exchangeRate: rateNum,
      method,
      reference: reference.trim() || (method === 'efectivo' ? 'EFECTIVO' : ''),
      paymentDate,
      notes: notes.trim() || undefined,
      status: sendToVerification ? 'pending_verification' : 'confirmed',
      confirmImmediately: !sendToVerification,
    });

    showToast(
      sendToVerification
        ? 'Pago enviado a la bandeja "Por Verificar".'
        : 'Pago registrado y confirmado correctamente.'
    );
    onClose();
  };

  return (
    <BottomSheetModal
      open={open}
      onClose={onClose}
      title={editingPayment ? 'Editar Registro de Pago' : 'Registrar Pago o Abono'}
      subtitle={
        editingPayment
          ? 'Los cambios quedan registrados en la auditoría del pago.'
          : 'Protegido con bandeja de verificación bancaria.'
      }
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
            type="submit"
            form="payment-form"
            className="min-h-[44px] w-full sm:w-auto rounded-xl bg-brand px-5 text-sm font-semibold shadow-sm hover:opacity-95 transition-opacity"
          >
            {editingPayment
              ? 'Guardar Cambios'
              : sendToVerification
              ? 'Enviar a Verificación'
              : 'Confirmar Pago Ahora'}
          </button>
        </div>
      }
    >
      <form id="payment-form" onSubmit={handleSubmit} className="space-y-4">
        {error && (
          <div className="rounded-xl border border-red-200 dark:border-red-900 bg-red-50 dark:bg-red-950/50 px-3.5 py-2.5 text-xs sm:text-sm font-medium text-red-700 dark:text-red-300">
            {error}
          </div>
        )}

        <div>
          <label className="block text-xs font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400 mb-1.5">
            Alumna *
          </label>
          <select
            disabled={Boolean(editingPayment)}
            value={studentId}
            onChange={(e) => setStudentId(e.target.value)}
            className="min-h-[44px] w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 text-sm font-medium text-slate-900 dark:text-slate-100 ring-brand disabled:opacity-60"
          >
            {(visibleStudents.length > 0 ? visibleStudents : db.students).map((s) => (
              <option key={s.id} value={s.id}>
                {s.firstName} {s.lastName} (Rep: {s.guardianFirstName} {s.guardianLastName})
              </option>
            ))}
          </select>
        </div>

        <div>
          <label className="block text-xs font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400 mb-1.5">
            Concepto del Pago
          </label>
          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              disabled={Boolean(editingPayment)}
              onClick={() => setTargetType('tuition')}
              className={`min-h-[44px] rounded-xl border text-sm font-semibold transition-all ${
                targetType === 'tuition'
                  ? 'border-brand bg-brand-soft'
                  : 'border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300'
              } disabled:opacity-60`}
            >
              Mensualidad
            </button>
            <button
              type="button"
              disabled={Boolean(editingPayment)}
              onClick={() => setTargetType('costume')}
              className={`min-h-[44px] rounded-xl border text-sm font-semibold transition-all ${
                targetType === 'costume'
                  ? 'border-brand bg-brand-soft'
                  : 'border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300'
              } disabled:opacity-60`}
            >
              Vestuario / Evento
            </button>
          </div>
        </div>

        {targetType === 'tuition' ? (
          <div>
            <label className="block text-xs font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400 mb-1.5">
              Mes de Mensualidad *
            </label>
            <input
              type="month"
              value={billingMonth}
              onChange={(e) => setBillingMonth(e.target.value)}
              className="min-h-[44px] w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 text-sm font-medium text-slate-900 dark:text-slate-100 ring-brand"
            />
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400 mb-1.5">
                Evento *
              </label>
              <select
                value={eventId}
                onChange={(e) => {
                  const nextEvt = e.target.value;
                  setEventId(nextEvt);
                  const firstCos = db.costumes.find((c) => c.eventId === nextEvt);
                  setCostumeId(firstCos?.id || '');
                }}
                className="min-h-[44px] w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 text-sm font-medium text-slate-900 dark:text-slate-100 ring-brand"
              >
                {db.events.length === 0 && <option value="">Sin eventos creados</option>}
                {db.events.map((ev) => (
                  <option key={ev.id} value={ev.id}>
                    {ev.name} {ev.archived ? '(Archivado)' : ''}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400 mb-1.5">
                Traje / Vestuario *
              </label>
              <select
                value={costumeId}
                onChange={(e) => setCostumeId(e.target.value)}
                className="min-h-[44px] w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 text-sm font-medium text-slate-900 dark:text-slate-100 ring-brand"
              >
                {availableCostumes.length === 0 && <option value="">Sin trajes en este evento</option>}
                {availableCostumes.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name} ({formatUsd(c.unitCostUsd)})
                  </option>
                ))}
              </select>
            </div>
          </div>
        )}

        {targetHint && (
          <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-800/60 p-3 text-xs">
            <div className="flex items-center justify-between gap-2">
              <span className="font-semibold text-slate-700 dark:text-slate-200 truncate">
                {targetHint.label}
              </span>
              <span className="font-bold text-slate-900 dark:text-white">
                Costo: {formatUsd(targetHint.total)}
              </span>
            </div>
            <div className="mt-1.5 flex flex-wrap items-center justify-between gap-2 text-slate-600 dark:text-slate-300">
              <span>Confirmado: {formatUsd(targetHint.paid)}</span>
              <span className="font-bold text-rose-600 dark:text-rose-400">
                Restante: {formatUsd(targetHint.remaining)}
              </span>
            </div>
            {targetHint.pendingVerify > 0 && (
              <p className="mt-1 text-[11px] font-medium text-amber-600 dark:text-amber-400">
                Ya hay {formatUsd(targetHint.pendingVerify)} en revisión bancaria.
              </p>
            )}
            {!editingPayment && targetHint.remaining > 0 && (
              <div className="mt-2 flex gap-2">
                <button
                  type="button"
                  onClick={() => fillAmountUsd(targetHint.remaining)}
                  className="rounded-lg bg-brand-soft px-2.5 py-1.5 text-[11px] font-bold"
                >
                  Completar saldo ({formatUsd(targetHint.remaining)})
                </button>
                <button
                  type="button"
                  onClick={() => fillAmountUsd(targetHint.remaining / 2)}
                  className="rounded-lg bg-slate-200 dark:bg-slate-700 px-2.5 py-1.5 text-[11px] font-semibold text-slate-700 dark:text-slate-200"
                >
                  Abonar 50% ({formatUsd(targetHint.remaining / 2)})
                </button>
              </div>
            )}
          </div>
        )}

        <div className="space-y-3 rounded-2xl border border-slate-200 dark:border-slate-800 p-3.5">
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400">
              Moneda y Monto *
            </span>
            <div className="inline-flex rounded-xl bg-slate-100 dark:bg-slate-800 p-0.5">
              <button
                type="button"
                onClick={() => setCurrency('USD')}
                className={`rounded-lg px-3 py-1.5 text-xs font-bold transition-colors ${
                  currency === 'USD'
                    ? 'bg-white dark:bg-slate-700 text-slate-900 dark:text-white shadow-xs'
                    : 'text-slate-500 dark:text-slate-400'
                }`}
              >
                USD ($)
              </button>
              <button
                type="button"
                onClick={() => setCurrency('LOCAL')}
                className={`rounded-lg px-3 py-1.5 text-xs font-bold transition-colors ${
                  currency === 'LOCAL'
                    ? 'bg-white dark:bg-slate-700 text-slate-900 dark:text-white shadow-xs'
                    : 'text-slate-500 dark:text-slate-400'
                }`}
              >
                {db.settings.localCurrencyCode} ({db.settings.localCurrencySymbol})
              </button>
            </div>
          </div>

          {currency === 'LOCAL' && (
            <div className="grid grid-cols-2 gap-2.5">
              <div>
                <label className="block text-[11px] font-semibold text-slate-500 dark:text-slate-400 mb-1">
                  Monto en {db.settings.localCurrencySymbol}
                </label>
                <input
                  type="number"
                  step="0.01"
                  min="0"
                  placeholder="Ej. 2000"
                  value={localAmountStr}
                  onChange={(e) => handleLocalChange(e.target.value)}
                  className="min-h-[44px] w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 text-sm font-semibold text-slate-900 dark:text-slate-100 ring-brand"
                />
              </div>
              <div>
                <label className="block text-[11px] font-semibold text-slate-500 dark:text-slate-400 mb-1">
                  Tasa Ref. ({db.settings.localCurrencySymbol}/$)
                </label>
                <input
                  type="number"
                  step="0.01"
                  min="0.01"
                  value={exchangeRateStr}
                  onChange={(e) => handleRateChange(e.target.value)}
                  className="min-h-[44px] w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 text-sm font-semibold text-slate-900 dark:text-slate-100 ring-brand"
                />
              </div>
            </div>
          )}

          <div>
            <label className="block text-[11px] font-semibold text-slate-500 dark:text-slate-400 mb-1">
              Equivalente Acreditado en USD ($)
            </label>
            <div className="relative">
              <DollarSign className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
              <input
                type="number"
                step="0.01"
                min="0.01"
                required
                placeholder="0.00"
                value={amountUsdStr}
                onChange={(e) => setAmountUsdStr(e.target.value)}
                className="min-h-[44px] w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 pl-9 pr-3 text-base font-bold text-slate-900 dark:text-slate-100 ring-brand"
              />
            </div>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div>
            <label className="block text-xs font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400 mb-1.5">
              Método de Pago *
            </label>
            <select
              value={method}
              onChange={(e) => setMethod(e.target.value as PaymentMethod)}
              className="min-h-[44px] w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 text-sm font-medium text-slate-900 dark:text-slate-100 ring-brand"
            >
              {(Object.keys(PAYMENT_METHOD_LABELS) as PaymentMethod[]).map((m) => (
                <option key={m} value={m}>
                  {PAYMENT_METHOD_LABELS[m]}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="block text-xs font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400 mb-1.5">
              Fecha del Pago *
            </label>
            <input
              type="date"
              required
              value={paymentDate}
              onChange={(e) => setPaymentDate(e.target.value)}
              className="min-h-[44px] w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 text-sm font-medium text-slate-900 dark:text-slate-100 ring-brand"
            />
          </div>
        </div>

        <div>
          <label className="block text-xs font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400 mb-1.5">
            Número de Referencia {method === 'efectivo' ? '(Opcional)' : '*'}
          </label>
          <input
            type="text"
            placeholder={method === 'efectivo' ? 'Ej. Recibo #042 o Caja' : 'Ej. PM-882910 / ZLL-4421'}
            value={reference}
            onChange={(e) => setReference(e.target.value)}
            className="min-h-[44px] w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 text-sm font-medium text-slate-900 dark:text-slate-100 ring-brand"
          />
        </div>

        <div>
          <label className="block text-xs font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400 mb-1.5">
            Notas u Observaciones (Opcional)
          </label>
          <textarea
            rows={2}
            placeholder="Ej. Pagado desde cuenta de tercero, abono quincena..."
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-sm text-slate-900 dark:text-slate-100 ring-brand"
          />
        </div>

        {!editingPayment && (
          <div className="rounded-2xl border border-amber-200 dark:border-amber-900/70 bg-amber-50/80 dark:bg-amber-950/30 p-3.5">
            <label className="flex items-start gap-3 cursor-pointer">
              <input
                type="checkbox"
                checked={sendToVerification}
                onChange={(e) => setSendToVerification(e.target.checked)}
                className="mt-1 h-5 w-5 rounded border-amber-400 accent-amber-600 shrink-0"
              />
              <div className="text-xs leading-relaxed">
                <span className="flex items-center gap-1.5 font-bold text-amber-900 dark:text-amber-300">
                  {sendToVerification ? (
                    <ShieldAlert className="h-4 w-4 shrink-0" />
                  ) : (
                    <CheckCircle2 className="h-4 w-4 text-emerald-600 shrink-0" />
                  )}
                  Enviar primero a &quot;Por Verificar&quot; (Anti-Errores)
                </span>
                <p className="mt-0.5 text-amber-800/90 dark:text-amber-200/80">
                  {sendToVerification
                    ? 'El saldo de la alumna NO cambiará hasta que revises el banco y presiones "Confirmar y Aceptar Pago".'
                    : 'El pago se marcará como confirmado de inmediato y rebajará el saldo.'}
                </p>
              </div>
            </label>
          </div>
        )}
      </form>
    </BottomSheetModal>
  );
};
