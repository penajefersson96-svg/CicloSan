-- ============================================================================
-- CicloSan · Parche 1.3 · PAÍSES (parte 1 de la expansión multi-país)
-- Pegar completo en Supabase → SQL Editor → Run. Se puede ejecutar más de una vez.
-- Requisito: schema.sql + parches 1.1 y 1.2 ya ejecutados.
--
-- Qué hace:
--  1) Crea la tabla "paises" (hoy solo Venezuela, activa).
--  2) Cada perfil y cada San pasan a tener "pais_codigo" (VE, CO...). Los que ya existen quedan en VE.
--  3) Un usuario NO puede cambiarse de país por su cuenta (solo desde SQL / admin).
--  4) Un usuario solo ve y solo puede unirse a sanes de SU país (lo exige el servidor).
--  5) Los datos de Pago Móvil del admin pasan a ser POR PAÍS (tabla "pais_pagos", solo admin).
--  6) Prepara administradores por país (tabla "admin_paises"). Si un admin no tiene filas
--     ahí, ve todos los países (como hoy).
--
-- Lo que NO toca todavía (van en partes siguientes): bancos por país, tipos de documento
-- por país, estados/ciudades, zona horaria por país, tasa BCV y sanes en dólares.
-- ============================================================================

-- ---------------------------------------------------------------------------
-- 1. TABLA DE PAÍSES
-- ---------------------------------------------------------------------------
create table if not exists public.paises (
  codigo       text primary key check (codigo ~ '^[A-Z]{2}$'),
  nombre       text not null unique,
  moneda       text not null,
  simbolo      text not null,
  zona_horaria text not null,
  activo       boolean not null default false,
  updated_at   timestamptz not null default now(),
  created_at   timestamptz not null default now()
);

insert into public.paises (codigo, nombre, moneda, simbolo, zona_horaria, activo)
values ('VE', 'Venezuela', 'VES', 'Bs', 'America/Caracas', true)
on conflict (codigo) do nothing;

-- Datos de pago del admin, por país (solo el admin los lee; los participantes los recibirán
-- por una función que respeta la ventana de 3 días, en la parte 2).
create table if not exists public.pais_pagos (
  pais_codigo   text primary key references public.paises(codigo) on delete cascade,
  pago_banco    text not null default '',
  pago_cedula   text not null default '',
  pago_telefono text not null default '',
  updated_at    timestamptz not null default now()
);

-- Copia lo que ya tenías en admin_settings para Venezuela (no pisa si ya hay datos)
insert into public.pais_pagos (pais_codigo, pago_banco, pago_cedula, pago_telefono)
select 'VE', s.pago_banco, s.pago_cedula, s.pago_telefono
  from public.admin_settings s where s.id = 1
on conflict (pais_codigo) do nothing;
insert into public.pais_pagos (pais_codigo) select codigo from public.paises on conflict do nothing;

-- Admins limitados a ciertos países (vacío = ve todos)
create table if not exists public.admin_paises (
  user_id     uuid not null references public.profiles(id) on delete cascade,
  pais_codigo text not null references public.paises(codigo) on delete cascade,
  primary key (user_id, pais_codigo)
);

-- ---------------------------------------------------------------------------
-- 2. COLUMNA pais_codigo EN PERFILES Y SANES
-- ---------------------------------------------------------------------------
alter table public.profiles
  add column if not exists pais_codigo text references public.paises(codigo);

update public.profiles pf
   set pais_codigo = coalesce(
         (select p.codigo from public.paises p where lower(p.nombre) = lower(btrim(pf.pais))), 'VE')
 where pf.pais_codigo is null;

alter table public.profiles alter column pais_codigo set default 'VE';
alter table public.profiles alter column pais_codigo set not null;
create index if not exists profiles_pais_idx on public.profiles (pais_codigo);

alter table public.sanes
  add column if not exists pais_codigo text not null default 'VE' references public.paises(codigo);
create index if not exists sanes_pais_idx on public.sanes (pais_codigo);

-- ---------------------------------------------------------------------------
-- 3. FUNCIONES DE APOYO
-- ---------------------------------------------------------------------------
-- País del usuario que tiene la sesión abierta
create or replace function public.mi_pais() returns text
language sql stable security definer set search_path = '' as $$
  select p.pais_codigo from public.profiles p where p.id = auth.uid()
$$;

-- ¿Es admin y administra ese país? (sin filas en admin_paises = todos los países)
create or replace function public.is_admin_de(p_pais text) returns boolean
language sql stable security definer set search_path = '' as $$
  select public.is_admin() and (
    not exists (select 1 from public.admin_paises a where a.user_id = auth.uid())
    or exists (select 1 from public.admin_paises a where a.user_id = auth.uid() and a.pais_codigo = p_pais)
  )
$$;

-- Lista pública (sirve antes de iniciar sesión) de países activos para el registro
create or replace function public.paises_activos() returns jsonb
language sql stable security definer set search_path = '' as $$
  select coalesce(jsonb_agg(jsonb_build_object(
           'codigo', codigo, 'nombre', nombre, 'moneda', moneda, 'simbolo', simbolo
         ) order by nombre), '[]'::jsonb)
    from public.paises where activo
$$;

-- ---------------------------------------------------------------------------
-- 4. EL USUARIO NO PUEDE CAMBIAR SU PAÍS
-- ---------------------------------------------------------------------------
create or replace function public.profiles_guard() returns trigger
language plpgsql set search_path = '' as $$
begin
  if current_user in ('anon', 'authenticated') then
    if new.id <> old.id or new.role <> old.role or new.estado <> old.estado
       or new.cedula <> old.cedula or new.email <> old.email or new.telefono <> old.telefono
       or new.referido_por is distinct from old.referido_por
       or new.terminos is distinct from old.terminos
       or new.motivo_eliminacion is distinct from old.motivo_eliminacion
       or new.permisos_edicion is distinct from old.permisos_edicion
       or new.direccion is distinct from old.direccion
       or new.datos_bancarios is distinct from old.datos_bancarios
       or new.pais is distinct from old.pais
       or new.pais_codigo <> old.pais_codigo then
      raise exception 'CAMPO_PROTEGIDO';
    end if;
  end if;
  return new;
end $$;

-- ---------------------------------------------------------------------------
-- 5. REGISTRO: el país se valida contra la tabla "paises"
--    Acepta 'pais_codigo' (VE) o 'pais' (nombre, como lo manda la app hoy).
--    Si no viene ninguno, usa Venezuela. País inexistente o inactivo → PAIS_NO_DISPONIBLE.
-- ---------------------------------------------------------------------------
create or replace function public.handle_new_user() returns trigger
language plpgsql security definer set search_path = '' as $$
declare
  m    jsonb := coalesce(new.raw_user_meta_data, '{}'::jsonb);
  ced  text  := public.norm_cedula(m->>'cedula');
  tel  text  := public.norm_tel(m->>'telefono');
  pid  uuid;
  in_c text  := upper(btrim(coalesce(m->>'pais_codigo', '')));
  in_n text  := lower(btrim(coalesce(m->>'pais', '')));
  pc   text;
  pnom text;
begin
  if ced = '' or tel = '' or btrim(coalesce(m->>'nombre','')) = '' or btrim(coalesce(m->>'apellido','')) = '' then
    raise exception 'DATOS_INCOMPLETOS';
  end if;
  if coalesce(m->'terminos'->>'version', '') = '' then
    raise exception 'TERMINOS_REQUERIDOS';
  end if;
  if exists (select 1 from public.banlist b where b.cedula = ced) then
    raise exception 'CEDULA_BLOQUEADA';
  end if;

  if in_c = '' and in_n = '' then in_c := 'VE'; end if;
  select p.codigo, p.nombre into pc, pnom
    from public.paises p
   where p.activo and (p.codigo = in_c or lower(p.nombre) = in_n)
   order by (p.codigo = in_c) desc
   limit 1;
  if pc is null then raise exception 'PAIS_NO_DISPONIBLE'; end if;

  select pr.user_id into pid from public.promoters pr
   where pr.codigo = upper(btrim(coalesce(m->>'referido_codigo', '')));

  insert into public.profiles (id, nombre, apellido, cedula, telefono, email, pais, pais_codigo, referido_por, terminos)
  values (new.id, btrim(m->>'nombre'), btrim(m->>'apellido'), ced, tel, lower(new.email),
          pnom, pc, pid,
          jsonb_build_object('version', m->'terminos'->>'version', 'at', now()));
  return new;
end $$;

-- ---------------------------------------------------------------------------
-- 6. UNIRSE A UN SAN: solo sanes de tu país; la copia hereda el país
-- ---------------------------------------------------------------------------
create or replace function public.unirse_san(p_san uuid, p_comision_tipo text) returns uuid
language plpgsql security definer set search_path = '' as $$
declare
  uid uuid := auth.uid(); prof public.profiles; s public.sanes;
  t int; com numeric; mid uuid;
begin
  if uid is null then raise exception 'NO_AUTH'; end if;
  select * into prof from public.profiles where id = uid;
  if not found or prof.estado <> 'activo' then raise exception 'CUENTA_NO_ACTIVA'; end if;
  if coalesce(prof.email, '') = ''
     or coalesce(prof.direccion->>'estado', '') = '' or coalesce(prof.direccion->>'municipio', '') = '' then
    raise exception 'PERFIL_INCOMPLETO';
  end if;
  if p_comision_tipo not in ('fraccionada', 'unica') then raise exception 'COMISION_INVALIDA'; end if;

  select * into s from public.sanes where id = p_san for update;
  if not found or s.estado <> 'abierto' then raise exception 'SAN_NO_DISPONIBLE'; end if;
  if s.pais_codigo <> prof.pais_codigo then raise exception 'PAIS_DISTINTO'; end if;
  if s.lleno or s.miembros >= s.max_miembros then raise exception 'SAN_LLENO'; end if;

  if exists (select 1 from public.memberships m join public.sanes x on x.id = m.san_id
              where m.user_id = uid and m.cuotas_pagadas < x.max_miembros) then
    raise exception 'YA_EN_SAN';
  end if;

  select g into t from generate_series(1, s.max_miembros) g
   where g not in (select turno from public.memberships where san_id = s.id)
   order by random() limit 1;
  if t is null then raise exception 'SAN_LLENO'; end if;

  com := case when p_comision_tipo = 'fraccionada' then s.comision_fraccionada else s.comision_unica end;
  insert into public.memberships (user_id, san_id, turno, comision_tipo, comision_monto)
  values (uid, s.id, t, p_comision_tipo, com) returning id into mid;

  update public.sanes set miembros = miembros + 1, lleno = (miembros + 1 >= max_miembros) where id = s.id;

  -- Al llenarse se abre otro igual (el admin activa el que se llenó)
  if s.miembros + 1 >= s.max_miembros then
    insert into public.sanes (nombre, tipo, monto, max_miembros, comision_fraccionada, comision_unica, es_copia, pais_codigo)
    values (s.nombre, s.tipo, s.monto, s.max_miembros, s.comision_fraccionada, s.comision_unica, true, s.pais_codigo);
  end if;
  return mid;
end $$;

-- ---------------------------------------------------------------------------
-- 7. PERMISOS (RLS)
-- ---------------------------------------------------------------------------
alter table public.paises       enable row level security;
alter table public.pais_pagos   enable row level security;
alter table public.admin_paises enable row level security;   -- sin políticas: solo SQL Editor / service_role

-- Las tablas nuevas nacen con permisos abiertos en Supabase: se cierran y se da solo lo necesario
revoke all on public.paises, public.pais_pagos, public.admin_paises from anon, authenticated;
grant select on public.paises to authenticated;
grant select on public.pais_pagos to authenticated;
grant update (pago_banco, pago_cedula, pago_telefono, updated_at) on public.pais_pagos to authenticated;

drop policy if exists paises_select on public.paises;
create policy paises_select on public.paises for select to authenticated
  using (public.is_admin_de(codigo) or codigo = public.mi_pais());

drop policy if exists pais_pagos_select on public.pais_pagos;
create policy pais_pagos_select on public.pais_pagos for select to authenticated
  using (public.is_admin_de(pais_codigo));
drop policy if exists pais_pagos_update on public.pais_pagos;
create policy pais_pagos_update on public.pais_pagos for update to authenticated
  using (public.is_admin_de(pais_codigo)) with check (public.is_admin_de(pais_codigo));

-- Perfiles: el admin solo ve los de sus países
drop policy if exists profiles_select on public.profiles;
create policy profiles_select on public.profiles for select to authenticated
  using (id = auth.uid() or public.is_admin_de(pais_codigo));

-- Sanes: cada quien ve los de su país; el admin crea/edita/borra solo los de sus países
drop policy if exists sanes_select on public.sanes;
create policy sanes_select on public.sanes for select to authenticated
  using (public.is_admin_de(pais_codigo) or pais_codigo = public.mi_pais());
drop policy if exists sanes_admin_ins on public.sanes;
create policy sanes_admin_ins on public.sanes for insert to authenticated
  with check (public.is_admin_de(pais_codigo));
drop policy if exists sanes_admin_upd on public.sanes;
create policy sanes_admin_upd on public.sanes for update to authenticated
  using (public.is_admin_de(pais_codigo)) with check (public.is_admin_de(pais_codigo));
drop policy if exists sanes_admin_del on public.sanes;
create policy sanes_admin_del on public.sanes for delete to authenticated
  using (public.is_admin_de(pais_codigo));

-- Las funciones nuevas solo las puede ejecutar quien debe
revoke all on function public.mi_pais(), public.is_admin_de(text), public.paises_activos()
  from public, anon, authenticated;
grant execute on function public.mi_pais(), public.is_admin_de(text) to authenticated;
grant execute on function public.paises_activos() to anon, authenticated;

-- ---------------------------------------------------------------------------
-- 8. VERIFICACIÓN (el resultado de esta consulta es lo que me pegas para confirmar)
-- ---------------------------------------------------------------------------
select * from (
  select 1 as n, 'países'                      as dato, count(*)::text as valor from public.paises
  union all select 2, 'países activos',                  count(*)::text from public.paises where activo
  union all select 3, 'perfiles sin pais_codigo',        count(*)::text from public.profiles where pais_codigo is null
  union all select 4, 'perfiles en VE',                  count(*)::text from public.profiles where pais_codigo = 'VE'
  union all select 5, 'sanes en VE',                     count(*)::text from public.sanes where pais_codigo = 'VE'
  union all select 6, 'filas en pais_pagos',             count(*)::text from public.pais_pagos
  union all select 7, 'Pago Móvil VE copiado (banco)',   coalesce(nullif(pago_banco, ''), '(vacío)') from public.pais_pagos where pais_codigo = 'VE'
  union all select 8, 'funciones nuevas (esperado 3)',   count(*)::text from pg_proc
         where pronamespace = 'public'::regnamespace and proname in ('mi_pais', 'is_admin_de', 'paises_activos')
) v order by n;

-- ============================================================================
-- CÓMO AGREGAR OTRO PAÍS MÁS ADELANTE (ejemplo Colombia; NO ejecutar todavía)
--
--   insert into public.paises (codigo, nombre, moneda, simbolo, zona_horaria, activo)
--   values ('CO', 'Colombia', 'COP', '$', 'America/Bogota', true);
--   insert into public.pais_pagos (pais_codigo) values ('CO');
--
-- CÓMO LIMITAR UN ADMIN A UN PAÍS (ejemplo; NO ejecutar todavía)
--
--   insert into public.admin_paises (user_id, pais_codigo)
--   select id, 'CO' from public.profiles where email = 'admin-colombia@ejemplo.com';
-- ============================================================================