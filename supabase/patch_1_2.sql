-- ============================================================================
-- CicloSan · Parche 1.2 · Documento de identidad ordenado
-- Pegar completo en Supabase → SQL Editor → Run. Se puede ejecutar más de una vez.
--
-- Qué hace:
--  1) Agrega dos columnas que se calculan solas a partir de "cedula":
--       tipo_documento   → V, E o P
--       numero_documento → solo el número (sin la letra)
--     No hay que escribirlas: Supabase las llena. Sirven para filtrar y ordenar.
--  2) Exige que "cedula" tenga formato válido: una letra (V, E, P o J) + 4 a 14 caracteres.
-- ============================================================================

alter table public.profiles
  add column if not exists tipo_documento   text generated always as (left(upper(cedula), 1)) stored,
  add column if not exists numero_documento text generated always as (substr(upper(cedula), 2)) stored;

do $$
begin
  if not exists (select 1 from pg_constraint where conname = 'profiles_cedula_formato') then
    alter table public.profiles
      add constraint profiles_cedula_formato
      check (upper(cedula) ~ '^[VEPJ][0-9A-Z]{4,14}$') not valid;
  end if;
end $$;

create index if not exists profiles_tipo_doc_idx on public.profiles (tipo_documento);
