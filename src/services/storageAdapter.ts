import type { AppDatabase, ThemeMode } from '../types';
import { createSeedDatabase } from '../data/seedData';

const DB_STORAGE_KEY = 'danzagest_db_v1';
const THEME_STORAGE_KEY = 'danzagest_theme_v1';

export function loadDatabase(): AppDatabase {
  try {
    const raw = localStorage.getItem(DB_STORAGE_KEY);
    if (!raw) {
      const seed = createSeedDatabase();
      saveDatabase(seed);
      return seed;
    }
    const parsed = JSON.parse(raw) as Partial<AppDatabase>;
    const seed = createSeedDatabase();
    const savedSettings = parsed.settings ?? seed.settings;
    return {
      settings: {
        ...seed.settings,
        ...savedSettings,
        exchangeRateUpdatedAt:
          typeof savedSettings.exchangeRateUpdatedAt === 'string'
            ? savedSettings.exchangeRateUpdatedAt
            : '',
      },
      branches: Array.isArray(parsed.branches) ? parsed.branches : seed.branches,
      categories: Array.isArray(parsed.categories) ? parsed.categories : seed.categories,
      students: Array.isArray(parsed.students) ? parsed.students : seed.students,
      payments: Array.isArray(parsed.payments) ? parsed.payments : seed.payments,
      events: Array.isArray(parsed.events) ? parsed.events : seed.events,
      costumes: Array.isArray(parsed.costumes) ? parsed.costumes : seed.costumes,
    };
  } catch {
    const seed = createSeedDatabase();
    saveDatabase(seed);
    return seed;
  }
}

export function readSavedLocalDatabase(): AppDatabase | null {
  const raw = localStorage.getItem(DB_STORAGE_KEY);
  if (!raw) return null;
  const parsed = JSON.parse(raw) as Partial<AppDatabase>;
  if (
    !parsed.settings ||
    !Array.isArray(parsed.branches) ||
    !Array.isArray(parsed.categories) ||
    !Array.isArray(parsed.students) ||
    !Array.isArray(parsed.payments) ||
    !Array.isArray(parsed.events) ||
    !Array.isArray(parsed.costumes)
  ) {
    throw new Error('El respaldo local anterior está incompleto o dañado.');
  }
  return parsed as AppDatabase;
}

export function saveDatabase(db: AppDatabase): void {
  try {
    localStorage.setItem(DB_STORAGE_KEY, JSON.stringify(db));
  } catch (err) {
    console.error('Error guardando datos en localStorage:', err);
  }
}

export function resetToSeedDatabase(): AppDatabase {
  const seed = createSeedDatabase();
  saveDatabase(seed);
  return seed;
}

export function createEmptyDatabase(
  currentSettings: AppDatabase['settings'],
  currentBranches: AppDatabase['branches']
): AppDatabase {
  const fallbackBranch =
    currentBranches.length > 0
      ? currentBranches[0]
      : {
          id: 'branch_main',
          name: 'Sede Principal',
          address: '',
          phone: '',
          active: true,
          createdAt: new Date().toISOString(),
        };

  const empty: AppDatabase = {
    settings: currentSettings,
    branches: [fallbackBranch],
    categories: [
      {
        id: 'cat_general',
        name: 'General',
        ageRange: 'Todas las edades',
        color: currentSettings.primaryColor,
        defaultFeeUsd: 40,
        createdAt: new Date().toISOString(),
      },
    ],
    students: [],
    payments: [],
    events: [],
    costumes: [],
  };
  return empty;
}

export function loadThemeMode(): ThemeMode {
  try {
    const saved = localStorage.getItem(THEME_STORAGE_KEY);
    if (saved === 'light' || saved === 'dark') return saved;
  } catch {
    // ignore
  }
  return 'light';
}

export function saveThemeMode(theme: ThemeMode): void {
  try {
    localStorage.setItem(THEME_STORAGE_KEY, theme);
  } catch {
    // ignore
  }
}
