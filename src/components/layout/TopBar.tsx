import React from 'react';
import { Building2, ChevronDown } from 'lucide-react';
import { useApp } from '../../context/AppContext';

export const TopBar: React.FC = () => {
  const { db, selectedBranchId, setSelectedBranchId } = useApp();

  return (
    <header className="sticky top-0 z-30 border-b border-[var(--border)] bg-[color-mix(in_srgb,var(--surface)_94%,transparent)] pt-safe backdrop-blur-md md:hidden">
      <div className="mx-auto flex min-h-14 max-w-[1200px] items-center justify-between gap-2 px-4 pb-2 pt-1.5">
        <div className="flex min-w-0 items-center gap-2.5">
          <img
            src={db.settings.logoDataUrl || `${import.meta.env.BASE_URL}logo-anita-vallenilla.svg`}
            alt=""
            className="h-9 w-11 shrink-0 rounded-lg bg-white object-contain shadow-sm"
          />
          <span className="truncate text-sm font-bold text-[var(--text)]">{db.settings.name}</span>
        </div>
        <label className="relative flex h-10 max-w-[46%] shrink-0 items-center gap-1.5 rounded-xl bg-[var(--surface-2)] pl-2.5 pr-2">
          <Building2 className="h-4 w-4 shrink-0 text-brand" />
          <select
            aria-label="Seleccionar sede"
            value={selectedBranchId}
            onChange={(event) => setSelectedBranchId(event.target.value)}
            className="min-w-0 appearance-none bg-transparent pr-4 text-xs font-semibold text-[var(--text)] outline-none"
          >
            <option value="all">Todas las sedes</option>
            {db.branches.map((branch) => (
              <option key={branch.id} value={branch.id}>
                {branch.name}
              </option>
            ))}
          </select>
          <ChevronDown className="pointer-events-none absolute right-1 h-3.5 w-3.5 text-[var(--text-muted)]" />
        </label>
      </div>
    </header>
  );
};
