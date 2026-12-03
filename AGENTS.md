# AGENTS.md — Guía para Agentes de Desarrollo (DanzaGest PWA)

Este archivo define la arquitectura, reglas de negocio críticas y convenciones técnicas del sistema administrativo **DanzaGest** para academias de baile.

## 1. Stack Tecnológico y Restricciones
- **Framework:** React 19 + TypeScript + Vite 6 + Tailwind CSS v4 (`@tailwindcss/vite`).
- **Iconografía:** `lucide-react`.
- **Persistencia:** Supabase Auth y PostgreSQL. `src/lib/supabaseSchema.sql` aplica RLS por academia y `academy_snapshots` persiste el estado actual. `localStorage` se conserva solo para el tema y para exportar datos locales anteriores; no se usa como respaldo automático del espacio autenticado.
- **Reglas estrictas de TypeScript (`tsconfig.app.json`):**
  - `verbatimModuleSyntax: true`: usar siempre `import type { ... }` para tipos.
  - `erasableSyntaxOnly: true`: **NO** usar `enum` ni parameter properties en constructores; usar *union types* (`type Foo = 'a' | 'b'`).
  - `noUnusedLocals` y `noUnusedParameters` activos.

## 2. Arquitectura de Carpetas
- `public/`: `manifest.webmanifest`, `sw.js`, `apple-touch-icon.png`, `icon-192.png`, `icon-512.png`.
- `src/types/index.ts`: Modelos de dominio (`AcademySettings`, `Branch`, `Category`, `Student`, `Payment`, `DanceEvent`, `Costume`).
- `src/components/auth/AuthGate.tsx`: inicio de sesión, registro, creación del espacio y bloqueo por rol.
- `src/context/AppContext.tsx`: Estado global, CRUD, guardado remoto, tema claro/oscuro y variables CSS dinámicas (`--brand-primary`, `--brand-secondary`).
- `src/utils/billing.ts`: Motor de cálculo de mensualidades, regla de bloqueo por +15 días, vestuarios y plantillas de WhatsApp.
- `src/utils/colorExtractor.ts`: Extracción automática de paleta dominante desde el logo subido usando `<canvas>`.
- `src/components/layout/`: `TopBar.tsx` (selector multi-sede y safe-area superior) y `BottomNav.tsx` (barra móvil fija con safe-area inferior).
- `src/components/ui/`: `BottomSheetModal.tsx`, `ConfirmModal.tsx`, `MonthPicker.tsx`, `ToastContainer.tsx`.
- `src/components/modals/`: `StudentFormModal.tsx`, `StudentDetailModal.tsx`, `PaymentFormModal.tsx`, `RevertPaymentModal.tsx`.
- `src/components/views/`: `DashboardView.tsx`, `StudentsView.tsx`, `PaymentsView.tsx`, `EventsView.tsx`, `SettingsView.tsx`.

## 3. Reglas de Negocio Inviolables
1. **Verificación Bancaria (Anti-Errores):**
   - Los pagos nuevos entran por defecto con estado `pending_verification` en la bandeja **Por Verificar**.
   - **Solo** los pagos con estado `confirmed` reducen la deuda de mensualidades o vestuarios.
2. **Bloqueo de Asistencia (+15 Días de Mora):**
   - Si una alumna activa/suspendida tiene saldo pendiente (`remainingUsd > 0`) en cualquier mes desde `startMonth` y han pasado `>= 15` días desde su `cutoffDay` de ese mes, se activa automáticamente la alerta roja **"BLOQUEO DE ASISTENCIA - +15 DÍAS DE MORA"**.
3. **Edición y Reversión Auditada de Pagos:**
   - Nunca borrar silenciosamente el historial operativo cuando se corrige un pago confirmado: usar `revertPayment` para marcarlo como `reverted` (devolviendo la deuda anterior) y registrar el motivo en `auditLog`.
4. **Eventos y Vestuarios Selectivos:**
   - Cada `Costume` pertenece a un `DanceEvent` y mantiene su propia lista `assignedStudentIds` (no todas las alumnas participan en todos los bailes).
5. **Eliminación Segura de Sedes:**
   - Al eliminar una sede con alumnas asignadas, siempre exigir reasignación a otra sede o confirmación explícita de borrado en cascada.

## 4. Convenciones UI/UX (Mobile-First iPhone/iOS)
- Mantener `viewport-fit=cover` en `index.html` y respetar `pt-safe` / `pb-safe` / `pb-nav-safe` en `src/index.css`.
- Todos los botones y controles táctiles principales deben tener al menos `44px` de altura (`min-h-[44px]`).
- Evitar tablas anchas que provoquen scroll horizontal en 375px–430px; usar tarjetas (*Cards*) y modales tipo *Bottom Sheet* (`BottomSheetModal`).
- No hardcodear textos o datos imposibles de editar desde la UI.

## 5. Comandos de Verificación
```bash
npm run dev      # Servidor de desarrollo local
npm run build    # Compilación TypeScript (tsc -b) + bundle Vite
npm run lint     # Linter oxlint
```
