import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { Session, SupabaseClient } from '@supabase/supabase-js';
import { getSupabaseClient } from '../../lib/supabaseConfig';
import { loadAcademyDatabase, saveAcademyDatabase } from '../../lib/supabaseCloud';
import type { AppDatabase } from '../../types';
import { AppProvider } from '../../context/AppContext';

interface Profile {
  id: string;
  academia_id: string;
  rol: string;
  nombre: string;
}

interface CloudState {
  profile: Profile;
  database: AppDatabase;
  revision: number;
}

export interface AuthenticatedGateProps {
  onSignOut: () => void;
  signOutPending: boolean;
}

interface AuthGateProps {
  children: (props: AuthenticatedGateProps) => React.ReactNode;
}

function messageFromError(error: unknown): string {
  return error instanceof Error ? error.message : 'Ocurrió un error inesperado. Intenta de nuevo.';
}

function createSlug(value: string): string {
  return value
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '');
}

export const AuthGate: React.FC<AuthGateProps> = ({ children }) => {
  const client = useMemo(() => getSupabaseClient(), []);
  const [session, setSession] = useState<Session | null>(null);
  const [authLoading, setAuthLoading] = useState(true);
  const [profileLoading, setProfileLoading] = useState(false);
  const [profile, setProfile] = useState<Profile | null>(null);
  const [cloudState, setCloudState] = useState<CloudState | null>(null);
  const [gateError, setGateError] = useState('');
  const [syncError, setSyncError] = useState('');
  const [signOutError, setSignOutError] = useState('');
  const [signingOut, setSigningOut] = useState(false);
  const revisionRef = useRef(0);
  const saveQueueRef = useRef<Promise<void>>(Promise.resolve());
  const hasSyncFailureRef = useRef(false);
  const activeUserIdRef = useRef<string | null>(null);
  const activeAcademiaIdRef = useRef<string | null>(null);
  const pendingDatabaseRef = useRef<AppDatabase | null>(null);
  const saveTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    if (!client) {
      setAuthLoading(false);
      return;
    }

    let active = true;
    const { data: authListener } = client.auth.onAuthStateChange((_event, nextSession) => {
      if (!active) return;
      const nextUserId = nextSession?.user.id ?? null;
      if (activeUserIdRef.current === nextUserId) {
        setAuthLoading(false);
        return;
      }
      activeUserIdRef.current = nextUserId;
      activeAcademiaIdRef.current = null;
      if (saveTimerRef.current) clearTimeout(saveTimerRef.current);
      saveTimerRef.current = null;
      pendingDatabaseRef.current = null;
      setSession(nextSession);
      setProfile(null);
      setCloudState(null);
      setGateError('');
      setSyncError('');
      setSigningOut(false);
      hasSyncFailureRef.current = false;
      setAuthLoading(false);
    });

    client.auth.getSession().then(({ data, error }) => {
      if (!active) return;
      if (error) {
        setGateError(error.message);
      } else {
        activeUserIdRef.current = data.session?.user.id ?? null;
        setSession(data.session);
      }
      setAuthLoading(false);
    }).catch((error: unknown) => {
      if (!active) return;
      setGateError(messageFromError(error));
      setAuthLoading(false);
    });

    return () => {
      active = false;
      authListener.subscription.unsubscribe();
    };
  }, [client]);

  useEffect(() => {
    if (!client || !session) {
      setProfile(null);
      setCloudState(null);
      setProfileLoading(false);
      return;
    }

    let active = true;
    setProfileLoading(true);
    setGateError('');
    setCloudState(null);

    const loadAccount = async () => {
      const { data, error } = await client
        .from('perfiles')
        .select('id, academia_id, rol, nombre')
        .eq('id', session.user.id)
        .maybeSingle();
      if (error) throw error;

      if (!data) {
        if (active) {
          setProfile(null);
          setProfileLoading(false);
        }
        return;
      }

      const currentProfile = data as Profile;
      if (active) setProfile(currentProfile);
      if (currentProfile.rol !== 'admin') {
        if (active) setProfileLoading(false);
        return;
      }

      const loaded = await loadAcademyDatabase(client, currentProfile.academia_id);
      let revision = loaded.revision;
      if (revision === 0) {
        revision = await saveAcademyDatabase(
          client,
          currentProfile.academia_id,
          loaded.database,
          0
        );
      }

      if (active) {
        activeAcademiaIdRef.current = currentProfile.academia_id;
        revisionRef.current = revision;
        setCloudState({ profile: currentProfile, database: loaded.database, revision });
        setProfileLoading(false);
      }
    };

    loadAccount().catch((error: unknown) => {
      if (!active) return;
      setGateError(messageFromError(error));
      setProfileLoading(false);
    });

    return () => {
      active = false;
    };
  }, [client, session]);

  const enqueueSave = useCallback((database: AppDatabase, academiaId: string) => {
    if (!client || hasSyncFailureRef.current) return;
    saveQueueRef.current = saveQueueRef.current
      .then(async () => {
        if (activeAcademiaIdRef.current !== academiaId) return;
        const nextRevision = await saveAcademyDatabase(
          client,
          academiaId,
          database,
          revisionRef.current
        );
        if (activeAcademiaIdRef.current === academiaId) revisionRef.current = nextRevision;
      })
      .catch((error: unknown) => {
        if (activeAcademiaIdRef.current !== academiaId) return;
        hasSyncFailureRef.current = true;
        setSyncError(messageFromError(error));
      });
  }, [client]);

  const persistDatabase = useCallback((database: AppDatabase) => {
    const academiaId = activeAcademiaIdRef.current;
    if (!academiaId || hasSyncFailureRef.current) return;
    pendingDatabaseRef.current = database;
    if (saveTimerRef.current) clearTimeout(saveTimerRef.current);
    saveTimerRef.current = setTimeout(() => {
      saveTimerRef.current = null;
      const pendingDatabase = pendingDatabaseRef.current;
      pendingDatabaseRef.current = null;
      if (pendingDatabase) enqueueSave(pendingDatabase, academiaId);
    }, 350);
  }, [enqueueSave]);

  const signOut = useCallback(async () => {
    if (!client) return;
    setSigningOut(true);
    setSignOutError('');
    if (saveTimerRef.current) clearTimeout(saveTimerRef.current);
    saveTimerRef.current = null;
    const pendingDatabase = pendingDatabaseRef.current;
    pendingDatabaseRef.current = null;
    const academiaId = activeAcademiaIdRef.current;
    if (pendingDatabase && academiaId) enqueueSave(pendingDatabase, academiaId);
    await saveQueueRef.current;
    const { error } = await client.auth.signOut();
    if (error) {
      setSignOutError(error.message);
      setSigningOut(false);
    }
  }, [client, enqueueSave]);

  if (!client) {
    return (
      <GateMessage
        title="Falta configurar Supabase"
        detail="Agrega VITE_SUPABASE_URL y VITE_SUPABASE_ANON_KEY al entorno de esta instalación. No se mostrarán datos locales ni de demostración."
      />
    );
  }

  if (authLoading) {
    return <GateMessage title="Conectando de forma segura…" detail="Verificando la sesión de la academia." />;
  }

  if (!session) {
    return <AuthScreen client={client} error={gateError} />;
  }

  if (profileLoading) {
    return <GateMessage title="Cargando academia…" detail="Validando permisos y datos protegidos." />;
  }

  if (gateError) {
    return (
      <GateMessage
        title="No se pudo cargar la cuenta"
        detail={gateError}
        action={<GateButton onClick={() => window.location.reload()}>Reintentar</GateButton>}
      />
    );
  }

  if (!profile) {
    return <AcademySetup client={client} onSignOut={signOut} />;
  }

  if (profile.rol !== 'admin') {
    return (
      <GateMessage
        title="Acceso administrativo no disponible"
        detail="Esta cuenta tiene un rol limitado. El módulo de vestuario aún no está habilitado para este sistema; no se mostrarán datos financieros."
        action={<GateButton onClick={signOut} disabled={signingOut}>Cerrar sesión</GateButton>}
      />
    );
  }

  if (!cloudState) {
    return <GateMessage title="Preparando la academia…" detail="Los registros se mantienen aislados por academia." />;
  }

  return (
    <AppProvider
      key={cloudState.profile.academia_id}
      initialDatabase={cloudState.database}
      onDatabaseChange={persistDatabase}
    >
      {syncError && (
        <div className="fixed inset-x-3 top-3 z-[100] mx-auto flex max-w-3xl flex-col gap-2 rounded-2xl border border-red-300 bg-red-50 p-4 text-sm text-red-900 shadow-xl dark:border-red-900 dark:bg-red-950 dark:text-red-100 sm:flex-row sm:items-center sm:justify-between">
          <p>
            <strong>No se guardaron los últimos cambios en Supabase:</strong> {syncError}
          </p>
          <button
            type="button"
            onClick={() => window.location.reload()}
            className="min-h-11 shrink-0 rounded-xl bg-red-800 px-4 font-bold text-white"
          >
            Recargar datos
          </button>
        </div>
      )}
      {signOutError && (
        <div role="alert" className="fixed bottom-4 left-4 z-[100] rounded-xl bg-red-800 px-4 py-3 text-sm text-white shadow-xl">
          No se pudo cerrar sesión: {signOutError}
        </div>
      )}
      {children({ onSignOut: signOut, signOutPending: signingOut })}
    </AppProvider>
  );
};

const AuthScreen: React.FC<{ client: SupabaseClient; error: string }> = ({ client, error }) => {
  const [mode, setMode] = useState<'login' | 'signup'>('login');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [formError, setFormError] = useState('');
  const [notice, setNotice] = useState('');
  const emailInputRef = useRef<HTMLInputElement>(null);

  const submit = async (event: React.FormEvent) => {
    event.preventDefault();
    setLoading(true);
    setFormError('');
    setNotice('');
    try {
      if (mode === 'login') {
        const { error: loginError } = await client.auth.signInWithPassword({ email: email.trim(), password });
        if (loginError) throw loginError;
      } else {
        const { data, error: signupError } = await client.auth.signUp({
          email: email.trim(),
          password,
          options: {
            emailRedirectTo: new URL(import.meta.env.BASE_URL, window.location.origin).toString(),
          },
        });
        if (signupError) throw signupError;
        if (!data.session) {
          setNotice('Cuenta creada. Revisa tu correo para confirmar la dirección y luego inicia sesión.');
        }
      }
    } catch (submitError: unknown) {
      setFormError(messageFromError(submitError));
    } finally {
      setLoading(false);
    }
  };

  return (
    <main className="auth-screen">
      <svg
        className="auth-art"
        viewBox="0 0 1440 900"
        preserveAspectRatio="xMidYMid slice"
        fill="none"
        aria-hidden="true"
      >
        <defs>
          <linearGradient id="auth-shape-one" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0" stopColor="#f4a6c2" stopOpacity=".62" />
            <stop offset="1" stopColor="#c93a72" stopOpacity=".12" />
          </linearGradient>
          <linearGradient id="auth-shape-two" x1="0" y1="1" x2="1" y2="0">
            <stop offset="0" stopColor="#f8ccdd" stopOpacity=".56" />
            <stop offset="1" stopColor="#962848" stopOpacity=".12" />
          </linearGradient>
        </defs>
        <g opacity=".55">
          <rect x="420" y="-20" width="12" height="280" rx="6" fill="url(#auth-shape-one)" />
          <rect x="448" y="-20" width="12" height="280" rx="6" fill="url(#auth-shape-one)" />
          <rect
            x="1280"
            y="60"
            width="75"
            height="360"
            rx="37.5"
            transform="rotate(42 1280 60)"
            fill="url(#auth-shape-one)"
          />
          <path
            d="M720 480L810 310C835 265 895 280 895 330V620"
            stroke="url(#auth-shape-two)"
            strokeWidth="14"
            strokeLinecap="round"
          />
          <path
            d="M480 920L660 660L860 920"
            stroke="url(#auth-shape-two)"
            strokeWidth="24"
            strokeLinejoin="round"
          />
          <circle cx="1220" cy="830" r="140" stroke="url(#auth-shape-one)" strokeWidth="45" />
        </g>
      </svg>

      <div className="auth-layout">
        <section className="auth-welcome" aria-labelledby="auth-welcome-title">
          <img
            src={`${import.meta.env.BASE_URL}logo-anita-vallenilla.svg`}
            alt="Academia Anita Vallenilla"
            className="auth-logo"
          />
          <div className="auth-welcome-copy">
            <p className="auth-eyebrow">Academia de baile · Venezuela</p>
            <h1 id="auth-welcome-title">¡Bienvenida!</h1>
            <span className="auth-divider" aria-hidden="true" />
            <p className="auth-description">
              Organiza alumnas, pagos y vestuarios desde un solo lugar. Más tiempo para acompañar cada paso.
            </p>
            <button
              type="button"
              className="auth-learn-button"
              onClick={() => emailInputRef.current?.focus()}
            >
              Acceder a mi cuenta
            </button>
          </div>
          <p className="auth-welcome-footnote">Tu academia, siempre en movimiento.</p>
        </section>

        <section className="auth-card" aria-labelledby="auth-form-title">
          <div className="auth-card-heading">
            <p className="auth-eyebrow">Gestión segura de academia</p>
            <h2 id="auth-form-title">
              {mode === 'login' ? <>Inicia <span>sesión</span></> : <>Crea tu <span>cuenta</span></>}
            </h2>
            <p>Ingresa con el correo vinculado a tu academia.</p>
          </div>

          <form onSubmit={submit} className="auth-form">
            <label className="auth-field">
              <span>Correo electrónico</span>
              <input
                ref={emailInputRef}
                type="email"
                required
                autoComplete="email"
                placeholder="tu@academia.com"
                value={email}
                onChange={(event) => setEmail(event.target.value)}
                className="auth-input"
              />
            </label>
            <label className="auth-field">
              <span>Contraseña</span>
              <input
                type="password"
                required
                minLength={8}
                autoComplete={mode === 'login' ? 'current-password' : 'new-password'}
                placeholder="••••••••"
                value={password}
                onChange={(event) => setPassword(event.target.value)}
                className="auth-input"
              />
            </label>
            {(formError || error) && (
              <p role="alert" className="auth-feedback auth-feedback-error">
                {formError || error}
              </p>
            )}
            {notice && (
              <p role="status" className="auth-feedback auth-feedback-success">
                {notice}
              </p>
            )}
            <button type="submit" disabled={loading} className="auth-submit">
              {loading ? 'Un momento…' : mode === 'login' ? 'Entrar al sistema' : 'Crear cuenta'}
            </button>
          </form>

          <div className="auth-switch">
            <span>{mode === 'login' ? '¿Primera vez aquí?' : '¿Ya tienes una cuenta?'}</span>
            <button
              type="button"
              onClick={() => {
                setMode((current) => current === 'login' ? 'signup' : 'login');
                setFormError('');
                setNotice('');
              }}
            >
              {mode === 'login' ? 'Crear cuenta' : 'Iniciar sesión'}
            </button>
          </div>
          <p className="auth-card-footnote">Acceso privado · Tus datos permanecen protegidos</p>
        </section>
      </div>
    </main>
  );
};

const AcademySetup: React.FC<{
  client: SupabaseClient;
  onSignOut: () => void;
}> = ({ client, onSignOut }) => {
  const [academyName, setAcademyName] = useState('');
  const [slug, setSlug] = useState('');
  const [slugEdited, setSlugEdited] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const submit = async (event: React.FormEvent) => {
    event.preventDefault();
    setLoading(true);
    setError('');
    try {
      const { error: createError } = await client.rpc('crear_academia', {
        p_nombre: academyName.trim(),
        p_slug: slug.trim(),
      });
      if (createError) throw createError;
      window.location.reload();
    } catch (setupError: unknown) {
      setError(messageFromError(setupError));
    } finally {
      setLoading(false);
    }
  };

  return (
    <main className="flex min-h-dvh items-center justify-center bg-[var(--bg)] px-4 py-8">
      <section className="w-full max-w-md rounded-[28px] border border-[var(--border)] bg-[var(--surface)] p-6 shadow-card sm:p-8">
        <p className="text-sm font-semibold text-[var(--primary)]">Último paso</p>
        <h1 className="mt-1 text-3xl font-bold text-[var(--text)]">Registra tu academia</h1>
        <p className="mt-2 text-sm text-[var(--text-muted)]">
          Se creará un espacio nuevo y aislado. No se importarán los datos guardados en este navegador.
        </p>
        <form onSubmit={submit} className="mt-6 space-y-4">
          <label className="block text-sm font-semibold text-[var(--text)]">
            Nombre de la academia
            <input
              required
              minLength={2}
              maxLength={120}
              value={academyName}
              onChange={(event) => {
                const nextName = event.target.value;
                setAcademyName(nextName);
                if (!slugEdited) setSlug(createSlug(nextName));
              }}
              className="mt-1.5 min-h-12 w-full rounded-xl border border-[var(--border)] bg-[var(--surface)] px-3.5 text-base outline-none focus:ring-2 focus:ring-[var(--primary)]"
            />
          </label>
          <label className="block text-sm font-semibold text-[var(--text)]">
            Identificador del espacio
            <input
              required
              pattern="[a-z0-9]+(-[a-z0-9]+)*"
              value={slug}
              onChange={(event) => {
                setSlugEdited(true);
                setSlug(createSlug(event.target.value));
              }}
              className="mt-1.5 min-h-12 w-full rounded-xl border border-[var(--border)] bg-[var(--surface)] px-3.5 text-base outline-none focus:ring-2 focus:ring-[var(--primary)]"
            />
          </label>
          {error && <p role="alert" className="rounded-xl bg-[var(--danger-bg)] p-3 text-sm text-[var(--danger)]">{error}</p>}
          <button
            type="submit"
            disabled={loading}
            className="min-h-12 w-full rounded-xl bg-[var(--primary)] px-4 font-bold text-[var(--on-primary)] disabled:opacity-60"
          >
            {loading ? 'Creando espacio…' : 'Crear mi academia'}
          </button>
          <GateButton onClick={onSignOut}>Cerrar sesión</GateButton>
        </form>
      </section>
    </main>
  );
};

const GateMessage: React.FC<{
  title: string;
  detail: string;
  action?: React.ReactNode;
}> = ({ title, detail, action }) => (
  <main className="flex min-h-dvh items-center justify-center bg-[var(--bg)] px-4 py-8">
    <section className="w-full max-w-lg rounded-[28px] border border-[var(--border)] bg-[var(--surface)] p-6 text-center shadow-card sm:p-8">
      <img
        src={`${import.meta.env.BASE_URL}logo-anita-vallenilla.svg`}
        alt=""
        className="mx-auto mb-5 h-16 w-28 object-contain"
      />
      <h1 className="text-2xl font-bold text-[var(--text)]">{title}</h1>
      <p className="mt-3 break-words text-sm text-[var(--text-muted)]">{detail}</p>
      {action && <div className="mt-5">{action}</div>}
    </section>
  </main>
);

const GateButton: React.FC<{
  children: React.ReactNode;
  onClick: () => void;
  disabled?: boolean;
}> = ({ children, onClick, disabled }) => (
  <button
    type="button"
    disabled={disabled}
    onClick={onClick}
    className="min-h-11 w-full rounded-xl border border-[var(--border)] px-4 text-sm font-semibold text-[var(--text)] disabled:opacity-60"
  >
    {children}
  </button>
);
