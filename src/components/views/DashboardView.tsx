import React, { useMemo } from 'react';
import {
  ArrowRight,
  Building2,
  CalendarDays,
  CheckCircle2,
  Clock3,
  CreditCard,
  DollarSign,
  MessageCircle,
  Plus,
  ShieldCheck,
  TrendingUp,
  UserPlus,
  Users,
  XCircle,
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
  getTodayStr,
  PAYMENT_METHOD_LABELS,
  shiftMonthStr,
} from '../../utils/billing';
import { Avatar } from '../ui/Avatar';
import { MonthPicker } from '../ui/MonthPicker';

interface DashboardViewProps {
  onOpenNewStudent: () => void;
  onOpenNewPayment: (opts?: {
    studentId?: string;
    targetType?: 'tuition' | 'costume';
    billingMonth?: string;
  }) => void;
  onNavigatePaymentsSubTab: (subTab: 'tuition' | 'verify' | 'history', filter?: 'blocked') => void;
  onSelectStudent: (student: Student) => void;
  onRejectPayment: (payment: Payment) => void;
}

export const DashboardView: React.FC<DashboardViewProps> = ({
  onOpenNewStudent,
  onOpenNewPayment,
  onNavigatePaymentsSubTab,
  onSelectStudent,
  onRejectPayment,
}) => {
  const {
    db,
    selectedBranchId,
    selectedMonth,
    setSelectedMonth,
    setActiveTab,
    confirmPayment,
    showToast,
  } = useApp();

  const currentMonth = getCurrentMonthStr();

  const branchStudents = useMemo(
    () =>
      selectedBranchId === 'all'
        ? db.students
        : db.students.filter((student) => student.branchId === selectedBranchId),
    [db.students, selectedBranchId]
  );

  const branchPayments = useMemo(
    () =>
      selectedBranchId === 'all'
        ? db.payments
        : db.payments.filter((payment) => payment.branchId === selectedBranchId),
    [db.payments, selectedBranchId]
  );

  const metrics = useMemo(() => {
    const confirmedTuitionMonth = branchPayments
      .filter(
        (payment) =>
          payment.status === 'confirmed' &&
          payment.targetType === 'tuition' &&
          payment.paymentDate.startsWith(selectedMonth)
      )
      .reduce((sum, payment) => sum + payment.amountUsd, 0);

    const confirmedCostumesMonth = branchPayments
      .filter(
        (payment) =>
          payment.status === 'confirmed' &&
          payment.targetType === 'costume' &&
          payment.paymentDate.startsWith(selectedMonth)
      )
      .reduce((sum, payment) => sum + payment.amountUsd, 0);

    const pendingPayments = branchPayments.filter(
      (payment) => payment.status === 'pending_verification'
    );
    const pendingVerificationUsd = pendingPayments.reduce(
      (sum, payment) => sum + payment.amountUsd,
      0
    );

    const activeStudents = branchStudents.filter((student) => student.status !== 'inactive');
    let tuitionReceivableUsd = 0;
    for (const student of activeStudents) {
      if (selectedMonth >= student.startMonth) {
        tuitionReceivableUsd += computeStudentMonthlySummary(
          student,
          selectedMonth,
          db.payments
        ).remainingUsd;
      }
    }

    const activeEventIds = new Set(
      db.events.filter((event) => !event.archived).map((event) => event.id)
    );
    let costumeReceivableUsd = 0;
    for (const costume of db.costumes) {
      if (!activeEventIds.has(costume.eventId)) continue;
      for (const studentId of costume.assignedStudentIds) {
        const student = branchStudents.find((item) => item.id === studentId);
        if (!student || student.status === 'inactive') continue;
        costumeReceivableUsd += computeCostumeStudentSummary(
          student,
          costume,
          db.payments
        ).remainingUsd;
      }
    }

    const blockedList = activeStudents
      .map((student) => ({
        student,
        blockInfo: computeStudentGlobalBlockInfo(student, db.payments, currentMonth),
      }))
      .filter((item) => item.blockInfo.isBlocked)
      .sort((a, b) => b.blockInfo.worstDaysOverdue - a.blockInfo.worstDaysOverdue);

    return {
      confirmedTotalUsd: Math.round((confirmedTuitionMonth + confirmedCostumesMonth) * 100) / 100,
      confirmedTuitionMonth: Math.round(confirmedTuitionMonth * 100) / 100,
      confirmedCostumesMonth: Math.round(confirmedCostumesMonth * 100) / 100,
      pendingPayments,
      pendingVerificationUsd: Math.round(pendingVerificationUsd * 100) / 100,
      totalReceivableUsd: Math.round((tuitionReceivableUsd + costumeReceivableUsd) * 100) / 100,
      tuitionReceivableUsd: Math.round(tuitionReceivableUsd * 100) / 100,
      costumeReceivableUsd: Math.round(costumeReceivableUsd * 100) / 100,
      blockedList,
    };
  }, [
    branchPayments,
    branchStudents,
    currentMonth,
    db.costumes,
    db.events,
    db.payments,
    selectedMonth,
  ]);

  const activeMonthStudents = branchStudents.filter(
    (student) => student.status === 'active' && selectedMonth >= student.startMonth
  );
  const studentsUpToDate = activeMonthStudents.filter(
    (student) =>
      computeStudentMonthlySummary(student, selectedMonth, db.payments).remainingUsd <= 0
  ).length;
  const generatedEstimate = metrics.confirmedTotalUsd + metrics.totalReceivableUsd;
  const collectionPercent =
    generatedEstimate > 0
      ? Math.min(100, Math.round((metrics.confirmedTotalUsd / generatedEstimate) * 100))
      : 0;

  const incomeHistory = useMemo(
    () =>
      Array.from({ length: 6 }, (_, index) => {
        const month = shiftMonthStr(selectedMonth, index - 5);
        const total = branchPayments
          .filter(
            (payment) =>
              payment.status === 'confirmed' && payment.paymentDate.startsWith(month)
          )
          .reduce((sum, payment) => sum + payment.amountUsd, 0);
        return { month, label: formatShortMonthLabel(month), total };
      }),
    [branchPayments, selectedMonth]
  );
  const largestIncome = Math.max(1, ...incomeHistory.map((item) => item.total));

  const branchComparison = db.branches.map((branch) => ({
    branch,
    total: db.payments
      .filter(
        (payment) =>
          payment.branchId === branch.id &&
          payment.status === 'confirmed' &&
          payment.paymentDate.startsWith(selectedMonth)
      )
      .reduce((sum, payment) => sum + payment.amountUsd, 0),
  }));
  const largestBranchIncome = Math.max(1, ...branchComparison.map((item) => item.total));

  const today = getTodayStr();
  const nextEvent = db.events
    .filter(
      (event) =>
        !event.archived &&
        event.date >= today &&
        (selectedBranchId === 'all' || event.branchId === selectedBranchId)
    )
    .sort((a, b) => a.date.localeCompare(b.date))[0];
  const nextEventCostumes = nextEvent
    ? db.costumes.filter((costume) => costume.eventId === nextEvent.id)
    : [];
  const assignedStudentsCount = new Set(
    nextEventCostumes.flatMap((costume) => costume.assignedStudentIds)
  ).size;

  const activeBranchName =
    selectedBranchId === 'all'
      ? 'Todas las sedes'
      : db.branches.find((branch) => branch.id === selectedBranchId)?.name || 'Sede';

  return (
    <div className="space-y-6 sm:space-y-8">
      <header className="flex flex-col gap-4 xl:flex-row xl:items-end xl:justify-between">
        <div>
          <p className="text-sm font-medium text-[var(--text-muted)]">{activeBranchName}</p>
          <h1 className="mt-1 font-display text-3xl font-semibold tracking-tight text-[var(--text)] sm:text-4xl">
            Buenos días <span aria-hidden="true">👋</span>
          </h1>
          <p className="mt-1 text-sm text-[var(--text-muted)]">
            Este es el resumen de {formatMonthLabel(selectedMonth)}.
          </p>
        </div>
        <MonthPicker month={selectedMonth} onChange={setSelectedMonth} />
      </header>

      <div className="flex flex-wrap gap-2.5">
        <button
          type="button"
          onClick={() => onOpenNewPayment({ targetType: 'tuition', billingMonth: selectedMonth })}
          className="inline-flex min-h-11 items-center justify-center gap-2 rounded-xl bg-primary px-4 text-sm font-bold text-[var(--on-primary)] shadow-sm transition duration-150 hover:bg-[var(--primary-hover)] active:scale-[0.98]"
        >
          <Plus className="h-4 w-4" />
          Registrar pago
        </button>
        <button
          type="button"
          onClick={onOpenNewStudent}
          className="inline-flex min-h-11 items-center justify-center gap-2 rounded-xl border border-[var(--border)] bg-[var(--surface)] px-4 text-sm font-semibold text-[var(--text)] transition duration-150 hover:-translate-y-0.5 hover:bg-[var(--surface-2)]"
        >
          <UserPlus className="h-4 w-4 text-brand" />
          Nueva alumna
        </button>
        <button
          type="button"
          onClick={() => onNavigatePaymentsSubTab('verify')}
          className="inline-flex min-h-11 items-center justify-center gap-2 rounded-xl border border-[var(--border)] bg-[var(--surface)] px-4 text-sm font-semibold text-[var(--text)] transition duration-150 hover:-translate-y-0.5 hover:bg-[var(--surface-2)]"
        >
          <ShieldCheck className="h-4 w-4 text-brand" />
          Verificar pagos
          <span className="rounded-full bg-[var(--warning-bg)] px-2 py-0.5 text-xs font-bold text-[var(--warning)]">
            {metrics.pendingPayments.length}
          </span>
        </button>
      </div>

      <section className="relative overflow-hidden rounded-[24px] bg-brand-gradient p-5 text-white shadow-[var(--shadow)] sm:p-7 lg:p-8">
        <div className="pointer-events-none absolute -right-16 -top-20 h-56 w-56 rounded-full border border-white/10" />
        <div className="pointer-events-none absolute -right-5 -top-10 h-40 w-40 rounded-full border border-white/10" />
        <div className="relative grid gap-6 lg:grid-cols-[minmax(0,1.3fr)_minmax(260px,.7fr)] lg:items-end">
          <div>
            <p className="text-sm font-medium text-white/75">Recaudado en {formatMonthLabel(selectedMonth)}</p>
            <p className="mt-1 font-display text-4xl font-semibold tracking-tight tabular-nums sm:text-5xl">
              {formatUsd(metrics.confirmedTotalUsd)}
            </p>
            <div className="mt-5 max-w-2xl">
              <div className="mb-2 flex flex-wrap items-center justify-between gap-2 text-xs text-white/80">
                <span>Avance sobre lo recaudado y pendiente</span>
                <span className="font-semibold tabular-nums">{collectionPercent}%</span>
              </div>
              <div
                role="progressbar"
                aria-label="Avance de recaudación"
                aria-valuemin={0}
                aria-valuemax={100}
                aria-valuenow={collectionPercent}
                className="h-2 overflow-hidden rounded-full bg-white/20"
              >
                <div
                  className="h-full rounded-full bg-white transition-[width] duration-700 ease-out"
                  style={{ width: `${collectionPercent}%` }}
                />
              </div>
              <p className="mt-2 text-xs text-white/75 tabular-nums">
                {formatUsd(metrics.confirmedTotalUsd)} de {formatUsd(generatedEstimate)} estimados
              </p>
            </div>
          </div>
          <div className="grid grid-cols-3 gap-3 border-t border-white/15 pt-4 lg:border-l lg:border-t-0 lg:pl-6 lg:pt-0">
            <div>
              <p className="text-[11px] leading-tight text-white/70">Por verificar</p>
              <p className="mt-1 text-base font-bold tabular-nums sm:text-lg">
                {formatUsd(metrics.pendingVerificationUsd)}
              </p>
            </div>
            <div>
              <p className="text-[11px] leading-tight text-white/70">Por cobrar</p>
              <p className="mt-1 text-base font-bold tabular-nums sm:text-lg">
                {formatUsd(metrics.totalReceivableUsd)}
              </p>
            </div>
            <div>
              <p className="text-[11px] leading-tight text-white/70">Al día</p>
              <p className="mt-1 text-base font-bold tabular-nums sm:text-lg">
                {studentsUpToDate}/{activeMonthStudents.length}
              </p>
            </div>
          </div>
        </div>
      </section>

      <section aria-label="Indicadores del mes" className="grid grid-cols-2 gap-3 xl:grid-cols-4">
        <button
          type="button"
          onClick={() => onNavigatePaymentsSubTab('history')}
          className="surface-card group p-4 text-left transition duration-150 hover:-translate-y-0.5 sm:p-5"
        >
          <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-[var(--rose-100)] text-brand">
            <TrendingUp className="h-4 w-4" />
          </span>
          <p className="mt-3 text-xs font-medium text-[var(--text-muted)]">Recaudado</p>
          <p className="mt-1 font-display text-2xl font-semibold tabular-nums text-[var(--text)]">
            {formatUsd(metrics.confirmedTotalUsd)}
          </p>
          <p className="mt-1 truncate text-xs text-[var(--text-faint)]">
            Mensualidad {formatUsd(metrics.confirmedTuitionMonth)} · Vestuario {formatUsd(metrics.confirmedCostumesMonth)}
          </p>
        </button>

        <button
          type="button"
          onClick={() => onNavigatePaymentsSubTab('verify')}
          className="surface-card group p-4 text-left transition duration-150 hover:-translate-y-0.5 sm:p-5"
        >
          <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-[var(--warning-bg)] text-[var(--warning)]">
            <Clock3 className="h-4 w-4" />
          </span>
          <p className="mt-3 text-xs font-medium text-[var(--text-muted)]">Por verificar</p>
          <p className="mt-1 font-display text-2xl font-semibold tabular-nums text-[var(--text)]">
            {formatUsd(metrics.pendingVerificationUsd)}
          </p>
          <p className="mt-1 text-xs text-[var(--text-faint)]">
            {metrics.pendingPayments.length} pagos en revisión
          </p>
        </button>

        <button
          type="button"
          onClick={() => onNavigatePaymentsSubTab('tuition')}
          className="surface-card group p-4 text-left transition duration-150 hover:-translate-y-0.5 sm:p-5"
        >
          <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-[var(--rose-100)] text-brand">
            <DollarSign className="h-4 w-4" />
          </span>
          <p className="mt-3 text-xs font-medium text-[var(--text-muted)]">Por cobrar</p>
          <p className="mt-1 font-display text-2xl font-semibold tabular-nums text-[var(--text)]">
            {formatUsd(metrics.totalReceivableUsd)}
          </p>
          <p className="mt-1 truncate text-xs text-[var(--text-faint)]">
            Mensualidad {formatUsd(metrics.tuitionReceivableUsd)} · Vestuario {formatUsd(metrics.costumeReceivableUsd)}
          </p>
        </button>

        <button
          type="button"
          onClick={() => onNavigatePaymentsSubTab('tuition', 'blocked')}
          className="surface-card group p-4 text-left transition duration-150 hover:-translate-y-0.5 sm:p-5"
        >
          <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-[var(--danger-bg)] text-[var(--danger)]">
            <Users className="h-4 w-4" />
          </span>
          <p className="mt-3 text-xs font-medium text-[var(--text-muted)]">Requieren atención</p>
          <p className="mt-1 font-display text-2xl font-semibold tabular-nums text-[var(--text)]">
            {metrics.blockedList.length}
          </p>
          <p className="mt-1 text-xs text-[var(--text-faint)]">Alumnas con saldo vencido</p>
        </button>
      </section>

      <div className="grid grid-cols-1 gap-4 xl:grid-cols-2">
        <section className="surface-card min-w-0 p-4 sm:p-5">
          <div className="mb-4 flex items-center justify-between gap-3">
            <div>
              <h2 className="font-display text-xl font-semibold text-[var(--text)]">Pagos por verificar</h2>
              <p className="mt-0.5 text-xs text-[var(--text-muted)]">Revisa el comprobante antes de confirmar.</p>
            </div>
            <button
              type="button"
              onClick={() => onNavigatePaymentsSubTab('verify')}
              className="inline-flex min-h-10 shrink-0 items-center gap-1 rounded-lg px-2 text-xs font-bold text-brand hover:bg-[var(--rose-50)]"
            >
              Ver todos <ArrowRight className="h-3.5 w-3.5" />
            </button>
          </div>

          {metrics.pendingPayments.length === 0 ? (
            <div className="rounded-2xl bg-[var(--surface-2)] px-4 py-8 text-center">
              <CheckCircle2 className="mx-auto h-8 w-8 text-[var(--success)]" />
              <p className="mt-2 text-sm font-semibold text-[var(--text)]">Todo al día</p>
              <p className="mt-1 text-xs text-[var(--text-muted)]">No hay pagos pendientes de revisión.</p>
            </div>
          ) : (
            <div className="divide-y divide-[var(--border)]">
              {metrics.pendingPayments.slice(0, 4).map((payment) => {
                const student = db.students.find((item) => item.id === payment.studentId);
                const costume = payment.costumeId
                  ? db.costumes.find((item) => item.id === payment.costumeId)
                  : null;
                const concept =
                  payment.targetType === 'tuition'
                    ? `Mensualidad ${payment.billingMonth ? formatShortMonthLabel(payment.billingMonth) : ''}`
                    : `Vestuario: ${costume?.name || 'Traje'}`;
                const studentName = student
                  ? `${student.firstName} ${student.lastName}`
                  : 'Alumna';

                return (
                  <article key={payment.id} className="py-3 first:pt-0 last:pb-0">
                    <div className="flex items-start gap-3">
                      <Avatar name={studentName} className="h-9 w-9" />
                      <div className="min-w-0 flex-1">
                        <div className="flex items-start justify-between gap-2">
                          <div className="min-w-0">
                            <p className="truncate text-sm font-semibold text-[var(--text)]">{studentName}</p>
                            <p className="mt-0.5 truncate text-xs text-[var(--text-muted)]">
                              {concept} · {PAYMENT_METHOD_LABELS[payment.method]}
                            </p>
                            <p className="mt-0.5 truncate text-[11px] text-[var(--text-faint)]">
                              Ref. {payment.reference || 'Sin referencia'} · {formatDateShort(payment.paymentDate)}
                            </p>
                          </div>
                          <div className="shrink-0 text-right">
                            <p className="text-sm font-bold tabular-nums text-[var(--text)]">{formatUsd(payment.amountUsd)}</p>
                            {payment.currency === 'LOCAL' && payment.localAmount && (
                              <p className="text-[11px] text-[var(--text-muted)]">
                                {db.settings.localCurrencySymbol} {payment.localAmount.toLocaleString()}
                              </p>
                            )}
                          </div>
                        </div>
                        <div className="mt-2 flex gap-2">
                          <button
                            type="button"
                            onClick={() => {
                              confirmPayment(payment.id);
                              showToast('Pago confirmado y acreditado al saldo.');
                            }}
                            className="inline-flex min-h-9 items-center gap-1.5 rounded-lg bg-[var(--success-bg)] px-3 text-xs font-bold text-[var(--success)] transition hover:brightness-95"
                          >
                            <CheckCircle2 className="h-3.5 w-3.5" />
                            Confirmar
                          </button>
                          <button
                            type="button"
                            onClick={() => onRejectPayment(payment)}
                            className="inline-flex min-h-9 items-center gap-1.5 rounded-lg px-3 text-xs font-semibold text-[var(--danger)] transition hover:bg-[var(--danger-bg)]"
                          >
                            <XCircle className="h-3.5 w-3.5" />
                            Rechazar
                          </button>
                        </div>
                      </div>
                    </div>
                  </article>
                );
              })}
            </div>
          )}
        </section>

        <section className="surface-card min-w-0 p-4 sm:p-5">
          <div className="mb-4 flex items-center justify-between gap-3">
            <div>
              <h2 className="font-display text-xl font-semibold text-[var(--text)]">Requieren atención</h2>
              <p className="mt-0.5 text-xs text-[var(--text-muted)]">Acompaña a las familias con pagos atrasados.</p>
            </div>
            <button
              type="button"
              onClick={() => onNavigatePaymentsSubTab('tuition', 'blocked')}
              className="inline-flex min-h-10 shrink-0 items-center gap-1 rounded-lg px-2 text-xs font-bold text-brand hover:bg-[var(--rose-50)]"
            >
              Ver lista <ArrowRight className="h-3.5 w-3.5" />
            </button>
          </div>

          {metrics.blockedList.length === 0 ? (
            <div className="rounded-2xl bg-[var(--surface-2)] px-4 py-8 text-center">
              <CheckCircle2 className="mx-auto h-8 w-8 text-[var(--success)]" />
              <p className="mt-2 text-sm font-semibold text-[var(--text)]">Sin casos pendientes</p>
              <p className="mt-1 text-xs text-[var(--text-muted)]">Las familias están dentro de su plazo de pago.</p>
            </div>
          ) : (
            <div className="divide-y divide-[var(--border)]">
              {metrics.blockedList.slice(0, 4).map(({ student, blockInfo }) => {
                const oldest = blockInfo.overdueMonths[0];
                const whatsappUrl = buildWhatsAppUrl(
                  student.guardianCountryCode,
                  student.guardianPhone,
                  formatWhatsAppReminder(
                    db.settings,
                    student,
                    oldest ? oldest.remainingUsd : blockInfo.totalDebtUsd,
                    oldest
                      ? `Mensualidad ${formatMonthLabel(oldest.billingMonth)}`
                      : 'Mensualidades vencidas',
                    'tuition'
                  )
                );
                const studentName = `${student.firstName} ${student.lastName}`;

                return (
                  <article key={student.id} className="py-3 first:pt-0 last:pb-0">
                    <div className="flex items-start gap-3">
                      <Avatar name={studentName} className="h-9 w-9" />
                      <div className="min-w-0 flex-1">
                        <div className="flex items-start justify-between gap-2">
                          <button
                            type="button"
                            onClick={() => onSelectStudent(student)}
                            className="min-w-0 text-left"
                          >
                            <span className="block truncate text-sm font-semibold text-[var(--text)]">
                              {studentName}
                            </span>
                            <span className="mt-0.5 block truncate text-xs text-[var(--text-muted)]">
                              {student.guardianFirstName} {student.guardianLastName}
                            </span>
                          </button>
                          <span className="soft-chip shrink-0 bg-[var(--danger-bg)] px-2.5 py-1 text-[11px] font-bold text-[var(--danger)]">
                            {blockInfo.worstDaysOverdue} días
                          </span>
                        </div>
                        <div className="mt-2 flex flex-wrap items-center justify-between gap-2">
                          <p className="text-xs text-[var(--text-muted)]">
                            Saldo <strong className="font-bold tabular-nums text-[var(--text)]">{formatUsd(blockInfo.totalDebtUsd)}</strong>
                          </p>
                          <div className="flex gap-1.5">
                            <a
                              href={whatsappUrl}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="inline-flex min-h-9 items-center gap-1 rounded-lg bg-[var(--success-bg)] px-2.5 text-[11px] font-semibold text-[var(--success)] hover:brightness-95"
                            >
                              <MessageCircle className="h-3.5 w-3.5" />
                              WhatsApp
                            </a>
                            <button
                              type="button"
                              onClick={() =>
                                onOpenNewPayment({
                                  studentId: student.id,
                                  targetType: 'tuition',
                                  billingMonth: oldest?.billingMonth || selectedMonth,
                                })
                              }
                              className="inline-flex min-h-9 items-center gap-1 rounded-lg border border-[var(--border)] px-2.5 text-[11px] font-semibold text-[var(--text)] hover:bg-[var(--surface-2)]"
                            >
                              <Plus className="h-3.5 w-3.5 text-brand" />
                              Pagar
                            </button>
                          </div>
                        </div>
                      </div>
                    </div>
                  </article>
                );
              })}
            </div>
          )}
        </section>
      </div>

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
        <section className="surface-card p-4 sm:p-5 lg:col-span-2">
          <div className="mb-5 flex items-center justify-between">
            <div>
              <h2 className="font-display text-xl font-semibold text-[var(--text)]">Ingresos recientes</h2>
              <p className="mt-0.5 text-xs text-[var(--text-muted)]">Pagos confirmados en los últimos seis meses.</p>
            </div>
            <TrendingUp className="h-5 w-5 text-brand" />
          </div>
          <div
            aria-label="Gráfica de ingresos por mes"
            className="flex h-40 items-end justify-around gap-3 border-b border-[var(--border)] px-1 sm:px-4"
          >
            {incomeHistory.map((item) => {
              const height = item.total > 0 ? Math.max(10, (item.total / largestIncome) * 122) : 4;
              const current = item.month === selectedMonth;
              return (
                <div key={item.month} className="flex h-full min-w-0 flex-1 flex-col items-center justify-end gap-2">
                  <span className="text-[10px] font-medium tabular-nums text-[var(--text-muted)]">
                    {item.total > 0 ? formatUsd(item.total) : ''}
                  </span>
                  <div
                    className={`w-full max-w-10 rounded-t-xl transition-all duration-500 ${
                      current ? 'bg-brand' : 'bg-[var(--rose-300)]'
                    }`}
                    style={{ height: `${height}px` }}
                    title={`${item.label}: ${formatUsd(item.total)}`}
                  />
                  <span className={`pb-2 text-[10px] ${current ? 'font-bold text-brand' : 'text-[var(--text-muted)]'}`}>
                    {item.label}
                  </span>
                </div>
              );
            })}
          </div>
        </section>

        <section className="surface-card p-4 sm:p-5">
          <div className="mb-5 flex items-center justify-between gap-2">
            <div>
              <h2 className="font-display text-xl font-semibold text-[var(--text)]">Por sede</h2>
              <p className="mt-0.5 text-xs text-[var(--text-muted)]">{formatMonthLabel(selectedMonth)}</p>
            </div>
            <Building2Icon />
          </div>
          <div className="space-y-4">
            {branchComparison.map(({ branch, total }) => (
              <div key={branch.id}>
                <div className="mb-1.5 flex items-center justify-between gap-2 text-xs">
                  <span className="truncate font-medium text-[var(--text)]">{branch.name}</span>
                  <span className="shrink-0 font-semibold tabular-nums text-[var(--text-muted)]">{formatUsd(total)}</span>
                </div>
                <div className="h-2 overflow-hidden rounded-full bg-[var(--rose-100)]">
                  <div
                    className="h-full rounded-full bg-[var(--rose-500)]"
                    style={{ width: `${total > 0 ? Math.max(4, (total / largestBranchIncome) * 100) : 0}%` }}
                  />
                </div>
              </div>
            ))}
            {branchComparison.length === 0 && (
              <p className="text-sm text-[var(--text-muted)]">Agrega una sede para ver el comparativo.</p>
            )}
          </div>
        </section>
      </div>

      <section className="surface-card flex flex-col gap-4 p-4 sm:flex-row sm:items-center sm:justify-between sm:p-5">
        <div className="flex min-w-0 items-center gap-3">
          <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-[var(--rose-100)] text-brand">
            {nextEvent ? <CalendarDays className="h-5 w-5" /> : <CreditCard className="h-5 w-5" />}
          </span>
          <div className="min-w-0">
            <p className="text-xs font-medium text-[var(--text-muted)]">Vestuarios y eventos</p>
            {nextEvent ? (
              <>
                <h2 className="truncate text-base font-semibold text-[var(--text)]">{nextEvent.name}</h2>
                <p className="text-xs text-[var(--text-muted)]">
                  {formatDateShort(nextEvent.date)} · {nextEventCostumes.length} vestuarios · {assignedStudentsCount} alumnas asignadas
                </p>
              </>
            ) : (
              <>
                <h2 className="text-base font-semibold text-[var(--text)]">Prepara la próxima presentación</h2>
                <p className="text-xs text-[var(--text-muted)]">No hay eventos próximos registrados.</p>
              </>
            )}
          </div>
        </div>
        <button
          type="button"
          onClick={() => setActiveTab('events')}
          className="inline-flex min-h-11 shrink-0 items-center justify-center gap-2 rounded-xl border border-[var(--border)] px-4 text-sm font-semibold text-[var(--text)] transition hover:bg-[var(--surface-2)]"
        >
          Administrar vestuarios
          <ArrowRight className="h-4 w-4 text-brand" />
        </button>
      </section>
    </div>
  );
};

const Building2Icon: React.FC = () => (
  <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-[var(--rose-100)] text-brand">
    <Building2 className="h-4 w-4" />
  </span>
);
