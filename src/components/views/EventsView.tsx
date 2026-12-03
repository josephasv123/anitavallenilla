import React, { useMemo, useState } from 'react';
import {
  Archive,
  ArchiveRestore,
  Calendar,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Edit3,
  MessageCircle,
  Plus,
  Search,
  Sparkles,
  Trash2,
  Users,
} from 'lucide-react';
import { useApp } from '../../context/AppContext';
import type { Costume, DanceEvent } from '../../types';
import {
  buildWhatsAppUrl,
  computeCostumeStudentSummary,
  formatDateShort,
  formatUsd,
  formatWhatsAppReminder,
  getTodayStr,
} from '../../utils/billing';
import { BottomSheetModal } from '../ui/BottomSheetModal';
import { ConfirmModal } from '../ui/ConfirmModal';

interface EventsViewProps {
  onOpenCostumePayment: (opts: {
    studentId: string;
    eventId: string;
    costumeId: string;
  }) => void;
}

type CostumeControlFilter = 'all' | 'paid' | 'partial' | 'unpaid';

export const EventsView: React.FC<EventsViewProps> = ({ onOpenCostumePayment }) => {
  const {
    db,
    selectedBranchId,
    addEvent,
    updateEvent,
    toggleEventArchive,
    deleteEvent,
    addCostume,
    updateCostume,
    deleteCostume,
    showToast,
  } = useApp();

  const [showArchived, setShowArchived] = useState(false);
  const [expandedEventId, setExpandedEventId] = useState<string | null>(
    db.events.find((e) => !e.archived)?.id || null
  );
  const [activeCostumeId, setActiveCostumeId] = useState<string | null>(null);
  const [costumeFilter, setCostumeFilter] = useState<CostumeControlFilter>('all');

  // Event Form Modal State
  const [eventModalOpen, setEventModalOpen] = useState(false);
  const [editingEvent, setEditingEvent] = useState<DanceEvent | null>(null);
  const [evtName, setEvtName] = useState('');
  const [evtDate, setEvtDate] = useState(getTodayStr());
  const [evtBranchId, setEvtBranchId] = useState('all');
  const [evtDesc, setEvtDesc] = useState('');

  // Costume Form Modal State
  const [costumeModalOpen, setCostumeModalOpen] = useState(false);
  const [costumeParentEventId, setCostumeParentEventId] = useState('');
  const [editingCostume, setEditingCostume] = useState<Costume | null>(null);
  const [cosName, setCosName] = useState('');
  const [cosCost, setCosCost] = useState('50');
  const [cosDesc, setCosDesc] = useState('');

  // Selective Student Assignment Modal State
  const [assigningCostume, setAssigningCostume] = useState<Costume | null>(null);
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());
  const [assignSearch, setAssignSearch] = useState('');
  const [assignCatFilter, setAssignCatFilter] = useState('all');

  // Delete Confirmations
  const [eventToDelete, setEventToDelete] = useState<DanceEvent | null>(null);
  const [costumeToDelete, setCostumeToDelete] = useState<Costume | null>(null);

  const visibleEvents = useMemo(() => {
    return db.events
      .filter((e) => (showArchived ? true : !e.archived))
      .filter((e) =>
        selectedBranchId === 'all' || e.branchId === 'all'
          ? true
          : e.branchId === selectedBranchId
      )
      .sort((a, b) => a.date.localeCompare(b.date));
  }, [db.events, showArchived, selectedBranchId]);

  const openNewEventModal = () => {
    setEditingEvent(null);
    setEvtName('');
    setEvtDate(getTodayStr());
    setEvtBranchId(selectedBranchId);
    setEvtDesc('');
    setEventModalOpen(true);
  };

  const openEditEventModal = (evt: DanceEvent) => {
    setEditingEvent(evt);
    setEvtName(evt.name);
    setEvtDate(evt.date);
    setEvtBranchId(evt.branchId);
    setEvtDesc(evt.description || '');
    setEventModalOpen(true);
  };

  const handleSaveEvent = (e: React.FormEvent) => {
    e.preventDefault();
    if (!evtName.trim()) return;
    if (editingEvent) {
      updateEvent(editingEvent.id, {
        name: evtName.trim(),
        date: evtDate,
        branchId: evtBranchId,
        description: evtDesc.trim() || undefined,
      });
      showToast('Evento actualizado.');
    } else {
      const created = addEvent({
        name: evtName.trim(),
        date: evtDate,
        branchId: evtBranchId,
        description: evtDesc.trim() || undefined,
        archived: false,
      });
      setExpandedEventId(created.id);
      showToast('Evento creado. Ya puedes agregar trajes.');
    }
    setEventModalOpen(false);
  };

  const openNewCostumeModal = (eventId: string) => {
    setCostumeParentEventId(eventId);
    setEditingCostume(null);
    setCosName('');
    setCosCost('50');
    setCosDesc('');
    setCostumeModalOpen(true);
  };

  const openEditCostumeModal = (costume: Costume) => {
    setCostumeParentEventId(costume.eventId);
    setEditingCostume(costume);
    setCosName(costume.name);
    setCosCost(String(costume.unitCostUsd));
    setCosDesc(costume.description || '');
    setCostumeModalOpen(true);
  };

  const handleSaveCostume = (e: React.FormEvent) => {
    e.preventDefault();
    if (!cosName.trim()) return;
    const parsedCost = Math.max(0, Math.round((parseFloat(cosCost) || 0) * 100) / 100);
    if (editingCostume) {
      updateCostume(editingCostume.id, {
        name: cosName.trim(),
        unitCostUsd: parsedCost,
        description: cosDesc.trim() || undefined,
      });
      showToast('Traje actualizado.');
    } else {
      const created = addCostume({
        eventId: costumeParentEventId,
        name: cosName.trim(),
        unitCostUsd: parsedCost,
        description: cosDesc.trim() || undefined,
        assignedStudentIds: [],
      });
      setActiveCostumeId(created.id);
      showToast('Traje creado. Ahora selecciona qué alumnas participan.');
      // Open assignment sheet immediately so workflow is seamless
      setAssigningCostume(created);
      setSelectedIds(new Set());
      setAssignSearch('');
      setAssignCatFilter('all');
    }
    setCostumeModalOpen(false);
  };

  const openAssignModal = (costume: Costume) => {
    setAssigningCostume(costume);
    setSelectedIds(new Set(costume.assignedStudentIds));
    setAssignSearch('');
    setAssignCatFilter('all');
  };

  const assignableStudents = useMemo(() => {
    const q = assignSearch.trim().toLowerCase();
    return db.students
      .filter((s) => s.status !== 'inactive')
      .filter((s) => (selectedBranchId === 'all' ? true : s.branchId === selectedBranchId))
      .filter((s) => (assignCatFilter === 'all' ? true : s.categoryId === assignCatFilter))
      .filter((s) => {
        if (!q) return true;
        return `${s.firstName} ${s.lastName}`.toLowerCase().includes(q);
      })
      .sort((a, b) =>
        `${a.firstName} ${a.lastName}`.localeCompare(`${b.firstName} ${b.lastName}`)
      );
  }, [db.students, selectedBranchId, assignCatFilter, assignSearch]);

  const activeCostume = db.costumes.find((c) => c.id === activeCostumeId) || null;
  const activeCostumeEvent = activeCostume
    ? db.events.find((e) => e.id === activeCostume.eventId) || null
    : null;

  const activeCostumeSummaries = useMemo(() => {
    if (!activeCostume) return [];
    return activeCostume.assignedStudentIds
      .map((sid) => db.students.find((s) => s.id === sid))
      .filter((s): s is NonNullable<typeof s> => Boolean(s))
      .map((stu) => computeCostumeStudentSummary(stu, activeCostume, db.payments))
      .filter((sum) => {
        if (costumeFilter === 'all') return true;
        return sum.status === costumeFilter;
      });
  }, [activeCostume, db.students, db.payments, costumeFilter]);

  return (
    <div className="space-y-4">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h2 className="text-xl sm:text-2xl font-extrabold text-slate-900 dark:text-white tracking-tight">
            Eventos y Vestuarios
          </h2>
          <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400">
            Sub-categorías de trajes, asignación selectiva y cobranza independiente.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setShowArchived(!showArchived)}
            className={`min-h-[44px] rounded-2xl border px-3.5 text-xs font-bold transition-colors ${
              showArchived
                ? 'border-brand bg-brand-soft'
                : 'border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-300'
            }`}
          >
            {showArchived ? 'Ocultar archivados' : 'Ver archivados'}
          </button>
          <button
            type="button"
            onClick={openNewEventModal}
            className="inline-flex min-h-[44px] items-center justify-center gap-1.5 rounded-2xl bg-brand px-4 text-sm font-bold shadow-sm hover:opacity-95"
          >
            <Plus className="h-4 w-4" />
            Nuevo Evento
          </button>
        </div>
      </div>

      {/* Events List */}
      {visibleEvents.length === 0 ? (
        <div className="rounded-3xl border border-dashed border-slate-300 dark:border-slate-800 bg-white dark:bg-slate-900 p-8 text-center">
          <Sparkles className="mx-auto h-9 w-9 text-brand mb-2" />
          <p className="text-sm font-bold text-slate-700 dark:text-slate-200">
            No hay eventos activos
          </p>
          <p className="mt-1 text-xs text-slate-500">
            Crea un evento (ej. Gala de Fin de Año) y agrega sus trajes.
          </p>
        </div>
      ) : (
        <div className="space-y-4">
          {visibleEvents.map((evt) => {
            const eventCostumes = db.costumes.filter((c) => c.eventId === evt.id);
            const isExpanded = expandedEventId === evt.id;
            const branchName =
              evt.branchId === 'all'
                ? 'Todas las sedes'
                : db.branches.find((b) => b.id === evt.branchId)?.name || 'Sede';

            let totalExpected = 0;
            let totalCollected = 0;
            for (const c of eventCostumes) {
              for (const sid of c.assignedStudentIds) {
                const stu = db.students.find((s) => s.id === sid);
                if (!stu) continue;
                const sum = computeCostumeStudentSummary(stu, c, db.payments);
                totalExpected += sum.unitCostUsd;
                totalCollected += Math.min(sum.unitCostUsd, sum.paidUsd);
              }
            }
            const isFullySettled = totalExpected > 0 && totalCollected >= totalExpected;

            return (
              <section
                key={evt.id}
                className={`rounded-3xl border bg-white dark:bg-slate-900 shadow-xs overflow-hidden ${
                  evt.archived
                    ? 'border-slate-200 dark:border-slate-800 opacity-75'
                    : 'border-slate-200/90 dark:border-slate-800'
                }`}
              >
                {/* Event Header */}
                <div className="p-4 sm:p-5">
                  <div className="flex items-start justify-between gap-3">
                    <button
                      type="button"
                      onClick={() => setExpandedEventId(isExpanded ? null : evt.id)}
                      className="text-left min-w-0 flex-1"
                    >
                      <div className="flex flex-wrap items-center gap-2 mb-1">
                        <span className="inline-flex items-center gap-1 rounded-lg bg-brand-soft px-2.5 py-0.5 text-[11px] font-bold">
                          <Calendar className="h-3 w-3" />
                          {formatDateShort(evt.date)}
                        </span>
                        <span className="rounded-lg bg-slate-100 dark:bg-slate-800 px-2.5 py-0.5 text-[11px] font-semibold text-slate-600 dark:text-slate-300">
                          {branchName}
                        </span>
                        {isFullySettled && (
                          <span className="inline-flex items-center gap-1 rounded-full bg-emerald-100 dark:bg-emerald-950/60 px-2.5 py-0.5 text-[11px] font-bold text-emerald-700 dark:text-emerald-300">
                            <CheckCircle2 className="h-3 w-3" />
                            100% Liquidado
                          </span>
                        )}
                        {evt.archived && (
                          <span className="rounded-full bg-slate-200 dark:bg-slate-700 px-2.5 py-0.5 text-[11px] font-bold text-slate-700 dark:text-slate-200">
                            Archivado
                          </span>
                        )}
                      </div>
                      <h3 className="text-lg font-extrabold text-slate-900 dark:text-white flex items-center gap-2">
                        <span className="truncate">{evt.name}</span>
                        {isExpanded ? (
                          <ChevronUp className="h-4 w-4 shrink-0 text-slate-400" />
                        ) : (
                          <ChevronDown className="h-4 w-4 shrink-0 text-slate-400" />
                        )}
                      </h3>
                      {evt.description && (
                        <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                          {evt.description}
                        </p>
                      )}
                    </button>

                    <div className="flex items-center gap-1 shrink-0">
                      <button
                        type="button"
                        onClick={() => openEditEventModal(evt)}
                        title="Editar evento"
                        className="flex h-10 w-10 items-center justify-center rounded-xl text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800"
                      >
                        <Edit3 className="h-4 w-4" />
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          toggleEventArchive(evt.id);
                          showToast(evt.archived ? 'Evento restaurado.' : 'Evento archivado.');
                        }}
                        title={evt.archived ? 'Desarchivar evento' : 'Archivar / Ocultar evento'}
                        className="flex h-10 w-10 items-center justify-center rounded-xl text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800"
                      >
                        {evt.archived ? (
                          <ArchiveRestore className="h-4 w-4" />
                        ) : (
                          <Archive className="h-4 w-4" />
                        )}
                      </button>
                      <button
                        type="button"
                        onClick={() => setEventToDelete(evt)}
                        title="Eliminar evento"
                        className="flex h-10 w-10 items-center justify-center rounded-xl text-red-500 hover:bg-red-50 dark:hover:bg-red-950/40"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>
                  </div>

                  {/* Event financial summary bar */}
                  <div className="mt-3 flex flex-wrap items-center justify-between gap-2 text-xs">
                    <span className="font-semibold text-slate-600 dark:text-slate-300">
                      {eventCostumes.length} traje{eventCostumes.length === 1 ? '' : 's'} / sub-categoría{eventCostumes.length === 1 ? '' : 's'}
                    </span>
                    <span className="font-bold text-slate-900 dark:text-white">
                      Recaudado: <span className="text-emerald-600 dark:text-emerald-400">{formatUsd(totalCollected)}</span> / {formatUsd(totalExpected)}
                    </span>
                  </div>
                </div>

                {/* Expanded Costumes Sub-Categories */}
                {isExpanded && (
                  <div className="border-t border-slate-100 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950/40 p-4 sm:p-5 space-y-3">
                    <div className="flex items-center justify-between gap-2">
                      <h4 className="text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                        Trajes / Vestuarios del Evento
                      </h4>
                      <button
                        type="button"
                        onClick={() => openNewCostumeModal(evt.id)}
                        className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl bg-brand px-3.5 text-xs font-bold shadow-xs hover:opacity-95"
                      >
                        <Plus className="h-3.5 w-3.5" />
                        Agregar Traje
                      </button>
                    </div>

                    {eventCostumes.length === 0 ? (
                      <p className="rounded-2xl border border-dashed border-slate-300 dark:border-slate-700 p-4 text-center text-xs text-slate-500">
                        Aún no hay trajes creados en este evento.
                      </p>
                    ) : (
                      <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                        {eventCostumes.map((costume) => {
                          const summaries = costume.assignedStudentIds
                            .map((sid) => db.students.find((s) => s.id === sid))
                            .filter((s): s is NonNullable<typeof s> => Boolean(s))
                            .map((s) => computeCostumeStudentSummary(s, costume, db.payments));

                          const paidCount = summaries.filter((s) => s.status === 'paid').length;
                          const partialCount = summaries.filter((s) => s.status === 'partial').length;
                          const unpaidCount = summaries.filter((s) => s.status === 'unpaid').length;

                          return (
                            <div
                              key={costume.id}
                              className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-3.5 shadow-xs"
                            >
                              <div className="flex items-start justify-between gap-2">
                                <div className="min-w-0">
                                  <h5 className="text-sm sm:text-base font-bold text-slate-900 dark:text-white truncate">
                                    {costume.name}
                                  </h5>
                                  <p className="text-xs font-semibold text-brand">
                                    Costo unitario: {formatUsd(costume.unitCostUsd)}
                                  </p>
                                </div>
                                <div className="flex items-center gap-1 shrink-0">
                                  <button
                                    type="button"
                                    onClick={() => openEditCostumeModal(costume)}
                                    title="Editar traje"
                                    className="flex h-9 w-9 items-center justify-center rounded-lg text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800"
                                  >
                                    <Edit3 className="h-4 w-4" />
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => setCostumeToDelete(costume)}
                                    title="Eliminar traje"
                                    className="flex h-9 w-9 items-center justify-center rounded-lg text-red-500 hover:bg-red-50 dark:hover:bg-red-950/30"
                                  >
                                    <Trash2 className="h-4 w-4" />
                                  </button>
                                </div>
                              </div>

                              {costume.description && (
                                <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                                  {costume.description}
                                </p>
                              )}

                              {/* Counts */}
                              <div className="mt-3 flex flex-wrap items-center gap-1.5 text-[11px] font-bold">
                                <span className="rounded-lg bg-slate-100 dark:bg-slate-800 px-2 py-0.5 text-slate-700 dark:text-slate-300">
                                  {summaries.length} asignada{summaries.length === 1 ? '' : 's'}
                                </span>
                                <span className="rounded-lg bg-emerald-100 dark:bg-emerald-950/60 px-2 py-0.5 text-emerald-700 dark:text-emerald-300">
                                  {paidCount} Pagaron
                                </span>
                                <span className="rounded-lg bg-sky-100 dark:bg-sky-950/60 px-2 py-0.5 text-sky-700 dark:text-sky-300">
                                  {partialCount} Abonaron
                                </span>
                                <span className="rounded-lg bg-rose-100 dark:bg-rose-950/60 px-2 py-0.5 text-rose-700 dark:text-rose-300">
                                  {unpaidCount} Deben
                                </span>
                              </div>

                              <div className="mt-3 flex gap-2">
                                <button
                                  type="button"
                                  onClick={() => openAssignModal(costume)}
                                  className="min-h-[42px] inline-flex items-center justify-center gap-1.5 rounded-xl border border-slate-200 dark:border-slate-700 px-3 text-xs font-bold text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800"
                                >
                                  <Users className="h-4 w-4 text-brand" />
                                  Participantes
                                </button>
                                <button
                                  type="button"
                                  onClick={() => {
                                    setCostumeFilter('all');
                                    setActiveCostumeId(costume.id);
                                  }}
                                  className="flex-1 min-h-[42px] inline-flex items-center justify-center gap-1.5 rounded-xl bg-brand-soft px-3 text-xs font-bold"
                                >
                                  Control de Cobranza
                                </button>
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    )}
                  </div>
                )}
              </section>
            );
          })}
        </div>
      )}

      {/* Modal: Control List for a Specific Costume */}
      <BottomSheetModal
        open={Boolean(activeCostume)}
        onClose={() => setActiveCostumeId(null)}
        title={activeCostume?.name || 'Control de Vestuario'}
        subtitle={
          activeCostume
            ? `${activeCostumeEvent?.name || ''} • Costo: ${formatUsd(activeCostume.unitCostUsd)}`
            : ''
        }
        maxWidthClass="sm:max-w-2xl"
        footer={
          activeCostume && (
            <div className="flex justify-between gap-2">
              <button
                type="button"
                onClick={() => {
                  const target = activeCostume;
                  setActiveCostumeId(null);
                  openAssignModal(target);
                }}
                className="min-h-[44px] inline-flex items-center gap-1.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-4 text-xs sm:text-sm font-bold text-slate-700 dark:text-slate-200"
              >
                <Users className="h-4 w-4 text-brand" />
                Editar Alumnas
              </button>
              <button
                type="button"
                onClick={() => setActiveCostumeId(null)}
                className="min-h-[44px] rounded-xl bg-brand px-5 text-sm font-bold"
              >
                Listo
              </button>
            </div>
          )
        }
      >
        {activeCostume && (
          <div className="space-y-3.5">
            {/* Filter pills */}
            <div className="flex items-center gap-2 overflow-x-auto no-scrollbar pb-1">
              {(
                [
                  { id: 'all', label: 'Todas' },
                  { id: 'paid', label: 'Pagaron' },
                  { id: 'partial', label: 'Abonaron' },
                  { id: 'unpaid', label: 'Deben' },
                ] as const
              ).map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setCostumeFilter(tab.id)}
                  className={`min-h-[38px] shrink-0 rounded-xl px-3.5 text-xs font-bold ${
                    costumeFilter === tab.id
                      ? 'bg-brand'
                      : 'border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300'
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>

            {activeCostumeSummaries.length === 0 ? (
              <div className="rounded-2xl border border-dashed border-slate-300 dark:border-slate-700 p-6 text-center text-xs text-slate-500">
                No hay alumnas en este estado o aún no asignaste participantes a este traje.
              </div>
            ) : (
              <div className="space-y-2.5">
                {activeCostumeSummaries.map((sum) => {
                  const waUrl = buildWhatsAppUrl(
                    sum.student.guardianCountryCode,
                    sum.student.guardianPhone,
                    formatWhatsAppReminder(
                      db.settings,
                      sum.student,
                      sum.remainingUsd,
                      `${activeCostume.name} (${activeCostumeEvent?.name || 'Evento'})`,
                      'costume'
                    )
                  );

                  return (
                    <div
                      key={sum.student.id}
                      className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-3.5"
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <p className="text-sm font-bold text-slate-900 dark:text-white truncate">
                            {sum.student.firstName} {sum.student.lastName}
                          </p>
                          <p className="text-xs text-slate-500 dark:text-slate-400">
                            Rep: {sum.student.guardianFirstName} {sum.student.guardianLastName}
                          </p>
                        </div>
                        <span
                          className={`shrink-0 rounded-full px-2.5 py-0.5 text-[11px] font-bold ${
                            sum.status === 'paid'
                              ? 'bg-emerald-100 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300'
                              : sum.status === 'partial'
                              ? 'bg-sky-100 text-sky-700 dark:bg-sky-950/60 dark:text-sky-300'
                              : 'bg-rose-100 text-rose-700 dark:bg-rose-950/60 dark:text-rose-300'
                          }`}
                        >
                          {sum.status === 'paid'
                            ? 'Pagó 100%'
                            : sum.status === 'partial'
                            ? `Abonó ${formatUsd(sum.paidUsd)} • Falta ${formatUsd(sum.remainingUsd)}`
                            : `Debe ${formatUsd(sum.remainingUsd)}`}
                        </span>
                      </div>

                      {sum.pendingVerificationUsd > 0 && (
                        <p className="mt-1.5 text-[11px] font-semibold text-amber-600 dark:text-amber-400">
                          ⏳ {formatUsd(sum.pendingVerificationUsd)} en bandeja Por Verificar
                        </p>
                      )}

                      {sum.remainingUsd > 0 && (
                        <div className="mt-2.5 flex gap-2">
                          <a
                            href={waUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="flex-1 min-h-[42px] inline-flex items-center justify-center gap-1.5 rounded-xl bg-[var(--success-bg)] px-3 text-xs font-bold text-[var(--success)] hover:brightness-95"
                          >
                            <MessageCircle className="h-4 w-4" />
                            Cobrar WhatsApp
                          </a>
                          <button
                            type="button"
                            onClick={() => {
                              setActiveCostumeId(null);
                              onOpenCostumePayment({
                                studentId: sum.student.id,
                                eventId: activeCostume.eventId,
                                costumeId: activeCostume.id,
                              });
                            }}
                            className="flex-1 min-h-[42px] inline-flex items-center justify-center gap-1.5 rounded-xl bg-brand px-3 text-xs font-bold"
                          >
                            <Plus className="h-4 w-4" />
                            Registrar Pago
                          </button>
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        )}
      </BottomSheetModal>

      {/* Modal: Selective Student Assignment for a Costume */}
      <BottomSheetModal
        open={Boolean(assigningCostume)}
        onClose={() => setAssigningCostume(null)}
        title={`Participantes: ${assigningCostume?.name || ''}`}
        subtitle="Selecciona únicamente las alumnas que usan este traje."
        maxWidthClass="sm:max-w-lg"
        footer={
          assigningCostume && (
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-bold text-slate-600 dark:text-slate-300">
                {selectedIds.size} seleccionada{selectedIds.size === 1 ? '' : 's'}
              </span>
              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={() => setAssigningCostume(null)}
                  className="min-h-[44px] rounded-xl border border-slate-300 dark:border-slate-700 px-4 text-sm font-semibold text-slate-700 dark:text-slate-200"
                >
                  Cancelar
                </button>
                <button
                  type="button"
                  onClick={() => {
                    updateCostume(assigningCostume.id, {
                      assignedStudentIds: Array.from(selectedIds),
                    });
                    showToast(`Lista de participantes actualizada (${selectedIds.size}).`);
                    setAssigningCostume(null);
                  }}
                  className="min-h-[44px] rounded-xl bg-brand px-5 text-sm font-bold"
                >
                  Guardar Lista
                </button>
              </div>
            </div>
          )
        }
      >
        <div className="space-y-3">
          <div className="flex gap-2">
            <div className="relative flex-1">
              <Search className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
              <input
                type="search"
                placeholder="Buscar alumna..."
                value={assignSearch}
                onChange={(e) => setAssignSearch(e.target.value)}
                className="min-h-[42px] w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 pl-9 pr-3 text-sm ring-brand"
              />
            </div>
            <select
              value={assignCatFilter}
              onChange={(e) => setAssignCatFilter(e.target.value)}
              className="min-h-[42px] rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-2.5 text-xs font-semibold"
            >
              <option value="all">Todas</option>
              {db.categories.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </select>
          </div>

          <div className="flex gap-2 text-xs">
            <button
              type="button"
              onClick={() => {
                const next = new Set(selectedIds);
                assignableStudents.forEach((s) => next.add(s.id));
                setSelectedIds(next);
              }}
              className="font-bold text-brand hover:underline"
            >
              Seleccionar visibles
            </button>
            <span className="text-slate-300">•</span>
            <button
              type="button"
              onClick={() => {
                const next = new Set(selectedIds);
                assignableStudents.forEach((s) => next.delete(s.id));
                setSelectedIds(next);
              }}
              className="font-semibold text-slate-500 hover:underline"
            >
              Quitar visibles
            </button>
          </div>

          <div className="max-h-72 overflow-y-auto space-y-1.5 pr-1">
            {assignableStudents.map((stu) => {
              const checked = selectedIds.has(stu.id);
              const cat = db.categories.find((c) => c.id === stu.categoryId);
              return (
                <label
                  key={stu.id}
                  className={`flex min-h-[46px] items-center justify-between gap-3 rounded-xl border px-3 py-2 cursor-pointer transition-colors ${
                    checked
                      ? 'border-brand bg-brand-soft/40'
                      : 'border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900'
                  }`}
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <input
                      type="checkbox"
                      checked={checked}
                      onChange={() => {
                        const next = new Set(selectedIds);
                        if (checked) next.delete(stu.id);
                        else next.add(stu.id);
                        setSelectedIds(next);
                      }}
                      className="h-5 w-5 rounded accent-rose-600 shrink-0"
                    />
                    <span className="text-sm font-semibold text-slate-900 dark:text-slate-100 truncate">
                      {stu.firstName} {stu.lastName}
                    </span>
                  </div>
                  {cat && (
                    <span className="shrink-0 rounded-lg bg-slate-100 dark:bg-slate-800 px-2 py-0.5 text-[11px] font-semibold text-slate-600 dark:text-slate-300">
                      {cat.name}
                    </span>
                  )}
                </label>
              );
            })}
          </div>
        </div>
      </BottomSheetModal>

      {/* Modal: Create / Edit Event */}
      <BottomSheetModal
        open={eventModalOpen}
        onClose={() => setEventModalOpen(false)}
        title={editingEvent ? 'Editar Evento' : 'Nuevo Evento'}
        maxWidthClass="sm:max-w-md"
        footer={
          <div className="flex flex-col-reverse sm:flex-row sm:justify-end gap-2">
            <button
              type="button"
              onClick={() => setEventModalOpen(false)}
              className="min-h-[44px] rounded-xl border border-slate-300 dark:border-slate-700 px-4 text-sm font-semibold"
            >
              Cancelar
            </button>
            <button
              type="submit"
              form="event-form"
              className="min-h-[44px] rounded-xl bg-brand px-5 text-sm font-bold"
            >
              {editingEvent ? 'Guardar Cambios' : 'Crear Evento'}
            </button>
          </div>
        }
      >
        <form id="event-form" onSubmit={handleSaveEvent} className="space-y-3.5">
          <div>
            <label className="block text-xs font-semibold uppercase text-slate-500 mb-1">
              Nombre del Evento *
            </label>
            <input
              type="text"
              required
              placeholder="Ej. Gala de Fin de Año"
              value={evtName}
              onChange={(e) => setEvtName(e.target.value)}
              className="min-h-[44px] w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 text-sm ring-brand"
            />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold uppercase text-slate-500 mb-1">
                Fecha *
              </label>
              <input
                type="date"
                required
                value={evtDate}
                onChange={(e) => setEvtDate(e.target.value)}
                className="min-h-[44px] w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 text-sm ring-brand"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold uppercase text-slate-500 mb-1">
                Sede
              </label>
              <select
                value={evtBranchId}
                onChange={(e) => setEvtBranchId(e.target.value)}
                className="min-h-[44px] w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 text-sm ring-brand"
              >
                <option value="all">Todas las sedes</option>
                {db.branches.map((b) => (
                  <option key={b.id} value={b.id}>
                    {b.name}
                  </option>
                ))}
              </select>
            </div>
          </div>
          <div>
            <label className="block text-xs font-semibold uppercase text-slate-500 mb-1">
              Descripción
            </label>
            <textarea
              rows={2}
              value={evtDesc}
              onChange={(e) => setEvtDesc(e.target.value)}
              className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-sm ring-brand"
            />
          </div>
        </form>
      </BottomSheetModal>

      {/* Modal: Create / Edit Costume */}
      <BottomSheetModal
        open={costumeModalOpen}
        onClose={() => setCostumeModalOpen(false)}
        title={editingCostume ? 'Editar Traje / Vestuario' : 'Nuevo Traje / Vestuario'}
        maxWidthClass="sm:max-w-md"
        footer={
          <div className="flex flex-col-reverse sm:flex-row sm:justify-end gap-2">
            <button
              type="button"
              onClick={() => setCostumeModalOpen(false)}
              className="min-h-[44px] rounded-xl border border-slate-300 dark:border-slate-700 px-4 text-sm font-semibold"
            >
              Cancelar
            </button>
            <button
              type="submit"
              form="costume-form"
              className="min-h-[44px] rounded-xl bg-brand px-5 text-sm font-bold"
            >
              {editingCostume ? 'Guardar' : 'Crear y Elegir Alumnas'}
            </button>
          </div>
        }
      >
        <form id="costume-form" onSubmit={handleSaveCostume} className="space-y-3.5">
          <div>
            <label className="block text-xs font-semibold uppercase text-slate-500 mb-1">
              Nombre del Traje / Sub-categoría *
            </label>
            <input
              type="text"
              required
              placeholder="Ej. Traje 1: Apertura Clásica"
              value={cosName}
              onChange={(e) => setCosName(e.target.value)}
              className="min-h-[44px] w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 text-sm ring-brand"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold uppercase text-slate-500 mb-1">
              Costo Unitario ($) *
            </label>
            <input
              type="number"
              step="0.01"
              min="0"
              required
              value={cosCost}
              onChange={(e) => setCosCost(e.target.value)}
              className="min-h-[44px] w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 text-sm font-bold ring-brand"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold uppercase text-slate-500 mb-1">
              Detalles / Notas
            </label>
            <textarea
              rows={2}
              placeholder="Ej. Incluye tocado y zapatillas..."
              value={cosDesc}
              onChange={(e) => setCosDesc(e.target.value)}
              className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-sm ring-brand"
            />
          </div>
        </form>
      </BottomSheetModal>

      {/* Delete Event Confirm */}
      <ConfirmModal
        open={Boolean(eventToDelete)}
        onClose={() => setEventToDelete(null)}
        title="Eliminar Evento"
        description={`¿Seguro que deseas eliminar "${eventToDelete?.name}"? Se eliminarán también sus trajes y pagos de vestuario asociados.`}
        confirmLabel="Sí, eliminar evento"
        onConfirm={() => {
          if (eventToDelete) {
            deleteEvent(eventToDelete.id);
            showToast('Evento eliminado.', 'info');
          }
        }}
      />

      {/* Delete Costume Confirm */}
      <ConfirmModal
        open={Boolean(costumeToDelete)}
        onClose={() => setCostumeToDelete(null)}
        title="Eliminar Traje"
        description={`¿Seguro que deseas eliminar "${costumeToDelete?.name}" y sus registros de pago?`}
        confirmLabel="Sí, eliminar traje"
        onConfirm={() => {
          if (costumeToDelete) {
            deleteCostume(costumeToDelete.id);
            showToast('Traje eliminado.', 'info');
          }
        }}
      />
    </div>
  );
};
