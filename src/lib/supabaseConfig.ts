import { createClient, type SupabaseClient } from '@supabase/supabase-js';

let cachedClient: SupabaseClient | null = null;
let cachedKey = '';

export function getSupabaseClient(url?: string, anonKey?: string): SupabaseClient | null {
  const finalUrl = (url || import.meta.env.VITE_SUPABASE_URL || '').trim();
  const finalKey = (anonKey || import.meta.env.VITE_SUPABASE_ANON_KEY || '').trim();

  if (!finalUrl || !finalKey) return null;

  const cacheSignature = `${finalUrl}::${finalKey}`;
  if (cachedClient && cachedKey === cacheSignature) {
    return cachedClient;
  }

  cachedClient = createClient(finalUrl, finalKey, {
    auth: { persistSession: true },
  });
  cachedKey = cacheSignature;
  return cachedClient;
}

export async function testSupabaseConnection(
  url: string,
  anonKey: string
): Promise<{ ok: boolean; message: string }> {
  const client = getSupabaseClient(url, anonKey);
  if (!client) {
    return {
      ok: false,
      message: 'Ingresa la URL del proyecto y la Anon Key de Supabase.',
    };
  }
  try {
    const { error } = await client.from('academy_settings').select('id').limit(1);
    if (error) {
      return {
        ok: false,
        message: `Conexión alcanzada, pero revisa las tablas/permisos: ${error.message}`,
      };
    }
    return {
      ok: true,
      message: 'Conexión exitosa con Supabase PostgreSQL.',
    };
  } catch (err) {
    return {
      ok: false,
      message: err instanceof Error ? err.message : 'Error de red al conectar con Supabase.',
    };
  }
}
