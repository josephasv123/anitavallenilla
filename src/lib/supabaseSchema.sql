-- DanzaGest: esquema inicial para Supabase.
-- Pegar completo en Supabase > SQL Editor > New query y ejecutar en un proyecto nuevo.
-- Los datos se aíslan por academia; ninguna tabla de negocio permite acceso anónimo.

CREATE EXTENSION IF NOT EXISTS pgcrypto WITH SCHEMA extensions;

DO $$ BEGIN
  CREATE TYPE public.rol_usuario AS ENUM ('admin', 'vestuario');
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

CREATE TABLE IF NOT EXISTS public.academias (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  nombre TEXT NOT NULL CHECK (length(trim(nombre)) BETWEEN 2 AND 120),
  slug TEXT NOT NULL UNIQUE CHECK (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$'),
  logo_url TEXT,
  color_primario TEXT NOT NULL DEFAULT '#7b1e3a',
  color_secundario TEXT NOT NULL DEFAULT '#962848',
  whatsapp TEXT NOT NULL DEFAULT '',
  dia_vencimiento SMALLINT NOT NULL DEFAULT 5 CHECK (dia_vencimiento BETWEEN 1 AND 31),
  dias_gracia SMALLINT NOT NULL DEFAULT 0 CHECK (dias_gracia BETWEEN 0 AND 90),
  mora_activa BOOLEAN NOT NULL DEFAULT FALSE,
  mora_tipo TEXT NOT NULL DEFAULT 'porcentaje' CHECK (mora_tipo IN ('porcentaje', 'fijo')),
  mora_valor NUMERIC(10, 2) NOT NULL DEFAULT 0 CHECK (mora_valor >= 0),
  metodos_pago JSONB NOT NULL DEFAULT '[]'::jsonb,
  mensaje_recordatorio TEXT NOT NULL DEFAULT '',
  simbolo_moneda_local TEXT NOT NULL DEFAULT 'Bs. F',
  codigo_moneda_local TEXT NOT NULL DEFAULT 'VES',
  tasa_usd_bs NUMERIC(14, 4) NOT NULL DEFAULT 50 CHECK (tasa_usd_bs > 0),
  tasa_actualizada_el DATE,
  plantilla_mensualidad TEXT NOT NULL DEFAULT '',
  plantilla_vestuario TEXT NOT NULL DEFAULT '',
  plantilla_recibo TEXT NOT NULL DEFAULT '',
  creado_en TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  actualizado_en TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.perfiles (
  id UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  academia_id UUID NOT NULL REFERENCES public.academias(id) ON DELETE CASCADE,
  rol public.rol_usuario NOT NULL DEFAULT 'admin',
  nombre TEXT NOT NULL DEFAULT '',
  creado_en TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (academia_id, id)
);

CREATE TABLE IF NOT EXISTS public.academy_settings (
  id TEXT PRIMARY KEY,
  academia_id UUID NOT NULL UNIQUE REFERENCES public.academias(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  logo_data_url TEXT,
  primary_color TEXT NOT NULL DEFAULT '#7b1e3a',
  secondary_color TEXT NOT NULL DEFAULT '#962848',
  local_currency_symbol TEXT NOT NULL DEFAULT 'Bs. F',
  local_currency_code TEXT NOT NULL DEFAULT 'VES',
  default_exchange_rate NUMERIC(14, 4) NOT NULL DEFAULT 50 CHECK (default_exchange_rate > 0),
  exchange_rate_updated_at DATE,
  whatsapp_template_tuition TEXT NOT NULL DEFAULT '',
  whatsapp_template_costume TEXT NOT NULL DEFAULT '',
  whatsapp_template_receipt TEXT NOT NULL DEFAULT '',
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.branches (
  id TEXT PRIMARY KEY,
  academia_id UUID NOT NULL REFERENCES public.academias(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  address TEXT NOT NULL DEFAULT '',
  phone TEXT NOT NULL DEFAULT '',
  active BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (academia_id, id)
);

CREATE TABLE IF NOT EXISTS public.categories (
  id TEXT PRIMARY KEY,
  academia_id UUID NOT NULL REFERENCES public.academias(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  age_range TEXT NOT NULL DEFAULT '',
  color TEXT NOT NULL DEFAULT '#7b1e3a',
  default_fee_usd NUMERIC(10, 2) NOT NULL DEFAULT 40 CHECK (default_fee_usd >= 0),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (academia_id, id)
);

CREATE TABLE IF NOT EXISTS public.students (
  id TEXT PRIMARY KEY,
  academia_id UUID NOT NULL REFERENCES public.academias(id) ON DELETE CASCADE,
  first_name TEXT NOT NULL,
  last_name TEXT NOT NULL,
  guardian_first_name TEXT NOT NULL,
  guardian_last_name TEXT NOT NULL,
  guardian_country_code TEXT NOT NULL DEFAULT '+58',
  guardian_phone TEXT NOT NULL DEFAULT '',
  student_country_code TEXT,
  student_phone TEXT,
  branch_id TEXT NOT NULL,
  category_id TEXT NOT NULL,
  cutoff_day SMALLINT NOT NULL CHECK (cutoff_day BETWEEN 1 AND 31),
  monthly_fee_usd NUMERIC(10, 2) NOT NULL DEFAULT 40 CHECK (monthly_fee_usd >= 0),
  start_month TEXT NOT NULL CHECK (start_month ~ '^[0-9]{4}-[0-9]{2}$'),
  status TEXT NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'inactive', 'suspended')),
  notes TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (academia_id, id),
  FOREIGN KEY (academia_id, branch_id) REFERENCES public.branches(academia_id, id) ON UPDATE CASCADE,
  FOREIGN KEY (academia_id, category_id) REFERENCES public.categories(academia_id, id) ON UPDATE CASCADE
);

CREATE TABLE IF NOT EXISTS public.dance_events (
  id TEXT PRIMARY KEY,
  academia_id UUID NOT NULL REFERENCES public.academias(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  event_date DATE NOT NULL,
  description TEXT,
  branch_id TEXT NOT NULL DEFAULT 'all',
  archived BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (academia_id, id)
);

CREATE TABLE IF NOT EXISTS public.costumes (
  id TEXT PRIMARY KEY,
  academia_id UUID NOT NULL REFERENCES public.academias(id) ON DELETE CASCADE,
  event_id TEXT NOT NULL,
  name TEXT NOT NULL,
  unit_cost_usd NUMERIC(10, 2) NOT NULL DEFAULT 0 CHECK (unit_cost_usd >= 0),
  description TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (academia_id, id),
  FOREIGN KEY (academia_id, event_id) REFERENCES public.dance_events(academia_id, id) ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS public.costume_assignments (
  academia_id UUID NOT NULL REFERENCES public.academias(id) ON DELETE CASCADE,
  costume_id TEXT NOT NULL,
  student_id TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  PRIMARY KEY (academia_id, costume_id, student_id),
  FOREIGN KEY (academia_id, costume_id) REFERENCES public.costumes(academia_id, id) ON DELETE CASCADE,
  FOREIGN KEY (academia_id, student_id) REFERENCES public.students(academia_id, id) ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS public.payments (
  id TEXT PRIMARY KEY,
  academia_id UUID NOT NULL REFERENCES public.academias(id) ON DELETE CASCADE,
  student_id TEXT NOT NULL,
  branch_id TEXT NOT NULL,
  target_type TEXT NOT NULL CHECK (target_type IN ('tuition', 'costume')),
  billing_month TEXT CHECK (billing_month IS NULL OR billing_month ~ '^[0-9]{4}-[0-9]{2}$'),
  event_id TEXT,
  costume_id TEXT,
  amount_usd NUMERIC(10, 2) NOT NULL CHECK (amount_usd > 0),
  currency TEXT NOT NULL DEFAULT 'USD' CHECK (currency IN ('USD', 'LOCAL')),
  local_amount NUMERIC(14, 2) CHECK (local_amount IS NULL OR local_amount >= 0),
  exchange_rate NUMERIC(14, 4) CHECK (exchange_rate IS NULL OR exchange_rate > 0),
  method TEXT NOT NULL CHECK (method IN ('pago_movil', 'transferencia', 'zelle', 'efectivo')),
  reference TEXT NOT NULL DEFAULT '',
  payment_date DATE NOT NULL,
  notes TEXT,
  status TEXT NOT NULL DEFAULT 'pending_verification'
    CHECK (status IN ('pending_verification', 'confirmed', 'rejected', 'reverted')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  confirmed_at TIMESTAMPTZ,
  reverted_at TIMESTAMPTZ,
  revert_reason TEXT,
  audit_log JSONB NOT NULL DEFAULT '[]'::jsonb CHECK (jsonb_typeof(audit_log) = 'array'),
  UNIQUE (academia_id, id),
  FOREIGN KEY (academia_id, student_id) REFERENCES public.students(academia_id, id),
  FOREIGN KEY (academia_id, branch_id) REFERENCES public.branches(academia_id, id),
  FOREIGN KEY (academia_id, event_id) REFERENCES public.dance_events(academia_id, id),
  FOREIGN KEY (academia_id, costume_id) REFERENCES public.costumes(academia_id, id)
);

CREATE TABLE IF NOT EXISTS public.academy_snapshots (
  academia_id UUID PRIMARY KEY REFERENCES public.academias(id) ON DELETE CASCADE,
  data JSONB NOT NULL CHECK (jsonb_typeof(data) = 'object'),
  revision BIGINT NOT NULL DEFAULT 1 CHECK (revision > 0),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_perfiles_academia ON public.perfiles(academia_id);
CREATE INDEX IF NOT EXISTS idx_academy_settings_academia ON public.academy_settings(academia_id);
CREATE INDEX IF NOT EXISTS idx_branches_academia ON public.branches(academia_id);
CREATE INDEX IF NOT EXISTS idx_categories_academia ON public.categories(academia_id);
CREATE INDEX IF NOT EXISTS idx_students_academia ON public.students(academia_id);
CREATE INDEX IF NOT EXISTS idx_students_branch ON public.students(academia_id, branch_id);
CREATE INDEX IF NOT EXISTS idx_students_category ON public.students(academia_id, category_id);
CREATE INDEX IF NOT EXISTS idx_payments_academia ON public.payments(academia_id);
CREATE INDEX IF NOT EXISTS idx_payments_student ON public.payments(academia_id, student_id);
CREATE INDEX IF NOT EXISTS idx_payments_status ON public.payments(academia_id, status);
CREATE INDEX IF NOT EXISTS idx_payments_month ON public.payments(academia_id, billing_month);
CREATE INDEX IF NOT EXISTS idx_payments_costume ON public.payments(academia_id, costume_id);
CREATE INDEX IF NOT EXISTS idx_payments_reference ON public.payments(academia_id, lower(reference))
  WHERE reference <> '';
CREATE INDEX IF NOT EXISTS idx_events_academia_date ON public.dance_events(academia_id, event_date);
CREATE INDEX IF NOT EXISTS idx_costumes_academia_event ON public.costumes(academia_id, event_id);
CREATE INDEX IF NOT EXISTS idx_costume_assignments_student
  ON public.costume_assignments(academia_id, student_id);

CREATE OR REPLACE FUNCTION public.current_academia_id()
RETURNS UUID
LANGUAGE SQL
STABLE
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
  SELECT p.academia_id
  FROM public.perfiles AS p
  WHERE p.id = auth.uid()
  LIMIT 1
$$;

CREATE OR REPLACE FUNCTION public.current_user_role()
RETURNS public.rol_usuario
LANGUAGE SQL
STABLE
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
  SELECT p.rol
  FROM public.perfiles AS p
  WHERE p.id = auth.uid()
  LIMIT 1
$$;

CREATE OR REPLACE FUNCTION public.crear_academia(p_nombre TEXT, p_slug TEXT)
RETURNS UUID
LANGUAGE PLPGSQL
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_academia_id UUID;
  v_nombre TEXT := trim(p_nombre);
  v_slug TEXT := lower(trim(p_slug));
BEGIN
  IF auth.uid() IS NULL THEN
    RAISE EXCEPTION 'Debes iniciar sesión para crear una academia.';
  END IF;
  IF length(v_nombre) NOT BETWEEN 2 AND 120 THEN
    RAISE EXCEPTION 'El nombre de la academia debe tener entre 2 y 120 caracteres.';
  END IF;
  IF v_slug !~ '^[a-z0-9]+(-[a-z0-9]+)*$' THEN
    RAISE EXCEPTION 'El slug solo puede contener letras minúsculas, números y guiones.';
  END IF;
  IF EXISTS (SELECT 1 FROM public.perfiles WHERE id = auth.uid()) THEN
    RAISE EXCEPTION 'Este usuario ya pertenece a una academia.';
  END IF;

  INSERT INTO public.academias (nombre, slug)
  VALUES (v_nombre, v_slug)
  RETURNING id INTO v_academia_id;

  INSERT INTO public.perfiles (id, academia_id, rol, nombre)
  VALUES (auth.uid(), v_academia_id, 'admin', v_nombre);

  INSERT INTO public.academy_settings (
    id, academia_id, name, whatsapp_template_tuition,
    whatsapp_template_costume, whatsapp_template_receipt
  )
  VALUES (
    v_academia_id::TEXT, v_academia_id, v_nombre,
    'Hola [Representante], te saludamos de [Academia]. Te recordamos el saldo de US$[MontoUSD] (Bs. F [MontoBs]) por [Concepto] de [Alumna].',
    'Hola [Representante], te recordamos el saldo de US$[MontoUSD] (Bs. F [MontoBs]) por [Concepto] de [Alumna].',
    'Hola [Representante], confirmamos tu pago de US$[Monto] por [Concepto].'
  );

  INSERT INTO public.branches (id, academia_id, name)
  VALUES ('branch_' || replace(gen_random_uuid()::TEXT, '-', ''), v_academia_id, 'Sede Principal');

  INSERT INTO public.categories (id, academia_id, name, age_range, default_fee_usd)
  VALUES ('cat_' || replace(gen_random_uuid()::TEXT, '-', ''), v_academia_id, 'General', 'Todas las edades', 40);

  RETURN v_academia_id;
END;
$$;

CREATE OR REPLACE FUNCTION public.asignar_perfil(
  p_usuario_id UUID,
  p_nombre TEXT,
  p_rol public.rol_usuario DEFAULT 'vestuario'
)
RETURNS VOID
LANGUAGE PLPGSQL
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
BEGIN
  IF auth.uid() IS NULL
     OR public.current_user_role() <> 'admin'
     OR public.current_academia_id() IS NULL THEN
    RAISE EXCEPTION 'Solo una administradora autenticada puede asignar perfiles.';
  END IF;
  INSERT INTO public.perfiles (id, academia_id, rol, nombre)
  VALUES (
    p_usuario_id,
    public.current_academia_id(),
    p_rol,
    trim(coalesce(p_nombre, ''))
  );
END;
$$;

DROP FUNCTION IF EXISTS public.save_academy_snapshot(JSONB, BIGINT);
CREATE OR REPLACE FUNCTION public.save_academy_snapshot(
  p_academia_id UUID,
  p_data JSONB,
  p_expected_revision BIGINT
)
RETURNS BIGINT
LANGUAGE PLPGSQL
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_academia_id UUID := public.current_academia_id();
  v_revision BIGINT;
BEGIN
  IF auth.uid() IS NULL OR v_academia_id IS NULL
     OR public.current_user_role() <> 'admin' THEN
    RAISE EXCEPTION 'No tienes permiso para guardar datos de esta academia.';
  END IF;
  IF p_academia_id IS NULL OR p_academia_id <> v_academia_id THEN
    RAISE EXCEPTION 'La academia de la sesión cambió. Recarga antes de guardar.';
  END IF;
  IF p_expected_revision IS NULL OR p_expected_revision < 0 THEN
    RAISE EXCEPTION 'La revisión esperada no es válida.';
  END IF;
  IF p_data IS NULL OR jsonb_typeof(p_data) <> 'object' THEN
    RAISE EXCEPTION 'El respaldo debe ser un objeto JSON válido.';
  END IF;
  IF octet_length(p_data::TEXT) > 10000000 THEN
    RAISE EXCEPTION 'El respaldo supera el tamaño máximo permitido de 10 MB.';
  END IF;

  SELECT revision
  INTO v_revision
  FROM public.academy_snapshots
  WHERE academia_id = v_academia_id
  FOR UPDATE;

  IF NOT FOUND THEN
    IF p_expected_revision <> 0 THEN
      RAISE EXCEPTION 'snapshot_conflict: vuelve a cargar los datos antes de guardar.';
    END IF;
    INSERT INTO public.academy_snapshots (academia_id, data, revision)
    VALUES (v_academia_id, p_data, 1);
    RETURN 1;
  END IF;

  IF v_revision <> p_expected_revision THEN
    RAISE EXCEPTION 'snapshot_conflict: otra sesión actualizó estos datos. Recarga antes de continuar.';
  END IF;

  UPDATE public.academy_snapshots
  SET data = p_data,
      revision = v_revision + 1,
      updated_at = NOW()
  WHERE academia_id = v_academia_id;

  RETURN v_revision + 1;
END;
$$;

ALTER TABLE public.academias ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.perfiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.academy_snapshots ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS academias_select_own ON public.academias;
CREATE POLICY academias_select_own ON public.academias
  FOR SELECT TO authenticated
  USING (id = public.current_academia_id());

DROP POLICY IF EXISTS academias_update_admin ON public.academias;
CREATE POLICY academias_update_admin ON public.academias
  FOR UPDATE TO authenticated
  USING (id = public.current_academia_id() AND public.current_user_role() = 'admin')
  WITH CHECK (id = public.current_academia_id() AND public.current_user_role() = 'admin');

DROP POLICY IF EXISTS perfiles_select_own_academia ON public.perfiles;
CREATE POLICY perfiles_select_own_academia ON public.perfiles
  FOR SELECT TO authenticated
  USING (
    id = auth.uid()
    OR (
      academia_id = public.current_academia_id()
      AND public.current_user_role() = 'admin'
    )
  );

DROP POLICY IF EXISTS academy_snapshots_select_admin ON public.academy_snapshots;
CREATE POLICY academy_snapshots_select_admin ON public.academy_snapshots
  FOR SELECT TO authenticated
  USING (
    academia_id = public.current_academia_id()
    AND public.current_user_role() = 'admin'
  );

DO $$
DECLARE
  v_table TEXT;
  v_tables TEXT[] := ARRAY[
    'academy_settings',
    'branches',
    'categories',
    'students',
    'dance_events',
    'costumes',
    'costume_assignments',
    'payments'
  ];
BEGIN
  FOREACH v_table IN ARRAY v_tables LOOP
    EXECUTE format('ALTER TABLE public.%I ENABLE ROW LEVEL SECURITY', v_table);
    EXECUTE format('DROP POLICY IF EXISTS academia_admin_all ON public.%I', v_table);
    EXECUTE format(
      'CREATE POLICY academia_admin_all ON public.%I
       FOR ALL TO authenticated
       USING (academia_id = public.current_academia_id() AND public.current_user_role() = ''admin'')
       WITH CHECK (academia_id = public.current_academia_id() AND public.current_user_role() = ''admin'')',
      v_table
    );
  END LOOP;
END;
$$;

REVOKE ALL ON public.academias, public.perfiles, public.academy_settings,
  public.branches, public.categories, public.students, public.dance_events,
  public.costumes, public.costume_assignments, public.payments,
  public.academy_snapshots
FROM anon;

GRANT SELECT ON public.academias TO anon, authenticated;
GRANT SELECT ON public.academy_settings TO anon, authenticated;
GRANT SELECT ON public.academy_snapshots TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.perfiles, public.academy_settings,
  public.branches, public.categories, public.students, public.dance_events,
  public.costumes, public.costume_assignments, public.payments
TO authenticated;
GRANT UPDATE ON public.academias TO authenticated;

REVOKE ALL ON FUNCTION public.current_academia_id() FROM PUBLIC;
REVOKE ALL ON FUNCTION public.current_user_role() FROM PUBLIC;
REVOKE ALL ON FUNCTION public.crear_academia(TEXT, TEXT) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.asignar_perfil(UUID, TEXT, public.rol_usuario) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.save_academy_snapshot(UUID, JSONB, BIGINT) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.current_academia_id() TO anon, authenticated;
GRANT EXECUTE ON FUNCTION public.current_user_role() TO authenticated;
GRANT EXECUTE ON FUNCTION public.crear_academia(TEXT, TEXT) TO authenticated;
GRANT EXECUTE ON FUNCTION public.asignar_perfil(UUID, TEXT, public.rol_usuario) TO authenticated;
GRANT EXECUTE ON FUNCTION public.save_academy_snapshot(UUID, JSONB, BIGINT) TO authenticated;

-- Para habilitar Storage privado de comprobantes, se crea el bucket.
INSERT INTO storage.buckets (id, name, public)
VALUES ('comprobantes', 'comprobantes', FALSE)
ON CONFLICT (id) DO UPDATE SET public = FALSE;

DROP POLICY IF EXISTS comprobantes_admin_select ON storage.objects;
CREATE POLICY comprobantes_admin_select ON storage.objects
  FOR SELECT TO authenticated
  USING (
    bucket_id = 'comprobantes'
    AND (storage.foldername(name))[1] = public.current_academia_id()::TEXT
    AND public.current_user_role() = 'admin'
  );

DROP POLICY IF EXISTS comprobantes_admin_insert ON storage.objects;
CREATE POLICY comprobantes_admin_insert ON storage.objects
  FOR INSERT TO authenticated
  WITH CHECK (
    bucket_id = 'comprobantes'
    AND (storage.foldername(name))[1] = public.current_academia_id()::TEXT
    AND public.current_user_role() = 'admin'
  );

-- Después de crear un usuario en Supabase Auth, llama:
-- SELECT public.crear_academia('Nombre de la academia', 'nombre-de-la-academia');
-- Para crear otro usuario: crea su cuenta en Auth y llama asignar_perfil desde una sesión admin.
