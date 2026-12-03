import React, { useMemo, useState } from 'react';
import {
  AlertOctagon,
  CheckCircle2,
  CreditCard,
  Edit3,
  History,
  MessageCircle,
  Plus,
  RotateCcw,
  Search,
  ShieldCheck,
  Trash2,
  XCircle,
} from 'lucide-react';
import { useApp } from '../../context/AppContext';
import type { Payment, PaymentStatus, PaymentTargetType, Student } from '../../types';
import {
  buildWhatsAppUrl,
  computeStudentGlobalBlockInfo,
  computeStudentMonthlySummary,
  formatDateShort,
  formatMonthLabel,
  formatShortMonthLabel,
  formatUsd,
  formatWhatsAppReminder,
  getCurrentMonthStr,
  PAYMENT_METHOD_LABELS,
  PAYMENT_STATUS_LABELS,
} from '../../utils/billing';
import { MonthPicker } from '../ui/MonthPicker';

export type PaymentsSubTab = 'tuition' | 'verify' | 'history';
export type TuitionFilterTab = 'all' | 'paid' | 'partial' | 'debtors' | 'blocked';

interface PaymentsViewProps {
  subTab: PaymentsSubTab;
  setSubTab: (t: PaymentsSubTab) => void;
  tuitionFilter: TuitionFilterTab;
  setTuitionFilter: (f: TuitionFilterTab) => void;
  onOpenNewPayment: (opts?: {
    studentId?: string;
    targetType?: PaymentTargetType;
    billingMonth?: string;
  }) => void;
  onEditPayment: (payment: Payment) => void;
  onRevertPayment: (payment: Payment) => void;
  onRejectPayment: (payment: Payment) => void;
  onDeletePayment: (payment: Payment) => void;
  onSelectStudent: (student: Student) => void;
}

export const PaymentsView: React.FC<PaymentsViewProps> = ({
  subTab,
  setSubTab,
  tuitionFilter,
  setTuitionFilter,
  onOpenNewPayment,
  onEditPayment,
  onRevertPayment,
  onRejectPayment,
  onDeletePayment,
  onSelectStudent,
}) => {
  const { db, selectedBranchId, selectedMonth, setSelectedMonth, confirmPayment, showToast } =
    useApp();

  const [search, setSearch] = useState('');
  const [historyStatusFilter, setHistoryStatusFilter] = useState<'all' | PaymentStatus>('all');
  const [historyTypeFilter, setHistoryTypeFilter] = useState<'all' | PaymentTargetType>('all');
  const [expandedAuditId, setExpandedAuditId] = useState<string | null>(null);

  const currentMonth = getCurrentMonthStr();

  const branchStudents = useMemo(
    () =>
      db.students.filter((s) =>
        selectedBranchId === 'all' ? true : s.branchId === selectedBranchId
      ),
    [db.students, selectedBranchId]
  );

  const branchPayments = useMemo(
    () =>
      db.payments.filter((p) =>
        selectedBranchId === 'all' ? true : p.branchId === selectedBranchId
      ),
    [db.payments, selectedBranchId]
  );

  const pendingVerificationPayments = useMemo(() => {
    const q = search.trim().toLowerCase();
    return branchPayments
      .filter((p) => p.status === 'pending_verification')
      .filter((p) => {
        if (!q) return true;
        const stu = db.students.find((s) => s.id === p.studentId);
        const hay = `${stu?.firstName || ''} ${stu?.lastName || ''} ${stu?.guardianFirstName || ''} ${stu?.guardianLastName || ''} ${p.reference}`.toLowerCase();
        return hay.includes(q);
      })
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  }, [branchPayments, db.students, search]);

  const tuitionRows = useMemo(() => {
    const q = search.trim().toLowerCase();
    return branchStudents
      .filter((s) => s.status !== 'inactive')
      .map((student) => {
        const monthSummary = computeStudentMonthlySummary(
          student,
          selectedMonth,
          db.payments
        );
        const globalBlock = computeStudentGlobalBlockInfo(
          student,
          db.payments,
          currentMonth
        );
        return { student, monthSummary, globalBlock };
      })
      .filter(({ student, monthSummary, globalBlock }) => {
        if (tuitionFilter === 'paid' && monthSummary.status !== 'paid') return false;
        if (tuitionFilter === 'partial' && monthSummary.status !== 'partial') return false;
        if (tuitionFilter === 'debtors' && monthSummary.remainingUsd <= 0 && !globalBlock.isBlocked) {
          return false;
        }
        if (
          tuitionFilter === 'blocked' &&
          !monthSummary.isBlocked &&
          !globalBlock.isBlocked
        ) {
          return false;
        }
        if (!q) return true;
        const hay = `${student.firstName} ${student.lastName} ${student.guardianFirstName} ${student.guardianLastName} ${student.guardianPhone}`.toLowerCase();
        return hay.includes(q);
      })
      .sort((a, b) => {
        const aBlocked = a.monthSummary.isBlocked || a.globalBlock.isBlocked;
        const bBlocked = b.monthSummary.isBlocked || b.globalBlock.isBlocked;
        if (aBlocked !== bBlocked) return aBlocked ? -1 : 1;
        return b.monthSummary.remainingUsd - a.monthSummary.remainingUsd;
      });
  }, [branchStudents, db.payments, selectedMonth, currentMonth, tuitionFilter, search]);

  const historyRows = useMemo(() => {
    const q = search.trim().toLowerCase();
    return branchPayments
      .filter((p) => (historyStatusFilter === 'all' ? true : p.status === historyStatusFilter))
      .filter((p) => (historyTypeFilter === 'all' ? true : p.targetType === historyTypeFilter))
      .filter((p) => {
        if (!q) return true;
        const stu = db.students.find((s) => s.id === p.studentId);
        const hay = `${stu?.firstName || ''} ${stu?.lastName || ''} ${stu?.guardianFirstName || ''} ${p.reference} ${p.notes || ''}`.toLowerCase();
        return hay.includes(q);
      })
      .sort((a, b) => b.paymentDate.localeCompare(a.paymentDate) || b.createdAt.localeCompare(a.createdAt));
  }, [branchPayments, db.students, historyStatusFilter, historyTypeFilter, search]);

  const tuitionFilters: Array<{ id: TuitionFilterTab; label: string }> = [
    { id: 'all', label: 'Todas' },
    { id: 'paid', label: 'Pagadas' },
    { id: 'partial', label: 'Abonadas' },
    { id: 'debtors', label: 'Deudoras' },
    { id: 'blocked', label: 'Bloqueadas (+15d)' },
  ];

  const getPaymentConcept = (p: Payment) => {
    if (p.targetType === 'tuition') {
      return `Mensualidad ${p.billingMonth ? formatShortMonthLabel(p.billingMonth) : ''}`;
    }
    const costume = p.costumeId ? db.costumes.find((c) => c.id === p.costumeId) : null;
    const event = p.eventId ? db.events.find((e) => e.id === p.eventId) : null;
    return `Vestuario: ${costume?.name || 'Traje'}${event ? ` (${event.name})` : ''}`;
  };

  return (
    <div className="space-y-4">
      {/* Header + Register CTA */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h2 className="text-xl sm:text-2xl font-extrabold text-slate-900 dark:text-white tracking-tight">
            Cobranza y Verificación
          </h2>
          <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400">
            Control de mensualidades, bandeja anti-errores e historial auditable.
          </p>
        </div>
        <button
          type="button"
          onClick={() => onOpenNewPayment({ targetType: 'tuition', billingMonth: selectedMonth })}
          className="inline-flex min-h-[46px] items-center justify-center gap-2 rounded-2xl bg-brand px-4 text-sm font-bold shadow-sm hover:opacity-95"
        >
          <Plus className="h-4 w-4" />
          Registrar Pago
        </button>
      </div>

      {/* Sub-Tabs */}
      <div className="grid grid-cols-3 gap-1.5 rounded-2xl border border-slate-200 dark:border-slate-800 bg-slate-100 dark:bg-slate-900 p-1">
        <button
          type="button"
          onClick={() => setSubTab('tuition')}
          className={`min-h-[42px] rounded-xl text-xs sm:text-sm font-bold transition-all ${
            subTab === 'tuition'
              ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-white shadow-xs'
              : 'text-slate-600 dark:text-slate-400'
          }`}
        >
          Mensualidades
        </button>
        <button
          type="button"
          onClick={() => setSubTab('verify')}
          className={`relative min-h-[42px] rounded-xl text-xs sm:text-sm font-bold transition-all inline-flex items-center justify-center gap-1.5 ${
            subTab === 'verify'
              ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-white shadow-xs'
              : 'text-slate-600 dark:text-slate-400'
          }`}
        >
          <span>Por Verificar</span>
          {pendingVerificationPayments.length > 0 && (
            <span className="inline-flex h-5 min-w-5 items-center justify-center rounded-full bg-amber-500 px-1.5 text-[11px] font-extrabold text-white">
              {pendingVerificationPayments.length}
            </span>
          )}
        </button>
        <button
          type="button"
          onClick={() => setSubTab('history')}
          className={`min-h-[42px] rounded-xl text-xs sm:text-sm font-bold transition-all ${
            subTab === 'history'
              ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-white shadow-xs'
              : 'text-slate-600 dark:text-slate-400'
          }`}
        >
          Historial
        </button>
      </div>

      {/* Search Bar */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
        <div className="relative flex-1">
          <Search className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
          <input
            type="search"
            placeholder={
              subTab === 'tuition'
                ? 'Buscar alumna, representante o teléfono...'
                : 'Buscar por alumna o número de referencia...'
            }
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="min-h-[46px] w-full rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 pl-10 pr-4 text-sm text-slate-900 dark:text-slate-100 ring-brand shadow-xs"
          />
        </div>
        {subTab === 'tuition' && (
          <MonthPicker month={selectedMonth} onChange={setSelectedMonth} />
        )}
      </div>

      {/* TAB 1: MENSUALIDADES */}
      {subTab === 'tuition' && (
        <div className="space-y-3.5">
          <div className="flex items-center gap-2 overflow-x-auto no-scrollbar pb-1">
            {tuitionFilters.map((tab) => {
              const active = tuitionFilter === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setTuitionFilter(tab.id)}
                  className={`min-h-[40px] shrink-0 rounded-xl px-3.5 text-xs font-bold transition-all ${
                    active
                      ? 'bg-primary text-[var(--on-primary)] shadow-xs'
                      : 'border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-300'
                  }`}
                >
                  {tab.label}
                </button>
              );
            })}
          </div>

          {tuitionRows.length === 0 ? (
            <div className="rounded-3xl border border-dashed border-slate-300 dark:border-slate-800 bg-white dark:bg-slate-900 p-8 text-center">
              <p className="text-sm font-bold text-slate-700 dark:text-slate-200">
                Sin registros en este filtro
              </p>
              <p className="mt-1 text-xs text-slate-500">
                Cambia de pestaña o selecciona otro mes.
              </p>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
              {tuitionRows.map(({ student, monthSummary, globalBlock }) => {
                const branch = db.branches.find((b) => b.id === student.branchId);
                const isBlockedHere = monthSummary.isBlocked || globalBlock.isBlocked;
                const oldestOverdue = globalBlock.overdueMonths[0];
                const debtToRemind =
                  monthSummary.remainingUsd > 0
                    ? monthSummary.remainingUsd
                    : oldestOverdue?.remainingUsd || 0;
                const conceptToRemind =
                  monthSummary.remainingUsd > 0
                    ? `Mensualidad ${formatMonthLabel(selectedMonth)}`
                    : oldestOverdue
                    ? `Mensualidad ${formatMonthLabel(oldestOverdue.billingMonth)}`
                    : 'Mensualidad';

                const waDebtUrl = buildWhatsAppUrl(
                  student.guardianCountryCode,
                  student.guardianPhone,
                  formatWhatsAppReminder(
                    db.settings,
                    student,
                    debtToRemind,
                    conceptToRemind,
                    'tuition'
                  )
                );

                const statusBadge =
                  monthSummary.status === 'paid'
                    ? {
                        label: 'Solvente / Pagado',
                        cls: 'bg-emerald-100 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300',
                      }
                    : monthSummary.status === 'partial'
                    ? {
                        label: `Abonado (Debe ${formatUsd(monthSummary.remainingUsd)})`,
                        cls: 'bg-sky-100 text-sky-700 dark:bg-sky-950/60 dark:text-sky-300',
                      }
                    : monthSummary.status === 'overdue_blocked'
                    ? {
                        label: `Moroso (+${monthSummary.daysPastCutoff}d)`,
                        cls: 'bg-red-100 text-red-700 dark:bg-red-950/60 dark:text-red-300',
                      }
                    : {
                        label: 'Pendiente (En tiempo)',
                        cls: 'bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-300',
                      };

                return (
                  <article
                    key={student.id}
                    className="rounded-3xl border border-slate-200/90 bg-white p-4 shadow-xs dark:border-slate-800 dark:bg-slate-900"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <button
                        type="button"
                        onClick={() => onSelectStudent(student)}
                        className="text-left min-w-0"
                      >
                        <h3 className="text-base font-bold text-slate-900 dark:text-white truncate hover:underline">
                          {student.firstName} {student.lastName}
                        </h3>
                        <p className="text-xs text-slate-500 dark:text-slate-400 truncate">
                          {branch?.name} • Corte: {formatDateShort(monthSummary.cutoffDateStr)}
                        </p>
                      </button>
                      <span
                        className={`shrink-0 rounded-full px-2.5 py-1 text-[11px] font-bold ${statusBadge.cls}`}
                      >
                        {statusBadge.label}
                      </span>
                    </div>

                    {/* Progress & Amounts */}
                    <div className="mt-3 grid grid-cols-3 gap-2 rounded-2xl bg-slate-50 dark:bg-slate-800/60 p-2.5 text-center text-xs">
                      <div>
                        <p className="text-[10px] font-semibold uppercase text-slate-500 dark:text-slate-400">
                          Cuota
                        </p>
                        <p className="font-bold text-slate-900 dark:text-white">
                          {formatUsd(monthSummary.feeUsd)}
                        </p>
                      </div>
                      <div>
                        <p className="text-[10px] font-semibold uppercase text-slate-500 dark:text-slate-400">
                          Pagado
                        </p>
                        <p className="font-bold text-emerald-600 dark:text-emerald-400">
                          {formatUsd(monthSummary.paidUsd)}
                        </p>
                      </div>
                      <div>
                        <p className="text-[10px] font-semibold uppercase text-slate-500 dark:text-slate-400">
                          Restante
                        </p>
                        <p
                          className={`font-extrabold ${
                            monthSummary.remainingUsd > 0
                              ? 'text-rose-600 dark:text-rose-400'
                              : 'text-slate-500'
                          }`}
                        >
                          {formatUsd(monthSummary.remainingUsd)}
                        </p>
                      </div>
                    </div>

                    {monthSummary.pendingVerificationUsd > 0 && (
                      <button
                        type="button"
                        onClick={() => setSubTab('verify')}
                        className="mt-2 w-full rounded-xl bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-900 px-3 py-1.5 text-left text-xs font-semibold text-amber-800 dark:text-amber-300"
                      >
                        ⏳ {formatUsd(monthSummary.pendingVerificationUsd)} en revisión bancaria (toca para verificar)
                      </button>
                    )}

                    {/* Red Critical Block Box (+15 days) */}
                    {isBlockedHere && (
                      <div className="mt-2.5 rounded-xl bg-[var(--danger-bg)] px-3 py-2 text-[var(--danger)]">
                        <div className="flex items-center gap-2 text-xs font-semibold">
                          <AlertOctagon className="h-4 w-4 shrink-0" />
                          <span>Saldo pendiente fuera del plazo</span>
                        </div>
                        {!monthSummary.isBlocked && oldestOverdue && (
                          <p className="mt-0.5 text-xs">
                            Mora en {formatMonthLabel(oldestOverdue.billingMonth)} (+{oldestOverdue.daysPastCutoff} días • Debe {formatUsd(oldestOverdue.remainingUsd)})
                          </p>
                        )}
                      </div>
                    )}

                    {/* Actions */}
                    <div className="mt-3 flex gap-2">
                      {(monthSummary.remainingUsd > 0 || globalBlock.totalDebtUsd > 0) && (
                        <a
                          href={waDebtUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex min-h-[44px] flex-1 items-center justify-center gap-1.5 rounded-xl bg-[var(--success-bg)] px-3 text-xs font-bold text-[var(--success)] transition-colors hover:brightness-95"
                        >
                          <MessageCircle className="h-4 w-4" />
                          Cobrar WhatsApp
                        </a>
                      )}
                      {monthSummary.remainingUsd > 0 && (
                        <button
                          type="button"
                          onClick={() =>
                            onOpenNewPayment({
                              studentId: student.id,
                              targetType: 'tuition',
                              billingMonth: selectedMonth,
                            })
                          }
                          className="inline-flex min-h-[44px] flex-1 items-center justify-center gap-1.5 rounded-xl bg-brand px-3 text-xs font-bold shadow-xs hover:opacity-95"
                        >
                          <Plus className="h-4 w-4" />
                          {monthSummary.paidUsd > 0 ? 'Abonar Restante' : 'Registrar Pago'}
                        </button>
                      )}
                      {monthSummary.remainingUsd === 0 && !globalBlock.isBlocked && (
                        <button
                          type="button"
                          onClick={() => onSelectStudent(student)}
                          className="inline-flex min-h-[44px] flex-1 items-center justify-center gap-1.5 rounded-xl border border-slate-200 dark:border-slate-700 px-3 text-xs font-semibold text-slate-700 dark:text-slate-200"
                        >
                          Ver Historial
                        </button>
                      )}
                    </div>
                  </article>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* TAB 2: BANDEJA POR VERIFICAR */}
      {subTab === 'verify' && (
        <div className="space-y-3">
          <div className="rounded-2xl border border-amber-200 dark:border-amber-900/70 bg-amber-50/80 dark:bg-amber-950/30 p-3.5 text-xs text-amber-900 dark:text-amber-200 flex items-start gap-2.5">
            <ShieldCheck className="h-5 w-5 text-amber-600 dark:text-amber-400 shrink-0 mt-0.5" />
            <p className="leading-relaxed">
              <strong>Bandeja Anti-Errores:</strong> Verifica el número de referencia y monto en tu banco antes de presionar{' '}
              <strong>&quot;Confirmar y Aceptar Pago&quot;</strong>. Ningún pago aquí altera el saldo de la alumna hasta ser confirmado.
            </p>
          </div>

          {pendingVerificationPayments.length === 0 ? (
            <div className="rounded-3xl border border-dashed border-slate-300 dark:border-slate-800 bg-white dark:bg-slate-900 p-8 text-center">
              <CheckCircle2 className="mx-auto h-10 w-10 text-emerald-500 mb-2" />
              <p className="text-sm font-bold text-slate-700 dark:text-slate-200">
                No hay pagos pendientes por verificar
              </p>
              <p className="mt-1 text-xs text-slate-500">
                Todos los comprobantes han sido procesados.
              </p>
            </div>
          ) : (
            <div className="space-y-3">
              {pendingVerificationPayments.map((p) => {
                const student = db.students.find((s) => s.id === p.studentId);
                const branch = db.branches.find((b) => b.id === p.branchId);
                const concept = getPaymentConcept(p);

                return (
                  <article
                    key={p.id}
                    className="rounded-3xl border border-amber-300 dark:border-amber-800 bg-white dark:bg-slate-900 p-4 shadow-xs"
                  >
                    <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
                      <div className="min-w-0 space-y-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="rounded-lg bg-amber-100 dark:bg-amber-950 px-2.5 py-0.5 text-[11px] font-bold text-amber-800 dark:text-amber-300">
                            Por Verificar
                          </span>
                          <span className="rounded-lg bg-slate-100 dark:bg-slate-800 px-2.5 py-0.5 text-[11px] font-semibold text-slate-700 dark:text-slate-300">
                            {PAYMENT_METHOD_LABELS[p.method]}
                          </span>
                          {branch && (
                            <span className="text-[11px] text-slate-500 dark:text-slate-400">
                              {branch.name}
                            </span>
                          )}
                        </div>
                        <h3 className="text-base font-bold text-slate-900 dark:text-white">
                          {student ? `${student.firstName} ${student.lastName}` : 'Alumna'}
                        </h3>
                        <p className="text-xs font-medium text-slate-600 dark:text-slate-300">
                          {concept} • Rep: {student?.guardianFirstName} {student?.guardianLastName}
                        </p>
                        <p className="text-xs text-slate-500 dark:text-slate-400">
                          Referencia: <strong className="text-slate-800 dark:text-slate-200">{p.reference || 'N/A'}</strong> • Fecha: {formatDateShort(p.paymentDate)}
                        </p>
                        {p.notes && (
                          <p className="text-xs italic text-slate-500 dark:text-slate-400">
                            &quot;{p.notes}&quot;
                          </p>
                        )}
                      </div>

                      <div className="sm:text-right shrink-0">
                        <p className="text-2xl font-extrabold text-slate-900 dark:text-white">
                          {formatUsd(p.amountUsd)}
                        </p>
                        {p.currency === 'LOCAL' && p.localAmount && (
                          <p className="text-xs font-semibold text-slate-500 dark:text-slate-400">
                            {db.settings.localCurrencySymbol} {p.localAmount.toLocaleString()} (Tasa {p.exchangeRate})
                          </p>
                        )}
                      </div>
                    </div>

                    <div className="mt-4 flex flex-wrap gap-2">
                      <button
                        type="button"
                        onClick={() => {
                          confirmPayment(p.id);
                          showToast('Pago confirmado y acreditado al historial.');
                        }}
                        className="flex-1 min-w-[200px] min-h-[46px] inline-flex items-center justify-center gap-2 rounded-xl bg-primary px-4 text-sm font-bold text-[var(--on-primary)] transition-colors hover:bg-[var(--primary-hover)]"
                      >
                        <CheckCircle2 className="h-4 w-4" />
                        Confirmar y Aceptar Pago
                      </button>
                      <button
                        type="button"
                        onClick={() => onEditPayment(p)}
                        className="min-h-[46px] inline-flex items-center justify-center gap-1.5 rounded-2xl border border-slate-200 dark:border-slate-700 px-3.5 text-xs font-bold text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800"
                      >
                        <Edit3 className="h-4 w-4" />
                        Editar
                      </button>
                      <button
                        type="button"
                        onClick={() => onRejectPayment(p)}
                        className="min-h-[46px] inline-flex items-center justify-center gap-1.5 rounded-2xl border border-red-200 dark:border-red-900/60 px-3.5 text-xs font-bold text-red-600 dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-950/30"
                      >
                        <XCircle className="h-4 w-4" />
                        Rechazar
                      </button>
                    </div>
                  </article>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* TAB 3: HISTORIAL GENERAL (CON EDICIÓN, REVERSIÓN Y AUDITORÍA) */}
      {subTab === 'history' && (
        <div className="space-y-3.5">
          <div className="flex flex-wrap gap-2">
            <select
              aria-label="Filtrar historial por estado"
              value={historyStatusFilter}
              onChange={(e) => setHistoryStatusFilter(e.target.value as 'all' | PaymentStatus)}
              className="min-h-[42px] rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 px-3 text-xs font-bold text-slate-800 dark:text-slate-100"
            >
              <option value="all">Todos los estados</option>
              <option value="confirmed">Confirmados</option>
              <option value="pending_verification">Por Verificar</option>
              <option value="reverted">Revertidos</option>
              <option value="rejected">Rechazados</option>
            </select>
            <select
              aria-label="Filtrar historial por tipo"
              value={historyTypeFilter}
              onChange={(e) => setHistoryTypeFilter(e.target.value as 'all' | PaymentTargetType)}
              className="min-h-[42px] rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 px-3 text-xs font-bold text-slate-800 dark:text-slate-100"
            >
              <option value="all">Todos los conceptos</option>
              <option value="tuition">Solo Mensualidades</option>
              <option value="costume">Solo Vestuarios</option>
            </select>
          </div>

          {historyRows.length === 0 ? (
            <div className="rounded-3xl border border-dashed border-slate-300 dark:border-slate-800 bg-white dark:bg-slate-900 p-8 text-center">
              <CreditCard className="mx-auto h-8 w-8 text-slate-400 mb-2" />
              <p className="text-sm font-bold text-slate-700 dark:text-slate-200">
                Sin movimientos registrados
              </p>
            </div>
          ) : (
            <div className="space-y-3">
              {historyRows.map((p) => {
                const student = db.students.find((s) => s.id === p.studentId);
                const concept = getPaymentConcept(p);
                const receiptWaUrl = student
                  ? buildWhatsAppUrl(
                      student.guardianCountryCode,
                      student.guardianPhone,
                      formatWhatsAppReminder(db.settings, student, p.amountUsd, concept, 'receipt')
                    )
                  : '#';

                return (
                  <article
                    key={p.id}
                    className={`rounded-3xl border bg-white dark:bg-slate-900 p-4 shadow-xs ${
                      p.status === 'reverted' || p.status === 'rejected'
                        ? 'border-slate-200 dark:border-slate-800 opacity-75'
                        : 'border-slate-200/90 dark:border-slate-800'
                    }`}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-1.5 mb-1">
                          <span
                            className={`rounded-full px-2.5 py-0.5 text-[11px] font-bold ${
                              p.status === 'confirmed'
                                ? 'bg-emerald-100 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300'
                                : p.status === 'pending_verification'
                                ? 'bg-amber-100 text-amber-800 dark:bg-amber-950/60 dark:text-amber-300'
                                : p.status === 'reverted'
                                ? 'bg-red-100 text-red-700 dark:bg-red-950/60 dark:text-red-300'
                                : 'bg-slate-200 text-slate-700 dark:bg-slate-800 dark:text-slate-400'
                            }`}
                          >
                            {PAYMENT_STATUS_LABELS[p.status]}
                          </span>
                          <span className="text-[11px] font-semibold text-slate-500 dark:text-slate-400">
                            {PAYMENT_METHOD_LABELS[p.method]} • {formatDateShort(p.paymentDate)}
                          </span>
                        </div>

                        <h3 className="text-sm sm:text-base font-bold text-slate-900 dark:text-white">
                          {student ? `${student.firstName} ${student.lastName}` : 'Alumna'}
                        </h3>
                        <p className="text-xs text-slate-600 dark:text-slate-300">
                          {concept} • Ref: <strong>{p.reference || 'N/A'}</strong>
                        </p>
                      </div>

                      <div className="text-right shrink-0">
                        <p
                          className={`text-lg font-extrabold ${
                            p.status === 'reverted' || p.status === 'rejected'
                              ? 'line-through text-slate-400'
                              : 'text-slate-900 dark:text-white'
                          }`}
                        >
                          {formatUsd(p.amountUsd)}
                        </p>
                        {p.currency === 'LOCAL' && p.localAmount && (
                          <p className="text-[11px] text-slate-500">
                            {db.settings.localCurrencySymbol} {p.localAmount.toLocaleString()}
                          </p>
                        )}
                      </div>
                    </div>

                    {p.revertReason && (
                      <p className="mt-2 rounded-xl bg-red-50 dark:bg-red-950/30 px-2.5 py-1.5 text-[11px] font-medium text-red-700 dark:text-red-300">
                        Motivo: {p.revertReason}
                      </p>
                    )}

                    <div className="mt-3 flex flex-wrap items-center gap-2">
                      {p.status === 'confirmed' && student && (
                        <a
                          href={receiptWaUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl bg-[var(--success-bg)] px-3 text-xs font-bold text-[var(--success)] hover:brightness-95"
                        >
                          <MessageCircle className="h-3.5 w-3.5" />
                          Enviar Recibo
                        </a>
                      )}

                      {p.status !== 'reverted' && p.status !== 'rejected' && (
                        <button
                          type="button"
                          onClick={() => onEditPayment(p)}
                          className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl border border-slate-200 dark:border-slate-700 px-3 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800"
                        >
                          <Edit3 className="h-3.5 w-3.5" />
                          Editar
                        </button>
                      )}

                      {p.status === 'confirmed' && (
                        <button
                          type="button"
                          onClick={() => onRevertPayment(p)}
                          className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl border border-red-200 dark:border-red-900/60 px-3 text-xs font-semibold text-red-600 dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-950/30"
                        >
                          <RotateCcw className="h-3.5 w-3.5" />
                          Revertir
                        </button>
                      )}

                      {(p.status === 'pending_verification' ||
                        p.status === 'rejected') && (
                        <button
                          type="button"
                          onClick={() => onDeletePayment(p)}
                          aria-label="Eliminar registro"
                          className="inline-flex min-h-[40px] items-center gap-1 rounded-xl border border-slate-200 dark:border-slate-700 px-2.5 text-xs font-semibold text-slate-500 hover:text-red-600"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      )}

                      {p.auditLog.length > 0 && (
                        <button
                          type="button"
                          onClick={() =>
                            setExpandedAuditId(expandedAuditId === p.id ? null : p.id)
                          }
                          className="ml-auto inline-flex min-h-[40px] items-center gap-1 text-xs font-semibold text-slate-500 hover:text-slate-800 dark:hover:text-slate-200"
                        >
                          <History className="h-3.5 w-3.5" />
                          Auditoría ({p.auditLog.length})
                        </button>
                      )}
                    </div>

                    {expandedAuditId === p.id && (
                      <div className="mt-2.5 space-y-1 border-t border-slate-100 dark:border-slate-800 pt-2.5">
                        {p.auditLog.map((a) => (
                          <p key={a.id} className="text-[11px] text-slate-500 dark:text-slate-400">
                            • <strong>{new Date(a.timestamp).toLocaleString('es-ES')}</strong>: {a.note}
                          </p>
                        ))}
                      </div>
                    )}
                  </article>
                );
              })}
            </div>
          )}
        </div>
      )}
    </div>
  );
};
