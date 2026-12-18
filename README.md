# CicloSan — Documentación del proyecto (v0.5.4)

**App de ahorro colaborativo (San / tanda / cadena de turnos) orientada a Venezuela.**  
Stack actual: **HTML / CSS / JS vanilla** + **Supabase** (migración en curso: auth ya conectada, el resto aún en localStorage), publicada en **Cloudflare Pages** como **PWA** (y más adelante Play Store).

> Este README es la guía de continuidad para otro asistente (Claude, etc.) y para el dueño del producto.
>
> **Regla de trabajo acordada:** el trabajo se hace **por partes** y este README se actualiza al terminar cada parte (ver §16 Registro de avances y §17 Visión).

---

## 1. Qué es CicloSan

- Los participantes se unen a un **San** de monto fijo (ej. Bs 100.000).
- El **monto del San** es lo que recibe quien le toca el turno (no es la suma de cuotas “extra”).
- Cuota semanal = `monto / cantidad_de_personas`.
- Comisiones sobre el **monto total del San**:
  - **Fraccionada: 15%** → se reparte en cada cuota.
  - **De una vez: 13%** → se suma solo a la primera cuota.
- Turnos **aleatorios** al unirse (1…N).
- Al llenarse un San se clona automáticamente otro igual (mismo monto/modelo) en estado de llenado.
- Pagos reportados manualmente (Pago Móvil) → admin aprueba.
- Admin paga el turno al beneficiario y genera **factura digital (imagen PNG)**.
- Sistema de **promotores** con código/ref, comisión % configurable, saldo y retiros.

---

## 2. Estructura de carpetas

```
/
├── index.html              # Landing + login/registro participantes
├── app.html                # Inicio (sanes disponibles / unirse)
├── pagos.html              # Calendario, reportar pago, estado de cuotas
├── perfil.html             # Datos, dirección, bancarios, clave, facturas
├── manifest.json           # PWA
├── sw.js                   # Service Worker (cache + auto-update)
├── VERSION                 # 0.1.0
├── css/styles.css
├── js/
│   ├── main.js             # Login/registro UI
│   ├── auth.js             # Auth localStorage + vínculo promotor
│   ├── pagos.js            # Módulo pagos + calendario + mora
│   ├── perfil.js           # Perfil completo
│   └── pwa.js              # Banner instalar app + updates
├── terminos.html           # Términos y Condiciones (comisiones y mora)
├── privacidad.html         # Política de Privacidad
├── css/legal.css
├── icons/icon-192.png, icon-512.png
├── admin/
│   ├── index.html          # Login admin
│   ├── dashboard.html      # Panel admin
│   ├── css/admin.css
│   └── js/
│       ├── admin-config.js # Credenciales (luego Supabase)
│       ├── admin-auth.js
│       └── admin.js        # Toda la lógica admin
└── promotor/
    ├── index.html          # Login promotor
    ├── dashboard.html      # Panel (Invitados / Saldo / Historial / Ajustes)
    ├── css/promotor.css
    └── js/promotor.js, promotor-auth.js
```

---

## 3. Datos en localStorage (hoy)

| Key | Contenido |
|-----|-----------|
| `ciclosan_users` | Participantes |
| `ciclosan_current_user` | Sesión participante |
| `ciclosan_sanes` | Sanes |
| `ciclosan_memberships` | Unión usuario↔san (turno, comisión, cuotas, cobro) |
| `ciclosan_pagos` | Reportes de pago de cuotas |
| `ciclosan_promotores` | Promotores + referidos + saldo |
| `ciclosan_promotor_session` | Sesión promotor |
| `ciclosan_retiros` | Solicitudes de retiro de promotores |
| `ciclosan_admin` (sessionStorage) | Flag sesión admin |
| `ciclosan_admin_config` | Usuario/clave/correo/datos pago admin |
| `ciclosan_ref` | Código promotor capturado de `?ref=` |
| `ciclosan_banlist` | Cédulas bloqueadas |
| `ciclosan_pwa_dismissed` | Usuario cerró banner instalar |

**No hay backend aún.** Todo es cliente.

---

## 4. Reglas de negocio ya implementadas

### San
- Mínimo 5, máximo configurable (UI actual: rápido 5 / lento 10; lógica admite más).
- Estados: `abierto` (disponible o en llenado) → `activo`.
- No se edita un San que ya tiene participantes.
- Al llenarse: pasa a activo (con fecha de inicio que marca el admin) y se **clona** uno nuevo vacío.
- Un usuario solo puede estar en **un** San a la vez; al terminar puede entrar a otro.
- Antes de unirse debe completar verificación de perfil (correo + dirección) según reglas actuales.

### Pagos de cuota
- Ventana de pago: se revelan datos de pago del admin **3 días antes** de la fecha de cuota.
- Puede pagar desde ~2–3 días antes; mora: 1er día sin cargo; desde el 2º día 5% de la cuota por cada día hasta que reporte el pago (`MORA_PCT_DIA` en `js/pagos.js`).
- Reportar pago: banco (lista VE), prefijo+teléfono, cédula, referencia, monto.
- Tras reportar: estado en revisión; admin aprueba → pagada.
- Botón reportar bloqueado fuera de ventana / si ya hay reporte de esa cuota.

### Pago del turno (admin → participante)
- Solo cuando le toca el turno.
- Admin registra monto, referencia, banco origen, cédula y teléfono del pago.
- Genera **comprobante imagen** descargable/compartible.
- Participante lo ve en Perfil → “Mis facturas de cobro”.

### Promotores
- Admin crea promotor (documento, teléfono, % comisión, clave).
- Código tipo `CSxxxxxx`; link `?ref=CODIGO`.
- Registro participante: campo opcional de código **o** `?ref=`.
- Al registrarse se agrega a `promotor.referidos`.
- Comisión se acredita cuando el referido **termina** el San (no al unirse).
- Panel: invitados, saldo (cartera), retiro, historial, datos de pago, cambio de clave.
- Clave temporal desde admin → `mustChangePassword` obliga cambio al entrar.
- Recuperación de clave promotor **separada** de la del participante.

### UI
- Tema oscuro profesional, sin selects nativos blancos.
- Prefijos telefónicos VE: `0412, 0422, 0414, 0424, 0416, 0426` (**solo el código**, sin nombre de operadora).
- Texto de la app no seleccionable (excepto inputs).
- Montos en bolívares con formato progresivo desde decimales.

---

## 5. PWA (implementado en v0.1.0)

- `manifest.json` + iconos 192/512.
- `sw.js` con cache versionado `ciclosan-v0.1.0` y estrategia network-first + fallback cache.
- `js/pwa.js`:
  - Banner **“Instala CicloSan”** (Android `beforeinstallprompt` + hint iOS).
  - Toast **“Nueva versión disponible → Actualizar”** cuando hay SW nuevo.
  - Al publicar una versión nueva: subir archivos, **cambiar `CACHE` en `sw.js`** (ej. `ciclosan-v0.1.1`) para forzar update (incluye iconos si cambiaron en cache).

**Mientras no esté en Play Store, la distribución es PWA** (agregar a pantalla de inicio).

---

## 6. Qué falta / siguiente fase: Supabase

### Objetivo
Pasar de localStorage a backend real con:

1. **Auth** (email/teléfono + password, recovery real por correo).
2. **Postgres** tablas: users, sanes, memberships, payment_reports, turn_payments, promoters, withdrawals, admin_settings, banlist.
3. **RLS** estricto (participante solo ve lo suyo; admin rol service/policies; promotor solo sus referidos).
4. **Storage** (opcional) para capturas de pago / avatares.
5. Emails reales (recovery, avisos de pago, aviso de turno a pagar).

### Orden recomendado de migración
1. Proyecto Supabase + schema SQL + RLS.
2. Auth participantes (reemplazar `auth.js`).
3. CRUD Sanes + memberships.
4. Reportes de pago + aprobación admin.
5. Promotores + referidos + saldo/retiros.
6. Admin auth (tabla `admins` o rol en `profiles`).
7. Quitado total de localStorage sensible.
8. Deploy producción.

### Credenciales admin actuales
- Están en `admin/js/admin-config.js` (solo cliente; **inseguro** — migrar sí o sí).
- Login admin ya **no muestra** usuario/clave en pantalla (`MODO_PRUEBA = false`).

---

## 7. Deploy: ¿GitHub + Supabase o GitHub + Cloudflare + Supabase?

**Recomendación para CicloSan: GitHub + Cloudflare Pages (o similar) + Supabase.**

| Opción | Pros | Contras |
|--------|------|---------|
| **Solo GitHub (Pages) + Supabase** | Simple | GitHub Pages más limitado en headers/PWA/custom domain SSL edge; menos control de cache SW |
| **GitHub + Cloudflare + Supabase** | CDN global, dominio fácil, HTTPS, Pages + redirect, mejor para PWA y `?ref=` links públicos, reglas de cache | Un servicio más |

**Por qué Cloudflare + Supabase:**
- Los links de promotores (`https://tudominio.com/?ref=CODIGO`) deben ser públicos y rápidos en Venezuela/LATAM.
- PWA necesita HTTPS estable y buen control de cache del service worker.
- Separar **código** (GitHub) / **hosting front** (Cloudflare) / **datos+auth** (Supabase) es el patrón correcto.
- Más adelante Play Store (Capacitor/TWA) puede apuntar al mismo backend Supabase sin rehacer lógica.

**Play Store (futuro):**  
Empaquetar la misma web como TWA (Trusted Web Activity) o Capacitor. El README y el schema de Supabase deben pensarse ya multi-cliente (web PWA + app store).

---

## 8. Decisiones técnicas a respetar

- **No mezclar** CSS dentro de HTML largos; archivos separados.
- **No** cuadros/selects nativos blancos; custom selects tema oscuro.
- Prefijos: **solo 4 dígitos**.
- Teléfono total **11 dígitos** (4+7).
- Zona horaria lógica de negocio: `America/Caracas`.
- Comisiones 15% / 13% sobre monto del San.
- Factura de turno = **imagen**, no solo texto.
- Un participante = un San activo a la vez.
- Código promotor opcional en registro + `?ref=`.

---

## 9. Estado actual del producto (checklist)

### Hecho (v0.1.0)
- [x] Registro / login participantes (local)
- [x] Perfil (datos, dirección VE, bancarios, clave)
- [x] Unirse a San + turno aleatorio + bloqueo multi-san
- [x] Clonado automático de San al llenarse
- [x] Módulo pagos + calendario + reportar pago
- [x] Admin: sanes / reportes / participantes / promotores / ajustes
- [x] Pago de turno + factura imagen
- [x] Promotores: panel, código, referidos, saldo, retiro
- [x] PWA básica (manifest, SW, banner instalar, update toast)
- [x] Versión 0.1.0

### Pendiente inmediato / corto plazo
- [ ] Conectar **Supabase** (auth + tablas + RLS)
- [x] Recovery de clave y verificación de cuenta por correo (SMTP configurado en Supabase; participante). Pendiente: promotor y admin
- [x] Deploy en Cloudflare Pages; su URL ya está registrada en Supabase Auth
- [ ] Notificaciones push (opcional, después de Supabase)
- [x] Términos y condiciones / privacidad (borrador: completar campos `[...]` y revisión legal)
- [ ] Pruebas end-to-end del flujo promotor en dominio real
- [ ] Hardening seguridad (hoy todo el “secreto” está en el cliente)

### Medio plazo
- [x] Deploy Cloudflare Pages (dominio propio: pendiente, ver §17)
- [ ] Observabilidad básica (errores)
- [ ] Multi-país (en curso: parche 1.3 entregado; bancos/documentos/estados/zona horaria por país pendientes, ver §18)
- [ ] Publicación Play Store (TWA/Capacitor)

---

## 10. Cómo probar local (taller / SPCK)

1. Abrir `index.html` como raíz del servidor local.
2. Admin: `/admin/` (credenciales en `admin-config.js`, no visibles en UI).
3. Promotor: `/promotor/` (creado desde Admin).
4. Ref test: `index.html?ref=CODIGO` o campo “Código de promotor” en registro.
5. Para forzar update PWA en producción: bump `CACHE` en `sw.js`.

---

## 11. Notas para Claude (o quien continúe)

- Prioridad actual del dueño: **migrar a Supabase** manteniendo la UX ya construida.
- No reescribir la UI desde cero; adaptar capa de datos.
- Al implementar Supabase, mapear 1:1 las keys de localStorage a tablas.
- Mantener roles: `participant`, `admin`, `promoter` (un mismo humano puede ser participant + promoter con **claves/sesiones separadas**).
- Pregunta de arquitectura ya resuelta por producto: **sí usar Cloudflare + GitHub + Supabase** antes de Play Store.
- Distribución actual: **PWA instalable** con actualizaciones vía Service Worker.

---

## 12. Contacto de producto / reglas VE

- Moneda UI: bolívares (`es-VE`).
- Pago móvil como método principal.
- Bancos venezolanos listados en selects de reporte de pago.
- Documentos: V / E / P / J / G (registro).

---

*Última actualización de este documento: v0.1.0 — fase pre-Supabase, PWA activa.*

## 13. Cambios v0.2.0
- Datos de Pago Móvil del admin ya no están en el código (se configuran en Ajustes; luego tabla `admin_settings`).
- Clave admin unificada; el login ya no acepta la clave por defecto después de cambiarla.
- IDs únicos (`csUid()`), login por cédula distingue V/E/P/J/G.
- `sw.js`: no cachea otros orígenes (Supabase) ni `/admin/` `/promotor/`.
- Términos, Privacidad y casilla de aceptación en el registro (se guarda versión y fecha).
- Ver `SECURITY.md` (lista de control para Supabase).

## 14. Cambios v0.2.2
- Corregido scroll bloqueado en la landing (el layout fijo ahora aplica solo a `body.app-shell`).
- Landing rediseñada (pasos, ejemplo, comisión, reglas, CTA, footer).
- Correo obligatorio y único en el registro.
- Mora diaria; el botón de reportar pago ya no se bloquea tras 2 días de atraso.

## 15. Supabase
- Proyecto: `qaytntwhrrnczyulfejy` (us-east-1). Config en `js/config.js` (solo clave publishable).
- `supabase/schema.sql`: tablas, RLS, funciones (mora, comisión, retiros). Se ejecuta en SQL Editor.
- Probado localmente (Postgres): roles protegidos, aislamiento entre usuarios, mora 5%/día, comisión de promotor, retiros.
- Conectado a Supabase hoy: `js/auth.js` (registro/login/recuperación) y `js/reset.js`. Siguen en localStorage: `app.js`, `pagos.js`, `perfil.js`, `admin/js/admin.js`, `promotor/js/promotor.js`.
- Parches ya aplicados: `patch_1_1.sql` (edición controlada de dirección/pago/teléfono), `patch_1_2.sql` (tipo y número de documento).
- Parche `patch_1_3.sql` (países): entregado, **pendiente de ejecutar y verificar** (ver §16).
- Aviso pendiente: `admin/js/admin-config.js` aún trae usuario/clave del admin en texto plano; reemplazar por el rol `admin` de `profiles` antes de abrir al público.


---

## 16. Registro de avances (se actualiza al cerrar cada parte)

| Parte | Qué incluye | Estado |
|-------|-------------|--------|
| 0 | Esquema base (`schema.sql`) + parches 1.1 y 1.2; auth conectada; Cloudflare Pages + correos | Hecho |
| 1 | **Países:** tabla `paises`, `pais_codigo` en perfiles y sanes, candado de país al unirse, datos de pago por país, admins por país (`supabase/patch_1_3.sql`) | **Hecho y verificado** (8/8 filas correctas). `pais_pagos` de Venezuela quedó vacía porque `admin_settings` nunca se había llenado: configurar el Pago Móvil cuando se conecte el admin |
| 1.5 | **Auditoría de seguridad** (`AUDITORIA_SEGURIDAD.md`) + `supabase/patch_1_4_seguridad.sql` (texto seguro, fecha de pago, eliminar usuario sin borrar historial, retiros solo de cuentas activas) | **Hecho y verificado** (8/8 filas correctas) |
| 1.6 | **Salir de un San y eliminar un San:** `salir_san`, `eliminar_san`, sin copias automáticas duplicadas (`supabase/patch_1_5_salir_san.sql`) | **Hecho y verificado** (7/7 filas correctas) |
| 2a | **Tasa BCV automática:** tabla `tasas`, `tasa_del_dia()`, `tasa_actual()`, carga manual del admin, consulta horaria a la API desde la propia base de datos con `pg_cron` + `pg_net` (`supabase/patch_1_6_tasas.sql` y `patch_1_6b_tasa_automatica.sql`) | **Hecho y verificado** (7/7 y 5/5). Falta confirmar la primera lectura real de la API (prueba inmediata) |
| 2a.1 | **Tasa con 2 decimales** (935,48) en la lectura automática y en la carga manual (`supabase/patch_1_7_tasa_dos_decimales.sql`) | **Hecho y verificado** (6/6). La API ya funciona en vivo: primera tasa guardada 936,35 (rige 7-dic-2026, fuente `dolarapi`) |
| 2b | **Sanes en USD + ventana de datos de pago + cobro de turno en Bs** (`supabase/patch_1_8_sanes_usd.sql`): `sanes.moneda`, cuota en USD convertida a Bs con la tasa del día, monto y datos juntos 3 días antes, `calcular_cobro_turno`, `registrar_cobro_turno` con tasa y Bs, notificaciones de pagos, cierre de la fuga de `admin_settings` | **Hecho y verificado** (13/13; la fila 13 queda en `false` hasta que el admin llene su Pago Móvil) |
| 2c | **Orden estricto de los turnos:** el turno N solo se paga si los turnos menores ya se pagaron (`supabase/patch_1_9_orden_turnos.sql`; error `TURNO_ANTERIOR_PENDIENTE`) | Entregado; pendiente de ejecutar y verificar |
| 3a-1 | **Admin: login real con Supabase.** Entra con correo y clave; el acceso solo se concede si `is_admin()` da `true`; "¿Olvidaste tu clave?" envía el enlace al correo y abre `reset.html`; el dashboard queda oculto hasta confirmar la sesión; se elimina `admin-config.js` (credenciales públicas, hallazgo A2). Archivos: `admin/index.html`, `admin/dashboard.html`, `admin/js/admin-auth.js`, `admin/js/admin-session.js`, `admin/js/admin.js` | Entregado; pendiente de probar en pantalla |
| 3a-1b | **Admin separado de los participantes:** el panel usa su propia sesión (`admin/js/admin-supabase.js`, clave de almacenamiento `ciclosan-admin-auth`); página de nueva clave exclusiva del admin (`admin/reset.html`, `admin/js/admin-reset.js`); "¿Olvidaste tu clave?" se resuelve en el servidor (ver 3a-1c); las cuentas admin ya no entran a la app de participantes (`js/auth.js`); se corrige el falso "enlace vencido" de `js/reset.js` (se rendía a los 4 s; ahora lee el motivo real de la dirección y espera 25 s). Versión 0.3.5 (`VERSION` y caché de `sw.js`) | Entregado; pendiente de probar en pantalla |
| 3a-1c | **Recuperar la clave del admin de una vez, sin escribir correo:** el botón llama a `admin_solicitar_recuperacion()` (`supabase/patch_1_10_recuperacion_admin.sql`); el servidor busca la cuenta admin activa y pide a Supabase Auth (con `pg_net`) que envíe el enlace a `admin/reset.html`. El correo del admin no está en el código ni se muestra en pantalla; solo cambia desde adentro (al cambiar el correo de la cuenta, el disparador `sync_email` actualiza `profiles.email`). Un solo envío cada 3 minutos (anti-abuso: el botón es público). Si cambia el dominio: `update public.admin_recuperacion set redirect_url = ...` | Entregado; pendiente de ejecutar y probar |
| 3a-2 | **Admin: pestaña Sanes en Supabase** (`admin/js/admin-sanes.js` + `admin-sanes-core.js`): listar, **crear con selector de moneda Bs / US$** (las comisiones del 15% / 13% las calcula el servidor en la moneda del San), editar (solo abierto y sin participantes), activar (solo si está lleno; fecha del primer pago; avisa a los participantes), eliminar (`eliminar_san`) y ver participantes. Parche SQL: `supabase/patch_1_11_admin_sanes.sql` (`crear_san`, `editar_san`, `activar_san`; se cierra el INSERT/UPDATE directo sobre `sanes`; grant de `_texto_seguro`). Parte del código nació como borrador sin registro de origen; se revisó línea por línea contra el esquema real y se corrigió (cliente separado del admin, eventos viejos de `admin.js`, permiso de `_texto_seguro`). | **Parche 1.11 verificado** (9/9). El dueño ya vio en pantalla el selector Bs / US$ al crear sanes. Falta probar activar/editar/eliminar con participantes reales (llegan con la parte 3b) |
| 3a-3 | **Admin: Ajustes en Supabase** (en `admin-sanes.js`): editar el Pago Móvil (`pais_pagos`, con texto seguro) y ver/cargar la tasa BCV (`tasa_actual`, `cargar_tasa_manual`); se quitaron de Ajustes los campos locales de usuario, correo y clave | **Tasa verificada en pantalla** (936,96, automática, rige 08/12/2026). Falta que el dueño escriba su Pago Móvil y toque "Guardar ajustes" |
| 3a-3b | **Admin: seguridad de la cuenta en Ajustes** (`admin/js/admin-cuenta.js`): cambiar la **clave** y cambiar el **correo** desde adentro. Cada cambio pide primero la clave actual (se verifica con Supabase); el cambio de clave cierra la sesión del panel en los demás dispositivos; el correo cambia solo cuando se confirma el mensaje que Supabase envía (no se pierde el acceso por un error de tipeo), el enlace vuelve a `admin/index.html`, un correo ya usado por otra cuenta se rechaza, y el disparador `sync_email` actualiza `profiles.email` (de ahí lee la recuperación de clave). Idea futura: verificación en dos pasos (TOTP) para el admin | Entregado; pendiente de probar en pantalla |
| 3b | **App del participante conectada a Supabase** (`js/app.js`, nuevo `js/util.js`): lista de ciclos disponibles (solo de su país), "Mis ciclos" con turno, comisión, estado y fecha del primer pago, **unirse** (`unirse_san`: elige comisión fraccionada o única; el turno lo asigna el servidor y se muestra con la ruleta), **retirarse** (`salir_san`, solo mientras el San no esté activo). Soporta sanes en **US$** (cuota y comisiones en dólares, nota de pago en Bs a tasa BCV). Todo texto de la base de datos va escapado; los errores del servidor se traducen. Se refresca al volver a la app. Versión 0.3.6 (`VERSION`, caché de `sw.js` y `/js/util.js` precargado) | **Probado por el dueño:** pudo unirse a un San en Bs de 10 cupos y "Mis ciclos" lo muestra con turno, comisión y estado; el San de US$ queda bloqueado por la regla de un solo San a la vez. La pantalla **Pagos** sigue leyendo `localStorage` (por eso dice "no estás unido"): se conecta en la 4b |
| 3c | **Admin: pestaña Participantes en Supabase** (`admin/js/admin-participantes.js`): lista de cuentas registradas (sin admins ni eliminadas), búsqueda por nombre, cédula (con o sin puntos), teléfono o correo, detalle (datos, país, San, turno, cuotas, comisión, si cobró turno, dirección), **bloquear/desbloquear** (`bloquear_usuario`) y **eliminar** con motivo obligatorio (`eliminar_usuario`: cédula a lista negra; cupo liberado si el San no empezó; turno e historial conservados si ya está activo). Todo texto escapado. No necesita parche SQL | Entregado; pendiente de probar en pantalla |
| 3c.1 | **Reglas de bloqueo y eliminación** (`supabase/patch_1_12_bloqueo_participantes.sql`, `admin/js/admin-participantes.js`, `js/auth.js`): si el San del participante **no ha iniciado**, al bloquearlo o eliminarlo **sale del San y su turno queda libre**; si su San está **activo**, no se puede bloquear ni eliminar hasta que termine (`EN_SAN_ACTIVO`; en el detalle los botones salen desactivados con un aviso). Un San pasa a **terminado automáticamente** cuando se paga el último turno (`registrar_cobro_turno`); antes nadie lo marcaba. En el detalle, la dirección muestra Estado, Municipio, Dirección y "Guardada el…" (el dato `fecha` es el momento en que el participante la guardó, no parte de la dirección). Login: una cuenta bloqueada ve "Tu cuenta está bloqueada. Para recuperarla, contacta al administrador"; también se traducen `CEDULA_BLOQUEADA`, `NOMBRE_INVALIDO` y `PAIS_NO_DISPONIBLE` | Entregado; pendiente de ejecutar el parche y probar |
| 3c.2 | **Contacto de soporte por WhatsApp** (`supabase/patch_1_14_soporte_contacto.sql`, `admin/js/admin-soporte.js`, `js/auth.js`, `js/app.js`, `js/util.js`): una cuenta bloqueada ve en el login "Tu cuenta está bloqueada. Para recuperarla, contacta a soporte por WhatsApp: 0424-2300131"; si la cuenta se bloquea con la app abierta, sale un aviso con botón **Escribir por WhatsApp** (mensaje ya escrito con nombre y documento) y se cierra la sesión; al volver a la app con la cuenta bloqueada se regresa al inicio. El número vive en la base de datos (`contacto_soporte()` público a propósito; `guardar_contacto_soporte()` solo admin) y se cambia desde **Ajustes**. Versión 0.3.8 | Entregado; pendiente de ejecutar el parche y probar |
| 3c.3 | **Soporte visible y versión real** (`js/soporte-ui.js` nuevo, `js/navigation.js`, `js/main.js`, `js/auth.js`, `admin/js/admin-session.js`, `admin/dashboard.html`): botón flotante **"💬 Soporte"** (WhatsApp, con nombre y documento ya escritos) en Pagos y Perfil del participante (ver 3c.4), solo si hay número configurado; en el login, una cuenta bloqueada abre una **ventana que se queda** hasta cerrarla (el aviso anterior desaparecía a los 4,5 s) con el botón *Escribir por WhatsApp*; la versión del panel de admin ahora sale del archivo `VERSION` (antes era un texto fijo). Cómo probar el soporte: no es otra página; (1) Participantes → Bloquear una cuenta de prueba → intentar entrar con ella; (2) abrir la app de participante con cualquier cuenta y buscar el botón verde abajo a la derecha; (3) Ajustes del admin → campo "WhatsApp de soporte". Versión 0.3.9 | Entregado; pendiente de probar en pantalla |
| 3c.4 | **Arreglo del bloqueo de cuentas + soporte con logo de WhatsApp** (`supabase/patch_1_15_arreglo_bloqueo.sql`, `js/soporte-ui.js`, `js/auth.js`): **causa del "Ocurrió un error" al entrar con una cuenta bloqueada:** `bloquear_usuario` y `eliminar_usuario` ponían `auth.users.banned_until = 'infinity'`; Postgres lo acepta pero el servicio de acceso de Supabase (Go) no puede leerlo y responde con un error interno (además puede romper el listado de usuarios de Supabase). Ahora se usa una fecha real dentro de 100 años y el parche corrige las cuentas ya bloqueadas; los parches 1.4, 1.5 y 1.12 también se corrigieron para que no reintroduzcan el problema. El botón de soporte usa el **logo de WhatsApp** (verde WhatsApp) y aparece **solo en Pagos y Perfil** (no en la página de inicio, el login ni Inicio). Los errores inesperados del login ahora dicen "Ocurrió un error inesperado… (código: 500 unexpected_failure)". Versión 0.3.10 | Entregado; pendiente de ejecutar el parche y probar |
| 3c.5 | **Soporte fijo en Perfil** (`js/soporte-ui.js`): el botón flotante "Soporte" tapaba contenido (p. ej. "¿No recuerdas tu clave?"), así que se quitó de todas las pantallas. Ahora es una **tarjeta al final de Perfil** (debajo de las pestañas, parte normal de la página, no flotante) con el número de soporte y el botón verde con el logo de WhatsApp ("Escribir a soporte", mensaje ya escrito con nombre y documento). Solo aparece en Perfil y si hay número configurado en Ajustes. La ventana de cuenta bloqueada del login no cambia. Versión 0.5.3 | Entregado; pendiente de probar en pantalla |
| 6a | **Notificaciones dentro de la app** (`supabase/patch_1_16_notificaciones.sql`, `js/notificaciones.js`, `js/notificaciones-init.js`, `admin/js/admin-notificaciones.js`, `js/navigation.js`, `admin/dashboard.html`): **campana con contador** en el encabezado del panel de admin y de las pantallas del participante (junto a "Salir"/"Cerrar sesión"), lista de los últimos 30 avisos (tocar uno lo marca leído; "Marcar todas como leídas"), **avisos en vivo** con Supabase Realtime y un aviso emergente, **sonido de campanita** de dos notas generado en el teléfono (sin archivos; **las notificaciones no se pueden apagar desde la app**, decisión del dueño: el panel solo tiene "Marcar todas como leídas" y "Probar sonido"; el navegador solo deja sonar tras el primer toque de la persona y el volumen o el modo silencio del teléfono siguen mandando; mientras gira la **ruleta del turno** el aviso "Te uniste…" espera para no revelar el número antes de que salga). Avisos nuevos desde el servidor: *admin* → nuevo registro, nuevo participante en un San, San lleno y listo para activar, un participante salió; *participante* → te uniste (con tu turno), el San se llenó. Las funciones `handle_new_user`, `unirse_san` y `salir_san` conservan su lógica y los avisos van en un bloque que nunca impide la acción. Limpieza semanal de avisos de más de 60 días. Los demás eventos de §22 se irán agregando. Versión 0.4.0 | Entregado; pendiente de ejecutar el parche y probar |
| 6a.1 | **Aviso de activación completo** (`supabase/patch_1_17_aviso_activacion.sql`): al activar un San, cada participante recibe "Tu San fue activado… tu turno es el N y el primer pago es el DD/MM/AAAA. El monto y los datos de pago aparecerán 3 días antes de cada fecha de pago" (y, si es en US$, "se paga en bolívares a la tasa BCV del día"). Cuando el San se llena, los participantes ya reciben "se llenó… falta que el administrador lo active" (6a) | Entregado; pendiente de ejecutar el parche |
| 3e | **Revisión del sistema (salud) y rescate de sanes trabados** — pedido por el dueño: (1) una revisión que busque inconsistencias y las reporte **en español, con el nombre del problema, su código y dónde está** (San, usuario, pago, tasa, tarea programada…); (2) herramientas de admin para destrabar un San (p. ej. terminarlo a mano, recalcular cupos) **sin que el participante vea ningún error técnico**, con registro en la auditoría; (3) **registro de errores de las pantallas y del servidor** — diseño acordado: tabla `errores_app` (fecha, usuario si lo hay, pantalla, versión de la app, **código**, **nombre en español**, detalle técnico recortado a ~500 caracteres, navegador) alimentada por la función `reportar_error()` (pública pero con límite de frecuencia y de tamaño para que nadie pueda llenar el almacenamiento), con captura automática de errores no controlados (`window.onerror`, `unhandledrejection`) y de llamadas fallidas a la base de datos; el admin los ve **agrupados por código con su cantidad**, puede marcarlos como resueltos y recibe un aviso en la campana cuando aparece un tipo nuevo; nunca se guardan claves ni tokens; se borran tras 60 días. Hoy los errores no se guardan en ningún lado: el servidor solo deja registros temporales y técnicos en los *Logs* de Supabase (pocos días) y `audit_log` guarda acciones del admin y del sistema | Siguiente propuesto |
| 3d | **Dirección con ciudad** (`supabase/patch_1_12_direccion_ciudad.sql`, `js/perfil.js`, `js/auth.js`): Estado → Municipio (listas existentes) → **Ciudad o localidad** (texto; sugiere la capital del estado, p. ej. Miranda → Los Teques) → Dirección exacta. La ciudad es obligatoria en direcciones nuevas; las ya guardadas no cambian y valen para unirse. `guardar_direccion` ahora rechaza símbolos de código y límites de largo. **Parche 1.13** (`patch_1_13_bancarios_texto_seguro.sql`): mismo control para banco y cuenta (hallazgo A11) | Entregado; pendiente de ejecutar los parches y probar |
| 4a | **Foto de perfil** (idea aprobada por el dueño): el participante se toma una foto con la cámara (o elige una de la galería), se reduce a ~512 px en el teléfono y se sube a un bucket **privado** de Supabase Storage; la ven el dueño de la cuenta y el admin. Requiere: parche SQL (bucket, políticas, columna de la ruta con función que valida), cambiar `Permissions-Policy` de `_headers` a `camera=(self)`, `perfil.js` y el avatar de `app.html`/`pagos.html`/`perfil.html`. **No sustituye la verificación de identidad** (ver §17). **Capacidad (plan gratuito de Supabase, verificado en dic-2026):** 1 GB de archivos, 5 GB de salida mensual, 500 MB de base de datos, archivos de hasta 50 MB y **sin transformación de imágenes**; por eso la foto se reduce en el teléfono (≈512 px, JPEG, ~40–70 KB) y se guarda además una miniatura (~96 px, ~5 KB) que usan el avatar de cada pantalla y la lista del admin, con caché larga. Así entran más de 10.000 fotos por GB; la base de datos solo guarda la ruta. La limitación del plan gratuito que más pesa no es la foto: los proyectos gratuitos **se pausan tras 1 semana sin actividad** | Pendiente |
| 4b | **Pagos del participante conectada a Supabase** (`js/pagos.js` reescrito; se conserva el selector de banco, prefijo y documento): muestra el cupo actual con su San, estado y calendario de cuotas (fechas desde `fecha_inicio`, tu fecha de cobro); **todo el cálculo lo hace el servidor** (`cuota_actual`): monto, comisión, mora (5 % por día desde el 2.º día), tasa BCV, ventana de 3 días y datos de Pago Móvil del admin. **Bs:** el monto se ve siempre; los datos de pago, 3 días antes. **US$:** antes de la ventana no se ve ni el monto ni los datos ("faltan N días"); dentro, se muestra el pago en Bs con su equivalente en US$ y la tasa. Estados: San abierto ("aún no ha comenzado"), Pago en revisión, rechazado (aviso para reportar de nuevo), Ya cobraste, Ciclo completado. **Reportar pago** con `reportar_pago` (fecha por defecto = hoy en Caracas, no futura; referencia repetida, fuera de ventana, sin tasa, etc. con mensajes claros). Texto escapado y sin `localStorage`. Versión 0.5.0 | Entregado; pendiente de probar en pantalla (necesita un San activo; el admin aún no puede aprobar pagos desde su panel: parte 5) |
| 4b.1 | **Diagnóstico de errores de carga** (`js/loader.js`): si un archivo de la app falla, la pantalla de carga muestra al instante **qué archivo, qué línea y qué navegador**, lo guarda en `sessionStorage.ciclosan_ultimo_error` y no espera los 12 s. **Causa del caso de Pagos (14-dic):** el detalle técnico dijo `SyntaxError: Unexpected token ',' · /js/pagos.js línea 576:8 · Chrome 158`; en el archivo entregado esa línea es solo `init();` (7 caracteres), así que **al subirlo se le coló una coma suelta justo después de `init();`**; reproducido con el mismo mensaje y la misma posición. Arreglo: `js/pagos.js` termina ahora con una **línea de comentario** (un carácter suelto al final queda dentro del comentario y no rompe nada) y el dueño debe volver a subir el archivo. Versión 0.5.2 | **Resuelto:** el dueño confirmó que la causa era una coma al final del archivo y que Pagos ya carga bien |
| 4c | **San de prueba de 1 cupo** (`supabase/patch_1_18_san_prueba.sql`, `admin/js/admin-sanes-core.js`, `admin/js/admin-sanes.js`, `admin/js/admin-participantes.js`, `admin/dashboard.html`, `js/util.js`, `js/app.js`, `js/pagos.js`): nuevo tipo de San `prueba` con **1 cupo** para recorrer tú solo todo el flujo (unirse → llenarse → activar → pagar → aprobar → cobrar el turno → terminar). Reglas: lo **crea el admin** igual que cualquier San (opción nueva "Prueba (1 persona) – solo para pruebas"); **solo lo ven y lo pueden tomar las cuentas marcadas como de pruebas** (`profiles.es_prueba`, que no se puede cambiar desde la app: se marca por SQL, `update public.profiles set es_prueba = true where email = '…'`), y los demás participantes nunca lo ven (política `sanes_select` con `mi_es_prueba()`; `unirse_san` lo rechaza con `SAN_NO_DISPONIBLE`); **no genera copia automática** al llenarse. Las restricciones de la base de datos ahora aceptan rápido = 5, lento = 10 y prueba = 1 (`sanes_tipo_valido`, `sanes_tamano_por_tipo`). En Inicio y Pagos aparece con la etiqueta "Prueba" (insignia ámbar); en Participantes del admin se ve "Cuenta de pruebas: Sí". Un San de prueba abierto se puede eliminar como cualquier otro; uno activo o terminado queda en el historial (solo visible para el admin y las cuentas de pruebas). Versión 0.5.4 | Entregado; pendiente de ejecutar el parche, marcar la cuenta de pruebas y probar |
| 5 | Conectar el resto del admin (reportes, pagos por revisar, turnos por pagar con `calcular_cobro_turno`, promotores, retiros; selector de país) y el panel de promotor | Pendiente |
| 6 | **Notificaciones** tipo app (campana, sonido, push), ver §22 | 6a entregada; 6b (push con la app cerrada) pendiente |
| 6.5 | Bancos, tipos de documento, estados/ciudades y zona horaria por país | Pendiente |
| 7 | Versión de tienda: quitar landing, dominio propio, Play Store | Futuro (ver §17) |
| 8 | Verificación de identidad (foto + rostro) y pasarela de pago | Futuro (ver §17) |

**Por qué el admin va antes que la app del participante (decisión de orden):** hoy no existe ningún San en Supabase (la tabla `sanes` está vacía) y los sanes solo se pueden crear desde el panel de admin, que sigue guardando todo en `localStorage` (1.691 líneas, escrito de forma síncrona). Sin el admin conectado no habría nada que mostrarle al participante. Por eso la parte 3a conecta primero el login y la pestaña Sanes (incluida la opción de **crear Sanes en dólares**, pedida por el dueño: el formulario de crear San debe llevar un selector de moneda, con comisiones del 15% / 13% calculadas en la moneda elegida y etiqueta "Monto (US$)" o "Monto (Bs)").

**Requisito previo de la parte 3a:** una cuenta de admin en Supabase, con el correo que el dueño eligió para administrar (no se escribe aquí para no exponerlo si el repositorio es público).

- Cédula, teléfono y correo son **únicos por cuenta** (índices `profiles_cedula_uq`, `profiles_telefono_uq`, `profiles_email_uq`). Si el dueño ya tiene una cuenta de participante con su cédula y teléfono, la cuenta de admin **no puede repetirlos**.
- Decisión: la cuenta de admin es una **cuenta técnica de administración**, con identidad reservada (nombre "Administración CicloSan", una cédula y un teléfono de formato válido que no pertenezcan a nadie) y nunca se usa para unirse a un San. La cuenta personal del dueño sigue siendo una cuenta normal de participante. Si más adelante hay un RIF u otro dato real del negocio, se cambia desde el SQL Editor.
- La cuenta **debe registrarse desde la app** (formulario de registro), no con "Add user" del panel de Supabase: el disparador `handle_new_user` exige cédula, teléfono, nombre y apellido y rechazaría un usuario creado sin ellos (`DATOS_INCOMPLETOS`).
- Después de confirmar el correo, se asciende con: `update public.profiles set role = 'admin' where email = 'CORREO_DEL_ADMIN';`

Mientras las demás pestañas del admin (pagos, participantes, promotores, retiros) no estén conectadas, siguen mostrando datos de `localStorage` de ese navegador, no los de Supabase.

**Estado del panel de admin tras la 3a-2:** el login, la pestaña **Sanes** y **Ajustes** (Pago Móvil y tasa) leen y escriben en Supabase. Las pestañas **Reportes, Participantes y Promotores**, y la tarjeta "Pendientes", **siguen mostrando datos de `localStorage` de ese navegador** (por eso muestran 0 aunque existan cuentas en Supabase) hasta que se conecten en la parte 5. Las tarjetas Sanes abiertos/activos y Participantes ya salen de Supabase (participantes = cupos ocupados en los sanes). Los cambios de clave se hacen con "¿Olvidaste tu clave?".

**Configuración necesaria en Supabase para el enlace del admin:** en Authentication → URL Configuration → *Redirect URLs* hay que agregar la página de clave del admin con la dirección real del sitio, por ejemplo `https://ciclosan.pages.dev/admin/reset.html`. Si no está en la lista, Supabase ignora la dirección pedida y manda el enlace a la página principal. Además, Supabase solo deja **un enlace de recuperación vigente a la vez** (el último que se pidió) y su vencimiento se ajusta en Authentication → Email ("Email OTP Expiration").

**Avance estimado de la migración a Supabase (10-dic-2026, por módulos, no por horas):** base de datos y reglas del servidor ≈ 90 %; cuentas y acceso ≈ 80 % (falta el acceso del promotor); app del participante ≈ 40 % (Inicio listo; Pagos y Perfil pendientes); panel de admin ≈ 50 % (Sanes, Participantes y Ajustes listos; faltan reportes, pagos por revisar, turnos por pagar, retiros y promotores); panel de promotor 0 %; notificaciones ≈ 10 %. **En conjunto ≈ 55 % de la migración** y ≈ 40 % de la visión completa (que suma Play Store, verificación de identidad y pasarela de pago). Lo que falta incluye la parte más delicada: el flujo de dinero de punta a punta, que aún no se ha probado con un San real.

**Nota de numeración de parches:** por el orden de entrega, los números 1.12 y 1.13 se usaron dos veces (`patch_1_12_bloqueo_participantes` y `patch_1_12_direccion_ciudad`; `patch_1_13_bancarios_texto_seguro` y el contacto de soporte, que se renumeró 1.14). **Lo que cuenta es el nombre completo del archivo**, no el número. Parches de la carpeta pendientes de ejecutar a la fecha: `patch_1_12_direccion_ciudad`, `patch_1_13_bancarios_texto_seguro` y `patch_1_14_soporte_contacto`.

**Antes de abrir la app a más gente (lista de verificación, decidida con el dueño el 11-dic-2026):**
1. **Fondo de reserva.** El texto de la app promete que, si alguien del grupo falla, CicloSan responde y los demás cobran igual; esa promesa solo se puede cumplir con reserva. Referencia de cuánto puede costar un solo incumplimiento: una persona que cobra primero y deja de pagar deja sin pagar (cupos − 1) cuotas. Con los sanes de prueba: San de US$ 100 con 5 personas → cuota US$ 20 → hasta **US$ 80**; San de Bs 100.000 con 10 personas → cuota Bs 10.000 → hasta Bs 90.000 (≈ **US$ 96** a 936,96 Bs/US$). Las comisiones (15 % o 13 % por persona) van formando colchón, pero al comienzo de cada San todavía no se han cobrado. Una reserva de US$ 100 cubre aproximadamente **un** incumplimiento; conviene que sea al menos el peor caso de cada San que esté corriendo a la vez. Decisión del dueño; no es asesoría financiera.
2. **Empezar chico y con gente conocida:** montos pequeños, pocos sanes a la vez, participantes de confianza.
3. **Consulta legal** (abogado de su país) sobre administrar dinero de terceros y avisos obligatorios antes de abrir al público; y revisar las políticas de Google Play para apps que manejan dinero antes de publicar.
4. **Supabase Pro** antes de operar en serio (los proyectos gratuitos se pausan tras 1 semana sin actividad) y copias de seguridad.
5. Probar el **flujo completo de dinero** (unirse → activar → pagar → revisar → pagar turno → terminar) con un San real pequeño; hoy no se ha probado de punta a punta.
6. Verificación de identidad y pasarela de pago (ver §17).

**Versiones (MAYOR.MENOR.PARCHE):** cada número cuenta por separado y **puede pasar de 9** (0.3.9 → 0.3.10 → 0.3.11), no "se lleva" como los decimales. Regla desde la 0.4.0: una función nueva importante sube el número del medio (0.4.0 → 0.5.0); un arreglo pequeño sube el último (0.4.0 → 0.4.1); la **1.0.0** se reserva para cuando la app se abra al público. La versión vive en el archivo `VERSION` y en el nombre de la caché de `sw.js`; el panel de admin la muestra.

Al ejecutar un parche SQL: pegar completo en Supabase → SQL Editor → Run; el último resultado que devuelve es la verificación que se comparte para confirmar el estado.

---

## 17. Visión del producto (dicha por el dueño)

**Fase actual – prueba cerrada:** la app se prueba primero con amigos, conocidos y familiares, como PWA en Cloudflare Pages + Supabase (plan gratuito).

**Si la prueba funciona – versión de tienda:**
- Publicar en **Play Store** (empaquetar la web como TWA o Capacitor; mismo backend Supabase).
- Comprar **dominio propio en Cloudflare** y pasar Supabase a **plan de pago**.
- **Quitar la página principal explicativa:** la app abre solo con **login y registro**, para que se vea profesional. La explicación, capturas e imágenes informativas pasan a la ficha de Play Store. (Hasta entonces la landing se mantiene; los links `?ref=` de promotores deben seguir llegando al registro.)
- Antes de publicar: revisar las políticas de Google Play aplicables a apps que manejan dinero/ahorro y completar su formulario de seguridad de datos.

**Más adelante – anti-fraude:**
- **Foto de perfil desde ya** (parte 4a): tomada en la app con la cámara o elegida de la galería, reducida a ~512 px / JPEG (≈60 KB, cuida el almacenamiento gratuito), en un bucket privado, solo visible para el dueño y el admin, con tipo y tamaño limitados y la posibilidad de que el admin la quite. Es una foto de perfil: **no prueba quién es la persona**.
- **Verificación de identidad:** foto de la persona y escaneo/validación de rostro para comprobar que es real y evitar estafas contra la app. Decisión pendiente: los datos biométricos son sensibles (consentimiento expreso en los Términos, mínima retención, almacenamiento cifrado, revisión legal por país). Valorar un proveedor de verificación de identidad en vez de guardar rostros propios.
- **Pasarela de pago** (puente de pago) con suscripción: proveedor aún sin elegir; buscar opciones vigentes para cada país cuando llegue el momento.

---

## 18. Multi-país (parche 1.3)

**Decisión:** el país es un dato de cada registro, no solo del perfil. Un usuario de un país solo ve y solo puede unirse a sanes de ese país; el servidor lo exige (`unirse_san` lanza `PAIS_DISTINTO`) y el usuario no puede cambiar su país (`profiles_guard`).

**Modelo:**
- `paises` (código ISO-2, nombre, moneda, símbolo, zona horaria, activo). Hoy solo `VE` activo.
- `profiles.pais_codigo` y `sanes.pais_codigo` (las filas existentes quedan en `VE`). `profiles.pais` (texto) se mantiene por compatibilidad con el front.
- `pais_pagos`: datos de Pago Móvil del admin por país, legibles solo por el admin. Reemplaza a `admin_settings` (que sigue existiendo hasta que el front se conecte; no usarla en código nuevo).
- `admin_paises`: limita un admin a ciertos países. Sin filas = ve todos. `is_admin_de(pais)` se usa ya en las políticas de `profiles`, `sanes`, `paises` y `pais_pagos`.
- Registro: `handle_new_user` valida el país contra `paises` (acepta `pais_codigo` o `pais`; error `PAIS_NO_DISPONIBLE`). `paises_activos()` lista los países para el selector de registro (sirve antes de iniciar sesión).

**Admin sin mezclar países (para cuando se conecte el panel):** selector de país fijo en la cabecera y todas las consultas filtradas por ese país; pagos y retiros se filtran por el país del perfil dueño.

**Pendiente de esta línea:**
- Mensajes de error nuevos en el front: `PAIS_NO_DISPONIBLE`, `PAIS_DISTINTO`.
- Bancos por país (hoy la lista VE está fija en el JS) y tipos de documento por país (`profiles_cedula_formato` solo admite V/E/P/J).
- Listas de estados, municipios y parroquias por país (hoy: estado y municipio de Venezuela en `perfil.js`; la ciudad es texto libre con la capital como sugerencia). **Decisión de diseño:** en Venezuela la jerarquía oficial es Estado → Municipio → Parroquia, y una ciudad no corresponde a un solo municipio (p. ej. Caracas abarca varios), por eso la ciudad no filtra los municipios; si se quiere más precisión se agregará **Parroquia** con la lista oficial (son más de mil; se cargaría de una fuente oficial verificada). En otros países la jerarquía cambia (p. ej. en Colombia ciudad y municipio coinciden): se configurará por país.
- `hoy_ve()` y `_calc_cuota` usan fijo `America/Caracas`: deben leer la zona horaria del país del San.
- Las políticas de `memberships`, `pagos`, `retiros` y `promoters` siguen usando `is_admin()` (todo país); pasarlas a `is_admin_de` cuando exista un admin limitado a un país.

---

## 19. Sanes en dólares y tasa BCV (decisiones del dueño)

**Reglas de negocio (confirmadas por el dueño):**
- El San en dólares tiene las mismas reglas que el de bolívares (5 o 10 cupos, comisión 15% fraccionada / 13% única, mora 5% por día desde el 2.º día), calculadas **en dólares**. Ejemplo: San de $100 → el que recibe el turno cobra $100.
- **Comisión fraccionada:** se suma en cada cuota. **Comisión única:** se paga junto con la 1.ª cuota. Ambas en dólares.
- **Quien paga una cuota paga en bolívares a la tasa BCV del día en que paga** (el servidor calcula el monto; el usuario no lo decide).
- **El admin paga los turnos el día de pago acordado (normalmente en la tarde) en bolívares a la tasa de ese día.** Antes de pagar, el admin ve cuántos bolívares son (`calcular_cobro_turno`).
- **Orden de pago de turnos (dicho por el dueño):** cuando el San ya empezó y llega el día de pago de las cuotas, el admin paga primero el turno 1, después el 2 y así sucesivamente: **no puede saltarse ningún participante ni número**. El servidor lo exige (parche 1.9): `calcular_cobro_turno` informa `turno_anterior_pendiente` y `registrar_cobro_turno` rechaza con `TURNO_ANTERIOR_PENDIENTE`. El turno N corresponde a la fecha de pago de la cuota N (`fecha_inicio + (N-1) × 7 días`); la fecha no se exige, solo el orden.
- **Visibilidad:** en el San en USD, el **monto a pagar y los datos de pago aparecen juntos 3 días antes** de la fecha de pago y el monto se recalcula cada día (tasa + mora) hasta que paguen; antes de eso no se muestran. En el San en Bs el monto siempre está visible y los datos de pago aparecen 3 días antes.

**Tasa:**
- API `https://ve.dolarapi.com/v1/dolares/oficial` (la misma que usa el proyecto Doriteque desde el navegador). Respuesta verificada el 6-dic-2026: `{"moneda":"USD","fuente":"oficial","nombre":"Dólar","compra":null,"venta":null,"promedio":935.4819,"fechaActualizacion":"2026-12-04T00:00:00-04:00"}`. Se usa `promedio` y la **fecha de `fechaActualizacion`** como día desde el que rige (fines de semana y feriados rige la última publicada).
- **La tasa se guarda y se usa con 2 decimales** (935,48). El monto en Bs = dólares × tasa de 2 decimales, redondeado a 2 decimales.
- **Actualización automática:** la propia base de datos consulta la API **cada hora** (`pg_cron` + `pg_net`, plan gratuito de Supabase; el celular del usuario nunca la consulta). Se rechaza y se avisa al admin si la API da error, una fecha absurda o un cambio de más de 25%; también se avisa (máx. 1 vez al día) si pasan 36 horas sin tasa nueva. El admin puede cargarla a mano (`cargar_tasa_manual`; la manual gana a la automática del mismo día). Plan B si dejaran de ofrecer las extensiones: cron externo gratuito (Cloudflare Worker o GitHub Actions).
- La tabla `tasas` es dólar → bolívar; para otro país se agregará una columna de par de monedas.

**Modelo (parche 1.8):**
- `sanes.moneda` (`VES` o `USD`); los sanes en USD solo existen para Venezuela (`sanes_usd_solo_ve`). `monto` y las comisiones del San están en su moneda. La copia automática nunca mezcla monedas.
- `pagos.monto` es **siempre lo que se paga en bolívares** (lo que el admin verifica en el banco). Además `pagos.moneda`, `pagos.monto_usd` y `pagos.tasa` guardan en qué moneda es el San, los dólares y la tasa usada; `cuota_base`, `comision_cuota` y `mora_monto` están en la moneda del San.
- `cuota_actual()` devuelve, con la ventana abierta, el monto y los **datos de pago de `pais_pagos`** (el admin debe llenarlos). En USD con la ventana cerrada no devuelve montos.
- `calcular_cobro_turno(membership)` → `{moneda, monto_usd, tasa, monto_bs, fecha, ya_cobrado}` con la tasa de hoy. `registrar_cobro_turno(membership, comprobante, monto_bs)` guarda dólares, tasa y bolívares en `memberships.comprobante_turno` (los datos del servidor no se pueden pisar); si el admin manda el `monto_bs` que vio y ya no coincide, falla con `MONTO_CAMBIO`. Solo para sanes activos o terminados (`SAN_NO_ACTIVO`): mientras un San está **abierto** (juntando gente, sin haber empezado) no hay cuotas pagadas, así que no hay nada que pagarle a nadie; la regla solo evita marcar un turno como pagado por error antes de que el San empiece.
- **Comisión del promotor en un San en USD:** se acredita en bolívares, a la tasa del día en que se pagó la última cuota (decisión de diseño; el saldo del promotor sigue siendo en Bs).
- Códigos de error nuevos para el front: `TASA_NO_DISPONIBLE`, `MONTO_CAMBIO`, `SAN_NO_ACTIVO`, `COMPROBANTE_INVALIDO`, `FUERA_DE_VENTANA` (ya existía).
- **Notificaciones que ya se generan:** pago reportado (a los admins), pago aprobado/rechazado y turno pagado (al participante), San eliminado, tasa sospechosa o desactualizada (a los admins).
- La fuga de datos de pago de `admin_settings` queda cerrada: solo el admin la lee (hallazgo A3).

---

## 20. Reglas de producto adicionales

- **Código de promotor:** al registrarse, el participante puede escribirlo en la casilla que ya trae la app. Esto es lo que funcionará en la versión de Play Store, donde ya no hay landing ni se entra con `?ref=`. El servidor valida el código (`referido_codigo` en `handle_new_user`); un código inexistente simplemente no vincula promotor.
- **Salir de un San (decidido por el dueño):** un participante puede retirarse mientras el San **no esté activo**: mientras se llena, y también si ya se llenó pero el admin aún no lo activa. En esa etapa no hay pagos, así que no hay consecuencias de dinero. Cuando el admin **activa** el San, **nadie puede salir** (`salir_san` lanza `SAN_YA_ACTIVO`). Su turno queda libre y se reasigna al azar al siguiente que entre.
- **Admin elimina un San (decidido por el dueño):** si el San está abierto, los participantes quedan **libres** para elegir otro y reciben una notificación (`eliminar_san`). Un San **activo o terminado no se puede eliminar** (decisión de diseño para no destruir el historial de pagos; confirmar con el dueño si quiere otro comportamiento). Ya no se borran sanes con DELETE directo.
- **Admin elimina a un usuario:** en sanes abiertos se libera su cupo; en sanes activos o terminados se conserva su turno y su historial de pagos (parche 1.4).
- **Bloquear / eliminar a un participante (decidido por el dueño):** si su San todavía no inició, sale del San y su turno queda libre para otra persona; si su San está activo, no se puede hasta que el San termine. Desbloquear siempre se puede y no devuelve el lugar. Consecuencia a tener presente: un participante que deje de pagar en un San activo no se puede bloquear hasta que ese San termine. Un San termina solo cuando se paga el último turno; si alguno quedara trabado, habría que agregar un botón para terminarlo a mano.
- **Copia automática del San lleno:** solo se crea si no existe ya otro San igual con cupo; si alguien sale de un San lleno y la copia sigue vacía, la copia se elimina (cierra el hallazgo A10).

---

## 21. Seguridad

- Informe completo y estado de cada hallazgo: `AUDITORIA_SEGURIDAD.md` (revisión 1). Complementa `SECURITY.md`.
- **Regla de código:** todo dato que venga de la base de datos o de un usuario y se inserte en HTML debe pasar por `esc()` (helper en el informe, A1). No usar `innerHTML` con texto de usuarios sin escapar, ni pasar texto de usuarios dentro de atributos `onclick`.
- **Regla de base de datos:** funciones nuevas siempre con `security definer set search_path = ''`, revocar `EXECUTE` a todos y conceder solo a quien corresponde; tablas nuevas con RLS activado y permisos cerrados.
- Nunca poner claves `secret` ni `service_role` en el código del front.
- **Nunca usar `'infinity'` en `auth.users.banned_until`** (ni en ninguna columna de `auth`): el servicio de acceso de Supabase no puede leer ese valor y falla con errores internos. Para bloquear "para siempre" se usa `now() + interval '100 years'`. En general, no tocar las tablas de `auth` salvo por los caminos ya probados.
- Antes de conectar el admin y el promotor (partes 5): aplicar `esc()` en todas sus plantillas y eliminar `admin/js/admin-config.js`.

---

## 22. Notificaciones (parte 6; el dueño las quiere "como las da una app normal")

**Qué se va a construir:**
1. **Centro de notificaciones dentro de la app:** campana con contador, lista (usa la tabla `notificaciones` que ya existe) y actualización en vivo con Supabase Realtime.
2. **Sonido bonito** (un "ding" corto de dos notas, que se genera como archivo propio) al llegar una notificación con la app abierta, con opción de silenciarlo.
3. **Notificaciones push** aunque la app esté cerrada (Web Push con claves VAPID, tabla `push_subscriptions`, envío desde una Edge Function de Supabase y recordatorios programados con `pg_cron`).

**Limitaciones reales que hay que conocer:**
- El **sonido personalizado solo suena con la app abierta**. En una notificación push de una PWA o de la app de Play Store basada en la web, el sonido lo decide el sistema (el tono de notificación del teléfono); la web no puede imponer el suyo. Un sonido propio con la app cerrada exige app nativa (Capacitor + Firebase Cloud Messaging con canal de notificación): se decide al llegar a Play Store.
- En iPhone las push web solo funcionan con la app instalada en la pantalla de inicio.
- El navegador exige que el usuario toque algo antes de reproducir sonido y que dé permiso para las notificaciones: la app debe pedirlo en un buen momento (no al abrir).

**Eventos previstos (se confirman antes de construir):**
- Participante: San lleno/activado (con turno y fecha), datos de pago habilitados (3 días antes), cuota por vencer / vence hoy, empezó la mora, pago aprobado o rechazado, te toca el turno, cobro de turno pagado (factura), San cancelado, y en sanes en USD el monto actualizado del día.
- Admin: pago reportado, retiro solicitado, San listo para activar, falla de la tasa BCV.
- Promotor: nuevo referido, comisión acreditada, retiro pagado.

**Ampliación pedida por el dueño (10-dic-2026): notificaciones "en todo", para el admin y para los participantes, incluso lo más mínimo.** Eventos adicionales a los de arriba: *Admin:* nuevo registro, un participante se une o se retira de un San, un San se llena y queda **listo para activar**, pago reportado, retiro solicitado, cuenta bloqueada o eliminada, tasa BCV sospechosa o desactualizada, problemas encontrados por la revisión del sistema (3e). *Participante:* se unió a un San, el San se llenó, el San se activó (con turno y fecha), se abrió la ventana de pago (3 días antes), cuota por vencer o vencida / mora, pago aprobado o rechazado, le toca el turno, turno pagado (con factura), San cancelado, cuenta bloqueada. Los avisos programados (ventana de pago, vencimientos, mora) se generan con `pg_cron`. Orden previsto: **6a** centro de notificaciones dentro de la app (campana + contador + lista + sonido con la app abierta + tiempo real) → **6b** push con la app cerrada (requiere elegir proveedor y una Edge Function).

**Requisito para los reportes de pago del admin (parte 5 / 4b):** cada reporte de pago debe mostrar, además de los datos del pago, **a qué San pertenece el participante** (nombre del San, moneda, turno, número de cuota, monto en US$ y en Bs con la tasa usada). Todo queda registrado en la auditoría.

**Cómo se avanza:** desde ahora cada función SQL nueva que produzca un evento ya **deja la fila en `notificaciones`** (como hace `eliminar_san`); la entrega (campana, sonido, push) se arma en la parte 6.

---

*Última actualización: 4c (San de prueba de 1 cupo, parche 1.18) entregada; v0.5.4; siguiente: parte 5a (admin: reportes de pago con el San del participante, aprobar o rechazar) y 5b (admin: pagar turnos y terminar el San) para cerrar el flujo de dinero.*