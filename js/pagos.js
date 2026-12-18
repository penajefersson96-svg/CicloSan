// ========================================
// CicloSan - Página de Pagos (conectada a Supabase)
// ========================================
// El monto, la mora, la tasa BCV, la ventana de 3 días y los datos de pago los calcula el
// servidor (cuota_actual). Esta pantalla solo los muestra y envía el reporte con reportar_pago().

import { getCurrentSession, logout } from './auth.js';
import { supabase } from './supabase-client.js';
import { esc, numero, formatoMonto, fechaCorta, codigoError, etiquetaTipo } from './util.js';

const userNameEl = document.getElementById('user-name');
const userAvatarEl = document.getElementById('user-avatar');
const btnLogout = document.getElementById('btn-logout');
const pagoActualContainer = document.getElementById('pago-actual');

let usuario = null;
let membresias = [];   // mis cupos, con los datos de cada San
let pagos = [];        // mis reportes de pago
let cuotaVigente = null; // respuesta de cuota_actual del cupo que se está mostrando

const MENSAJES = {
  NO_AUTH: 'Tu sesión venció. Vuelve a iniciar sesión.',
  CUENTA_NO_ACTIVA: 'Tu cuenta no puede reportar pagos. Contacta a soporte.',
  DATOS_INCOMPLETOS: 'Por favor completa todos los campos.',
  DATOS_INVALIDOS: 'Hay símbolos que no se permiten (< > & " ` { } \\). Quítalos e intenta de nuevo.',
  FECHA_INVALIDA: 'La fecha del pago no puede ser futura.',
  NO_ENCONTRADO: 'No se encontró tu cupo en el San.',
  SAN_NO_ACTIVO: 'El San aún no está activo.',
  CICLO_COMPLETADO: 'Ya pagaste todas tus cuotas.',
  PAGO_PENDIENTE: 'Ya tienes un pago en revisión para esta cuota.',
  FUERA_DE_VENTANA: 'Todavía no puedes reportar este pago: se habilita 3 días antes de la fecha.',
  TASA_NO_DISPONIBLE: 'No hay tasa BCV disponible en este momento. Inténtalo más tarde o contacta a soporte.'
};
const MENSAJE_GENERAL = 'No se pudo completar la acción. Revisa tu conexión e inténtalo de nuevo.';
const ETIQUETA_ESTADO = { abierto: 'Abierto', activo: 'Activo', terminado: 'Terminado' };

// ---------- ayudantes ----------
function formatBolivaresInput(value) {
  let numbers = String(value).replace(/\D/g, '');
  if (numbers === '') return '';
  let amount = parseInt(numbers, 10) / 100;
  return amount.toLocaleString('es-VE', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
}
function parseBolivaresInput(formatted) {
  if (!formatted) return 0;
  const cleaned = String(formatted).replace(/\./g, '').replace(',', '.');
  return parseFloat(cleaned) || 0;
}
// Las fechas del San son 'AAAA-MM-DD'; se calculan en UTC para que la zona horaria no las corra un día
function sumarDias(iso, n) {
  const [y, m, d] = String(iso).split('-').map(Number);
  return new Date(Date.UTC(y, m - 1, d + n)).toISOString().slice(0, 10);
}
function fechaLarga(iso) {
  const [y, m, d] = String(iso).split('-').map(Number);
  if (!y) return '';
  return new Intl.DateTimeFormat('es-VE', { timeZone: 'UTC', weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })
    .format(new Date(Date.UTC(y, m - 1, d)));
}
function hoyCaracas() {
  return new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Caracas', year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date());
}

// ---------- avisos ----------
function mostrarAviso(texto) {
  document.getElementById('modal-aviso')?.remove();
  document.body.insertAdjacentHTML('beforeend', `
    <div id="modal-aviso" class="modal-overlay active">
      <div class="modal-backdrop" onclick="document.getElementById('modal-aviso').remove()"></div>
      <div class="modal-container">
        <div class="modal-content" style="max-width:340px; text-align:center; padding:2rem 1.5rem;">
          <p id="aviso-texto" style="margin-bottom:1.5rem;"></p>
          <button class="btn-accent" onclick="document.getElementById('modal-aviso').remove()">Entendido</button>
        </div>
      </div>
    </div>`);
  document.getElementById('aviso-texto').textContent = texto;   // texto plano, nunca HTML
}
function mensajeDeError(error) {
  const m = String(error?.message || '');
  if (error?.code === '23505' || /duplicate key|pagos_ref_uq/i.test(m)) {
    if (/pagos_pend_uq/.test(m)) return MENSAJES.PAGO_PENDIENTE;
    if (/pagos_cuota_uq/.test(m)) return 'Esa cuota ya está pagada.';
    return 'Ese número de referencia ya fue reportado con ese banco. Revisa el número.';
  }
  return MENSAJES[codigoError(error)] || MENSAJE_GENERAL;
}

// ---------- carga de datos ----------
async function cargar() {
  const [mems, pgs] = await Promise.all([
    supabase.from('memberships')
      .select('id, san_id, turno, comision_tipo, comision_monto, cuotas_pagadas, cobro_recibido, joined_at, ' +
              'sanes(id, nombre, tipo, monto, moneda, max_miembros, miembros, estado, fecha_inicio)')
      .eq('user_id', usuario.id).order('joined_at', { ascending: false }),
    supabase.from('pagos')
      .select('id, membership_id, cuota_numero, estado, created_at')
      .eq('user_id', usuario.id).order('created_at', { ascending: false })
  ]);
  if (mems.error) throw mems.error;
  if (pgs.error) throw pgs.error;
  membresias = (mems.data || []).filter(m => m.sanes);
  pagos = pgs.data || [];
}

function elegirMembresia() {
  return membresias.find(m => m.sanes.estado !== 'terminado' && m.cuotas_pagadas < m.sanes.max_miembros) || membresias[0];
}

// ---------- piezas de la pantalla ----------
function cajaEstado(titulo, detalle) {
  return `
    <div class="pago-monto-box">
      <div class="pago-monto-label">${esc(titulo)}</div>
      <div class="pago-monto-detalle">${esc(detalle)}</div>
    </div>`;
}

function cajaMonto(c) {
  const moneda = c.moneda;
  // San en dólares fuera de la ventana: no se muestra monto ni datos de pago
  if (moneda === 'USD' && !c.ventana_abierta) {
    const d = Number(c.dias_para_ventana);
    return cajaEstado('Tu próxima cuota',
      `El monto y los datos de pago aparecen 3 días antes de la fecha de pago (${fechaCorta(c.fecha_cuota)})` +
      (d > 0 ? ` · faltan ${d} ${d === 1 ? 'día' : 'días'}` : '') + '.');
  }
  const partes = [`Cuota: ${formatoMonto(moneda, c.cuota_base)}`];
  if (Number(c.comision_cuota) > 0) partes.push(`Comisión: ${formatoMonto(moneda, c.comision_cuota)}`);
  if (Number(c.dias_mora) > 0) {
    partes.push(`Mora (${c.dias_mora} ${Number(c.dias_mora) === 1 ? 'día' : 'días'} × 5%): ${formatoMonto(moneda, c.mora_monto)}`);
  } else if (Number(c.dias_atraso) === 1) {
    partes.push('1 día de atraso (sin mora aún)');
  }
  const equivale = moneda === 'USD'
    ? `<div class="pago-monto-detalle">Equivale a ${esc(formatoMonto('USD', c.total))} a la tasa BCV de Bs ${esc(numero(c.tasa))} por US$</div>` : '';
  return `
    <div class="pago-monto-box">
      <div class="pago-monto-label">Debes pagar esta semana</div>
      <div class="pago-monto-valor">${esc(formatoMonto('VES', c.total_bs))}</div>
      ${equivale}
      <div class="pago-monto-detalle">${partes.map(esc).join(' + ')}</div>
    </div>`;
}

function botonDe(texto) {
  return `<button class="btn-join" disabled style="width:100%; margin-top:1.25rem;">${esc(texto)}</button>`;
}

function generarCalendario(san, mem) {
  const inicio = san.fecha_inicio;
  const fechas = [];
  for (let i = 0; i < san.max_miembros; i++) fechas.push(inicio ? sumarDias(inicio, i * 7) : null);
  const cobro = fechas[mem.turno - 1];
  let html = `
    <div style="margin-top:1.75rem;">
      <div class="calendario-resumen">
        <div class="calendario-resumen-label">Tu fecha de cobro</div>
        <div class="calendario-resumen-fecha">Turno ${Number(mem.turno)} · ${esc(cobro ? fechaLarga(cobro) : 'Pendiente de activación del San')}</div>
      </div>
      <div style="font-size:0.95rem; font-weight:600; margin:1.25rem 0 0.9rem; color:#94a3b8;">Calendario de cuotas</div>`;
  fechas.forEach((f, idx) => {
    const n = idx + 1;
    const pagada = n <= mem.cuotas_pagadas;
    const clase = pagada ? 'pagada' : (n === mem.turno ? 'mi-turno' : '');
    const estado = pagada ? 'Pagada' : (n === mem.turno ? 'Tu cobro' : 'Pendiente');
    html += `
      <div class="calendario-item ${clase}">
        <div class="calendario-izquierda">
          <div class="calendario-cuota">Cuota ${n}</div>
          <div class="calendario-fecha">${esc(f ? fechaCorta(f) : 'Por definir')}</div>
        </div>
        <div class="calendario-estado">${estado}</div>
      </div>`;
  });
  return html + '</div>';
}

async function renderPagos() {
  if (!membresias.length) {
    pagoActualContainer.innerHTML = `
      <div class="empty-state">
        <p>No estás unido a ningún San actualmente</p>
        <p style="font-size:0.85rem; color:#64748b; margin-top:0.5rem;">Ve a Inicio para unirte a un ciclo disponible</p>
      </div>`;
    return;
  }
  const mem = elegirMembresia();
  const san = mem.sanes;
  const cuotasPagadas = mem.cuotas_pagadas || 0;
  const cuotaNum = cuotasPagadas + 1;
  const completo = san.estado === 'terminado' || cuotasPagadas >= san.max_miembros;
  const misPagos = pagos.filter(p => p.membership_id === mem.id);
  const pendiente = misPagos.find(p => p.estado === 'pendiente');
  const ultimoDeEsta = misPagos.find(p => p.cuota_numero === cuotaNum);
  const rechazado = !pendiente && ultimoDeEsta && ultimoDeEsta.estado === 'rechazado';

  // Monto, mora, tasa, ventana y datos de pago: todo lo calcula el servidor
  cuotaVigente = null;
  if (san.estado === 'activo' && !completo) {
    const { data, error } = await supabase.rpc('cuota_actual', { p_mem: mem.id });
    if (error) throw error;
    cuotaVigente = data && data.disponible ? data : null;
  }
  const c = cuotaVigente;

  let caja, boton;
  if (completo) {
    caja = cajaEstado('Ciclo completado', 'Pagaste todas tus cuotas.');
    boton = botonDe('Ciclo completado');
  } else if (san.estado !== 'activo') {
    caja = cajaEstado('Tu San aún no ha comenzado',
      `Cuando el administrador lo active, aquí verás tu calendario, cuánto pagar y dónde. Participantes: ${san.miembros}/${san.max_miembros}.`);
    boton = botonDe('El San aún no ha comenzado');
  } else if (!c) {
    caja = cajaEstado('Ciclo completado', 'Pagaste todas tus cuotas.');
    boton = botonDe('Ciclo completado');
  } else {
    caja = cajaMonto(c);
    if (pendiente) boton = botonDe('Pago en revisión');
    else if (!c.ventana_abierta) boton = botonDe('Disponible 3 días antes del pago');
    else boton = `<button class="btn-accent" style="width:100%; margin-top:1.25rem;" onclick="abrirModalReportarPago('${esc(mem.id)}')">Reportar pago</button>`;
  }

  let cuotasHtml = '';
  for (let i = 1; i <= san.max_miembros; i++) {
    let estado = 'pendiente', texto = 'Pendiente';
    if (pendiente && pendiente.cuota_numero === i) { estado = 'revision'; texto = 'En revisión'; }
    else if (mem.turno === i && mem.cobro_recibido) { estado = 'cobrado'; texto = 'Ya cobraste'; }
    else if (i <= cuotasPagadas) { estado = 'pagada'; texto = 'Pagada'; }
    else if (mem.turno === i) { estado = 'mi-turno'; texto = 'Tu cobro'; }
    cuotasHtml += `<div class="cuota-item ${estado}"><div class="cuota-numero">Cuota ${i}</div><div class="cuota-estado">${texto}</div></div>`;
  }

  pagoActualContainer.innerHTML = `
    <div class="pago-card">
      <div class="pago-card-header">
        <div>
          <div class="pago-san-nombre">${esc(san.nombre)}</div>
          <div class="pago-san-info">${etiquetaTipo(san.tipo)} • Turno ${Number(mem.turno)}</div>
        </div>
        <div class="pago-estado ${esc(san.estado)}">${esc(ETIQUETA_ESTADO[san.estado] || san.estado)}</div>
      </div>

      ${caja}

      <div style="margin-bottom:1.25rem;">
        <div style="font-size:0.9rem; font-weight:600; margin-bottom:0.75rem; color:#94a3b8;">Estado de tus cuotas</div>
        <div class="cuotas-grid">${cuotasHtml}</div>
      </div>

      <div class="pago-info-grid">
        <div><div class="detail-label">Cuotas pagadas</div><div class="detail-value">${cuotasPagadas} de ${san.max_miembros}</div></div>
        <div><div class="detail-label">Comisión</div><div class="detail-value">${mem.comision_tipo === 'fraccionada' ? 'Fraccionada' : 'De una vez'}</div></div>
        <div><div class="detail-label">Recibirás</div><div class="detail-value">${esc(formatoMonto(san.moneda, san.monto))}</div></div>
        <div><div class="detail-label">Participantes</div><div class="detail-value">${san.miembros}/${san.max_miembros}</div></div>
      </div>
      ${san.moneda === 'USD' ? '<div style="font-size:0.8rem;color:#94a3b8;margin-top:0.75rem;">Los pagos se hacen en bolívares a la tasa BCV del día.</div>' : ''}

      ${generarCalendario(san, mem)}

      ${rechazado ? '<div style="color:#fbbf24; font-size:0.9rem; margin-top:1.25rem;">Tu último reporte de esta cuota fue rechazado. Revisa los datos y repórtalo de nuevo.</div>' : ''}
      ${boton}
    </div>`;
}

// ---------- arranque ----------
async function recargar() {
  try {
    await cargar();
    await renderPagos();
  } catch (_) {
    pagoActualContainer.innerHTML = `
      <div class="empty-state">
        <p>No se pudo cargar tu información.</p>
        <button class="btn-accent" style="margin-top:1rem;" onclick="recargarPagos()">Reintentar</button>
      </div>`;
  }
}
window.recargarPagos = recargar;

async function init() {
  const session = await getCurrentSession();
  if (!session || !session.user) {
    window.location.href = '/index.html';
    return;
  }
  window.CSLoader?.hide();
  usuario = session.user;
  userNameEl.textContent = `${usuario.nombre} ${usuario.apellido}`;
  userAvatarEl.textContent = usuario.nombre.charAt(0).toUpperCase();
  await recargar();
}

btnLogout?.addEventListener('click', async () => {
  await logout();
  window.location.href = '/index.html';
});

// Al volver a la app se refresca (por ejemplo, cuando el admin aprobó el pago)
document.addEventListener('visibilitychange', () => {
  if (!document.hidden && usuario) recargar();
});

// ========== Modal Reportar Pago ==========
window.abrirModalReportarPago = function (membershipId) {
  const c = cuotaVigente;
  if (!c || !c.ventana_abierta) return;
  document.getElementById('modal-reportar')?.remove();
  const d = c.datos_pago || {};
  const hayDatos = d.banco || d.cedula || d.telefono;
  const datosHtml = hayDatos
    ? `<div><strong>Banco:</strong> ${esc(d.banco)}</div>
       <div><strong>Cédula:</strong> ${esc(d.cedula)}</div>
       <div><strong>Teléfono:</strong> ${esc(d.telefono)}</div>`
    : '<div style="color:#fbbf24;">El administrador aún no ha configurado los datos de pago.</div>';
  const equivale = c.moneda === 'USD'
    ? `<div style="font-size:0.8rem; color:#94a3b8;">${esc(formatoMonto('USD', c.total))} a la tasa BCV de Bs ${esc(numero(c.tasa))}</div>` : '';

  document.body.insertAdjacentHTML('beforeend', `
    <div id="modal-reportar" class="modal-overlay active">
      <div class="modal-backdrop" onclick="document.getElementById('modal-reportar').remove()"></div>
      <div class="modal-container">
        <div class="modal-content" style="max-width:420px;">
          <button class="modal-close" onclick="document.getElementById('modal-reportar').remove()">×</button>
          <div style="padding:1.5rem;">
            <h2 style="font-size:1.25rem; font-weight:700; margin-bottom:0.35rem;">Reportar pago</h2>
            <p style="color:#94a3b8; font-size:0.9rem; margin-bottom:1.25rem;">Realiza el pago y luego llena los datos</p>

            <div style="background:rgba(14,165,233,0.08); border:1px solid rgba(14,165,233,0.25); border-radius:0.9rem; padding:1rem; margin-bottom:1.25rem;">
              <div style="font-weight:600; font-size:0.9rem; color:#38bdf8; margin-bottom:0.6rem;">Datos para Pago Móvil</div>
              <div style="font-size:0.9rem; line-height:1.6;">${datosHtml}</div>
            </div>

            <div style="text-align:center; margin-bottom:1.5rem;">
              <div style="font-size:0.85rem; color:#94a3b8;">Monto a pagar</div>
              <div style="font-size:1.7rem; font-weight:800; color:#38bdf8;">${esc(formatoMonto('VES', c.total_bs))}</div>
              ${equivale}
            </div>

            <div class="form-group">
              <label>Número de referencia</label>
              <input type="text" id="pago-referencia" placeholder="Ej: 123456789" maxlength="40" />
            </div>

            <div class="form-group">
  <label>Banco desde donde pagaste</label>
  <div class="custom-select" id="banco-select">
    <div class="custom-select-trigger" onclick="toggleBancoSelect()">
      <span id="banco-selected-text">Selecciona un banco</span>
      <span>▾</span>
    </div>
    <div class="custom-select-options" id="banco-options">
      <div class="custom-select-search">
        <input type="text" id="banco-search" placeholder="Buscar por código o nombre..." oninput="filtrarBancos()" />
      </div>
      <div id="banco-list"></div>
    </div>
  </div>
  <input type="hidden" id="pago-banco" value="" />
</div>

            <div class="form-group">
  <label>Teléfono de la cuenta</label>
  <div style="display:flex; gap:0.5rem;">
    <div class="custom-select" style="width:110px; flex-shrink:0;">
      <div class="custom-select-trigger" onclick="togglePrefijoSelect()" style="padding:0.8rem 0.6rem;">
        <span id="prefijo-selected-text">Prefijo</span>
        <span>▾</span>
      </div>
      <div class="custom-select-options" id="prefijo-options">
        <div class="custom-select-option" onclick="seleccionarPrefijo('0412')">0412</div>
        <div class="custom-select-option" onclick="seleccionarPrefijo('0422')">0422</div>
        <div class="custom-select-option" onclick="seleccionarPrefijo('0414')">0414</div>
        <div class="custom-select-option" onclick="seleccionarPrefijo('0424')">0424</div>
        <div class="custom-select-option" onclick="seleccionarPrefijo('0416')">0416</div>
        <div class="custom-select-option" onclick="seleccionarPrefijo('0426')">0426</div>
      </div>
    </div>
    <input type="text" id="pago-telefono" placeholder="1234567" maxlength="7" />
    <input type="hidden" id="pago-prefijo" value="" />
  </div>
</div>

<div class="form-group">
  <label>Cédula de la cuenta</label>
  <div style="display:flex; gap:0.5rem;">
    <div class="custom-select" style="width:70px; flex-shrink:0;">
      <div class="custom-select-trigger" onclick="toggleTipoDocSelect()" style="padding:0.8rem 0.5rem;">
        <span id="tipodoc-selected-text">V</span>
        <span>▾</span>
      </div>
      <div class="custom-select-options" id="tipodoc-options">
        <div class="custom-select-option" onclick="seleccionarTipoDoc('V')">V</div>
        <div class="custom-select-option" onclick="seleccionarTipoDoc('E')">E</div>
        <div class="custom-select-option" onclick="seleccionarTipoDoc('P')">P</div>
        <div class="custom-select-option" onclick="seleccionarTipoDoc('J')">J</div>
        <div class="custom-select-option" onclick="seleccionarTipoDoc('G')">G</div>
      </div>
    </div>
    <input type="text" id="pago-cedula" placeholder="12345678" />
    <input type="hidden" id="pago-tipo-doc" value="V" />
  </div>
</div>

            <div class="form-group">
              <label>Monto pagado</label>
              <input type="text" id="pago-monto" inputmode="decimal" value="${esc(formatBolivaresInput(String(Math.round(Number(c.total_bs) * 100))))}" />
            </div>

            <div class="form-group">
              <label>Fecha del pago</label>
              <input type="date" id="pago-fecha" />
            </div>

            <button id="btn-enviar-reporte" class="btn-accent" style="margin-top:0.5rem;" onclick="enviarReportePago('${esc(membershipId)}')">
              Enviar reporte
            </button>
          </div>
        </div>
      </div>
    </div>`);

  const montoInput = document.getElementById('pago-monto');
  if (montoInput) montoInput.addEventListener('input', (e) => { e.target.value = formatBolivaresInput(e.target.value); });
  const fecha = document.getElementById('pago-fecha');
  fecha.value = hoyCaracas();
  fecha.max = hoyCaracas();   // no se puede reportar un pago con fecha futura
};

window.enviarReportePago = async function (membershipId) {
  const v = (id) => (document.getElementById(id)?.value || '').trim();
  const referencia = v('pago-referencia'), banco = v('pago-banco'), prefijo = v('pago-prefijo');
  const telefono = v('pago-telefono'), tipoDoc = v('pago-tipo-doc') || 'V', cedula = v('pago-cedula');
  const monto = v('pago-monto'), fecha = v('pago-fecha');

  if (!referencia || !banco || !prefijo || !telefono || !cedula || !monto || !fecha) {
    return mostrarAviso(MENSAJES.DATOS_INCOMPLETOS);
  }
  if (!/^\d{7}$/.test(telefono)) return mostrarAviso('El teléfono debe tener 7 dígitos después del prefijo.');

  const boton = document.getElementById('btn-enviar-reporte');
  if (boton) boton.disabled = true;
  const { error } = await supabase.rpc('reportar_pago', {
    p_mem: membershipId,
    p_referencia: referencia,
    p_banco: banco,
    p_telefono: prefijo + telefono,
    p_cedula: tipoDoc + cedula,
    p_fecha: fecha,
    p_monto_reportado: parseBolivaresInput(monto)
  });
  if (error) {
    if (boton) boton.disabled = false;
    return mostrarAviso(mensajeDeError(error));
  }

  document.getElementById('modal-reportar')?.remove();
  recargar();
  document.body.insertAdjacentHTML('beforeend', `
    <div id="modal-exito" class="modal-overlay active">
      <div class="modal-backdrop" onclick="document.getElementById('modal-exito').remove()"></div>
      <div class="modal-container">
        <div class="modal-content" style="max-width:360px; text-align:center; padding:2rem 1.5rem;">
          <div style="font-size:2.5rem; margin-bottom:0.75rem;">✓</div>
          <h3 style="font-size:1.2rem; font-weight:700; margin-bottom:0.5rem;">Reporte enviado</h3>
          <p style="color:#94a3b8; font-size:0.95rem; margin-bottom:1.5rem;">Tu pago está en revisión. Te notificaremos cuando sea verificado.</p>
          <button class="btn-accent" onclick="document.getElementById('modal-exito').remove()">Entendido</button>
        </div>
      </div>
    </div>`);
};

// ========== Selector de Bancos ==========
const bancos = [
  { codigo: "0102", nombre: "Banco de Venezuela" },
  { codigo: "0104", nombre: "Venezolano de Crédito" },
  { codigo: "0105", nombre: "Banco Mercantil" },
  { codigo: "0108", nombre: "Banco Provincial" },
  { codigo: "0114", nombre: "Bancaribe" },
  { codigo: "0115", nombre: "Banco Exterior" },
  { codigo: "0128", nombre: "Banco Caroní" },
  { codigo: "0134", nombre: "Banesco" },
  { codigo: "0137", nombre: "Banco Sofitasa" },
  { codigo: "0138", nombre: "Banco Plaza" },
  { codigo: "0146", nombre: "Bangente" },
  { codigo: "0151", nombre: "BFC Banco Fondo Común" },
  { codigo: "0156", nombre: "100% Banco" },
  { codigo: "0157", nombre: "DelSur" },
  { codigo: "0163", nombre: "Banco del Tesoro" },
  { codigo: "0166", nombre: "Banco Agrícola de Venezuela" },
  { codigo: "0168", nombre: "Bancrecer" },
  { codigo: "0169", nombre: "R4 Banco Microfinanciero" },
  { codigo: "0171", nombre: "Banco Activo" },
  { codigo: "0172", nombre: "Bancamiga" },
  { codigo: "0173", nombre: "Banco Internacional de Desarrollo" },
  { codigo: "0174", nombre: "Banplus" },
  { codigo: "0175", nombre: "Banco Digital de los Trabajadores" },
  { codigo: "0177", nombre: "Banfanb" },
  { codigo: "0178", nombre: "N58 Banco Digital" },
  { codigo: "0191", nombre: "Banco Nacional de Crédito (BNC)" },
  { codigo: "0601", nombre: "Instituto Municipal de Crédito Popular" }
];

function renderBancos(filtro = "") {
  const list = document.getElementById('banco-list');
  if (!list) return;
  
  const filtrados = bancos.filter(b =>
    b.codigo.includes(filtro) ||
    b.nombre.toLowerCase().includes(filtro.toLowerCase())
  );
  
  list.innerHTML = filtrados.map(b => `
    <div class="custom-select-option" onclick="seleccionarBanco('${b.codigo}', '${b.codigo} - ${b.nombre}')">
      ${b.codigo} - ${b.nombre}
    </div>
  `).join('');
}

window.toggleBancoSelect = function() {
  const options = document.getElementById('banco-options');
  const trigger = document.querySelector('.custom-select-trigger');
  if (!options) return;
  
  options.classList.toggle('open');
  trigger.classList.toggle('active');
  
  if (options.classList.contains('open')) {
    renderBancos();
    setTimeout(() => {
      document.getElementById('banco-search')?.focus();
    }, 50);
  }
};

window.filtrarBancos = function() {
  const valor = document.getElementById('banco-search').value;
  renderBancos(valor);
};

window.seleccionarBanco = function(codigo, texto) {
  document.getElementById('pago-banco').value = codigo;
  const textoEl = document.getElementById('banco-selected-text');
  textoEl.textContent = texto;
  textoEl.style.color = '#f1f5f9';
  document.getElementById('banco-options').classList.remove('open');
  document.querySelector('.custom-select-trigger').classList.remove('active');
};
// ========== Prefijo de teléfono ==========
window.togglePrefijoSelect = function() {
  const options = document.getElementById('prefijo-options');
  options.classList.toggle('open');
};

window.seleccionarPrefijo = function(valor) {
  document.getElementById('pago-prefijo').value = valor;
  document.getElementById('prefijo-selected-text').textContent = valor;
  document.getElementById('prefijo-selected-text').style.color = '#f1f5f9';
  document.getElementById('prefijo-options').classList.remove('open');
};

// ========== Tipo de documento ==========
window.toggleTipoDocSelect = function() {
  const options = document.getElementById('tipodoc-options');
  options.classList.toggle('open');
};

window.seleccionarTipoDoc = function(valor) {
  document.getElementById('pago-tipo-doc').value = valor;
  document.getElementById('tipodoc-selected-text').textContent = valor;
  document.getElementById('tipodoc-selected-text').style.color = '#f1f5f9';
  document.getElementById('tipodoc-options').classList.remove('open');
};

init();
// Fin de pagos.js (esta última línea es un comentario a propósito: si al subir el archivo se cuela un carácter suelto al final, queda dentro del comentario y no rompe la pantalla).