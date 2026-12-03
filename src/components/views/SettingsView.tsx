import React, { useEffect, useRef, useState } from 'react';
import {
  Building2,
  Database,
  Download,
  Edit3,
  LogOut,
  MessageCircle,
  Moon,
  Palette,
  Plus,
  Sun,
  Tag,
  Trash2,
  Upload,
} from 'lucide-react';
import { useApp } from '../../context/AppContext';
import type { AppDatabase, Branch, Category } from '../../types';
import { formatDateShort, formatUsd, getTodayStr } from '../../utils/billing';
import { BRAND_PRESETS, processLogoAndExtractPalette } from '../../utils/colorExtractor';
import { BottomSheetModal } from '../ui/BottomSheetModal';
import { ConfirmModal } from '../ui/ConfirmModal';
import { PwaInstallCard } from '../ui/PwaInstallCard';
import { readSavedLocalDatabase } from '../../services/storageAdapter';

type SettingsSection = 'branding' | 'branches' | 'categories' | 'currency' | 'data';

export const SettingsView: React.FC<{
  initialSection?: SettingsSection;
  onSignOut: () => void;
  signOutPending: boolean;
}> = ({
  initialSection = 'branding',
  onSignOut,
  signOutPending,
}) => {
  const {
    db,
    theme,
    setTheme,
    updateSettings,
    addBranch,
    updateBranch,
    deleteBranch,
    addCategory,
    updateCategory,
    deleteCategory,
    clearOperationalData,
    importDatabase,
    showToast,
  } = useApp();

  const [section, setSection] = useState<SettingsSection>(initialSection);
  const [exchangeRateDraft, setExchangeRateDraft] = useState(
    String(db.settings.defaultExchangeRate)
  );
  const logoInputRef = useRef<HTMLInputElement | null>(null);
  const importInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    setExchangeRateDraft(String(db.settings.defaultExchangeRate));
  }, [db.settings.defaultExchangeRate]);

  // Branch Modal State
  const [branchModalOpen, setBranchModalOpen] = useState(false);
  const [editingBranch, setEditingBranch] = useState<Branch | null>(null);
  const [branchName, setBranchName] = useState('');
  const [branchAddress, setBranchAddress] = useState('');
  const [branchPhone, setBranchPhone] = useState('');

  // Branch Delete Modal State
  const [branchToDelete, setBranchToDelete] = useState<Branch | null>(null);
  const [reassignBranchId, setReassignBranchId] = useState<string>('');
  const [deleteBranchAction, setDeleteBranchAction] = useState<'reassign' | 'cascade'>('reassign');

  // Category Modal State
  const [catModalOpen, setCatModalOpen] = useState(false);
  const [editingCategory, setEditingCategory] = useState<Category | null>(null);
  const [catName, setCatName] = useState('');
  const [catAgeRange, setCatAgeRange] = useState('');
  const [catColor, setCatColor] = useState('#7b1e3a');
  const [catDefaultFee, setCatDefaultFee] = useState('40');
  const [catToDelete, setCatToDelete] = useState<Category | null>(null);

  // Data Reset Confirms
  const [confirmClearData, setConfirmClearData] = useState(false);

  const handleSaveDailyExchangeRate = () => {
    const parsedRate = Number(exchangeRateDraft.replace(',', '.'));
    if (!Number.isFinite(parsedRate) || parsedRate <= 0) {
      showToast('Ingresa una tasa válida mayor que cero.', 'error');
      return;
    }

    const rate = Math.round(parsedRate * 10000) / 10000;
    updateSettings({
      defaultExchangeRate: rate,
      exchangeRateUpdatedAt: getTodayStr(),
    });
    setExchangeRateDraft(String(rate));
    showToast('Tasa del día guardada. No cambiará hasta que la actualices.');
  };

  const handleLogoUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const { dataUrl, primaryColor, secondaryColor } =
        await processLogoAndExtractPalette(file);
      updateSettings({
        logoDataUrl: dataUrl,
        primaryColor,
        secondaryColor,
      });
      showToast('Logo cargado y paleta de colores adaptada automáticamente.');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Error procesando logo', 'error');
    } finally {
      if (logoInputRef.current) logoInputRef.current.value = '';
    }
  };

  // Branch CRUD handlers
  const openNewBranch = () => {
    setEditingBranch(null);
    setBranchName('');
    setBranchAddress('');
    setBranchPhone('');
    setBranchModalOpen(true);
  };

  const openEditBranch = (b: Branch) => {
    setEditingBranch(b);
    setBranchName(b.name);
    setBranchAddress(b.address);
    setBranchPhone(b.phone);
    setBranchModalOpen(true);
  };

  const handleSaveBranch = (e: React.FormEvent) => {
    e.preventDefault();
    if (!branchName.trim()) return;
    if (editingBranch) {
      updateBranch(editingBranch.id, {
        name: branchName.trim(),
        address: branchAddress.trim(),
        phone: branchPhone.trim(),
      });
      showToast('Sede actualizada.');
    } else {
      addBranch({
        name: branchName.trim(),
        address: branchAddress.trim(),
        phone: branchPhone.trim(),
        active: true,
      });
      showToast('Nueva sede creada.');
    }
    setBranchModalOpen(false);
  };

  const initiateDeleteBranch = (b: Branch) => {
    const otherBranches = db.branches.filter((x) => x.id !== b.id);
    setBranchToDelete(b);
    setReassignBranchId(otherBranches[0]?.id || '');
    setDeleteBranchAction(otherBranches.length > 0 ? 'reassign' : 'cascade');
  };

  // Category CRUD handlers
  const openNewCat = () => {
    setEditingCategory(null);
    setCatName('');
    setCatAgeRange('');
    setCatColor(db.settings.primaryColor);
    setCatDefaultFee('40');
    setCatModalOpen(true);
  };

  const openEditCat = (c: Category) => {
    setEditingCategory(c);
    setCatName(c.name);
    setCatAgeRange(c.ageRange);
    setCatColor(c.color);
    setCatDefaultFee(String(c.defaultFeeUsd));
    setCatModalOpen(true);
  };

  const handleSaveCategory = (e: React.FormEvent) => {
    e.preventDefault();
    if (!catName.trim()) return;
    const fee = Math.max(0, Math.round((parseFloat(catDefaultFee) || 0) * 100) / 100);
    if (editingCategory) {
      updateCategory(editingCategory.id, {
        name: catName.trim(),
        ageRange: catAgeRange.trim(),
        color: catColor,
        defaultFeeUsd: fee,
      });
      showToast('División actualizada.');
    } else {
      addCategory({
        name: catName.trim(),
        ageRange: catAgeRange.trim(),
        color: catColor,
        defaultFeeUsd: fee,
      });
      showToast('Nueva división creada.');
    }
    setCatModalOpen(false);
  };

  // Export / Import JSON
  const handleExportBackup = () => {
    const blob = new Blob([JSON.stringify(db, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `respaldo-academia-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
    showToast('Respaldo JSON descargado.');
  };

  const handleExportPreviousLocalBackup = () => {
    try {
      const previousDatabase = readSavedLocalDatabase();
      if (!previousDatabase) {
        showToast('No se encontró un respaldo local anterior en este dispositivo.', 'info');
        return;
      }
      const blob = new Blob([JSON.stringify(previousDatabase, null, 2)], {
        type: 'application/json',
      });
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = `respaldo-local-anterior-${new Date().toISOString().slice(0, 10)}.json`;
      link.click();
      URL.revokeObjectURL(url);
      showToast('Respaldo local anterior descargado; no se importó a Supabase.');
    } catch (error) {
      showToast(error instanceof Error ? error.message : 'No se pudo leer el respaldo local.', 'error');
    }
  };

  const handleImportBackup = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const parsed = JSON.parse(String(reader.result)) as AppDatabase;
        if (!parsed.settings || !Array.isArray(parsed.students) || !Array.isArray(parsed.branches)) {
          throw new Error('Archivo de respaldo inválido.');
        }
        importDatabase(parsed);
        showToast('Respaldo restaurado correctamente.');
      } catch (err) {
        showToast(err instanceof Error ? err.message : 'Error importando archivo.', 'error');
      }
    };
    reader.readAsText(file);
    if (importInputRef.current) importInputRef.current.value = '';
  };

  const sectionTabs: Array<{ id: SettingsSection; label: string; icon: React.ReactNode }> = [
    { id: 'branding', label: 'Branding', icon: <Palette className="h-4 w-4" /> },
    { id: 'branches', label: 'Sedes', icon: <Building2 className="h-4 w-4" /> },
    { id: 'categories', label: 'Divisiones', icon: <Tag className="h-4 w-4" /> },
    { id: 'currency', label: 'Moneda y WA', icon: <MessageCircle className="h-4 w-4" /> },
    { id: 'data', label: 'Respaldos', icon: <Database className="h-4 w-4" /> },
  ];

  const branchStudentsCount = branchToDelete
    ? db.students.filter((s) => s.branchId === branchToDelete.id).length
    : 0;
  const remainingBranchesForDelete = branchToDelete
    ? db.branches.filter((b) => b.id !== branchToDelete.id)
    : [];
  const isRateSetForToday = db.settings.exchangeRateUpdatedAt === getTodayStr();

  return (
    <div className="space-y-4">
      <div>
        <h2 className="text-xl sm:text-2xl font-extrabold text-slate-900 dark:text-white tracking-tight">
          Configuración de Academia
        </h2>
        <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400">
          Personaliza logo, colores, sedes, divisiones de edad y respaldo de datos.
        </p>
      </div>

      {/* Section Pills */}
      <div className="flex items-center gap-2 overflow-x-auto no-scrollbar pb-1">
        {sectionTabs.map((t) => {
          const active = section === t.id;
          return (
            <button
              key={t.id}
              type="button"
              onClick={() => setSection(t.id)}
              className={`inline-flex min-h-[42px] shrink-0 items-center gap-1.5 rounded-2xl px-3.5 text-xs font-bold transition-all ${
                active
                  ? 'bg-brand shadow-xs'
                  : 'border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-300'
              }`}
            >
              {t.icon}
              <span>{t.label}</span>
            </button>
          );
        })}
      </div>

      {/* SECTION 1: BRANDING, LOGO & THEME */}
      {section === 'branding' && (
        <div className="space-y-4">
          <div className="rounded-3xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 sm:p-5 space-y-4">
            <div>
              <label className="block text-xs font-semibold uppercase text-slate-500 dark:text-slate-400 mb-1.5">
                Nombre Oficial de la Academia
              </label>
              <input
                type="text"
                value={db.settings.name}
                onChange={(e) => updateSettings({ name: e.target.value })}
                className="min-h-[44px] w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-3.5 text-sm font-bold text-slate-900 dark:text-white ring-brand"
              />
            </div>

            {/* Logo Upload + Auto Color Extraction */}
            <div>
              <label className="block text-xs font-semibold uppercase text-slate-500 dark:text-slate-400 mb-2">
                Logo Oficial (Extrae colores automáticamente)
              </label>
              <div className="flex flex-col sm:flex-row sm:items-center gap-3.5">
                {db.settings.logoDataUrl ? (
                  <img
                    src={db.settings.logoDataUrl}
                    alt="Logo de la academia"
                    className="h-20 w-20 rounded-2xl object-cover border border-slate-200 dark:border-slate-700 bg-white shadow-xs"
                  />
                ) : (
                  <img
                    src={`${import.meta.env.BASE_URL}logo-anita-vallenilla.svg`}
                    alt="Logo de Anita Vallenilla"
                    className="h-20 w-28 rounded-2xl border border-slate-200 bg-white object-contain shadow-xs"
                  />
                )}

                <div className="flex flex-wrap gap-2">
                  <input
                    ref={logoInputRef}
                    type="file"
                    accept="image/*"
                    onChange={handleLogoUpload}
                    className="hidden"
                  />
                  <button
                    type="button"
                    onClick={() => logoInputRef.current?.click()}
                    className="inline-flex min-h-[44px] items-center gap-2 rounded-xl bg-brand px-4 text-xs sm:text-sm font-bold shadow-xs"
                  >
                    <Upload className="h-4 w-4" />
                    Subir Logo
                  </button>
                  {db.settings.logoDataUrl && (
                    <button
                      type="button"
                      onClick={() => {
                        updateSettings({ logoDataUrl: null });
                        showToast('Logo removido.', 'info');
                      }}
                      className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl border border-slate-300 dark:border-slate-700 px-3.5 text-xs font-semibold text-slate-600 dark:text-slate-300"
                    >
                      Quitar logo
                    </button>
                  )}
                </div>
              </div>
            </div>

            {/* Primary & Secondary Color Pickers */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
              <div className="rounded-2xl border border-slate-200 dark:border-slate-800 p-3 flex items-center justify-between gap-3">
                <div>
                  <p className="text-xs font-bold text-slate-800 dark:text-slate-200">
                    Color Primario
                  </p>
                  <p className="text-[11px] text-slate-500">{db.settings.primaryColor}</p>
                </div>
                <input
                  type="color"
                  aria-label="Color primario"
                  value={db.settings.primaryColor}
                  onChange={(e) => updateSettings({ primaryColor: e.target.value })}
                  className="h-11 w-14 cursor-pointer rounded-xl border-0 bg-transparent"
                />
              </div>
              <div className="rounded-2xl border border-slate-200 dark:border-slate-800 p-3 flex items-center justify-between gap-3">
                <div>
                  <p className="text-xs font-bold text-slate-800 dark:text-slate-200">
                    Color Secundario
                  </p>
                  <p className="text-[11px] text-slate-500">{db.settings.secondaryColor}</p>
                </div>
                <input
                  type="color"
                  aria-label="Color secundario"
                  value={db.settings.secondaryColor}
                  onChange={(e) => updateSettings({ secondaryColor: e.target.value })}
                  className="h-11 w-14 cursor-pointer rounded-xl border-0 bg-transparent"
                />
              </div>
            </div>

            {/* Presets */}
            <div>
              <p className="text-xs font-semibold uppercase text-slate-500 dark:text-slate-400 mb-2">
                Paletas Sugeridas
              </p>
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                {BRAND_PRESETS.map((preset) => {
                  const selected =
                    db.settings.primaryColor.toLowerCase() === preset.primary.toLowerCase();
                  return (
                    <button
                      key={preset.name}
                      type="button"
                      onClick={() =>
                        updateSettings({
                          primaryColor: preset.primary,
                          secondaryColor: preset.secondary,
                        })
                      }
                      className={`flex min-h-[44px] items-center gap-2 rounded-xl border px-3 py-2 text-left text-xs font-semibold transition-all ${
                        selected
                          ? 'border-brand bg-brand-soft'
                          : 'border-slate-200 dark:border-slate-800 hover:bg-slate-50 dark:hover:bg-slate-800'
                      }`}
                    >
                      <span
                        className="h-5 w-5 shrink-0 rounded-full border border-white/50 shadow-xs"
                        style={{
                          background: `linear-gradient(135deg, ${preset.primary}, ${preset.secondary})`,
                        }}
                      />
                      <span className="truncate">{preset.name}</span>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Light / Dark Mode */}
            <div className="pt-2 border-t border-slate-100 dark:border-slate-800">
              <p className="text-xs font-semibold uppercase text-slate-500 dark:text-slate-400 mb-2">
                Apariencia (Modo Claro / Oscuro)
              </p>
              <div className="grid grid-cols-2 gap-2.5">
                <button
                  type="button"
                  onClick={() => setTheme('light')}
                  className={`min-h-[46px] inline-flex items-center justify-center gap-2 rounded-xl border text-sm font-bold ${
                    theme === 'light'
                      ? 'border-brand bg-brand-soft'
                      : 'border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300'
                  }`}
                >
                  <Sun className="h-4 w-4" />
                  Modo Claro
                </button>
                <button
                  type="button"
                  onClick={() => setTheme('dark')}
                  className={`min-h-[46px] inline-flex items-center justify-center gap-2 rounded-xl border text-sm font-bold ${
                    theme === 'dark'
                      ? 'border-brand bg-brand-soft'
                      : 'border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300'
                  }`}
                >
                  <Moon className="h-4 w-4" />
                  Modo Oscuro
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* SECTION 2: MULTI-BRANCH CRUD */}
      {section === 'branches' && (
        <div className="space-y-3">
          <div className="flex items-center justify-between">
            <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-300">
              Administra tus sedes. Al eliminar una sede con alumnas podrás reasignarlas.
            </p>
            <button
              type="button"
              onClick={openNewBranch}
              className="inline-flex min-h-[44px] shrink-0 items-center gap-1.5 rounded-xl bg-brand px-3.5 text-xs sm:text-sm font-bold"
            >
              <Plus className="h-4 w-4" />
              Nueva Sede
            </button>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            {db.branches.map((branch) => {
              const count = db.students.filter((s) => s.branchId === branch.id).length;
              return (
                <div
                  key={branch.id}
                  className="rounded-3xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 shadow-xs"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <h3 className="text-base font-bold text-slate-900 dark:text-white truncate">
                        {branch.name}
                      </h3>
                      <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                        {branch.address || 'Sin dirección'}
                      </p>
                      {branch.phone && (
                        <p className="text-xs text-slate-500 dark:text-slate-400">
                          Tel: {branch.phone}
                        </p>
                      )}
                    </div>
                    <span className="shrink-0 rounded-full bg-brand-soft px-2.5 py-0.5 text-xs font-bold">
                      {count} alumna{count === 1 ? '' : 's'}
                    </span>
                  </div>

                  <div className="mt-3.5 flex gap-2">
                    <button
                      type="button"
                      onClick={() => openEditBranch(branch)}
                      className="min-h-[42px] flex-1 inline-flex items-center justify-center gap-1.5 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-bold text-slate-700 dark:text-slate-200"
                    >
                      <Edit3 className="h-4 w-4" />
                      Editar
                    </button>
                    <button
                      type="button"
                      disabled={db.branches.length <= 1}
                      onClick={() => initiateDeleteBranch(branch)}
                      title={
                        db.branches.length <= 1
                          ? 'Debe existir al menos una sede'
                          : 'Eliminar sede'
                      }
                      className="min-h-[42px] inline-flex items-center justify-center gap-1.5 rounded-xl border border-red-200 dark:border-red-900/60 px-3.5 text-xs font-bold text-red-600 dark:text-red-400 disabled:opacity-40"
                    >
                      <Trash2 className="h-4 w-4" />
                      Eliminar
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* SECTION 3: AGE CATEGORIES / DIVISIONS CRUD */}
      {section === 'categories' && (
        <div className="space-y-3">
          <div className="flex items-center justify-between">
            <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-300">
              Crea y personaliza las divisiones por edad y su mensualidad base.
            </p>
            <button
              type="button"
              onClick={openNewCat}
              className="inline-flex min-h-[44px] shrink-0 items-center gap-1.5 rounded-xl bg-brand px-3.5 text-xs sm:text-sm font-bold"
            >
              <Plus className="h-4 w-4" />
              Nueva División
            </button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {db.categories.map((cat) => {
              const count = db.students.filter((s) => s.categoryId === cat.id).length;
              return (
                <div
                  key={cat.id}
                  className="rounded-3xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 shadow-xs"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex items-center gap-2.5 min-w-0">
                      <span
                        className="h-4 w-4 shrink-0 rounded-full"
                        style={{ backgroundColor: cat.color }}
                      />
                      <div className="min-w-0">
                        <h3 className="text-base font-bold text-slate-900 dark:text-white truncate">
                          {cat.name}
                        </h3>
                        <p className="text-xs text-slate-500 dark:text-slate-400">
                          {cat.ageRange || 'Sin rango'} • Cuota base: {formatUsd(cat.defaultFeeUsd)}
                        </p>
                      </div>
                    </div>
                    <span className="shrink-0 rounded-full bg-slate-100 dark:bg-slate-800 px-2.5 py-0.5 text-xs font-bold text-slate-700 dark:text-slate-300">
                      {count}
                    </span>
                  </div>

                  <div className="mt-3.5 flex gap-2">
                    <button
                      type="button"
                      onClick={() => openEditCat(cat)}
                      className="min-h-[42px] flex-1 inline-flex items-center justify-center gap-1.5 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-bold text-slate-700 dark:text-slate-200"
                    >
                      <Edit3 className="h-4 w-4" />
                      Editar
                    </button>
                    <button
                      type="button"
                      disabled={db.categories.length <= 1}
                      onClick={() => setCatToDelete(cat)}
                      className="min-h-[42px] inline-flex items-center justify-center gap-1.5 rounded-xl border border-red-200 dark:border-red-900/60 px-3.5 text-xs font-bold text-red-600 dark:text-red-400 disabled:opacity-40"
                    >
                      <Trash2 className="h-4 w-4" />
                      Eliminar
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* SECTION 4: CURRENCY & WHATSAPP TEMPLATES */}
      {section === 'currency' && (
        <div className="rounded-3xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 sm:p-5 space-y-4">
          <h3 className="text-base font-bold text-slate-900 dark:text-white">
            Moneda local y tasa diaria
          </h3>
          <div className="grid grid-cols-3 gap-2.5">
            <div>
              <label className="block text-[11px] font-semibold uppercase text-slate-500 mb-1">
                Símbolo
              </label>
              <input
                type="text"
                value={db.settings.localCurrencySymbol}
                onChange={(e) => updateSettings({ localCurrencySymbol: e.target.value })}
                className="min-h-[44px] w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 text-sm font-bold"
              />
            </div>
            <div>
              <label className="block text-[11px] font-semibold uppercase text-slate-500 mb-1">
                Código
              </label>
              <input
                type="text"
                value={db.settings.localCurrencyCode}
                onChange={(e) => updateSettings({ localCurrencyCode: e.target.value })}
                className="min-h-[44px] w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 text-sm font-bold"
              />
            </div>
            <div>
              <label className="block text-[11px] font-semibold uppercase text-slate-500 mb-1">
                Tasa Bs. F / US$
              </label>
              <input
                type="text"
                inputMode="decimal"
                autoComplete="off"
                aria-label="Tasa del día en bolívares fuertes por dólar"
                value={exchangeRateDraft}
                onChange={(e) => setExchangeRateDraft(e.target.value)}
                className="min-h-[44px] w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 text-sm font-bold"
              />
            </div>
          </div>
          <button
            type="button"
            onClick={handleSaveDailyExchangeRate}
            className="min-h-[44px] w-full rounded-xl bg-brand px-4 text-sm font-bold text-white"
          >
            Guardar tasa de hoy
          </button>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            {isRateSetForToday
              ? `Tasa de hoy guardada (${formatDateShort(db.settings.exchangeRateUpdatedAt)}).`
              : db.settings.exchangeRateUpdatedAt
                ? `Última tasa guardada: ${formatDateShort(db.settings.exchangeRateUpdatedAt)}. La tasa se mantiene hasta que guardes la de otro día.`
                : 'La tasa aún no tiene fecha de vigencia. Ingresa y guarda la tasa de hoy.'}{' '}
            La tasa guardada no cambia mientras escribes ni se actualiza sola; los mensajes de cobro
            usarán este valor hasta que guardes uno nuevo.
          </p>

          <div className="pt-2 border-t border-slate-100 dark:border-slate-800 space-y-3">
            <div>
              <h3 className="text-base font-bold text-slate-900 dark:text-white">
                Plantillas de WhatsApp (1 Clic)
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Variables: <code>[Representante]</code>, <code>[Alumna]</code>, <code>[Concepto]</code>,{' '}
                <code>[Academia]</code>, <code>[MontoUSD]</code>, <code>[MontoBs]</code>, <code>[Tasa]</code>.
                {' '}<code>[Monto]</code> se conserva como monto en dólares.
              </p>
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1">
                Recordatorio de Mensualidad
              </label>
              <textarea
                rows={3}
                value={db.settings.whatsappTemplateTuition}
                onChange={(e) => updateSettings({ whatsappTemplateTuition: e.target.value })}
                className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-xs sm:text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1">
                Recordatorio de Vestuario / Evento
              </label>
              <textarea
                rows={3}
                value={db.settings.whatsappTemplateCostume}
                onChange={(e) => updateSettings({ whatsappTemplateCostume: e.target.value })}
                className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-xs sm:text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1">
                Recibo / Confirmación de Pago
              </label>
              <textarea
                rows={3}
                value={db.settings.whatsappTemplateReceipt}
                onChange={(e) => updateSettings({ whatsappTemplateReceipt: e.target.value })}
                className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-xs sm:text-sm"
              />
            </div>
          </div>
        </div>
      )}

      {/* SECTION 5: BACKUP, DEMO RESET & SUPABASE */}
      {section === 'data' && (
        <div className="space-y-4">
          <PwaInstallCard />

          {/* Cloud backup and account */}
          <div className="rounded-3xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 sm:p-5 space-y-3.5">
            <h3 className="text-base font-bold text-slate-900 dark:text-white">
              Respaldo y cuenta
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Los cambios se guardan en el espacio protegido de esta academia en Supabase. Los datos locales anteriores de este dispositivo no se han importado.
            </p>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              <button
                type="button"
                onClick={handleExportBackup}
                className="min-h-[44px] inline-flex items-center justify-center gap-2 rounded-xl bg-brand px-4 text-xs sm:text-sm font-bold"
              >
                <Download className="h-4 w-4" />
                Exportar Respaldo JSON
              </button>
              <input
                ref={importInputRef}
                type="file"
                accept="application/json"
                onChange={handleImportBackup}
                className="hidden"
              />
              <button
                type="button"
                onClick={() => importInputRef.current?.click()}
                className="min-h-[44px] inline-flex items-center justify-center gap-2 rounded-xl border border-slate-300 dark:border-slate-700 px-4 text-xs sm:text-sm font-bold text-slate-700 dark:text-slate-200"
              >
                <Upload className="h-4 w-4" />
                Importar Respaldo JSON
              </button>
              <button
                type="button"
                onClick={handleExportPreviousLocalBackup}
                className="min-h-[44px] inline-flex items-center justify-center gap-2 rounded-xl border border-slate-300 dark:border-slate-700 px-4 text-xs sm:text-sm font-bold text-slate-700 dark:text-slate-200"
              >
                <Download className="h-4 w-4" />
                Descargar respaldo local anterior
              </button>
              <button
                type="button"
                onClick={() => setConfirmClearData(true)}
                className="min-h-[44px] inline-flex items-center justify-center gap-2 rounded-xl border border-red-200 dark:border-red-900 bg-red-50 dark:bg-red-950/30 px-4 text-xs sm:text-sm font-bold text-red-700 dark:text-red-300"
              >
                <Trash2 className="h-4 w-4" />
                Vaciar Alumnas y Pagos
              </button>
            </div>
            <div className="border-t border-slate-100 pt-3 dark:border-slate-800">
              <button
                type="button"
                disabled={signOutPending}
                onClick={onSignOut}
                className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-xl border border-slate-300 px-4 text-sm font-semibold text-slate-700 disabled:opacity-60 dark:border-slate-700 dark:text-slate-200"
              >
                <LogOut className="h-4 w-4" />
                {signOutPending ? 'Cerrando sesión…' : 'Cerrar sesión'}
              </button>
            </div>
          </div>

        </div>
      )}

      {/* Modal: Create/Edit Branch */}
      <BottomSheetModal
        open={branchModalOpen}
        onClose={() => setBranchModalOpen(false)}
        title={editingBranch ? 'Editar Sede' : 'Nueva Sede'}
        maxWidthClass="sm:max-w-md"
        footer={
          <div className="flex flex-col-reverse sm:flex-row sm:justify-end gap-2">
            <button
              type="button"
              onClick={() => setBranchModalOpen(false)}
              className="min-h-[44px] rounded-xl border border-slate-300 dark:border-slate-700 px-4 text-sm font-semibold"
            >
              Cancelar
            </button>
            <button
              type="submit"
              form="branch-form"
              className="min-h-[44px] rounded-xl bg-brand px-5 text-sm font-bold"
            >
              Guardar Sede
            </button>
          </div>
        }
      >
        <form id="branch-form" onSubmit={handleSaveBranch} className="space-y-3.5">
          <div>
            <label className="block text-xs font-semibold uppercase text-slate-500 mb-1">
              Nombre de la Sede *
            </label>
            <input
              type="text"
              required
              placeholder="Ej. Sede Principal - Puerto"
              value={branchName}
              onChange={(e) => setBranchName(e.target.value)}
              className="min-h-[44px] w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 text-sm ring-brand"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold uppercase text-slate-500 mb-1">
              Dirección
            </label>
            <input
              type="text"
              placeholder="Av. Bolívar..."
              value={branchAddress}
              onChange={(e) => setBranchAddress(e.target.value)}
              className="min-h-[44px] w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 text-sm ring-brand"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold uppercase text-slate-500 mb-1">
              Teléfono de Contacto
            </label>
            <input
              type="text"
              placeholder="+58 414..."
              value={branchPhone}
              onChange={(e) => setBranchPhone(e.target.value)}
              className="min-h-[44px] w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 text-sm ring-brand"
            />
          </div>
        </form>
      </BottomSheetModal>

      {/* Strict Delete Branch Confirm (with active student validation & reassignment) */}
      <ConfirmModal
        open={Boolean(branchToDelete)}
        onClose={() => setBranchToDelete(null)}
        title={`Eliminar "${branchToDelete?.name || ''}"`}
        description={
          branchStudentsCount > 0
            ? `Esta sede tiene ${branchStudentsCount} alumna${branchStudentsCount === 1 ? '' : 's'} asignada${branchStudentsCount === 1 ? '' : 's'}. Elige qué hacer con ellas antes de eliminar:`
            : 'Esta sede no tiene alumnas asignadas. ¿Deseas eliminarla permanentemente?'
        }
        confirmLabel="Eliminar Sede"
        confirmDisabled={
          branchStudentsCount > 0 && deleteBranchAction === 'reassign' && !reassignBranchId
        }
        onConfirm={() => {
          if (!branchToDelete) return;
          deleteBranch(
            branchToDelete.id,
            branchStudentsCount > 0 && deleteBranchAction === 'reassign'
              ? reassignBranchId
              : null
          );
          showToast('Sede eliminada correctamente.', 'info');
        }}
      >
        {branchStudentsCount > 0 && (
          <div className="space-y-3 rounded-2xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-800/50 p-3">
            {remainingBranchesForDelete.length > 0 && (
              <label className="flex items-start gap-2.5 text-xs cursor-pointer">
                <input
                  type="radio"
                  name="branchDeleteAction"
                  checked={deleteBranchAction === 'reassign'}
                  onChange={() => setDeleteBranchAction('reassign')}
                  className="mt-0.5 accent-rose-600"
                />
                <div className="flex-1">
                  <span className="font-bold text-slate-800 dark:text-slate-200">
                    Reasignar alumnas y pagos a otra sede:
                  </span>
                  <select
                    disabled={deleteBranchAction !== 'reassign'}
                    value={reassignBranchId}
                    onChange={(e) => setReassignBranchId(e.target.value)}
                    className="mt-1.5 min-h-[40px] w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-2.5 text-xs font-semibold"
                  >
                    {remainingBranchesForDelete.map((b) => (
                      <option key={b.id} value={b.id}>
                        {b.name}
                      </option>
                    ))}
                  </select>
                </div>
              </label>
            )}
            <label className="flex items-start gap-2.5 text-xs cursor-pointer">
              <input
                type="radio"
                name="branchDeleteAction"
                checked={deleteBranchAction === 'cascade'}
                onChange={() => setDeleteBranchAction('cascade')}
                className="mt-0.5 accent-red-600"
              />
              <span className="font-semibold text-red-600 dark:text-red-400">
                Eliminar permanentemente las {branchStudentsCount} alumnas y sus pagos asociados
              </span>
            </label>
          </div>
        )}
      </ConfirmModal>

      {/* Modal: Create / Edit Category */}
      <BottomSheetModal
        open={catModalOpen}
        onClose={() => setCatModalOpen(false)}
        title={editingCategory ? 'Editar División' : 'Nueva División por Edad'}
        maxWidthClass="sm:max-w-md"
        footer={
          <div className="flex flex-col-reverse sm:flex-row sm:justify-end gap-2">
            <button
              type="button"
              onClick={() => setCatModalOpen(false)}
              className="min-h-[44px] rounded-xl border border-slate-300 dark:border-slate-700 px-4 text-sm font-semibold"
            >
              Cancelar
            </button>
            <button
              type="submit"
              form="cat-form"
              className="min-h-[44px] rounded-xl bg-brand px-5 text-sm font-bold"
            >
              Guardar División
            </button>
          </div>
        }
      >
        <form id="cat-form" onSubmit={handleSaveCategory} className="space-y-3.5">
          <div>
            <label className="block text-xs font-semibold uppercase text-slate-500 mb-1">
              Nombre de la División *
            </label>
            <input
              type="text"
              required
              placeholder="Ej. Infantil, Pre-Ballet, Juvenil..."
              value={catName}
              onChange={(e) => setCatName(e.target.value)}
              className="min-h-[44px] w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 text-sm ring-brand"
            />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold uppercase text-slate-500 mb-1">
                Rango de Edad
              </label>
              <input
                type="text"
                placeholder="Ej. 6 - 9 años"
                value={catAgeRange}
                onChange={(e) => setCatAgeRange(e.target.value)}
                className="min-h-[44px] w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 text-sm ring-brand"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold uppercase text-slate-500 mb-1">
                Mensualidad Base ($)
              </label>
              <input
                type="number"
                step="0.01"
                min="0"
                value={catDefaultFee}
                onChange={(e) => setCatDefaultFee(e.target.value)}
                className="min-h-[44px] w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 text-sm font-bold ring-brand"
              />
            </div>
          </div>
          <div className="flex items-center justify-between rounded-xl border border-slate-200 dark:border-slate-700 p-3">
            <span className="text-xs font-bold">Color de Etiqueta</span>
            <input
              type="color"
              value={catColor}
              onChange={(e) => setCatColor(e.target.value)}
              className="h-10 w-12 cursor-pointer border-0 bg-transparent"
            />
          </div>
        </form>
      </BottomSheetModal>

      {/* Delete Category Confirm */}
      <ConfirmModal
        open={Boolean(catToDelete)}
        onClose={() => setCatToDelete(null)}
        title={`Eliminar División "${catToDelete?.name || ''}"`}
        description="Si hay alumnas en esta división, se reasignarán automáticamente a la primera división disponible."
        confirmLabel="Eliminar División"
        onConfirm={() => {
          if (catToDelete) {
            deleteCategory(catToDelete.id);
            showToast('División eliminada.', 'info');
          }
        }}
      />

      {/* Clear Operational Data Confirm */}
      <ConfirmModal
        open={confirmClearData}
        onClose={() => setConfirmClearData(false)}
        title="Vaciar Alumnas, Pagos y Eventos"
        description="Se eliminarán todas las alumnas, pagos, eventos y vestuarios para comenzar desde cero conservando tu logo y configuración."
        confirmLabel="Vaciar Todo"
        onConfirm={() => {
          clearOperationalData();
          showToast('Datos operativos vaciados.', 'info');
        }}
      />
    </div>
  );
};
