import type { SupabaseClient } from '@supabase/supabase-js';
import type { AcademySettings, AppDatabase } from '../types';
import { createEmptyDatabase } from '../services/storageAdapter';
import { createSeedDatabase } from '../data/seedData';

type CloudRow = Record<string, unknown>;

function isRecord(value: unknown): value is CloudRow {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function readText(row: CloudRow, key: string, fallback = ''): string {
  return typeof row[key] === 'string' ? row[key] as string : fallback;
}

function readNumber(row: CloudRow, key: string, fallback: number): number {
  const value = Number(row[key]);
  return Number.isFinite(value) ? value : fallback;
}

function sanitizeDatabase(db: AppDatabase): AppDatabase {
  return {
    ...db,
    settings: {
      ...db.settings,
      storageMode: 'supabase',
      supabaseUrl: '',
      supabaseAnonKey: '',
    },
  };
}

function normalizeSnapshot(value: unknown, fallback: AppDatabase): AppDatabase {
  if (!isRecord(value)) return fallback;
  const settings = isRecord(value.settings)
    ? { ...fallback.settings, ...value.settings }
    : fallback.settings;

  return sanitizeDatabase({
    settings: {
      ...settings,
      id: fallback.settings.id,
      storageMode: 'supabase',
      supabaseUrl: '',
      supabaseAnonKey: '',
    } as AcademySettings,
    branches: Array.isArray(value.branches) ? value.branches as AppDatabase['branches'] : fallback.branches,
    categories: Array.isArray(value.categories) ? value.categories as AppDatabase['categories'] : fallback.categories,
    students: Array.isArray(value.students) ? value.students as AppDatabase['students'] : fallback.students,
    payments: Array.isArray(value.payments) ? value.payments as AppDatabase['payments'] : fallback.payments,
    events: Array.isArray(value.events) ? value.events as AppDatabase['events'] : fallback.events,
    costumes: Array.isArray(value.costumes) ? value.costumes as AppDatabase['costumes'] : fallback.costumes,
  });
}

export async function loadAcademyDatabase(
  client: SupabaseClient,
  academiaId: string
): Promise<{ database: AppDatabase; revision: number }> {
  const [academyResult, settingsResult, snapshotResult] = await Promise.all([
    client
      .from('academias')
      .select('id, nombre, color_primario, color_secundario')
      .eq('id', academiaId)
      .single(),
    client
      .from('academy_settings')
      .select('name, logo_data_url, primary_color, secondary_color, local_currency_symbol, local_currency_code, default_exchange_rate, exchange_rate_updated_at, whatsapp_template_tuition, whatsapp_template_costume, whatsapp_template_receipt')
      .eq('academia_id', academiaId)
      .single(),
    client
      .from('academy_snapshots')
      .select('data, revision')
      .eq('academia_id', academiaId)
      .maybeSingle(),
  ]);

  if (academyResult.error) throw academyResult.error;
  if (settingsResult.error) throw settingsResult.error;
  if (snapshotResult.error) throw snapshotResult.error;

  const academy = academyResult.data as CloudRow;
  const cloudSettings = settingsResult.data as CloudRow;
  const seedSettings = createSeedDatabase().settings;
  const settings: AcademySettings = {
    ...seedSettings,
    id: academiaId,
    name: readText(cloudSettings, 'name', readText(academy, 'nombre', seedSettings.name)),
    logoDataUrl: typeof cloudSettings.logo_data_url === 'string' ? cloudSettings.logo_data_url : null,
    primaryColor: readText(cloudSettings, 'primary_color', readText(academy, 'color_primario', seedSettings.primaryColor)),
    secondaryColor: readText(cloudSettings, 'secondary_color', readText(academy, 'color_secundario', seedSettings.secondaryColor)),
    localCurrencySymbol: readText(cloudSettings, 'local_currency_symbol', seedSettings.localCurrencySymbol),
    localCurrencyCode: readText(cloudSettings, 'local_currency_code', seedSettings.localCurrencyCode),
    defaultExchangeRate: readNumber(cloudSettings, 'default_exchange_rate', seedSettings.defaultExchangeRate),
    exchangeRateUpdatedAt: readText(cloudSettings, 'exchange_rate_updated_at'),
    whatsappTemplateTuition: readText(cloudSettings, 'whatsapp_template_tuition', seedSettings.whatsappTemplateTuition),
    whatsappTemplateCostume: readText(cloudSettings, 'whatsapp_template_costume', seedSettings.whatsappTemplateCostume),
    whatsappTemplateReceipt: readText(cloudSettings, 'whatsapp_template_receipt', seedSettings.whatsappTemplateReceipt),
    storageMode: 'supabase',
    supabaseUrl: '',
    supabaseAnonKey: '',
  };
  const emptyDatabase = createEmptyDatabase(settings, []);
  const snapshot = snapshotResult.data as CloudRow | null;

  if (!snapshot) {
    return { database: emptyDatabase, revision: 0 };
  }

  const revision = readNumber(snapshot, 'revision', 0);
  return {
    database: normalizeSnapshot(snapshot.data, emptyDatabase),
    revision,
  };
}

export async function saveAcademyDatabase(
  client: SupabaseClient,
  academiaId: string,
  database: AppDatabase,
  expectedRevision: number
): Promise<number> {
  const { data, error } = await client.rpc('save_academy_snapshot', {
    p_academia_id: academiaId,
    p_data: sanitizeDatabase(database),
    p_expected_revision: expectedRevision,
  });

  if (error) throw error;
  const revision = Number(data);
  if (!Number.isSafeInteger(revision) || revision <= expectedRevision) {
    throw new Error('Supabase no confirmó la revisión guardada. Recarga antes de seguir editando.');
  }
  return revision;
}
