import React, { useEffect, useState } from 'react';
import { MessageCircle } from 'lucide-react';
import { useApp } from '../../context/AppContext';
import type { Student, StudentStatus } from '../../types';
import { buildWhatsAppUrl, COUNTRY_CODES, getCurrentMonthStr } from '../../utils/billing';
import { BottomSheetModal } from '../ui/BottomSheetModal';

interface StudentFormModalProps {
  open: boolean;
  onClose: () => void;
  editingStudent?: Student | null;
  onOpenCategories?: () => void;
}

export const StudentFormModal: React.FC<StudentFormModalProps> = ({
  open,
  onClose,
  editingStudent = null,
  onOpenCategories,
}) => {
  const { db, addStudent, updateStudent, selectedBranchId, showToast } = useApp();

  const [firstName, setFirstName] = useState('');
  const [lastName, setLastName] = useState('');
  const [guardianFirstName, setGuardianFirstName] = useState('');
  const [guardianLastName, setGuardianLastName] = useState('');
  const [guardianCountryCode, setGuardianCountryCode] = useState('+58');
  const [guardianPhone, setGuardianPhone] = useState('');
  const [studentCountryCode, setStudentCountryCode] = useState('+58');
  const [studentPhone, setStudentPhone] = useState('');
  const [branchId, setBranchId] = useState('');
  const [categoryId, setCategoryId] = useState('');
  const [cutoffDay, setCutoffDay] = useState('5');
  const [monthlyFeeUsd, setMonthlyFeeUsd] = useState('40');
  const [startMonth, setStartMonth] = useState(getCurrentMonthStr());
  const [status, setStatus] = useState<StudentStatus>('active');
  const [notes, setNotes] = useState('');
  const [error, setError] = useState('');

  useEffect(() => {
    if (!open) return;
    setError('');
    if (editingStudent) {
      setFirstName(editingStudent.firstName);
      setLastName(editingStudent.lastName);
      setGuardianFirstName(editingStudent.guardianFirstName);
      setGuardianLastName(editingStudent.guardianLastName);
      setGuardianCountryCode(editingStudent.guardianCountryCode || '+58');
      setGuardianPhone(editingStudent.guardianPhone);
      setStudentCountryCode(editingStudent.studentCountryCode || '+58');
      setStudentPhone(editingStudent.studentPhone || '');
      setBranchId(editingStudent.branchId);
      setCategoryId(editingStudent.categoryId);
      setCutoffDay(String(editingStudent.cutoffDay));
      setMonthlyFeeUsd(String(editingStudent.monthlyFeeUsd));
      setStartMonth(editingStudent.startMonth || getCurrentMonthStr());
      setStatus(editingStudent.status);
      setNotes(editingStudent.notes || '');
      return;
    }

    const defaultBranch =
      selectedBranchId !== 'all'
        ? selectedBranchId
        : db.branches[0]?.id || '';
    const defaultCategory = db.categories[0];

    setFirstName('');
    setLastName('');
    setGuardianFirstName('');
    setGuardianLastName('');
    setGuardianCountryCode('+58');
    setGuardianPhone('');
    setStudentCountryCode('+58');
    setStudentPhone('');
    setBranchId(defaultBranch);
    setCategoryId(defaultCategory?.id || '');
    setCutoffDay('5');
    setMonthlyFeeUsd(String(defaultCategory?.defaultFeeUsd ?? 40));
    setStartMonth(getCurrentMonthStr());
    setStatus('active');
    setNotes('');
  }, [open, editingStudent, selectedBranchId, db.branches, db.categories]);

  const handleCategoryChange = (nextCatId: string) => {
    setCategoryId(nextCatId);
    if (!editingStudent) {
      const cat = db.categories.find((c) => c.id === nextCatId);
      if (cat) {
        setMonthlyFeeUsd(String(cat.defaultFeeUsd));
      }
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!firstName.trim() || !lastName.trim()) {
      setError('El nombre y apellido de la alumna son obligatorios.');
      return;
    }
    if (!guardianFirstName.trim() || !guardianLastName.trim()) {
      setError('El nombre y apellido del representante son obligatorios.');
      return;
    }
    if (!guardianPhone.trim()) {
      setError('El teléfono del representante es obligatorio.');
      return;
    }
    if (!branchId) {
      setError('Debes asignar una sede.');
      return;
    }
    if (!categoryId) {
      setError('Debes seleccionar una categoría.');
      return;
    }

    const parsedDay = Math.max(1, Math.min(31, parseInt(cutoffDay, 10) || 1));
    const parsedFee = Math.max(0, Math.round((parseFloat(monthlyFeeUsd) || 0) * 100) / 100);

    const payload = {
      firstName: firstName.trim(),
      lastName: lastName.trim(),
      guardianFirstName: guardianFirstName.trim(),
      guardianLastName: guardianLastName.trim(),
      guardianCountryCode,
      guardianPhone: guardianPhone.trim(),
      studentCountryCode: studentPhone.trim() ? studentCountryCode : undefined,
      studentPhone: studentPhone.trim() || undefined,
      branchId,
      categoryId,
      cutoffDay: parsedDay,
      monthlyFeeUsd: parsedFee,
      startMonth: startMonth || getCurrentMonthStr(),
      status,
      notes: notes.trim() || undefined,
    };

    if (editingStudent) {
      updateStudent(editingStudent.id, payload);
      showToast(`Datos de ${payload.firstName} actualizados.`);
    } else {
      addStudent(payload);
      showToast(`Alumna ${payload.firstName} ${payload.lastName} registrada.`);
    }
    onClose();
  };

  const whatsappPreviewUrl = guardianPhone.trim()
    ? buildWhatsAppUrl(guardianCountryCode, guardianPhone)
    : null;

  return (
    <BottomSheetModal
      open={open}
      onClose={onClose}
      title={editingStudent ? 'Editar Alumna' : 'Registrar Nueva Alumna'}
      subtitle="Completa los datos personales, sede, división y fecha de corte."
      maxWidthClass="sm:max-w-xl"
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
            form="student-form"
            className="min-h-[44px] w-full sm:w-auto rounded-xl bg-brand px-5 text-sm font-semibold shadow-sm hover:opacity-95"
          >
            {editingStudent ? 'Guardar Cambios' : 'Registrar Alumna'}
          </button>
        </div>
      }
    >
      <form id="student-form" onSubmit={handleSubmit} className="space-y-4">
        {error && (
          <div className="rounded-xl border border-red-200 dark:border-red-900 bg-red-50 dark:bg-red-950/50 px-3.5 py-2.5 text-xs sm:text-sm font-medium text-red-700 dark:text-red-300">
            {error}
          </div>
        )}

        {/* Alumna Name */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div>
            <label className="block text-xs font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400 mb-1">
              Nombre de la Alumna *
            </label>
            <input
              type="text"
              required
              placeholder="Ej. Valentina"
              value={firstName}
              onChange={(e) => setFirstName(e.target.value)}
              className="min-h-[44px] w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 text-sm text-slate-900 dark:text-slate-100 ring-brand"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400 mb-1">
              Apellido de la Alumna *
            </label>
            <input
              type="text"
              required
              placeholder="Ej. Mendoza"
              value={lastName}
              onChange={(e) => setLastName(e.target.value)}
              className="min-h-[44px] w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 text-sm text-slate-900 dark:text-slate-100 ring-brand"
            />
          </div>
        </div>

        {/* Guardian Name */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div>
            <label className="block text-xs font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400 mb-1">
              Nombre del Representante *
            </label>
            <input
              type="text"
              required
              placeholder="Ej. Carolina"
              value={guardianFirstName}
              onChange={(e) => setGuardianFirstName(e.target.value)}
              className="min-h-[44px] w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 text-sm text-slate-900 dark:text-slate-100 ring-brand"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400 mb-1">
              Apellido del Representante *
            </label>
            <input
              type="text"
              required
              placeholder="Ej. Rojas"
              value={guardianLastName}
              onChange={(e) => setGuardianLastName(e.target.value)}
              className="min-h-[44px] w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 text-sm text-slate-900 dark:text-slate-100 ring-brand"
            />
          </div>
        </div>

        {/* Guardian Phone + Direct WhatsApp */}
        <div>
          <div className="flex items-center justify-between mb-1">
            <label className="block text-xs font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400">
              Teléfono del Representante (WhatsApp) *
            </label>
            {whatsappPreviewUrl && (
              <a
                href={whatsappPreviewUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1 text-xs font-semibold text-emerald-600 dark:text-emerald-400 hover:underline"
              >
                <MessageCircle className="h-3.5 w-3.5" />
                Probar chat WhatsApp
              </a>
            )}
          </div>
          <div className="flex gap-2">
            <select
              aria-label="Código de país representante"
              value={guardianCountryCode}
              onChange={(e) => setGuardianCountryCode(e.target.value)}
              className="min-h-[44px] w-[124px] shrink-0 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-2 text-xs sm:text-sm font-medium text-slate-900 dark:text-slate-100 ring-brand"
            >
              {COUNTRY_CODES.map((c) => (
                <option key={c.code} value={c.code}>
                  {c.label}
                </option>
              ))}
            </select>
            <input
              type="tel"
              required
              placeholder="4148112233"
              value={guardianPhone}
              onChange={(e) => setGuardianPhone(e.target.value)}
              className="min-h-[44px] flex-1 min-w-0 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 text-sm text-slate-900 dark:text-slate-100 ring-brand"
            />
          </div>
        </div>

        {/* Student Optional Phone */}
        <div>
          <label className="block text-xs font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400 mb-1">
            Teléfono de la Alumna (Opcional)
          </label>
          <div className="flex gap-2">
            <select
              aria-label="Código de país alumna"
              value={studentCountryCode}
              onChange={(e) => setStudentCountryCode(e.target.value)}
              className="min-h-[44px] w-[124px] shrink-0 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-2 text-xs sm:text-sm font-medium text-slate-900 dark:text-slate-100 ring-brand"
            >
              {COUNTRY_CODES.map((c) => (
                <option key={c.code} value={c.code}>
                  {c.label}
                </option>
              ))}
            </select>
            <input
              type="tel"
              placeholder="Opcional"
              value={studentPhone}
              onChange={(e) => setStudentPhone(e.target.value)}
              className="min-h-[44px] flex-1 min-w-0 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 text-sm text-slate-900 dark:text-slate-100 ring-brand"
            />
          </div>
        </div>

        {/* Branch & Category */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div>
            <label className="block text-xs font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400 mb-1">
              Sede Asignada *
            </label>
            <select
              value={branchId}
              onChange={(e) => setBranchId(e.target.value)}
              className="min-h-[44px] w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 text-sm font-medium text-slate-900 dark:text-slate-100 ring-brand"
            >
              {db.branches.map((b) => (
                <option key={b.id} value={b.id}>
                  {b.name}
                </option>
              ))}
            </select>
          </div>
          <div>
            <div className="flex items-center justify-between mb-1">
              <label className="block text-xs font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400">
                Categoría / División *
              </label>
              {onOpenCategories && (
                <button
                  type="button"
                  onClick={() => {
                    onClose();
                    onOpenCategories();
                  }}
                  className="text-[11px] font-bold text-brand hover:underline"
                >
                  Gestionar divisiones
                </button>
              )}
            </div>
            <select
              value={categoryId}
              onChange={(e) => handleCategoryChange(e.target.value)}
              className="min-h-[44px] w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 text-sm font-medium text-slate-900 dark:text-slate-100 ring-brand"
            >
              {db.categories.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name} {c.ageRange ? `(${c.ageRange})` : ''}
                </option>
              ))}
            </select>
          </div>
        </div>

        {/* Billing settings */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
          <div>
            <label className="block text-[11px] font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400 mb-1">
              Día de Corte *
            </label>
            <input
              type="number"
              min={1}
              max={31}
              required
              value={cutoffDay}
              onChange={(e) => setCutoffDay(e.target.value)}
              className="min-h-[44px] w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 text-sm font-semibold text-slate-900 dark:text-slate-100 ring-brand"
            />
          </div>
          <div>
            <label className="block text-[11px] font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400 mb-1">
              Mensualidad ($) *
            </label>
            <input
              type="number"
              step="0.01"
              min={0}
              required
              value={monthlyFeeUsd}
              onChange={(e) => setMonthlyFeeUsd(e.target.value)}
              className="min-h-[44px] w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 text-sm font-semibold text-slate-900 dark:text-slate-100 ring-brand"
            />
          </div>
          <div>
            <label className="block text-[11px] font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400 mb-1">
              Mes de Inicio
            </label>
            <input
              type="month"
              value={startMonth}
              onChange={(e) => setStartMonth(e.target.value)}
              className="min-h-[44px] w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-2 text-xs sm:text-sm font-medium text-slate-900 dark:text-slate-100 ring-brand"
            />
          </div>
          <div>
            <label className="block text-[11px] font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400 mb-1">
              Estado
            </label>
            <select
              value={status}
              onChange={(e) => setStatus(e.target.value as StudentStatus)}
              className="min-h-[44px] w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-2 text-xs sm:text-sm font-semibold text-slate-900 dark:text-slate-100 ring-brand"
            >
              <option value="active">Activa</option>
              <option value="inactive">Inactiva / Retirada</option>
              <option value="suspended">Suspendida por Mora</option>
            </select>
          </div>
        </div>

        <div>
          <label className="block text-xs font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400 mb-1">
            Notas (Beca, horario, alergias, etc.)
          </label>
          <textarea
            rows={2}
            placeholder="Información adicional útil..."
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-sm text-slate-900 dark:text-slate-100 ring-brand"
          />
        </div>
      </form>
    </BottomSheetModal>
  );
};
