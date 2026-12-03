# Academia Anita Vallenilla

Aplicación web React/Vite para gestión administrativa. Los datos se guardan en Supabase y la interfaz exige autenticación; cada perfil queda limitado a su academia mediante RLS.

## Preparación

1. En un proyecto Supabase nuevo, ejecuta `src/lib/supabaseSchema.sql` completo en el SQL Editor.
2. En **Authentication → URL Configuration**, configura la URL de GitHub Pages como sitio y como URL de redirección.
3. En desarrollo, copia `.env.example` a `.env.local` y asigna `VITE_SUPABASE_URL` y `VITE_SUPABASE_ANON_KEY` con la URL y la clave **publishable** del proyecto.
4. Ejecuta `npm ci` y `npm run dev`. Crea una cuenta; luego registra la academia para inicializar un espacio vacío.

No uses una clave `secret` ni `service_role` en el navegador. El esquema debe estar aplicado antes de iniciar sesión. La app no migra automáticamente los datos anteriores de LocalStorage; en Configuración puedes descargar ese respaldo aparte. Las cuentas con rol `vestuario` quedan bloqueadas de las pantallas administrativas hasta que exista una interfaz específica de vestuario.

## GitHub Pages

En un repositorio privado, GitHub Pages requiere un plan compatible. Configura **Settings → Pages → Build and deployment → Source: GitHub Actions**. Si el primer intento falló antes de habilitar Pages, entra a **Actions → Deploy to GitHub Pages → Run workflow** para lanzarlo nuevamente. Después, cada push a `main` publica el sitio. En **Settings → Secrets and variables → Actions → Variables**, crea:

- `VITE_SUPABASE_URL`: URL del proyecto Supabase.
- `VITE_SUPABASE_ANON_KEY`: clave publicable de Supabase.

Al subir cambios a `main`, el workflow compila y publica `dist`. El repositorio puede ser privado, pero el sitio de GitHub Pages es público: solo la interfaz es pública; los datos requieren sesión y políticas RLS. Revisa las URL permitidas en Supabase antes de publicar.

## Verificaciones locales

```sh
npm run lint
npm run build
```
