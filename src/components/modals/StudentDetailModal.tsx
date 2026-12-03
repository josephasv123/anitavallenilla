import React, { useMemo, useState } from 'react';
import {
  AlertOctagon,
  Calendar,
  CheckCircle2,
  CreditCard,
  Edit3,
  History,
  MessageCircle,
  Plus,
  RotateCcw,
  ShieldAlert,
  Sparkles,
  Trash2,
} from 'lucide-react';
import { useApp } from '../../context/AppContext';
import type { Payment, Student } from '../../types';
import {
  buildWhatsAppUrl,
  computeCostumeStudentSummary,
  computeStudentGlobalBlockInfo,
  computeStudentMonthlySummary,
  formatDateShort,
  formatMonthLabel,
  formatShortMonthLabel,
  formatUsd,
  formatWhatsAppReminder,
  getCurrentMonthStr,
  listMonthsBetween,
  PAYMENT_METHOD_LABELS,
  PAYMENT_STATUS_LABELS,
  shiftMonthStr,
} from '../../utils/billing';
import { BottomSheetModal } from '../ui/BottomSheetModal';

interface StudentDetailModalProps {
  student: Student | null;
  onClose: () => void;
  onEditStudent: (student: Student) => void;
  onDeleteStudent: (student: Student) => void;
  onRegisterPayment: (opts: {
    studentId: string;
    targetType: 'tuition' | 'costume';
    billingMonth?: string;
    eventId?: string;
    costumeId?: string;
  }) => void;
  onEditPayment: (payment: Payment) => void;
  onRevertPayment: (payment: Payment) => void;
}

export const StudentDetailModal: React.FC<StudentDetailModalProps> = ({
  student,
  onClose,
  onEditStudent,
  onDeleteStudent,
  onRegisterPayment,
  onEditPayment,
  onRevertPayment,
}) => {
  const { db, confirmPayment, showToast } = useApp();
  const [expandedAuditId, setExpandedAuditId] = useState<string | null>(null);

  const currentMonth = getCurrentMonthStr();

  const branch = db.branches.find((b) => b.id === student?.branchId);
  const category = db.categories.find((c) => c.id === student?.categoryId);

  const blockInfo = useMemo(() => {
    if (!student) return null;
    return computeStudentGlobalBlockInfo(student, db.payments, currentMonth);
  }, [student, db.payments, currentMonth]);

  const monthSummaries = useMemo(() => {
    if (!student) return [];
    const earliest = student.startMonth || shiftMonthStr(currentMonth, -3);
    const months = listMonthsBetween(earliest, shiftMonthStr(currentMonth, 1)).reverse();
    return months.map((m) => computeStudentMonthlySummary(student, m, db.payments));
  }, [student, db.payments, currentMonth]);

  const assignedCostumes = useMemo(() => {
    if (!student) return [];
    return db.costumes
      .filter((c) => c.assignedStudentIds.includes(student.id))
      .map((c) => ({
        event: db.events.find((e) => e.id === c.eventId),
        summary: computeCostumeStudentSummary(student, c, db.payments),
      }));
  }, [student, db.costumes, db.events, db.payments]);

  const studentPayments = useMemo(() => {
    if (!student) return [];
    return db.payments
      .filter((p) => p.studentId === student.id)
      .sort((a, b) => b.paymentDate.localeCompare(a.paymentDate) || b.createdAt.localeCompare(a.createdAt));
  }, [student, db.payments]);

  if (!student || !blockInfo) return null;

  const guardianFullName = `${student.guardianFirstName} ${student.guardianLastName}`;
  const whatsappGuardianDirect = buildWhatsAppUrl(
    student.guardianCountryCode,
    student.guardianPhone
  );

  const firstOverdue = blockInfo.overdueMonths[0];
  const whatsappDebtUrl =
    blockInfo.totalDebtUsd > 0
      ? buildWhatsAppUrl(
          student.guardianCountryCode,
          student.guardianPhone,
          formatWhatsAppReminder(
            db.settings,
            student,
            firstOverdue ? firstOverdue.remainingUsd : blockInfo.totalDebtUsd,
            firstOverdue
              ? `Mensualidad ${formatMonthLabel(firstOverdue.billingMonth)}`
              : 'Mensualidades pendientes',
            'tuition'
          )
        )
      : whatsappGuardianDirect;

  return (
    <BottomSheetModal
      open={Boolean(student)}
      onClose={onClose}
      title={`${student.firstName} ${student.lastName}`}
      subtitle={`${branch?.name || 'Sin sede'} • ${category?.name || 'Sin categoría'} • Corte día ${student.cutoffDay}`}
      maxWidthClass="sm:max-w-2xl"
      footer={
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex gap-2">
            <button
              type="button"
              onClick={() => {
                onClose();
                onEditStudent(student);
              }}
              className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-3.5 text-sm font-semibold text-slate-700 dark:text-slate-200"
            >
              <Edit3 className="h-4 w-4" />
              Editar
            </button>
            <button
              type="button"
              onClick={() => {
                onClose();
                onDeleteStudent(student);
              }}
              className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl border border-red-200 dark:border-red-900/60 bg-red-50 dark:bg-red-950/30 px-3.5 text-sm font-semibold text-red-600 dark:text-red-400"
            >
              <Trash2 className="h-4 w-4" />
              Eliminar
            </button>
          </div>
          <button
            type="button"
            onClick={() => {
              onClose();
              onRegisterPayment({
                studentId: student.id,
                targetType: 'tuition',
                billingMonth: firstOverdue?.billingMonth || currentMonth,
              });
            }}
            className="inline-flex min-h-[44px] flex-1 sm:flex-none items-center justify-center gap-1.5 rounded-xl bg-brand px-4 text-sm font-semibold shadow-sm"
          >
            <Plus className="h-4 w-4" />
            Registrar Pago
          </button>
        </div>
      }
    >
      <div className="space-y-5">
        {/* Critical +15 days block banner */}
        {blockInfo.isBlocked && (
          <div className="rounded-2xl bg-[var(--danger-bg)] p-3.5 text-[var(--danger)]">
            <div className="flex items-start gap-3">
              <AlertOctagon className="h-6 w-6 shrink-0 mt-0.5" />
              <div className="flex-1 min-w-0">
                <p className="text-xs sm:text-sm font-bold">
                  Saldo pendiente fuera del plazo
                </p>
                <p className="mt-1 text-xs leading-relaxed">
                  No puede ingresar a clases hasta regularizar su saldo. Retraso máximo:{' '}
                  <strong>{blockInfo.worstDaysOverdue} días</strong> (Deuda acumulada:{' '}
                  <strong>{formatUsd(blockInfo.totalDebtUsd)}</strong>).
                </p>
                <a
                  href={whatsappDebtUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="mt-2.5 inline-flex min-h-[40px] items-center gap-1.5 rounded-xl bg-[var(--success-bg)] px-3.5 py-2 text-xs font-bold text-[var(--success)] transition-colors hover:brightness-95"
                >
                  <MessageCircle className="h-4 w-4" />
                  Enviar Recordatorio WhatsApp
                </a>
              </div>
            </div>
          </div>
        )}

        {/* Guardian & Student Contact Card */}
        <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-800/40 p-3.5 space-y-2.5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <p className="text-[11px] font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400">
                Representante
              </p>
              <p className="text-sm font-bold text-slate-900 dark:text-slate-100">
                {guardianFullName}
              </p>
              <p className="text-xs text-slate-600 dark:text-slate-300">
                {student.guardianCountryCode} {student.guardianPhone}
              </p>
            </div>
            <a
              href={whatsappDebtUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex min-h-[44px] items-center gap-2 rounded-xl bg-[var(--success-bg)] px-4 text-xs sm:text-sm font-bold text-[var(--success)] transition-colors hover:brightness-95"
            >
              <MessageCircle className="h-4 w-4" />
              {blockInfo.totalDebtUsd > 0 ? 'Cobrar por WhatsApp' : 'Chat WhatsApp'}
            </a>
          </div>
          {student.studentPhone && (
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Tel. Alumna: {student.studentCountryCode} {student.studentPhone}
            </p>
          )}
          <div className="flex flex-wrap items-center gap-2 pt-1 text-xs">
            <span className="rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 px-2.5 py-1 font-semibold">
              Mensualidad: {formatUsd(student.monthlyFeeUsd)}
            </span>
            <span className="rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 px-2.5 py-1 font-semibold">
              Inicio: {formatShortMonthLabel(student.startMonth)}
            </span>
            <span
              className={`rounded-lg px-2.5 py-1 font-bold ${
                student.status === 'active'
                  ? 'bg-emerald-100 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300'
                  : student.status === 'suspended'
                  ? 'bg-red-100 text-red-700 dark:bg-red-950/60 dark:text-red-300'
                  : 'bg-slate-200 text-slate-700 dark:bg-slate-700 dark:text-slate-200'
              }`}
            >
              {student.status === 'active'
                ? 'Activa'
                : student.status === 'suspended'
                ? 'Suspendida'
                : 'Inactiva'}
            </span>
          </div>
          {student.notes && (
            <p className="text-xs italic text-slate-500 dark:text-slate-400 pt-1">
              Nota: {student.notes}
            </p>
          )}
        </div>

        {/* Month-by-Month History */}
        <div>
          <h3 className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400 mb-2.5">
            <Calendar className="h-4 w-4 text-brand" />
            Historial Mes a Mes
          </h3>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            {monthSummaries.map((ms) => {
              const badge =
                ms.status === 'paid'
                  ? { label: 'Solvente', cls: 'bg-emerald-100 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300' }
                  : ms.status === 'partial'
                  ? { label: `Abonado (Debe ${formatUsd(ms.remainingUsd)})`, cls: 'bg-sky-100 text-sky-700 dark:bg-sky-950/60 dark:text-sky-300' }
                  : ms.status === 'overdue_blocked'
                  ? { label: `Mora +${ms.daysPastCutoff}d`, cls: 'bg-red-100 text-red-700 dark:bg-red-950/60 dark:text-red-300' }
                  : { label: 'Pendiente', cls: 'bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-300' };

              return (
                <div
                  key={ms.billingMonth}
                  className="rounded-2xl border border-slate-200 bg-white p-3 dark:border-slate-800 dark:bg-slate-900"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-sm font-bold text-slate-900 dark:text-slate-100">
                      {formatMonthLabel(ms.billingMonth)}
                    </span>
                    <span className={`rounded-full px-2 py-0.5 text-[11px] font-bold ${badge.cls}`}>
                      {badge.label}
                    </span>
                  </div>
                  <div className="mt-1.5 flex items-center justify-between text-xs text-slate-600 dark:text-slate-300">
                    <span>Pagado: {formatUsd(ms.paidUsd)} / {formatUsd(ms.feeUsd)}</span>
                    {ms.remainingUsd > 0 && (
                      <button
                        type="button"
                        onClick={() => {
                          onClose();
                          onRegisterPayment({
                            studentId: student.id,
                            targetType: 'tuition',
                            billingMonth: ms.billingMonth,
                          });
                        }}
                        className="font-bold text-brand hover:underline"
                      >
                        + Abonar
                      </button>
                    )}
                  </div>
                  {ms.pendingVerificationUsd > 0 && (
                    <p className="mt-1 text-[11px] font-semibold text-amber-600 dark:text-amber-400">
                      En verificación: {formatUsd(ms.pendingVerificationUsd)}
                    </p>
                  )}
                </div>
              );
            })}
          </div>
        </div>

        {/* Assigned Costumes */}
        {assignedCostumes.length > 0 && (
          <div>
            <h3 className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400 mb-2.5">
              <Sparkles className="h-4 w-4 text-brand" />
              Vestuarios Asignados
            </h3>
            <div className="space-y-2">
              {assignedCostumes.map(({ event, summary }) => (
                <div
                  key={summary.costume.id}
                  className="flex items-center justify-between gap-3 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-3"
                >
                  <div className="min-w-0">
                    <p className="text-sm font-bold text-slate-900 dark:text-slate-100 truncate">
                      {summary.costume.name}
                    </p>
                    <p className="text-xs text-slate-500 dark:text-slate-400 truncate">
                      {event?.name || 'Evento'} • Pagado {formatUsd(summary.paidUsd)} de{' '}
                      {formatUsd(summary.unitCostUsd)}
                    </p>
                  </div>
                  {summary.remainingUsd > 0 ? (
                    <button
                      type="button"
                      onClick={() => {
                        onClose();
                        onRegisterPayment({
                          studentId: student.id,
                          targetType: 'costume',
                          eventId: summary.costume.eventId,
                          costumeId: summary.costume.id,
                        });
                      }}
                      className="shrink-0 rounded-xl bg-brand-soft px-3 py-2 text-xs font-bold"
                    >
                      Debe {formatUsd(summary.remainingUsd)}
                    </button>
                  ) : (
                    <span className="shrink-0 rounded-full bg-emerald-100 dark:bg-emerald-950/60 px-2.5 py-1 text-xs font-bold text-emerald-700 dark:text-emerald-300">
                      Pagado
                    </span>
                  )}
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Student Payment History with Edit & Revert */}
        <div>
          <h3 className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400 mb-2.5">
            <CreditCard className="h-4 w-4 text-brand" />
            Historial de Pagos ({studentPayments.length})
          </h3>
          {studentPayments.length === 0 ? (
            <p className="rounded-2xl border border-dashed border-slate-300 dark:border-slate-700 p-4 text-center text-xs text-slate-500">
              No hay pagos registrados para esta alumna.
            </p>
          ) : (
            <div className="space-y-2.5">
              {studentPayments.map((p) => {
                const costume = p.costumeId
                  ? db.costumes.find((c) => c.id === p.costumeId)
                  : null;
                const concept =
                  p.targetType === 'tuition'
                    ? `Mensualidad ${p.billingMonth ? formatShortMonthLabel(p.billingMonth) : ''}`
                    : `Vestuario: ${costume?.name || 'Traje'}`;

                return (
                  <div
                    key={p.id}
                    className={`rounded-2xl border p-3 text-xs ${
                      p.status === 'reverted' || p.status === 'rejected'
                        ? 'border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-900/40 opacity-75'
                        : p.status === 'pending_verification'
                        ? 'border-amber-300 dark:border-amber-900/70 bg-amber-50/50 dark:bg-amber-950/20'
                        : 'border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900'
                    }`}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <p className="font-bold text-slate-900 dark:text-slate-100 text-sm">
                          {formatUsd(p.amountUsd)}{' '}
                          {p.currency === 'LOCAL' && p.localAmount ? (
                            <span className="text-xs font-normal text-slate-500">
                              ({db.settings.localCurrencySymbol} {p.localAmount.toLocaleString()})
                            </span>
                          ) : null}
                        </p>
                        <p className="text-slate-600 dark:text-slate-300 font-medium">
                          {concept}
                        </p>
                        <p className="mt-0.5 text-slate-500 dark:text-slate-400">
                          {PAYMENT_METHOD_LABELS[p.method]} • Ref: {p.reference || 'N/A'} •{' '}
                          {formatDateShort(p.paymentDate)}
                        </p>
                      </div>
                      <span
                        className={`shrink-0 rounded-full px-2.5 py-0.5 text-[11px] font-bold ${
                          p.status === 'confirmed'
                            ? 'bg-emerald-100 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300'
                            : p.status === 'pending_verification'
                            ? 'bg-amber-100 text-amber-800 dark:bg-amber-950/70 dark:text-amber-300'
                            : 'bg-slate-200 text-slate-600 dark:bg-slate-800 dark:text-slate-400'
                        }`}
                      >
                        {PAYMENT_STATUS_LABELS[p.status]}
                      </span>
                    </div>

                    {p.revertReason && (
                      <p className="mt-1.5 text-[11px] text-red-600 dark:text-red-400">
                        Motivo: {p.revertReason}
                      </p>
                    )}

                    <div className="mt-2.5 flex flex-wrap items-center gap-2">
                      {p.status === 'pending_verification' && (
                        <button
                          type="button"
                          onClick={() => {
                            confirmPayment(p.id);
                            showToast('Pago confirmado y aplicado al saldo.');
                          }}
                          className="inline-flex min-h-[36px] items-center gap-1 rounded-lg bg-[var(--success-bg)] px-3 py-1 font-bold text-[var(--success)] hover:brightness-95"
                        >
                          <CheckCircle2 className="h-3.5 w-3.5" />
                          Confirmar
                        </button>
                      )}
                      {p.status !== 'reverted' && p.status !== 'rejected' && (
                        <button
                          type="button"
                          onClick={() => {
                            onClose();
                            onEditPayment(p);
                          }}
                          className="inline-flex min-h-[36px] items-center gap-1 rounded-lg border border-slate-200 dark:border-slate-700 px-2.5 py-1 font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800"
                        >
                          <Edit3 className="h-3.5 w-3.5" />
                          Editar
                        </button>
                      )}
                      {p.status === 'confirmed' && (
                        <button
                          type="button"
                          onClick={() => {
                            onClose();
                            onRevertPayment(p);
                          }}
                          className="inline-flex min-h-[36px] items-center gap-1 rounded-lg border border-red-200 dark:border-red-900/60 px-2.5 py-1 font-semibold text-red-600 dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-950/30"
                        >
                          <RotateCcw className="h-3.5 w-3.5" />
                          Revertir
                        </button>
                      )}
                      {p.auditLog.length > 0 && (
                        <button
                          type="button"
                          onClick={() =>
                            setExpandedAuditId(expandedAuditId === p.id ? null : p.id)
                          }
                          className="ml-auto inline-flex min-h-[36px] items-center gap-1 text-[11px] font-semibold text-slate-500 hover:text-slate-800 dark:hover:text-slate-200"
                        >
                          <History className="h-3.5 w-3.5" />
                          Auditoría ({p.auditLog.length})
                        </button>
                      )}
                    </div>

                    {expandedAuditId === p.id && (
                      <div className="mt-2 space-y-1 border-t border-slate-200 dark:border-slate-800 pt-2">
                        {p.auditLog.map((a) => (
                          <div key={a.id} className="flex items-start gap-2 text-[11px] text-slate-500 dark:text-slate-400">
                            <ShieldAlert className="h-3.5 w-3.5 shrink-0 mt-0.5" />
                            <span>
                              <strong>{new Date(a.timestamp).toLocaleString('es-ES')}</strong>: {a.note}
                            </span>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </BottomSheetModal>
  );
};
