# Academia Anita Vallenilla

Aplicación web React/Vite para gestión administrativa. Los datos se guardan en Supabase y la interfaz exige autenticación; cada perfil queda limitado a su academia mediante RLS.

## Preparación

1. En un proyecto Supabase nuevo, ejecuta `src/lib/supabaseSchema.sql` completo en el SQL Editor.
2. En **Authentication → URL Configuration**, configura la URL del sitio donde alojarás la app y sus URL de redirección permitidas.
3. En desarrollo, copia `.env.example` a `.env.local` y asigna `VITE_SUPABASE_URL` y `VITE_SUPABASE_ANON_KEY` con la URL y la clave **publishable** del proyecto.
4. Ejecuta `npm ci` y `npm run dev`. Crea una cuenta; luego registra la academia para inicializar un espacio vacío.

No uses una clave `secret` ni `service_role` en el navegador. El esquema debe estar aplicado antes de iniciar sesión. La app no migra automáticamente los datos anteriores de LocalStorage; en Configuración puedes descargar ese respaldo aparte. Las cuentas con rol `vestuario` quedan bloqueadas de las pantallas administrativas hasta que exista una interfaz específica de vestuario.

## Repositorio

Este repositorio contiene el código fuente y no publica un sitio web. La app requiere compilarse y alojarse por separado. Su autenticación y políticas RLS en Supabase deben estar configuradas antes de usar datos reales.

## Verificaciones locales

```sh
npm run lint
npm run build
```
