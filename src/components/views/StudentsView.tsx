import React, { useMemo, useState } from 'react';
import {
  AlertOctagon,
  Building2,
  Edit3,
  Eye,
  MessageCircle,
  Plus,
  Search,
  Trash2,
  UserPlus,
} from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { Avatar } from '../ui/Avatar';
import type { Student } from '../../types';
import {
  buildWhatsAppUrl,
  computeStudentGlobalBlockInfo,
  computeStudentMonthlySummary,
  formatMonthLabel,
  formatUsd,
  formatWhatsAppReminder,
  getCurrentMonthStr,
} from '../../utils/billing';

interface StudentsViewProps {
  onOpenNewStudent: () => void;
  onEditStudent: (student: Student) => void;
  onDeleteStudent: (student: Student) => void;
  onSelectStudent: (student: Student) => void;
  onRegisterPayment: (student: Student, billingMonth: string) => void;
}

type StudentFilterTab = 'all' | 'active' | 'blocked' | 'suspended' | 'inactive';

export const StudentsView: React.FC<StudentsViewProps> = ({
  onOpenNewStudent,
  onEditStudent,
  onDeleteStudent,
  onSelectStudent,
  onRegisterPayment,
}) => {
  const { db, selectedBranchId, selectedMonth } = useApp();
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<StudentFilterTab>('all');
  const [categoryFilter, setCategoryFilter] = useState<string>('all');

  const currentMonth = getCurrentMonthStr();

  const enrichedStudents = useMemo(() => {
    const query = search.trim().toLowerCase();
    return db.students
      .filter((s) => (selectedBranchId === 'all' ? true : s.branchId === selectedBranchId))
      .filter((s) => (categoryFilter === 'all' ? true : s.categoryId === categoryFilter))
      .map((student) => {
        const blockInfo = computeStudentGlobalBlockInfo(student, db.payments, currentMonth);
        const monthSummary = computeStudentMonthlySummary(
          student,
          selectedMonth,
          db.payments
        );
        return { student, blockInfo, monthSummary };
      })
      .filter(({ student, blockInfo }) => {
        if (statusFilter === 'active' && student.status !== 'active') return false;
        if (statusFilter === 'inactive' && student.status !== 'inactive') return false;
        if (statusFilter === 'suspended' && student.status !== 'suspended') return false;
        if (statusFilter === 'blocked' && !blockInfo.isBlocked) return false;

        if (!query) return true;
        const haystack = [
          student.firstName,
          student.lastName,
          student.guardianFirstName,
          student.guardianLastName,
          student.guardianPhone,
          student.studentPhone || '',
        ]
          .join(' ')
          .toLowerCase();
        return haystack.includes(query);
      })
      .sort((a, b) => {
        if (a.blockInfo.isBlocked !== b.blockInfo.isBlocked) {
          return a.blockInfo.isBlocked ? -1 : 1;
        }
        return `${a.student.firstName} ${a.student.lastName}`.localeCompare(
          `${b.student.firstName} ${b.student.lastName}`
        );
      });
  }, [
    db.students,
    db.payments,
    selectedBranchId,
    categoryFilter,
    statusFilter,
    search,
    currentMonth,
    selectedMonth,
  ]);

  const filterTabs: Array<{ id: StudentFilterTab; label: string }> = [
    { id: 'all', label: 'Todas' },
    { id: 'active', label: 'Activas' },
    { id: 'blocked', label: 'Bloqueadas (+15d)' },
    { id: 'suspended', label: 'Suspendidas' },
    { id: 'inactive', label: 'Retiradas' },
  ];

  return (
    <div className="space-y-4">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h2 className="text-xl sm:text-2xl font-extrabold text-slate-900 dark:text-white tracking-tight">
            Directorio de Alumnas
          </h2>
          <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400">
            {enrichedStudents.length} alumna{enrichedStudents.length === 1 ? '' : 's'} mostrada{enrichedStudents.length === 1 ? '' : 's'}
          </p>
        </div>
        <button
          type="button"
          onClick={onOpenNewStudent}
          className="inline-flex min-h-[46px] items-center justify-center gap-2 rounded-2xl bg-brand px-4 text-sm font-bold shadow-sm hover:opacity-95 transition-opacity"
        >
          <UserPlus className="h-4 w-4" />
          Nueva Alumna
        </button>
      </div>

      {/* Search & Category Select */}
      <div className="flex flex-col sm:flex-row gap-2.5">
        <div className="relative flex-1">
          <Search className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
          <input
            type="search"
            placeholder="Buscar alumna, representante o teléfono..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="min-h-[46px] w-full rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 pl-10 pr-4 text-sm text-slate-900 dark:text-slate-100 ring-brand shadow-xs"
          />
        </div>
        <select
          aria-label="Filtrar por categoría"
          value={categoryFilter}
          onChange={(e) => setCategoryFilter(e.target.value)}
          className="min-h-[46px] sm:w-52 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 px-3.5 text-sm font-semibold text-slate-800 dark:text-slate-100 ring-brand shadow-xs"
        >
          <option value="all">Todas las categorías</option>
          {db.categories.map((cat) => (
            <option key={cat.id} value={cat.id}>
              {cat.name} ({cat.ageRange})
            </option>
          ))}
        </select>
      </div>

      {/* Status Filter Pills */}
      <div className="flex items-center gap-2 overflow-x-auto no-scrollbar pb-1">
        {filterTabs.map((tab) => {
          const active = statusFilter === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => setStatusFilter(tab.id)}
              className={`min-h-[40px] shrink-0 rounded-xl px-3.5 text-xs font-bold transition-all ${
                active
                  ? 'bg-primary text-[var(--on-primary)] shadow-xs'
                  : 'border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800'
              }`}
            >
              {tab.label}
            </button>
          );
        })}
      </div>

      {/* Student Cards Grid */}
      {enrichedStudents.length === 0 ? (
        <div className="rounded-3xl border border-dashed border-slate-300 dark:border-slate-800 bg-white dark:bg-slate-900 p-8 text-center">
          <p className="text-sm font-bold text-slate-700 dark:text-slate-200">
            No se encontraron alumnas con este filtro
          </p>
          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
            Prueba cambiando la búsqueda, sede o agrega una nueva alumna.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3.5">
          {enrichedStudents.map(({ student, blockInfo, monthSummary }) => {
            const branch = db.branches.find((b) => b.id === student.branchId);
            const category = db.categories.find((c) => c.id === student.categoryId);
            const firstOverdue = blockInfo.overdueMonths[0];
            const waUrl =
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
                : buildWhatsAppUrl(student.guardianCountryCode, student.guardianPhone);

            return (
              <article
                key={student.id}
                className="flex flex-col justify-between rounded-3xl border border-slate-200/90 bg-white p-4 shadow-xs transition-colors dark:border-slate-800 dark:bg-slate-900"
              >
                <div>
                  {/* Top Row */}
                  <div className="flex items-start justify-between gap-2.5">
                    <button
                      type="button"
                      onClick={() => onSelectStudent(student)}
                      className="flex items-center gap-3 text-left min-w-0 group"
                    >
                      <Avatar
                        name={`${student.firstName} ${student.lastName}`}
                        className="h-11 w-11"
                      />
                      <div className="min-w-0">
                        <h3 className="text-base font-bold text-slate-900 dark:text-white truncate group-hover:underline">
                          {student.firstName} {student.lastName}
                        </h3>
                        <p className="text-xs text-slate-500 dark:text-slate-400 truncate">
                          Rep: {student.guardianFirstName} {student.guardianLastName}
                        </p>
                      </div>
                    </button>

                    <span
                      className={`shrink-0 rounded-full px-2.5 py-0.5 text-[11px] font-bold ${
                        student.status === 'active'
                          ? 'bg-emerald-100 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300'
                          : student.status === 'suspended'
                          ? 'bg-red-100 text-red-700 dark:bg-red-950/60 dark:text-red-300'
                          : 'bg-slate-200 text-slate-700 dark:bg-slate-800 dark:text-slate-300'
                      }`}
                    >
                      {student.status === 'active'
                        ? 'Activa'
                        : student.status === 'suspended'
                        ? 'Suspendida'
                        : 'Retirada'}
                    </span>
                  </div>

                  {/* Metadata Badges */}
                  <div className="mt-3 flex flex-wrap items-center gap-1.5 text-[11px] font-semibold">
                    {category && (
                      <span className="rounded-lg bg-[var(--rose-100)] px-2 py-0.5 text-brand">
                        {category.name}
                      </span>
                    )}
                    {branch && (
                      <span className="inline-flex items-center gap-1 rounded-lg bg-slate-100 dark:bg-slate-800 px-2 py-0.5 text-slate-700 dark:text-slate-300">
                        <Building2 className="h-3 w-3" />
                        {branch.name}
                      </span>
                    )}
                    <span className="rounded-lg bg-slate-100 dark:bg-slate-800 px-2 py-0.5 text-slate-700 dark:text-slate-300">
                      {formatUsd(student.monthlyFeeUsd)}/mes • Corte día {student.cutoffDay}
                    </span>
                  </div>

                  {/* Critical +15 Days Alert Box OR Current Month Pill */}
                  {blockInfo.isBlocked ? (
                    <div className="mt-3 rounded-xl bg-[var(--danger-bg)] px-3 py-2 text-[var(--danger)]">
                      <div className="flex items-center gap-2 text-xs font-semibold">
                        <AlertOctagon className="h-4 w-4 shrink-0" />
                        <span>Saldo pendiente fuera del plazo</span>
                      </div>
                      <p className="mt-0.5 text-xs">
                        {blockInfo.worstDaysOverdue} días de retraso · Debe {formatUsd(blockInfo.totalDebtUsd)}
                      </p>
                    </div>
                  ) : (
                    <div className="mt-3 flex items-center justify-between rounded-2xl bg-slate-50 dark:bg-slate-800/60 px-3 py-2 text-xs">
                      <span className="font-medium text-slate-600 dark:text-slate-300">
                        {formatMonthLabel(selectedMonth)}:
                      </span>
                      <span
                        className={`font-bold ${
                          monthSummary.status === 'paid'
                            ? 'text-emerald-600 dark:text-emerald-400'
                            : monthSummary.status === 'partial'
                            ? 'text-sky-600 dark:text-sky-400'
                            : 'text-slate-700 dark:text-slate-200'
                        }`}
                      >
                        {monthSummary.status === 'paid'
                          ? 'Solvente'
                          : monthSummary.status === 'partial'
                          ? `Abonado (Debe ${formatUsd(monthSummary.remainingUsd)})`
                          : `Pendiente (${formatUsd(monthSummary.remainingUsd)})`}
                      </span>
                    </div>
                  )}
                </div>

                {/* Action Footer (44px tap targets) */}
                <div className="mt-3.5 pt-3 border-t border-slate-100 dark:border-slate-800 flex items-center gap-1.5">
                  <a
                    href={waUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    title="Abrir WhatsApp del representante"
                    className="inline-flex min-h-[44px] flex-1 items-center justify-center gap-1.5 rounded-xl bg-[var(--success-bg)] px-2.5 text-xs font-bold text-[var(--success)] transition-colors hover:brightness-95"
                  >
                    <MessageCircle className="h-4 w-4 shrink-0" />
                    <span>{blockInfo.totalDebtUsd > 0 ? 'Cobrar' : 'WhatsApp'}</span>
                  </a>
                  <button
                    type="button"
                    onClick={() =>
                      onRegisterPayment(student, firstOverdue?.billingMonth || selectedMonth)
                    }
                    title="Registrar pago o abono"
                    className="inline-flex min-h-[44px] flex-1 items-center justify-center gap-1 rounded-xl bg-brand-soft px-2.5 text-xs font-bold"
                  >
                    <Plus className="h-4 w-4 shrink-0" />
                    <span>Pago</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => onSelectStudent(student)}
                    aria-label="Ver ficha completa"
                    title="Ver ficha completa"
                    className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800"
                  >
                    <Eye className="h-4 w-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() => onEditStudent(student)}
                    aria-label="Editar alumna"
                    title="Editar alumna"
                    className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800"
                  >
                    <Edit3 className="h-4 w-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() => onDeleteStudent(student)}
                    aria-label="Eliminar alumna"
                    title="Eliminar alumna"
                    className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border border-red-200 dark:border-red-900/60 text-red-600 dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-950/30"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
};
