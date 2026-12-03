import React, { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react';
import type {
  AcademySettings,
  AppDatabase,
  AppTab,
  Branch,
  Category,
  Costume,
  DanceEvent,
  Payment,
  PaymentAuditEntry,
  Student,
  ThemeMode,
} from '../types';
import {
  createEmptyDatabase,
  loadDatabase,
  loadThemeMode,
  saveDatabase,
  saveThemeMode,
} from '../services/storageAdapter';
import { getCurrentMonthStr, generateId } from '../utils/billing';
import { getAcademyThemeColors } from '../utils/colorExtractor';

export interface ToastItem {
  id: string;
  message: string;
  variant: 'success' | 'error' | 'info';
}

interface AppContextValue {
  db: AppDatabase;
  theme: ThemeMode;
  toggleTheme: () => void;
  setTheme: (theme: ThemeMode) => void;
  activeTab: AppTab;
  setActiveTab: (tab: AppTab) => void;
  selectedBranchId: string;
  setSelectedBranchId: (id: string) => void;
  selectedMonth: string;
  setSelectedMonth: (month: string) => void;
  toasts: ToastItem[];
  showToast: (message: string, variant?: ToastItem['variant']) => void;
  updateSettings: (partial: Partial<AcademySettings>) => void;
  addBranch: (input: Omit<Branch, 'id' | 'createdAt'>) => Branch;
  updateBranch: (id: string, partial: Partial<Branch>) => void;
  deleteBranch: (id: string, reassignToBranchId?: string | null) => void;
  addCategory: (input: Omit<Category, 'id' | 'createdAt'>) => Category;
  updateCategory: (id: string, partial: Partial<Category>) => void;
  deleteCategory: (id: string, reassignToCategoryId?: string) => void;
  addStudent: (input: Omit<Student, 'id' | 'createdAt'>) => Student;
  updateStudent: (id: string, partial: Partial<Student>) => void;
  deleteStudent: (id: string) => void;
  addPayment: (
    input: Omit<Payment, 'id' | 'createdAt' | 'auditLog' | 'confirmedAt'> & {
      confirmImmediately?: boolean;
    }
  ) => Payment;
  editPayment: (
    id: string,
    updates: Partial<
      Pick<
        Payment,
        | 'amountUsd'
        | 'currency'
        | 'localAmount'
        | 'exchangeRate'
        | 'method'
        | 'reference'
        | 'paymentDate'
        | 'notes'
        | 'billingMonth'
        | 'eventId'
        | 'costumeId'
      >
    >
  ) => void;
  confirmPayment: (id: string) => void;
  rejectPayment: (id: string, reason?: string) => void;
  revertPayment: (id: string, reason: string) => void;
  deletePaymentRecord: (id: string) => void;
  addEvent: (input: Omit<DanceEvent, 'id' | 'createdAt'>) => DanceEvent;
  updateEvent: (id: string, partial: Partial<DanceEvent>) => void;
  toggleEventArchive: (id: string) => void;
  deleteEvent: (id: string) => void;
  addCostume: (input: Omit<Costume, 'id' | 'createdAt'>) => Costume;
  updateCostume: (id: string, partial: Partial<Costume>) => void;
  deleteCostume: (id: string) => void;
  clearOperationalData: () => void;
  importDatabase: (incoming: AppDatabase) => void;
}

const AppContext = createContext<AppContextValue | null>(null);

export const AppProvider: React.FC<{
  children: React.ReactNode;
  initialDatabase?: AppDatabase;
  onDatabaseChange?: (database: AppDatabase) => void;
}> = ({ children, initialDatabase, onDatabaseChange }) => {
  const [db, setDb] = useState<AppDatabase>(() => initialDatabase ?? loadDatabase());
  const previousDatabaseRef = useRef(db);
  const [theme, setThemeState] = useState<ThemeMode>(() => loadThemeMode());
  const [activeTab, setActiveTab] = useState<AppTab>('dashboard');
  const [selectedBranchId, setSelectedBranchId] = useState<string>('all');
  const [selectedMonth, setSelectedMonth] = useState<string>(() => getCurrentMonthStr());
  const [toasts, setToasts] = useState<ToastItem[]>([]);

  const showToast = useCallback((message: string, variant: ToastItem['variant'] = 'success') => {
    const id = generateId('toast');
    setToasts((prev) => [...prev, { id, message, variant }]);
    setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 3400);
  }, []);

  useEffect(() => {
    if (previousDatabaseRef.current === db) return;
    previousDatabaseRef.current = db;
    if (onDatabaseChange) {
      onDatabaseChange(db);
    } else {
      saveDatabase(db);
    }
  }, [db, onDatabaseChange]);

  useEffect(() => {
    saveThemeMode(theme);
    const root = document.documentElement;
    if (theme === 'dark') {
      root.classList.add('dark');
    } else {
      root.classList.remove('dark');
    }
  }, [theme]);

  useEffect(() => {
    const root = document.documentElement;
    const colors = getAcademyThemeColors(db.settings.primaryColor || '#7b1e3a', theme);
    for (const [property, value] of Object.entries(colors)) {
      root.style.setProperty(property, value);
    }

    const metaTheme = document.querySelector('meta[name="theme-color"]');
    if (metaTheme) {
      metaTheme.setAttribute('content', theme === 'dark' ? '#17090f' : db.settings.primaryColor);
    }
  }, [db.settings.primaryColor, theme]);

  const setTheme = useCallback((next: ThemeMode) => setThemeState(next), []);
  const toggleTheme = useCallback(
    () => setThemeState((prev) => (prev === 'light' ? 'dark' : 'light')),
    []
  );

  const updateSettings = useCallback((partial: Partial<AcademySettings>) => {
    setDb((prev) => ({
      ...prev,
      settings: { ...prev.settings, ...partial },
    }));
  }, []);

  const addBranch = useCallback((input: Omit<Branch, 'id' | 'createdAt'>): Branch => {
    const created: Branch = {
      ...input,
      id: generateId('branch'),
      createdAt: new Date().toISOString(),
    };
    setDb((prev) => ({ ...prev, branches: [...prev.branches, created] }));
    return created;
  }, []);

  const updateBranch = useCallback((id: string, partial: Partial<Branch>) => {
    setDb((prev) => ({
      ...prev,
      branches: prev.branches.map((b) => (b.id === id ? { ...b, ...partial } : b)),
    }));
  }, []);

  const deleteBranch = useCallback(
    (id: string, reassignToBranchId?: string | null) => {
      setDb((prev) => {
        const remainingBranches = prev.branches.filter((b) => b.id !== id);
        let nextStudents = prev.students;
        let nextPayments = prev.payments;

        if (reassignToBranchId) {
          nextStudents = prev.students.map((s) =>
            s.branchId === id ? { ...s, branchId: reassignToBranchId } : s
          );
          nextPayments = prev.payments.map((p) =>
            p.branchId === id ? { ...p, branchId: reassignToBranchId } : p
          );
        } else {
          const removedStudentIds = new Set(
            prev.students.filter((s) => s.branchId === id).map((s) => s.id)
          );
          nextStudents = prev.students.filter((s) => s.branchId !== id);
          nextPayments = prev.payments.filter(
            (p) => p.branchId !== id && !removedStudentIds.has(p.studentId)
          );
        }

        const nextEvents = prev.events.map((e) =>
          e.branchId === id ? { ...e, branchId: reassignToBranchId || 'all' } : e
        );

        return {
          ...prev,
          branches: remainingBranches,
          students: nextStudents,
          payments: nextPayments,
          events: nextEvents,
        };
      });
      if (selectedBranchId === id) {
        setSelectedBranchId('all');
      }
    },
    [selectedBranchId]
  );

  const addCategory = useCallback((input: Omit<Category, 'id' | 'createdAt'>): Category => {
    const created: Category = {
      ...input,
      id: generateId('cat'),
      createdAt: new Date().toISOString(),
    };
    setDb((prev) => ({ ...prev, categories: [...prev.categories, created] }));
    return created;
  }, []);

  const updateCategory = useCallback((id: string, partial: Partial<Category>) => {
    setDb((prev) => ({
      ...prev,
      categories: prev.categories.map((c) => (c.id === id ? { ...c, ...partial } : c)),
    }));
  }, []);

  const deleteCategory = useCallback((id: string, reassignToCategoryId?: string) => {
    setDb((prev) => {
      const remaining = prev.categories.filter((c) => c.id !== id);
      const fallbackCatId = reassignToCategoryId || remaining[0]?.id || '';
      return {
        ...prev,
        categories: remaining,
        students: prev.students.map((s) =>
          s.categoryId === id ? { ...s, categoryId: fallbackCatId } : s
        ),
      };
    });
  }, []);

  const addStudent = useCallback((input: Omit<Student, 'id' | 'createdAt'>): Student => {
    const created: Student = {
      ...input,
      id: generateId('stu'),
      createdAt: new Date().toISOString(),
    };
    setDb((prev) => ({ ...prev, students: [created, ...prev.students] }));
    return created;
  }, []);

  const updateStudent = useCallback((id: string, partial: Partial<Student>) => {
    setDb((prev) => ({
      ...prev,
      students: prev.students.map((s) => (s.id === id ? { ...s, ...partial } : s)),
    }));
  }, []);

  const deleteStudent = useCallback((id: string) => {
    setDb((prev) => ({
      ...prev,
      students: prev.students.filter((s) => s.id !== id),
      payments: prev.payments.filter((p) => p.studentId !== id),
      costumes: prev.costumes.map((c) => ({
        ...c,
        assignedStudentIds: c.assignedStudentIds.filter((sid) => sid !== id),
      })),
    }));
  }, []);

  const addPayment = useCallback(
    (
      input: Omit<Payment, 'id' | 'createdAt' | 'auditLog' | 'confirmedAt'> & {
        confirmImmediately?: boolean;
      }
    ): Payment => {
      const nowIso = new Date().toISOString();
      const { confirmImmediately, ...rest } = input;
      const finalStatus = confirmImmediately ? 'confirmed' : rest.status;

      const auditLog: PaymentAuditEntry[] = [
        {
          id: generateId('aud'),
          timestamp: nowIso,
          action: 'created',
          note: confirmImmediately
            ? 'Pago registrado y confirmado directamente.'
            : 'Pago registrado en bandeja Por Verificar.',
        },
      ];
      if (confirmImmediately) {
        auditLog.push({
          id: generateId('aud'),
          timestamp: nowIso,
          action: 'confirmed',
          note: 'Confirmación bancaria aplicada.',
        });
      }

      const created: Payment = {
        ...rest,
        id: generateId('pay'),
        status: finalStatus,
        createdAt: nowIso,
        confirmedAt: finalStatus === 'confirmed' ? nowIso : undefined,
        auditLog,
      };
      setDb((prev) => ({ ...prev, payments: [created, ...prev.payments] }));
      return created;
    },
    []
  );

  const editPayment = useCallback(
    (
      id: string,
      updates: Partial<
        Pick<
          Payment,
          | 'amountUsd'
          | 'currency'
          | 'localAmount'
          | 'exchangeRate'
          | 'method'
          | 'reference'
          | 'paymentDate'
          | 'notes'
          | 'billingMonth'
          | 'eventId'
          | 'costumeId'
        >
      >
    ) => {
      const nowIso = new Date().toISOString();
      setDb((prev) => ({
        ...prev,
        payments: prev.payments.map((p) => {
          if (p.id !== id) return p;
          const entry: PaymentAuditEntry = {
            id: generateId('aud'),
            timestamp: nowIso,
            action: 'edited',
            note: `Editado: $${p.amountUsd} -> $${updates.amountUsd ?? p.amountUsd} | Ref: ${updates.reference ?? p.reference}`,
            previousAmountUsd: p.amountUsd,
            previousReference: p.reference,
            previousDate: p.paymentDate,
          };
          return {
            ...p,
            ...updates,
            auditLog: [...p.auditLog, entry],
          };
        }),
      }));
    },
    []
  );

  const confirmPayment = useCallback((id: string) => {
    const nowIso = new Date().toISOString();
    setDb((prev) => ({
      ...prev,
      payments: prev.payments.map((p) => {
        if (p.id !== id) return p;
        return {
          ...p,
          status: 'confirmed',
          confirmedAt: nowIso,
          auditLog: [
            ...p.auditLog,
            {
              id: generateId('aud'),
              timestamp: nowIso,
              action: 'confirmed',
              note: 'Pago verificado en cuenta bancaria y aprobado.',
            },
          ],
        };
      }),
    }));
  }, []);

  const rejectPayment = useCallback((id: string, reason = 'No encontrado en estado de cuenta') => {
    const nowIso = new Date().toISOString();
    setDb((prev) => ({
      ...prev,
      payments: prev.payments.map((p) => {
        if (p.id !== id) return p;
        return {
          ...p,
          status: 'rejected',
          revertReason: reason,
          auditLog: [
            ...p.auditLog,
            {
              id: generateId('aud'),
              timestamp: nowIso,
              action: 'rejected',
              note: `Rechazado en verificación: ${reason}`,
            },
          ],
        };
      }),
    }));
  }, []);

  const revertPayment = useCallback((id: string, reason: string) => {
    const nowIso = new Date().toISOString();
    setDb((prev) => ({
      ...prev,
      payments: prev.payments.map((p) => {
        if (p.id !== id) return p;
        return {
          ...p,
          status: 'reverted',
          revertedAt: nowIso,
          revertReason: reason || 'Revertido por administrador',
          auditLog: [
            ...p.auditLog,
            {
              id: generateId('aud'),
              timestamp: nowIso,
              action: 'reverted',
              note: `Pago revertido ($${p.amountUsd} restaurados a deuda): ${reason || 'Corrección administrativa'}`,
              previousAmountUsd: p.amountUsd,
            },
          ],
        };
      }),
    }));
  }, []);

  const deletePaymentRecord = useCallback((id: string) => {
    setDb((prev) => ({
      ...prev,
      payments: prev.payments.filter(
        (p) =>
          p.id !== id ||
          (p.status !== 'pending_verification' &&
            p.status !== 'rejected')
      ),
    }));
  }, []);

  const addEvent = useCallback((input: Omit<DanceEvent, 'id' | 'createdAt'>): DanceEvent => {
    const created: DanceEvent = {
      ...input,
      id: generateId('evt'),
      createdAt: new Date().toISOString(),
    };
    setDb((prev) => ({ ...prev, events: [created, ...prev.events] }));
    return created;
  }, []);

  const updateEvent = useCallback((id: string, partial: Partial<DanceEvent>) => {
    setDb((prev) => ({
      ...prev,
      events: prev.events.map((e) => (e.id === id ? { ...e, ...partial } : e)),
    }));
  }, []);

  const toggleEventArchive = useCallback((id: string) => {
    setDb((prev) => ({
      ...prev,
      events: prev.events.map((e) => (e.id === id ? { ...e, archived: !e.archived } : e)),
    }));
  }, []);

  const deleteEvent = useCallback((id: string) => {
    setDb((prev) => {
      const costumeIdsToDelete = new Set(
        prev.costumes.filter((c) => c.eventId === id).map((c) => c.id)
      );
      return {
        ...prev,
        events: prev.events.filter((e) => e.id !== id),
        costumes: prev.costumes.filter((c) => c.eventId !== id),
        payments: prev.payments.filter(
          (p) => p.eventId !== id && (!p.costumeId || !costumeIdsToDelete.has(p.costumeId))
        ),
      };
    });
  }, []);

  const addCostume = useCallback((input: Omit<Costume, 'id' | 'createdAt'>): Costume => {
    const created: Costume = {
      ...input,
      id: generateId('cos'),
      createdAt: new Date().toISOString(),
    };
    setDb((prev) => ({ ...prev, costumes: [...prev.costumes, created] }));
    return created;
  }, []);

  const updateCostume = useCallback((id: string, partial: Partial<Costume>) => {
    setDb((prev) => ({
      ...prev,
      costumes: prev.costumes.map((c) => (c.id === id ? { ...c, ...partial } : c)),
    }));
  }, []);

  const deleteCostume = useCallback((id: string) => {
    setDb((prev) => ({
      ...prev,
      costumes: prev.costumes.filter((c) => c.id !== id),
      payments: prev.payments.filter((p) => p.costumeId !== id),
    }));
  }, []);

  const clearOperationalData = useCallback(() => {
    setDb((prev) => createEmptyDatabase(prev.settings, prev.branches));
    setSelectedBranchId('all');
  }, []);

  const importDatabase = useCallback((incoming: AppDatabase) => {
    setDb(incoming);
    setSelectedBranchId('all');
  }, []);

  return (
    <AppContext.Provider
      value={{
        db,
        theme,
        toggleTheme,
        setTheme,
        activeTab,
        setActiveTab,
        selectedBranchId,
        setSelectedBranchId,
        selectedMonth,
        setSelectedMonth,
        toasts,
        showToast,
        updateSettings,
        addBranch,
        updateBranch,
        deleteBranch,
        addCategory,
        updateCategory,
        deleteCategory,
        addStudent,
        updateStudent,
        deleteStudent,
        addPayment,
        editPayment,
        confirmPayment,
        rejectPayment,
        revertPayment,
        deletePaymentRecord,
        addEvent,
        updateEvent,
        toggleEventArchive,
        deleteEvent,
        addCostume,
        updateCostume,
        deleteCostume,
        clearOperationalData,
        importDatabase,
      }}
    >
      {children}
    </AppContext.Provider>
  );
};

export function useApp(): AppContextValue {
  const ctx = useContext(AppContext);
  if (!ctx) throw new Error('useApp debe usarse dentro de AppProvider');
  return ctx;
}
