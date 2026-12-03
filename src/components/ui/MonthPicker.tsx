import React from 'react';
import { Calendar, ChevronLeft, ChevronRight } from 'lucide-react';
import { formatMonthLabel, shiftMonthStr } from '../../utils/billing';

interface MonthPickerProps {
  month: string;
  onChange: (nextMonth: string) => void;
}

export const MonthPicker: React.FC<MonthPickerProps> = ({ month, onChange }) => {
  return (
    <div className="inline-flex items-center rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-1 shadow-xs">
      <button
        type="button"
        onClick={() => onChange(shiftMonthStr(month, -1))}
        aria-label="Mes anterior"
        className="flex h-10 w-10 items-center justify-center rounded-xl text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
      >
        <ChevronLeft className="h-5 w-5" />
      </button>
      <div className="flex items-center gap-2 px-3 min-w-[148px] justify-center">
        <Calendar className="h-4 w-4 text-brand shrink-0" />
        <span className="text-sm font-semibold text-slate-900 dark:text-slate-100 whitespace-nowrap">
          {formatMonthLabel(month)}
        </span>
      </div>
      <button
        type="button"
        onClick={() => onChange(shiftMonthStr(month, 1))}
        aria-label="Mes siguiente"
        className="flex h-10 w-10 items-center justify-center rounded-xl text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
      >
        <ChevronRight className="h-5 w-5" />
      </button>
    </div>
  );
};
