# CicloSan — Documentación del proyecto (v0.2.2)

**App de ahorro colaborativo (San / tanda / cadena de turnos) orientada a Venezuela.**  
Stack actual: **HTML / CSS / JS vanilla + localStorage**, preparada para migrar a **Supabase** y desplegarse como **PWA** (y más adelante Play Store).

> Este README es la guía de continuidad para otro asistente (Claude, etc.) y para el dueño del producto.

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
- [ ] Recovery de clave real por email (participante, promotor, admin)
- [ ] Notificaciones push (opcional, después de Supabase)
- [x] Términos y condiciones / privacidad (borrador: completar campos `[...]` y revisión legal)
- [ ] Pruebas end-to-end del flujo promotor en dominio real
- [ ] Hardening seguridad (hoy todo el “secreto” está en el cliente)

### Medio plazo
- [ ] Deploy Cloudflare Pages + dominio
- [ ] Observabilidad básica (errores)
- [ ] Multi-país (estructura `pais` ya iniciada; bancos/docs/moneda por país)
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
- Pendiente: conectar el código (auth, sanes, pagos, admin, promotor) a Supabase.
- versión 0.3.2
