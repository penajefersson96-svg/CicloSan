# CicloSan — Lista de control de seguridad (para la migración a Supabase)

El aislamiento clave en CicloSan es **participante ↔ participante**, **promotor ↔ sus referidos** y **admin único**.

## Reglas
- `service_role` NUNCA en el frontend ni en GitHub. Solo la `anon key` va en `js/config.js`.
- RLS activado en TODAS las tablas desde el día 1. Nunca se desactiva para "arreglar" un error.
- El admin es un rol en BD (tabla `profiles.role` o `admins`), nunca un flag en el navegador.
- Ningún usuario puede cambiar su propio `role`, `saldo`, `turno`, `cuotas_pagadas` ni `estado` (solo vía funciones/políticas del admin).
- Claves: solo Supabase Auth (hash). Nada de `password` en tablas.
- Cálculos de dinero (cuotas, mora 5%, comisiones 15%/13%, saldo de promotor, turno aleatorio) en funciones SQL/RPC, no confiar en el cliente.
- Funciones `SECURITY DEFINER`: `set search_path = ''` y revocar `EXECUTE` a `anon`/`public`.
- Storage (capturas de pago, si se usan): bucket privado, ruta `user_id/archivo`, solo imágenes y tamaño máximo.
- Registro de auditoría (`audit_log`) para acciones del admin: aprobar pago, pagar turno, eliminar/bloquear usuario, cambiar saldo/retiros.

## Políticas RLS previstas
| Tabla | Participante | Promotor | Admin |
|---|---|---|---|
| profiles | lee/edita sus datos (no role) | — | todo |
| sanes | lee los abiertos | — | todo |
| memberships | lee las suyas; insert solo vía RPC `unirse_san` | lee conteo de sus referidos | todo |
| payment_reports | crea y lee los suyos | — | lee/aprueba |
| turn_payments | lee los suyos | — | crea |
| promoters | — | lee/edita lo suyo (no porcentaje ni saldo) | todo |
| withdrawals | — | crea/lee los suyos | aprueba |
| admin_settings | lee solo datos de pago visibles (RPC) | — | todo |
| banlist | — | — | todo; consulta en registro vía RPC |

## Pruebas (con 2 usuarios de prueba, nunca con datos reales)
1. Usuario A intenta leer `memberships`/`payment_reports` de B → 0 filas.
2. Usuario A hace `update profiles set role='admin'` → rechazado.
3. Usuario A intenta marcar su propio pago como aprobado → rechazado.
4. Promotor intenta subirse `porcentaje` o `saldo` → rechazado.
5. Llamada con la `anon key` sin sesión a todas las tablas → 0 filas / error.
6. Abrir `/admin/dashboard.html` sin ser admin → sin datos (el servidor lo niega aunque la página cargue).
7. Cédula en banlist no puede registrarse.
8. Buscar la `service_role` en el repo: `git grep service_role` → vacío.
