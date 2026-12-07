-- ============================================================================
-- CicloSan — Parche 1.1  (ejecutar UNA vez en SQL Editor, después de schema.sql)
-- 1) Login solo con correo: se elimina la función que revelaba correos.
-- 2) Permisos de edición (dirección, datos de pago, teléfono) que libera el admin.
-- 3) Dirección y datos de pago se guardan por funciones que respetan el bloqueo.
-- ============================================================================

drop function if exists public.login_email(text);

alter table public.profiles add column if not exists permisos_edicion jsonb not null default '{}'::jsonb;

-- Ya no se permite escribir estas columnas directamente: solo vía las funciones de abajo
revoke update (direccion, datos_bancarios, pais) on public.profiles from authenticated;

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
       or new.datos_bancarios is distinct from old.datos_bancarios then
      raise exception 'CAMPO_PROTEGIDO';
    end if;
  end if;
  return new;
end $$;

create or replace function public.guardar_direccion(p_estado text, p_municipio text, p_detalle text) returns void
language plpgsql security definer set search_path = '' as $$
declare pf public.profiles;
begin
  select * into pf from public.profiles where id = auth.uid() and estado = 'activo';
  if not found then raise exception 'NO_AUTH'; end if;
  if btrim(coalesce(p_estado,'')) = '' or btrim(coalesce(p_municipio,'')) = '' or btrim(coalesce(p_detalle,'')) = '' then
    raise exception 'DATOS_INCOMPLETOS';
  end if;
  if coalesce(pf.direccion->>'guardada', '') = 'true' and coalesce(pf.permisos_edicion->>'direccion', '') <> 'true' then
    raise exception 'BLOQUEADO';
  end if;
  update public.profiles
     set direccion = jsonb_build_object('estado', btrim(p_estado), 'municipio', btrim(p_municipio),
                                        'detalle', btrim(p_detalle), 'guardada', true, 'fecha', now()),
         permisos_edicion = permisos_edicion - 'direccion'
   where id = pf.id;
end $$;

create or replace function public.guardar_datos_bancarios(p_telefono text, p_banco text, p_cuenta text) returns void
language plpgsql security definer set search_path = '' as $$
declare pf public.profiles; tel text := public.norm_tel(p_telefono);
begin
  select * into pf from public.profiles where id = auth.uid() and estado = 'activo';
  if not found then raise exception 'NO_AUTH'; end if;
  if length(tel) <> 11 or btrim(coalesce(p_banco,'')) = '' or btrim(coalesce(p_cuenta,'')) = '' then
    raise exception 'DATOS_INCOMPLETOS';
  end if;
  if coalesce(pf.datos_bancarios->>'banco', '') <> '' and coalesce(pf.permisos_edicion->>'banco', '') <> 'true' then
    raise exception 'BLOQUEADO';
  end if;
  update public.profiles
     set datos_bancarios = jsonb_build_object('telefono', tel, 'banco', btrim(p_banco),
                                              'cuenta', btrim(p_cuenta), 'actualizado', now()),
         permisos_edicion = permisos_edicion - 'banco'
   where id = pf.id;
end $$;

create or replace function public.actualizar_telefono(p_telefono text) returns void
language plpgsql security definer set search_path = '' as $$
declare pf public.profiles; tel text := public.norm_tel(p_telefono);
begin
  select * into pf from public.profiles where id = auth.uid() and estado = 'activo';
  if not found then raise exception 'NO_AUTH'; end if;
  if length(tel) <> 11 then raise exception 'DATOS_INCOMPLETOS'; end if;
  if coalesce(pf.permisos_edicion->>'telefono', '') <> 'true' then raise exception 'BLOQUEADO'; end if;
  update public.profiles set telefono = tel, permisos_edicion = permisos_edicion - 'telefono' where id = pf.id;
end $$;

create or replace function public.liberar_edicion(p_user uuid, p_campo text, p_permitir boolean) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if not public.is_admin() then raise exception 'NO_ADMIN'; end if;
  if p_campo not in ('direccion', 'banco', 'telefono') then raise exception 'CAMPO_INVALIDO'; end if;
  update public.profiles
     set permisos_edicion = case when p_permitir then permisos_edicion || jsonb_build_object(p_campo, true)
                                 else permisos_edicion - p_campo end
   where id = p_user;
  if not found then raise exception 'NO_ENCONTRADO'; end if;
  perform public._log('edicion_liberada', p_user::text, jsonb_build_object('campo', p_campo, 'permitir', p_permitir));
end $$;

revoke all on function public.guardar_direccion(text, text, text), public.guardar_datos_bancarios(text, text, text),
  public.actualizar_telefono(text), public.liberar_edicion(uuid, text, boolean) from public, anon, authenticated;
grant execute on function public.guardar_direccion(text, text, text), public.guardar_datos_bancarios(text, text, text),
  public.actualizar_telefono(text), public.liberar_edicion(uuid, text, boolean) to authenticated;
