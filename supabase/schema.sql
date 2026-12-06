-- ============================================================================
-- CicloSan — Esquema de Supabase v1
-- Pegar COMPLETO en Supabase > SQL Editor > New query > Run.
-- Se puede volver a ejecutar sin romper nada (usa "if not exists"/"or replace").
-- Reglas: RLS en todas las tablas; el cliente (anon/authenticated) NO puede
-- cambiar roles, saldos, turnos, cuotas ni estados: eso solo lo hacen las
-- funciones de abajo, que validan quién llama.
-- ============================================================================

-- ---------------------------------------------------------------------------
-- 1. TABLAS
-- ---------------------------------------------------------------------------
create table if not exists public.profiles (
  id                 uuid primary key references auth.users(id) on delete cascade,
  nombre             text not null,
  apellido           text not null,
  cedula             text not null,
  telefono           text not null,
  email              text not null,
  pais               text not null default 'Venezuela',
  direccion          jsonb not null default '{}'::jsonb,
  datos_bancarios    jsonb not null default '{}'::jsonb,
  role               text not null default 'participante' check (role in ('participante','admin')),
  estado             text not null default 'activo' check (estado in ('activo','bloqueado','eliminado')),
  motivo_eliminacion text,
  referido_por       uuid references public.profiles(id) on delete set null,
  terminos           jsonb,
  created_at         timestamptz not null default now(),
  eliminado_at       timestamptz
);
create unique index if not exists profiles_cedula_uq   on public.profiles (upper(cedula));
create unique index if not exists profiles_telefono_uq on public.profiles (telefono);
create unique index if not exists profiles_email_uq    on public.profiles (lower(email));

create table if not exists public.sanes (
  id                   uuid primary key default gen_random_uuid(),
  nombre               text not null,
  tipo                 text not null check (tipo in ('rapido','lento')),
  monto                numeric(14,2) not null check (monto > 0),
  max_miembros         int not null,
  miembros             int not null default 0,
  estado               text not null default 'abierto' check (estado in ('abierto','activo','terminado')),
  lleno                boolean not null default false,
  fecha_inicio         date,
  comision_fraccionada numeric(14,2) not null,
  comision_unica       numeric(14,2) not null,
  es_copia             boolean not null default false,
  created_at           timestamptz not null default now(),
  check ((tipo = 'rapido' and max_miembros = 5) or (tipo = 'lento' and max_miembros = 10)),
  check (miembros >= 0 and miembros <= max_miembros)
);

create table if not exists public.memberships (
  id                 uuid primary key default gen_random_uuid(),
  user_id            uuid not null references public.profiles(id) on delete cascade,
  san_id             uuid not null references public.sanes(id) on delete cascade,
  turno              int not null check (turno >= 1),
  comision_tipo      text not null check (comision_tipo in ('fraccionada','unica')),
  comision_monto     numeric(14,2) not null,
  cuotas_pagadas     int not null default 0 check (cuotas_pagadas >= 0),
  cobro_recibido     boolean not null default false,
  cobro_fecha        timestamptz,
  comprobante_turno  jsonb,
  promotor_acreditado boolean not null default false,
  joined_at          timestamptz not null default now(),
  unique (san_id, turno),
  unique (san_id, user_id)
);
create index if not exists memberships_user_idx on public.memberships (user_id);

create table if not exists public.pagos (
  id               uuid primary key default gen_random_uuid(),
  membership_id    uuid not null references public.memberships(id) on delete cascade,
  user_id          uuid not null references public.profiles(id) on delete cascade,
  cuota_numero     int not null check (cuota_numero >= 1),
  referencia       text not null,
  banco            text not null,
  telefono         text not null,
  cedula           text not null,
  monto            numeric(14,2) not null,          -- calculado por el servidor
  monto_reportado  numeric(14,2),                   -- lo que escribió el usuario
  cuota_base       numeric(14,2) not null,
  comision_cuota   numeric(14,2) not null default 0,
  dias_mora        int not null default 0,
  mora_monto       numeric(14,2) not null default 0,
  fecha            date not null,
  estado           text not null default 'pendiente' check (estado in ('pendiente','verificado','rechazado')),
  verificado_at    timestamptz,
  rechazado_at     timestamptz,
  created_at       timestamptz not null default now()
);
-- Misma referencia bancaria no se puede usar dos veces (salvo si fue rechazada)
create unique index if not exists pagos_ref_uq     on public.pagos (lower(banco), lower(referencia)) where estado <> 'rechazado';
create unique index if not exists pagos_pend_uq    on public.pagos (membership_id) where estado = 'pendiente';
create unique index if not exists pagos_cuota_uq   on public.pagos (membership_id, cuota_numero) where estado <> 'rechazado';
create index if not exists pagos_user_idx on public.pagos (user_id);

create table if not exists public.promoters (
  user_id             uuid primary key references public.profiles(id) on delete cascade,
  codigo              text not null unique,
  porcentaje          numeric(5,2) not null check (porcentaje >= 0 and porcentaje <= 100),
  saldo               numeric(14,2) not null default 0 check (saldo >= 0),
  comision_recurrente boolean not null default true,
  datos_pago          jsonb,
  created_at          timestamptz not null default now()
);

create table if not exists public.promoter_historial (
  id            uuid primary key default gen_random_uuid(),
  promotor_id   uuid not null references public.promoters(user_id) on delete cascade,
  referido_id   uuid references public.profiles(id) on delete set null,
  monto         numeric(14,2) not null,
  comision_base numeric(14,2) not null,
  created_at    timestamptz not null default now()
);

create table if not exists public.retiros (
  id          uuid primary key default gen_random_uuid(),
  promotor_id uuid not null references public.promoters(user_id) on delete cascade,
  monto       numeric(14,2) not null check (monto > 0),
  estado      text not null default 'pendiente' check (estado in ('pendiente','pagado','rechazado')),
  datos_pago  jsonb,
  comprobante jsonb,
  created_at  timestamptz not null default now(),
  pagado_at   timestamptz
);

create table if not exists public.notificaciones (
  id         uuid primary key default gen_random_uuid(),
  user_id    uuid not null references public.profiles(id) on delete cascade,
  tipo       text not null,
  titulo     text not null,
  mensaje    text,
  payload    jsonb,
  leida      boolean not null default false,
  descartada boolean not null default false,
  created_at timestamptz not null default now()
);
create index if not exists notif_user_idx on public.notificaciones (user_id);

create table if not exists public.banlist (
  cedula     text primary key,
  motivo     text,
  created_at timestamptz not null default now()
);

create table if not exists public.admin_settings (
  id             int primary key default 1 check (id = 1),
  pago_banco     text not null default '',
  pago_cedula    text not null default '',
  pago_telefono  text not null default '',
  updated_at     timestamptz not null default now()
);
insert into public.admin_settings (id) values (1) on conflict do nothing;

create table if not exists public.audit_log (
  id       bigint generated always as identity primary key,
  actor    uuid,
  accion   text not null,
  objetivo text,
  detalle  jsonb,
  at       timestamptz not null default now()
);

-- ---------------------------------------------------------------------------
-- 2. FUNCIONES AUXILIARES
-- ---------------------------------------------------------------------------
create or replace function public.hoy_ve() returns date
language sql stable set search_path = '' as $$
  select (now() at time zone 'America/Caracas')::date
$$;

create or replace function public.norm_cedula(t text) returns text
language sql immutable set search_path = '' as $$
  select upper(regexp_replace(coalesce(t, ''), '[\s\-\.]', '', 'g'))
$$;

create or replace function public.norm_tel(t text) returns text
language sql immutable set search_path = '' as $$
  select regexp_replace(coalesce(t, ''), '\D', '', 'g')
$$;

create or replace function public.is_admin() returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.profiles p
    where p.id = auth.uid() and p.role = 'admin' and p.estado = 'activo'
  )
$$;

create or replace function public._log(p_accion text, p_objetivo text, p_detalle jsonb default null) returns void
language sql security definer set search_path = '' as $$
  insert into public.audit_log (actor, accion, objetivo, detalle) values (auth.uid(), p_accion, p_objetivo, p_detalle)
$$;

-- ---------------------------------------------------------------------------
-- 3. ALTA DE USUARIO (se dispara al registrarse en Supabase Auth)
--    El rol SIEMPRE nace como 'participante'. Nunca se lee de lo que envía el cliente.
-- ---------------------------------------------------------------------------
create or replace function public.handle_new_user() returns trigger
language plpgsql security definer set search_path = '' as $$
declare
  m    jsonb := coalesce(new.raw_user_meta_data, '{}'::jsonb);
  ced  text  := public.norm_cedula(m->>'cedula');
  tel  text  := public.norm_tel(m->>'telefono');
  pid  uuid;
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

  select pr.user_id into pid from public.promoters pr
   where pr.codigo = upper(btrim(coalesce(m->>'referido_codigo', '')));

  insert into public.profiles (id, nombre, apellido, cedula, telefono, email, pais, referido_por, terminos)
  values (new.id, btrim(m->>'nombre'), btrim(m->>'apellido'), ced, tel, lower(new.email),
          coalesce(nullif(btrim(m->>'pais'), ''), 'Venezuela'), pid,
          jsonb_build_object('version', m->'terminos'->>'version', 'at', now()));
  return new;
end $$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created after insert on auth.users
  for each row execute function public.handle_new_user();

-- Mantener el correo del perfil igual al de Auth si lo cambian
create or replace function public.sync_email() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if new.email is distinct from old.email then
    update public.profiles set email = lower(new.email) where id = new.id;
  end if;
  return new;
end $$;
drop trigger if exists on_auth_user_email on auth.users;
create trigger on_auth_user_email after update of email on auth.users
  for each row execute function public.sync_email();

-- Defensa extra: aunque alguien lograra un UPDATE directo, estos campos no cambian
create or replace function public.profiles_guard() returns trigger
language plpgsql set search_path = '' as $$
begin
  if current_user in ('anon', 'authenticated') then
    if new.id <> old.id or new.role <> old.role or new.estado <> old.estado
       or new.cedula <> old.cedula or new.email <> old.email or new.telefono <> old.telefono
       or new.referido_por is distinct from old.referido_por
       or new.terminos is distinct from old.terminos
       or new.motivo_eliminacion is distinct from old.motivo_eliminacion then
      raise exception 'CAMPO_PROTEGIDO';
    end if;
  end if;
  return new;
end $$;
drop trigger if exists profiles_guard_trg on public.profiles;
create trigger profiles_guard_trg before update on public.profiles
  for each row execute function public.profiles_guard();

-- ---------------------------------------------------------------------------
-- 4. FUNCIONES PÚBLICAS (antes de iniciar sesión)
-- ---------------------------------------------------------------------------
-- Devuelve el correo de quien escribió cédula / teléfono / correo, para poder iniciar sesión.
-- Si no hay coincidencia única devuelve null (el cliente muestra "datos incorrectos").
create or replace function public.login_email(p_identifier text) returns text
language plpgsql stable security definer set search_path = '' as $$
declare
  ident text := btrim(coalesce(p_identifier, ''));
  ced   text := public.norm_cedula(p_identifier);
  tel   text := public.norm_tel(p_identifier);
  r     text[];
begin
  if ident = '' then return null; end if;

  if position('@' in ident) > 0 then
    select array_agg(p.email) into r from public.profiles p
     where lower(p.email) = lower(ident) and p.estado <> 'eliminado';
  elsif ced ~ '^[A-Z]' then
    select array_agg(p.email) into r from public.profiles p
     where p.cedula = ced and p.estado <> 'eliminado';
  else
    select array_agg(p.email) into r from public.profiles p
     where p.estado <> 'eliminado'
       and (p.telefono = tel or regexp_replace(p.cedula, '\D', '', 'g') = tel);
  end if;

  if r is null or array_length(r, 1) <> 1 then return null; end if;
  return r[1];
end $$;

-- Para avisar en el registro antes de crear la cuenta: 'ok' | 'bloqueado' | 'duplicado'
create or replace function public.registro_disponible(p_cedula text, p_telefono text, p_email text) returns text
language plpgsql stable security definer set search_path = '' as $$
declare ced text := public.norm_cedula(p_cedula);
begin
  if exists (select 1 from public.banlist b where b.cedula = ced) then return 'bloqueado'; end if;
  if exists (select 1 from public.profiles p
              where upper(p.cedula) = ced
                 or p.telefono = public.norm_tel(p_telefono)
                 or lower(p.email) = lower(btrim(coalesce(p_email, '')))) then
    return 'duplicado';
  end if;
  return 'ok';
end $$;

-- ---------------------------------------------------------------------------
-- 5. CUOTAS, MORA Y COMISIÓN (todo el dinero se calcula aquí, no en el celular)
--    Mora: día 1 de atraso sin cargo; desde el día 2, 5% de la cuota por cada día
--    (sin contar el primero) hasta que se reporta el pago.
-- ---------------------------------------------------------------------------
create or replace function public._calc_cuota(p_mem uuid, p_cuota int, p_ref date) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare
  m public.memberships; s public.sanes;
  base numeric; com numeric := 0; fc date; atraso int; dmora int := 0; mora numeric := 0;
begin
  select * into m from public.memberships where id = p_mem;
  select * into s from public.sanes where id = m.san_id;
  base := round(s.monto / s.max_miembros, 2);
  if m.comision_tipo = 'fraccionada' then
    com := round(m.comision_monto / s.max_miembros, 2);
  elsif p_cuota = 1 then
    com := m.comision_monto;
  end if;
  fc := s.fecha_inicio + ((p_cuota - 1) * 7);
  atraso := p_ref - fc;
  if atraso >= 2 then
    dmora := atraso - 1;
    mora  := round(base * 0.05 * dmora, 2);
  end if;
  return jsonb_build_object(
    'cuota_numero', p_cuota, 'cuota_base', base, 'comision_cuota', com,
    'fecha_cuota', fc, 'dias_atraso', greatest(atraso, 0),
    'dias_mora', dmora, 'mora_monto', mora, 'total', base + com + mora,
    'ventana_abierta', (p_ref >= fc - 3)
  );
end $$;

-- Lo que la app muestra en "Mi pago": solo para el dueño de la membresía
create or replace function public.cuota_actual(p_mem uuid) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare
  m public.memberships; s public.sanes; pend public.pagos; ref date := public.hoy_ve(); r jsonb;
begin
  select * into m from public.memberships where id = p_mem and user_id = auth.uid();
  if not found then raise exception 'NO_ENCONTRADO'; end if;
  select * into s from public.sanes where id = m.san_id;
  if s.estado <> 'activo' or s.fecha_inicio is null or m.cuotas_pagadas >= s.max_miembros then
    return jsonb_build_object('disponible', false);
  end if;
  select * into pend from public.pagos where membership_id = m.id and estado = 'pendiente';
  if found then ref := (pend.created_at at time zone 'America/Caracas')::date; end if;  -- mora congelada
  r := public._calc_cuota(m.id, m.cuotas_pagadas + 1, ref);
  return r || jsonb_build_object('disponible', true, 'pendiente', pend.id is not null);
end $$;

-- ---------------------------------------------------------------------------
-- 6. PARTICIPANTE: unirse a un San y reportar pagos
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
    insert into public.sanes (nombre, tipo, monto, max_miembros, comision_fraccionada, comision_unica, es_copia)
    values (s.nombre, s.tipo, s.monto, s.max_miembros, s.comision_fraccionada, s.comision_unica, true);
  end if;
  return mid;
end $$;

create or replace function public.reportar_pago(
  p_mem uuid, p_referencia text, p_banco text, p_telefono text, p_cedula text,
  p_fecha date, p_monto_reportado numeric default null
) returns uuid
language plpgsql security definer set search_path = '' as $$
declare
  uid uuid := auth.uid(); m public.memberships; s public.sanes; c jsonb; pid uuid;
begin
  if uid is null then raise exception 'NO_AUTH'; end if;
  if not exists (select 1 from public.profiles where id = uid and estado = 'activo') then raise exception 'CUENTA_NO_ACTIVA'; end if;
  if btrim(coalesce(p_referencia,'')) = '' or btrim(coalesce(p_banco,'')) = ''
     or btrim(coalesce(p_telefono,'')) = '' or btrim(coalesce(p_cedula,'')) = '' or p_fecha is null then
    raise exception 'DATOS_INCOMPLETOS';
  end if;

  select * into m from public.memberships where id = p_mem and user_id = uid for update;
  if not found then raise exception 'NO_ENCONTRADO'; end if;
  select * into s from public.sanes where id = m.san_id;
  if s.estado <> 'activo' or s.fecha_inicio is null then raise exception 'SAN_NO_ACTIVO'; end if;
  if m.cuotas_pagadas >= s.max_miembros then raise exception 'CICLO_COMPLETADO'; end if;
  if exists (select 1 from public.pagos where membership_id = m.id and estado = 'pendiente') then raise exception 'PAGO_PENDIENTE'; end if;

  c := public._calc_cuota(m.id, m.cuotas_pagadas + 1, public.hoy_ve());
  if not (c->>'ventana_abierta')::boolean then raise exception 'FUERA_DE_VENTANA'; end if;

  insert into public.pagos (membership_id, user_id, cuota_numero, referencia, banco, telefono, cedula,
                            monto, monto_reportado, cuota_base, comision_cuota, dias_mora, mora_monto, fecha)
  values (m.id, uid, m.cuotas_pagadas + 1, btrim(p_referencia), btrim(p_banco), btrim(p_telefono), btrim(p_cedula),
          (c->>'total')::numeric, p_monto_reportado, (c->>'cuota_base')::numeric, (c->>'comision_cuota')::numeric,
          (c->>'dias_mora')::int, (c->>'mora_monto')::numeric, p_fecha)
  returning id into pid;
  return pid;
end $$;

-- ---------------------------------------------------------------------------
-- 7. ADMIN
-- ---------------------------------------------------------------------------
create or replace function public._acreditar_promotor(p_user uuid, p_comision numeric) returns void
language plpgsql security definer set search_path = '' as $$
declare pr public.promoters; pid uuid; ganancia numeric;
begin
  select referido_por into pid from public.profiles where id = p_user;
  if pid is null then return; end if;
  select * into pr from public.promoters where user_id = pid for update;
  if not found then return; end if;
  if not pr.comision_recurrente
     and exists (select 1 from public.promoter_historial h where h.promotor_id = pr.user_id and h.referido_id = p_user) then
    return;
  end if;
  ganancia := round(coalesce(p_comision, 0) * pr.porcentaje / 100, 2);
  if ganancia <= 0 then return; end if;
  update public.promoters set saldo = saldo + ganancia where user_id = pr.user_id;
  insert into public.promoter_historial (promotor_id, referido_id, monto, comision_base)
  values (pr.user_id, p_user, ganancia, p_comision);
end $$;

create or replace function public.revisar_pago(p_pago uuid, p_aprobar boolean) returns void
language plpgsql security definer set search_path = '' as $$
declare pg public.pagos; m public.memberships; s public.sanes;
begin
  if not public.is_admin() then raise exception 'NO_ADMIN'; end if;
  select * into pg from public.pagos where id = p_pago for update;
  if not found then raise exception 'NO_ENCONTRADO'; end if;
  if pg.estado <> 'pendiente' then raise exception 'YA_REVISADO'; end if;

  if p_aprobar then
    update public.pagos set estado = 'verificado', verificado_at = now() where id = pg.id;
    update public.memberships set cuotas_pagadas = cuotas_pagadas + 1
     where id = pg.membership_id returning * into m;
    select * into s from public.sanes where id = m.san_id;
    if m.cuotas_pagadas >= s.max_miembros and not m.promotor_acreditado then
      perform public._acreditar_promotor(m.user_id, m.comision_monto);
      update public.memberships set promotor_acreditado = true where id = m.id;
    end if;
  else
    update public.pagos set estado = 'rechazado', rechazado_at = now() where id = pg.id;
  end if;
  perform public._log(case when p_aprobar then 'pago_aprobado' else 'pago_rechazado' end, p_pago::text,
                      jsonb_build_object('monto', pg.monto, 'user', pg.user_id));
end $$;

create or replace function public.registrar_cobro_turno(p_mem uuid, p_comprobante jsonb) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if not public.is_admin() then raise exception 'NO_ADMIN'; end if;
  update public.memberships set cobro_recibido = true, cobro_fecha = now(), comprobante_turno = p_comprobante
   where id = p_mem and cobro_recibido = false;
  if not found then raise exception 'NO_ENCONTRADO_O_YA_COBRADO'; end if;
  perform public._log('cobro_turno_pagado', p_mem::text, p_comprobante);
end $$;

create or replace function public.eliminar_usuario(p_user uuid, p_motivo text) returns void
language plpgsql security definer set search_path = '' as $$
declare pf public.profiles; mm record;
begin
  if not public.is_admin() then raise exception 'NO_ADMIN'; end if;
  select * into pf from public.profiles where id = p_user;
  if not found then raise exception 'NO_ENCONTRADO'; end if;
  if pf.role = 'admin' or p_user = auth.uid() then raise exception 'NO_PERMITIDO'; end if;

  for mm in select m.id, m.san_id from public.memberships m where m.user_id = p_user loop
    update public.sanes set miembros = greatest(miembros - 1, 0), lleno = false
     where id = mm.san_id and estado = 'abierto';
  end loop;
  delete from public.memberships where user_id = p_user;
  update public.profiles set estado = 'eliminado', motivo_eliminacion = p_motivo, eliminado_at = now() where id = p_user;
  insert into public.banlist (cedula, motivo) values (upper(pf.cedula), p_motivo) on conflict do nothing;
  update auth.users set banned_until = 'infinity' where id = p_user;
  perform public._log('usuario_eliminado', p_user::text, jsonb_build_object('motivo', p_motivo));
end $$;

create or replace function public.bloquear_usuario(p_user uuid, p_bloqueado boolean) returns void
language plpgsql security definer set search_path = '' as $$
declare pf public.profiles;
begin
  if not public.is_admin() then raise exception 'NO_ADMIN'; end if;
  select * into pf from public.profiles where id = p_user;
  if not found or pf.role = 'admin' or pf.estado = 'eliminado' then raise exception 'NO_PERMITIDO'; end if;
  update public.profiles set estado = case when p_bloqueado then 'bloqueado' else 'activo' end where id = p_user;
  update auth.users set banned_until = case when p_bloqueado then 'infinity'::timestamptz else null end where id = p_user;
  perform public._log(case when p_bloqueado then 'usuario_bloqueado' else 'usuario_desbloqueado' end, p_user::text, null);
end $$;

create or replace function public.convertir_promotor(p_user uuid, p_porcentaje numeric) returns text
language plpgsql security definer set search_path = '' as $$
declare cod text;
begin
  if not public.is_admin() then raise exception 'NO_ADMIN'; end if;
  if not exists (select 1 from public.profiles where id = p_user and estado = 'activo') then raise exception 'NO_ENCONTRADO'; end if;
  if exists (select 1 from public.promoters where user_id = p_user) then raise exception 'YA_ES_PROMOTOR'; end if;
  loop
    cod := 'CS' || upper(substr(md5(random()::text || clock_timestamp()::text), 1, 6));
    exit when not exists (select 1 from public.promoters where codigo = cod);
  end loop;
  insert into public.promoters (user_id, codigo, porcentaje) values (p_user, cod, p_porcentaje);
  perform public._log('promotor_creado', p_user::text, jsonb_build_object('porcentaje', p_porcentaje, 'codigo', cod));
  return cod;
end $$;

create or replace function public.editar_promotor(p_user uuid, p_porcentaje numeric, p_recurrente boolean) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if not public.is_admin() then raise exception 'NO_ADMIN'; end if;
  update public.promoters set porcentaje = p_porcentaje, comision_recurrente = p_recurrente where user_id = p_user;
  if not found then raise exception 'NO_ENCONTRADO'; end if;
  perform public._log('promotor_editado', p_user::text, jsonb_build_object('porcentaje', p_porcentaje, 'recurrente', p_recurrente));
end $$;

create or replace function public.pagar_retiro(p_retiro uuid, p_comprobante jsonb) returns void
language plpgsql security definer set search_path = '' as $$
declare r public.retiros;
begin
  if not public.is_admin() then raise exception 'NO_ADMIN'; end if;
  select * into r from public.retiros where id = p_retiro for update;
  if not found or r.estado <> 'pendiente' then raise exception 'NO_ENCONTRADO_O_YA_PROCESADO'; end if;
  update public.retiros set estado = 'pagado', pagado_at = now(), comprobante = p_comprobante where id = r.id;
  insert into public.notificaciones (user_id, tipo, titulo, mensaje, payload)
  values (r.promotor_id, 'pago_retiro', 'Pago de retiro recibido',
          'Se acreditó tu retiro. Toca para ver la factura.', jsonb_build_object('retiro_id', r.id, 'factura', p_comprobante));
  perform public._log('retiro_pagado', p_retiro::text, jsonb_build_object('monto', r.monto));
end $$;

create or replace function public.rechazar_retiro(p_retiro uuid) returns void
language plpgsql security definer set search_path = '' as $$
declare r public.retiros;
begin
  if not public.is_admin() then raise exception 'NO_ADMIN'; end if;
  select * into r from public.retiros where id = p_retiro for update;
  if not found or r.estado <> 'pendiente' then raise exception 'NO_ENCONTRADO_O_YA_PROCESADO'; end if;
  update public.retiros set estado = 'rechazado' where id = r.id;
  update public.promoters set saldo = saldo + r.monto where user_id = r.promotor_id;
  perform public._log('retiro_rechazado', p_retiro::text, jsonb_build_object('monto', r.monto));
end $$;

-- ---------------------------------------------------------------------------
-- 8. PROMOTOR
-- ---------------------------------------------------------------------------
create or replace function public.solicitar_retiro(p_monto numeric) returns uuid
language plpgsql security definer set search_path = '' as $$
declare pr public.promoters; rid uuid;
begin
  select * into pr from public.promoters where user_id = auth.uid() for update;
  if not found then raise exception 'NO_PROMOTOR'; end if;
  if p_monto is null or p_monto <= 0 or p_monto > pr.saldo then raise exception 'FONDO_INSUFICIENTE'; end if;
  update public.promoters set saldo = saldo - p_monto where user_id = pr.user_id;
  insert into public.retiros (promotor_id, monto, datos_pago) values (pr.user_id, p_monto, pr.datos_pago)
  returning id into rid;
  return rid;
end $$;

-- El promotor ve solo datos básicos de sus referidos (nunca dirección, banco ni contacto completo)
create or replace function public.mis_referidos() returns jsonb
language sql stable security definer set search_path = '' as $$
  select coalesce(jsonb_agg(jsonb_build_object(
    'id', p.id, 'nombre', p.nombre, 'apellido', p.apellido, 'created_at', p.created_at,
    'jugando', exists (select 1 from public.memberships m where m.user_id = p.id),
    'cuotas_pagadas', coalesce((select max(m.cuotas_pagadas) from public.memberships m where m.user_id = p.id), 0),
    'max_miembros', (select s.max_miembros from public.memberships m join public.sanes s on s.id = m.san_id
                      where m.user_id = p.id order by m.joined_at desc limit 1)
  ) order by p.created_at desc), '[]'::jsonb)
  from public.profiles p
  where p.referido_por = auth.uid()
    and exists (select 1 from public.promoters pr where pr.user_id = auth.uid())
$$;

-- ---------------------------------------------------------------------------
-- 9. SEGURIDAD: RLS + PERMISOS
-- ---------------------------------------------------------------------------
alter table public.profiles           enable row level security;
alter table public.sanes              enable row level security;
alter table public.memberships        enable row level security;
alter table public.pagos              enable row level security;
alter table public.promoters          enable row level security;
alter table public.promoter_historial enable row level security;
alter table public.retiros            enable row level security;
alter table public.notificaciones     enable row level security;
alter table public.banlist            enable row level security;
alter table public.admin_settings     enable row level security;
alter table public.audit_log          enable row level security;

-- Quitar todo y dar solo lo necesario. 'anon' (sin sesión) no accede a ninguna tabla.
revoke all on all tables    in schema public from anon, authenticated;
revoke all on all sequences in schema public from anon, authenticated;

grant select on public.profiles, public.sanes, public.memberships, public.pagos, public.promoters,
                public.promoter_historial, public.retiros, public.notificaciones,
                public.banlist, public.admin_settings, public.audit_log to authenticated;
grant update (direccion, datos_bancarios, pais) on public.profiles to authenticated;
grant insert, update, delete on public.sanes to authenticated;           -- solo admin (policy)
grant update (datos_pago) on public.promoters to authenticated;          -- solo el propio promotor
grant update (leida, descartada) on public.notificaciones to authenticated;
grant update (pago_banco, pago_cedula, pago_telefono, updated_at) on public.admin_settings to authenticated;

drop policy if exists profiles_select on public.profiles;
create policy profiles_select on public.profiles for select to authenticated
  using (id = auth.uid() or public.is_admin());
drop policy if exists profiles_update on public.profiles;
create policy profiles_update on public.profiles for update to authenticated
  using (id = auth.uid()) with check (id = auth.uid());

drop policy if exists sanes_select on public.sanes;
create policy sanes_select on public.sanes for select to authenticated using (true);
drop policy if exists sanes_admin_ins on public.sanes;
create policy sanes_admin_ins on public.sanes for insert to authenticated with check (public.is_admin());
drop policy if exists sanes_admin_upd on public.sanes;
create policy sanes_admin_upd on public.sanes for update to authenticated using (public.is_admin()) with check (public.is_admin());
drop policy if exists sanes_admin_del on public.sanes;
create policy sanes_admin_del on public.sanes for delete to authenticated using (public.is_admin());

drop policy if exists memberships_select on public.memberships;
create policy memberships_select on public.memberships for select to authenticated
  using (user_id = auth.uid() or public.is_admin());

drop policy if exists pagos_select on public.pagos;
create policy pagos_select on public.pagos for select to authenticated
  using (user_id = auth.uid() or public.is_admin());

drop policy if exists promoters_select on public.promoters;
create policy promoters_select on public.promoters for select to authenticated
  using (user_id = auth.uid() or public.is_admin());
drop policy if exists promoters_update on public.promoters;
create policy promoters_update on public.promoters for update to authenticated
  using (user_id = auth.uid()) with check (user_id = auth.uid());

drop policy if exists historial_select on public.promoter_historial;
create policy historial_select on public.promoter_historial for select to authenticated
  using (promotor_id = auth.uid() or public.is_admin());

drop policy if exists retiros_select on public.retiros;
create policy retiros_select on public.retiros for select to authenticated
  using (promotor_id = auth.uid() or public.is_admin());

drop policy if exists notif_select on public.notificaciones;
create policy notif_select on public.notificaciones for select to authenticated using (user_id = auth.uid());
drop policy if exists notif_update on public.notificaciones;
create policy notif_update on public.notificaciones for update to authenticated
  using (user_id = auth.uid()) with check (user_id = auth.uid());

drop policy if exists banlist_select on public.banlist;
create policy banlist_select on public.banlist for select to authenticated using (public.is_admin());

drop policy if exists settings_select on public.admin_settings;
create policy settings_select on public.admin_settings for select to authenticated using (true);
drop policy if exists settings_update on public.admin_settings;
create policy settings_update on public.admin_settings for update to authenticated
  using (public.is_admin()) with check (public.is_admin());

drop policy if exists audit_select on public.audit_log;
create policy audit_select on public.audit_log for select to authenticated using (public.is_admin());

-- Funciones: nadie puede ejecutarlas salvo las que se listan aquí
revoke all on all functions in schema public from public, anon, authenticated;
alter default privileges in schema public revoke execute on functions from public, anon, authenticated;

grant execute on function public.hoy_ve(), public.is_admin() to authenticated;
grant execute on function public.login_email(text), public.registro_disponible(text, text, text) to anon, authenticated;
grant execute on function
  public.cuota_actual(uuid),
  public.unirse_san(uuid, text),
  public.reportar_pago(uuid, text, text, text, text, date, numeric),
  public.solicitar_retiro(numeric),
  public.mis_referidos(),
  public.revisar_pago(uuid, boolean),
  public.registrar_cobro_turno(uuid, jsonb),
  public.eliminar_usuario(uuid, text),
  public.bloquear_usuario(uuid, boolean),
  public.convertir_promotor(uuid, numeric),
  public.editar_promotor(uuid, numeric, boolean),
  public.pagar_retiro(uuid, jsonb),
  public.rechazar_retiro(uuid)
to authenticated;

-- ---------------------------------------------------------------------------
-- 10. TU CUENTA DE ADMINISTRADOR (hacer DESPUÉS de registrarte en la app)
--     Reemplaza el correo y ejecuta SOLO esta línea:
--
--   update public.profiles set role = 'admin' where email = 'tu-correo@ejemplo.com';
-- ---------------------------------------------------------------------------
