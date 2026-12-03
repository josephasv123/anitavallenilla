import React, { useEffect, useState } from 'react';
import { Download, Plus, Share, Smartphone, X } from 'lucide-react';
import { useApp } from '../../context/AppContext';

interface InstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed'; platform: string }>;
}

export const PwaInstallCard: React.FC = () => {
  const { db } = useApp();
  const [installPrompt, setInstallPrompt] = useState<InstallPromptEvent | null>(null);
  const [guideOpen, setGuideOpen] = useState(false);
  const [installed, setInstalled] = useState(false);
  const [dismissed, setDismissed] = useState(
    () => typeof window !== 'undefined' && window.localStorage.getItem('danzagest-install-dismissed') === '1'
  );
  const [actionError, setActionError] = useState('');

  const isIos =
    typeof navigator !== 'undefined' &&
    (/iphone|ipad|ipod/i.test(navigator.userAgent) ||
      (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1));

  useEffect(() => {
    const standaloneNavigator = navigator as Navigator & { standalone?: boolean };
    const mediaQuery = window.matchMedia('(display-mode: standalone)');
    setInstalled(mediaQuery.matches || standaloneNavigator.standalone === true);

    const onInstallPrompt = (event: Event) => {
      event.preventDefault();
      setInstallPrompt(event as InstallPromptEvent);
    };
    const onInstalled = () => {
      setInstalled(true);
      setInstallPrompt(null);
    };

    window.addEventListener('beforeinstallprompt', onInstallPrompt);
    window.addEventListener('appinstalled', onInstalled);
    return () => {
      window.removeEventListener('beforeinstallprompt', onInstallPrompt);
      window.removeEventListener('appinstalled', onInstalled);
    };
  }, []);

  const installApp = async () => {
    setActionError('');
    if (!installPrompt) {
      setGuideOpen(true);
      return;
    }

    try {
      await installPrompt.prompt();
      const choice = await installPrompt.userChoice;
      if (choice.outcome === 'accepted') setInstalled(true);
      setInstallPrompt(null);
    } catch {
      setActionError('No se pudo iniciar la instalación. Abre el menú de tu navegador y elige “Añadir a pantalla de inicio”.');
    }
  };

  const shareApp = async () => {
    setActionError('');
    if (!navigator.share) {
      setActionError('Usa el botón Compartir de Safari para continuar.');
      return;
    }
    try {
      await navigator.share({
        title: db.settings.name,
        text: `Acceso a ${db.settings.name}`,
        url: window.location.href,
      });
    } catch (error) {
      if (error instanceof Error && error.name !== 'AbortError') {
        setActionError('No se pudo abrir el menú para compartir. Inténtalo desde Safari.');
      }
    }
  };

  const dismiss = () => {
    window.localStorage.setItem('danzagest-install-dismissed', '1');
    setDismissed(true);
  };

  if (installed || dismissed) return null;

  return (
    <>
      <section className="flex items-center gap-3 rounded-2xl border border-[var(--border)] bg-[var(--surface)] px-3 py-2.5 shadow-sm">
        <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[var(--rose-100)] text-brand">
          <Smartphone className="h-4 w-4" />
        </div>
        <div className="min-w-0 flex-1">
          <p className="text-sm font-semibold text-[var(--text)]">Acceso directo en tu teléfono</p>
          <p className="hidden text-xs text-[var(--text-muted)] sm:block">
            Añade la academia a tu pantalla de inicio.
          </p>
        </div>
        <div className="flex shrink-0 items-center gap-1">
          <button
            type="button"
            onClick={installApp}
            className="inline-flex min-h-10 items-center gap-1.5 rounded-xl bg-primary px-3 text-xs font-bold text-[var(--on-primary)] transition hover:bg-[var(--primary-hover)]"
          >
            <Download className="h-3.5 w-3.5" />
            <span className="hidden sm:inline">{installPrompt ? 'Instalar' : 'Añadir'}</span>
          </button>
          <button
            type="button"
            onClick={dismiss}
            aria-label="Ocultar aviso de instalación"
            className="flex h-10 w-10 items-center justify-center rounded-xl text-[var(--text-muted)] transition hover:bg-[var(--surface-2)]"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
      </section>

      {guideOpen && (
        <div
          className="fixed inset-0 z-[70] flex items-end justify-center bg-slate-950/55 p-0 backdrop-blur-sm sm:items-center sm:p-4"
          onClick={() => setGuideOpen(false)}
        >
          <section
            role="dialog"
            aria-modal="true"
            aria-labelledby="install-guide-title"
            className="w-full max-w-md rounded-t-3xl bg-white p-5 pb-[calc(20px+env(safe-area-inset-bottom,0px))] shadow-2xl dark:bg-slate-900 sm:rounded-3xl sm:pb-5"
            onClick={(event) => event.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-3">
              <div>
                <p className="text-xs font-bold uppercase tracking-wider text-brand">Acceso directo</p>
                <h2 id="install-guide-title" className="mt-1 text-lg font-extrabold text-slate-900 dark:text-white">
                  {isIos ? 'Instalar en iPhone o iPad' : 'Añadir al inicio'}
                </h2>
              </div>
              <button
                type="button"
                aria-label="Cerrar instrucciones"
                onClick={() => setGuideOpen(false)}
                className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            <ol className="mt-4 space-y-3">
              <li className="flex gap-3 rounded-2xl bg-slate-50 p-3 dark:bg-slate-800/70">
                <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-brand text-xs font-bold text-white">1</span>
                <span className="pt-1 text-sm text-slate-700 dark:text-slate-200">
                  {isIos ? 'Abre este enlace en Safari (no desde WhatsApp o Instagram).' : 'Abre esta página en el navegador de tu teléfono.'}
                </span>
              </li>
              <li className="flex gap-3 rounded-2xl bg-slate-50 p-3 dark:bg-slate-800/70">
                <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-brand text-xs font-bold text-white">2</span>
                <span className="pt-1 text-sm text-slate-700 dark:text-slate-200">
                  {isIos ? <>Toca <strong>Compartir</strong> <Share className="inline h-4 w-4 align-[-3px]" /> en la barra de Safari.</> : 'Abre el menú del navegador (⋮) y elige “Instalar aplicación” o “Añadir a pantalla de inicio”.'}
                </span>
              </li>
              <li className="flex gap-3 rounded-2xl bg-slate-50 p-3 dark:bg-slate-800/70">
                <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-brand text-xs font-bold text-white">3</span>
                <span className="pt-1 text-sm text-slate-700 dark:text-slate-200">
                  {isIos ? <>Desliza hacia arriba y pulsa <strong>Añadir a pantalla de inicio</strong>, luego <strong>Añadir</strong>.</> : 'Confirma con “Instalar” o “Añadir” para crear el acceso directo.'}
                </span>
              </li>
            </ol>
            {actionError && <p role="status" className="mt-3 text-xs font-medium text-rose-700 dark:text-rose-300">{actionError}</p>}
            <div className="mt-4 flex flex-col gap-2 sm:flex-row">
              <button
                type="button"
                onClick={shareApp}
                className="inline-flex min-h-[46px] flex-1 items-center justify-center gap-2 rounded-xl bg-brand px-4 text-sm font-bold text-white"
              >
                <Share className="h-4 w-4" />
                Compartir enlace
              </button>
              <button
                type="button"
                onClick={() => setGuideOpen(false)}
                className="inline-flex min-h-[46px] items-center justify-center gap-2 rounded-xl border border-slate-200 px-4 text-sm font-bold text-slate-700 dark:border-slate-700 dark:text-slate-200"
              >
                <Plus className="h-4 w-4" />
                Entendido
              </button>
            </div>
          </section>
        </div>
      )}
    </>
  );
};
