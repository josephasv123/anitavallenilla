import React from 'react';
import {
  Building2,
  CreditCard,
  LayoutDashboard,
  Moon,
  Settings,
  Sparkles,
  Sun,
  Users,
} from 'lucide-react';
import { useApp } from '../../context/AppContext';
import type { AppTab } from '../../types';

interface SidebarProps {
  pendingVerificationCount: number;
}

export const Sidebar: React.FC<SidebarProps> = ({ pendingVerificationCount }) => {
  const {
    db,
    theme,
    toggleTheme,
    activeTab,
    setActiveTab,
    selectedBranchId,
    setSelectedBranchId,
  } = useApp();

  const items: Array<{ id: AppTab; label: string; icon: React.ReactNode; badge?: number }> = [
    { id: 'dashboard', label: 'Inicio', icon: <LayoutDashboard className="h-5 w-5" /> },
    { id: 'students', label: 'Alumnas', icon: <Users className="h-5 w-5" /> },
    {
      id: 'payments',
      label: 'Pagos',
      icon: <CreditCard className="h-5 w-5" />,
      badge: pendingVerificationCount,
    },
    { id: 'events', label: 'Vestuarios', icon: <Sparkles className="h-5 w-5" /> },
    { id: 'settings', label: 'Ajustes', icon: <Settings className="h-5 w-5" /> },
  ];

  return (
    <aside className="hidden min-h-screen w-[260px] shrink-0 flex-col bg-brand-gradient px-4 py-6 text-white md:sticky md:top-0 md:flex md:h-screen">
      <button
        type="button"
        onClick={() => setActiveTab('dashboard')}
        className="flex min-h-[64px] items-center gap-3 rounded-2xl px-2 text-left"
      >
        <img
          src={db.settings.logoDataUrl || `${import.meta.env.BASE_URL}logo-anita-vallenilla.svg`}
          alt=""
          className="h-12 w-14 shrink-0 rounded-xl bg-white object-contain p-0.5 shadow-sm"
        />
        <span className="min-w-0">
          <span className="block truncate text-sm font-bold">{db.settings.name}</span>
          <span className="mt-0.5 block text-xs text-white/70">Control administrativo</span>
        </span>
      </button>

      <nav aria-label="Navegación principal" className="mt-10 space-y-1.5">
        {items.map((item) => {
          const active = activeTab === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => setActiveTab(item.id)}
              className={`flex min-h-[48px] w-full items-center gap-3 rounded-xl px-3.5 text-sm font-semibold transition-colors duration-150 ${
                active
                  ? 'bg-white/18 text-white shadow-sm'
                  : 'text-white/75 hover:bg-white/10 hover:text-white'
              }`}
            >
              {item.icon}
              <span className="flex-1 text-left">{item.label}</span>
              {item.badge !== undefined && item.badge > 0 && (
                <span className="min-w-6 rounded-full bg-white/20 px-1.5 py-0.5 text-center text-xs font-bold text-white">
                  {item.badge > 99 ? '99+' : item.badge}
                </span>
              )}
            </button>
          );
        })}
      </nav>

      <div className="mt-auto space-y-3 border-t border-white/15 pt-5">
        <label className="flex min-h-11 items-center gap-2.5 rounded-xl bg-white/10 px-3">
          <Building2 className="h-4 w-4 shrink-0 text-white/75" />
          <select
            aria-label="Seleccionar sede"
            value={selectedBranchId}
            onChange={(event) => setSelectedBranchId(event.target.value)}
            className="min-w-0 flex-1 appearance-none bg-transparent text-xs font-semibold text-white outline-none"
          >
            <option value="all" className="text-slate-900">Todas las sedes</option>
            {db.branches.map((branch) => (
              <option key={branch.id} value={branch.id} className="text-slate-900">
                {branch.name}
              </option>
            ))}
          </select>
        </label>
        <button
          type="button"
          onClick={toggleTheme}
          className="flex min-h-11 w-full items-center gap-3 rounded-xl px-3 text-sm font-medium text-white/75 transition hover:bg-white/10 hover:text-white"
        >
          {theme === 'dark' ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
          {theme === 'dark' ? 'Cambiar a modo claro' : 'Cambiar a modo oscuro'}
        </button>
      </div>
    </aside>
  );
};
