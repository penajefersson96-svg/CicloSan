# CicloSan · Informe de auditoría de seguridad (revisión 1, actualizada tras verificar el parche 1.4)

**Alcance de esta revisión:** código real del repositorio (`CicloSan-main`): `supabase/schema.sql`, parches 1.1 a 1.3, `js/`, `admin/`, `promotor/`, `_headers`.
**Método:** lectura del código y búsquedas dirigidas. No se ejecutó nada contra tu Supabase ni se tocaron datos.
**No aplica a este proyecto:** React/TypeScript y login con Google (la app es HTML/JS puro y no usa Google).
**No verificable desde el código** (depende de paneles de Supabase/Cloudflare): ver la lista del final.

Las sospechas que revisé y **resultaron falsas** también se listan, para no corregir lo que ya está bien.

---

## Resumen

| # | Nivel | Problema | Estado |
|---|-------|----------|--------|
| A1 | ALTO (latente; sube a CRÍTICO al conectar el admin) | XSS almacenado: no existe función de escape y los datos de usuarios entran crudos a `innerHTML` | 2.ª barrera aplicada (parche 1.4); falta escapar al mostrar, al conectar cada módulo (helper `esc()` abajo) |
| A2 | MEDIO | Usuario y clave del admin en `admin/js/admin-config.js`, publicados en el sitio | Resuelto en la parte 3a-1 (el archivo se elimina y también la clave por defecto que traía `admin.js`); falta confirmar en pantalla. **La clave `ciclosan2025` ya estuvo publicada: no la reutilices en ningún sitio** |
| A3 | MEDIO | Cualquier usuario con sesión puede leer los datos de pago del admin | Parche 1.8 entregado (pendiente de ejecutar) |
| A4 | MEDIO | `eliminar_usuario` borra membresías de sanes activos y, por cascada, el historial de pagos | ✅ Corregido y verificado (parche 1.4) |
| A5 | BAJO | Sin validación de caracteres en nombre, apellido y datos del pago (raíz de A1) | ✅ Corregido y verificado (parche 1.4) |
| A6 | BAJO | `registro_disponible` (público) revela si un correo/teléfono/cédula existe y si una cédula está en lista negra | Decisión del dueño |
| A7 | BAJO | `solicitar_retiro` no comprueba que la cuenta esté activa | ✅ Corregido y verificado (parche 1.4) |
| A8 | BAJO | Sin Content-Security-Policy ni HSTS en `_headers` | Versión final |
| A9 | BAJO | `reportar_pago` acepta una fecha futura | ✅ Corregido y verificado (parche 1.4) |
| A10 | BAJO | Si alguien sale de un San lleno antes de activarse, ya existe su copia y quedan dos sanes abiertos iguales | Parche 1.5 entregado (pendiente de ejecutar) |

---

## A1 · XSS almacenado (ALTO, latente)

1. **Dónde:** `admin/js/admin.js` (líneas 249, 325, 486–508: nombre, apellido, cédula, teléfono, referencia), `promotor/js/promotor.js` (414, 436: nombre y apellido de referidos), `js/perfil.js` (72, 338: datos propios). En todo el proyecto **no existe ninguna función de escape** (búsqueda de `escape`/`sanit` sin resultados).
2. **Problema:** los textos que escribe un participante se insertan con `innerHTML` sin escapar. El servidor acepta cualquier carácter en nombre y apellido (el trigger solo hace `btrim`), y `reportar_pago` acepta cualquier texto en `referencia`.
3. **Cómo se aprovecharía:** alguien se registra con el nombre `<img src=x onerror=...>` (o lo pone en la referencia de un pago). Cuando el admin abre la lista de participantes o de pagos, ese código corre dentro de la sesión del admin.
4. **Consecuencia:** el código usa la sesión del admin para llamar funciones como `revisar_pago`, `pagar_retiro` o `eliminar_usuario`, o roba el token (supabase-js lo guarda en `localStorage`). Lo mismo contra un promotor que vea a sus referidos.
5. **Por qué es latente:** hoy `admin.js` y `promotor.js` aún leen de `localStorage`, no de Supabase, así que no muestran datos de otros usuarios. Se vuelve explotable en el momento de conectarlos.
6. **Solución:**
   - Escapar **todo** dato dinámico en plantillas. Helper para `js/util.js` (se agrega al conectar cada módulo):
     ```js
     function esc(v) {
       return String(v ?? '').replace(/[&<>"'`]/g, c => (
         { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;', '`': '&#96;' }[c]));
     }
     // uso:  `<td>${esc(user.nombre)} ${esc(user.apellido)}</td>`
     ```
   - En atributos `onclick="f('${...}')"` no pasar texto de usuarios: usar `data-id` y `addEventListener`.
   - 2.ª barrera en el servidor: **parche 1.4** (`_texto_seguro`).
   - Más adelante, una CSP (A8).

## A2 · Credenciales del admin en el código (MEDIO)

- **Archivo:** `admin/js/admin-config.js`. Está en el sitio público de Cloudflare.
- **Hoy:** esas credenciales solo abren una pantalla que lee `localStorage` del propio navegador; **no dan ningún permiso en Supabase** (los permisos reales dependen de `profiles.role = 'admin'`).
- **Riesgo:** en cuanto el panel se conecte a Supabase, dejar ese login sería una puerta falsa y confusa, y la clave ya es pública.
- **Solución (parte 5):** el login admin pasa a ser el login normal de Supabase y se comprueba `is_admin()`; se borra `admin-config.js`.

## A3 · Datos de pago visibles para cualquier usuario con sesión (MEDIO)

- **Dónde:** `admin_settings`, política `settings_select ... using (true)`.
- **Consecuencia:** un participante puede consultar la API y ver el Pago Móvil del admin antes de la ventana de 3 días. No permite robar dinero, pero rompe la regla de revelarlo solo cuando toca pagar.
- **Solución (parche 1.8):** `admin_settings` pasa a ser legible solo por el admin y los participantes reciben los datos de pago únicamente por `cuota_actual()`, desde 3 días antes de la fecha de pago, tomados de `pais_pagos` (parche 1.3).

## A4 · Eliminar usuario destruye historial de pagos (MEDIO)

- **Dónde:** función `eliminar_usuario`. Hace `delete from memberships` sin mirar el estado del San, y `pagos.membership_id` tiene `on delete cascade`.
- **Consecuencia:** al eliminar a alguien dentro de un San activo se borran sus pagos verificados (ya no queda registro de lo que cobraste) y queda un turno huérfano.
- **Solución (parche 1.4):** si el San está `abierto` se libera el cupo como antes; si está `activo` o `terminado` **se conserva** la membresía y el historial, y la auditoría anota `membresia_conservada`. Esto también respeta la regla de que **nadie sale de un San activo**.

## A5 · Sin validación de caracteres (BAJO)
`handle_new_user` y `reportar_pago` aceptaban cualquier texto. **Parche 1.4:** `_texto_seguro` rechaza `< > & " \` { } \` y caracteres de control, y limita el largo (nombre 60, referencia 40, banco 60, teléfono y cédula 20). Se permiten tildes, guiones y apóstrofes.

## A6 · Enumeración de cuentas (BAJO)
`registro_disponible` es pública (la app la necesita para avisar "ya existe"). Permite a un tercero comprobar si una persona tiene cuenta y si su cédula está en la lista negra. **Mitigación sugerida:** límites de tasa/CAPTCHA en Supabase Auth y, si quieres, no distinguir `bloqueado` de `duplicado` en el mensaje. No lo cambié porque afecta la experiencia de registro; dime si lo quieres.

## A7 · Retiros de cuentas no activas (BAJO)
Un promotor bloqueado conserva un token válido hasta que expire (normalmente 1 hora) y `solicitar_retiro` no miraba su estado. **Parche 1.4:** exige `estado = 'activo'`.

## A8 · Cabeceras (BAJO)
`_headers` ya tiene `nosniff`, `X-Frame-Options: DENY`, `Referrer-Policy` y `Permissions-Policy`. Faltan **Content-Security-Policy** y **HSTS**. La app usa `onclick=` en las plantillas, así que una CSP estricta exige antes pasar a `addEventListener`; por eso queda para la versión final. Nota: `Permissions-Policy` bloquea la cámara; cuando llegue la foto de perfil hay que permitirla (`camera=(self)`).

## A9 · Fecha futura (BAJO)
**Parche 1.4:** `reportar_pago` rechaza fechas posteriores a mañana (margen por zona horaria).

## A10 · Dos sanes abiertos iguales (BAJO)
`unirse_san` crea la copia cuando el San se llena. Si luego alguien se elimina del original (antes de activarse), queda de nuevo con cupo y existe también la copia. Es de integridad, no de seguridad. **Resuelto en el parche 1.5:** el dueño decidió que se puede salir mientras el San no esté activo; al salir de un San lleno se elimina su copia vacía, y la copia automática solo se crea si no existe ya otro San igual con cupo.

---

## Lo que revisé y está bien (con evidencia)

- **RLS activado en las 11 tablas** y `anon` sin acceso a ninguna tabla (`revoke all` + solo `select` a `authenticated`).
- **Todas las funciones `SECURITY DEFINER` usan `set search_path = ''`** (previene el secuestro de funciones).
- **Permisos EXECUTE:** `_calc_cuota`, `_acreditar_promotor` y `_log` no se le dan a nadie; solo se exponen las funciones de la lista final de `schema.sql`.
- **Funciones de admin:** `revisar_pago`, `registrar_cobro_turno`, `eliminar_usuario`, `bloquear_usuario`, `convertir_promotor`, `editar_promotor`, `pagar_retiro`, `rechazar_retiro` empiezan con `if not public.is_admin() then raise exception`.
- **Roles protegidos:** `profiles_guard` y los permisos por columna impiden que un usuario cambie `role`, `estado`, cédula, correo, país o referido. El registro no copia `role` desde los metadatos del cliente.
- **El dinero lo calcula el servidor:** `reportar_pago` ignora el monto del cliente (se guarda solo como `monto_reportado`).
- **Unicidad (esto lo sospeché mal al principio):** existen índices únicos de cédula, teléfono y correo, y de referencia de pago (`pagos_ref_uq`, `pagos_cuota_uq`, `pagos_pend_uq`). No hay duplicados posibles ni siquiera llamando a la API directamente.
- **Secretos:** búsqueda de `service_role`, `sb_secret` y JWT en todo el repositorio: solo aparece el comentario de advertencia en `js/config.js`. La clave `sb_publishable_` es pública por diseño.
- **Service worker:** no cachea Supabase, `/admin/` ni `/promotor/`.

---

## Cómo comprobar que las correcciones funcionan (después de ejecutar el parche 1.4)

1. El resultado de la consulta final del parche debe dar `true, true, false, false, 1, 1, 1, 1`.
2. En la app, intenta registrar un usuario de prueba con nombre `<b>x</b>`: debe fallar con `NOMBRE_INVALIDO`.
3. Con una cuenta de prueba en un San activo, reporta un pago con fecha de dentro de 5 días: debe fallar con `FECHA_INVALIDA`.
4. Con una cuenta de prueba dentro de un San **activo** que tenga pagos: elimínala desde SQL con `select public.eliminar_usuario(...)` ejecutado como admin y confirma que sus filas en `memberships` y `pagos` siguen ahí.

## Verificaciones pendientes en los paneles (no las puedo ver desde el código)

- Supabase → Authentication: confirmación de correo **activada**; longitud mínima de contraseña (8 o más) y protección contra contraseñas filtradas si tu plan la incluye; **Redirect URLs** solo con tu dirección de Cloudflare; límites de tasa de correos y de intentos.
- Supabase → Advisors → Security Advisor: ejecutarlo y revisar cada aviso.
- Supabase → Authentication → Sessions/JWT: tiempo de vida del token (por defecto 1 hora).
- Cloudflare Pages: confirmar que `_headers` se está aplicando (inspeccionar las respuestas en el navegador).
- GitHub: repositorio privado, o al menos sin claves `secret` en el historial de commits.
- Cuando llegue la foto de perfil: bucket de Storage **privado**, rutas por id de usuario, límite de tamaño y de tipo de archivo, políticas que solo permitan leer/escribir lo propio.