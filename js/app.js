// ========================================
// CicloSan - Dashboard del Usuario (conectado a Supabase)
// ========================================
// Las reglas (un solo San a la vez, mismo país, cupos, turno al azar, salir solo antes de
// que el San se active) las aplica el servidor en unirse_san() y salir_san(). Esta pantalla
// solo muestra los datos y traduce los errores.

import { getCurrentSession, logout, obtenerSoporte } from './auth.js';
import { supabase } from './supabase-client.js';
import { esc, numero, formatoMonto, codigoError, fechaCorta, telefonoLegible, enlaceWhatsapp, etiquetaTipo } from './util.js';

const userNameEl = document.getElementById('user-name');
const userAvatarEl = document.getElementById('user-avatar');
const btnLogout = document.getElementById('btn-logout');
const availableSanesContainer = document.getElementById('available-sanes');
const mySanesContainer = document.getElementById('my-sanes');

let usuario = null;
let abiertos = [];     // sanes que aceptan participantes
let misMembresias = []; // mis cupos, con los datos de cada San

const MENSAJES = {
  NO_AUTH: 'Tu sesión venció. Vuelve a iniciar sesión.',
  CUENTA_NO_ACTIVA: 'Tu cuenta no puede unirse a Sanes. Contacta a soporte.',
  COMISION_INVALIDA: 'Elige cómo quieres pagar la comisión.',
  SAN_NO_DISPONIBLE: 'Este San ya no está disponible.',
  PAIS_DISTINTO: 'Este San no está disponible en tu país.',
  SAN_LLENO: 'Este San se llenó mientras decidías. Elige otro.',
  YA_EN_SAN: 'Solo puedes participar en un San a la vez.',
  NO_ES_MIEMBRO: 'Ya no formas parte de este San.',
  SAN_YA_ACTIVO: 'Este San ya comenzó: no se puede salir una vez que está activo.',
  NO_ENCONTRADO: 'No se encontró el San.'
};
const MENSAJE_GENERAL = 'No se pudo completar la acción. Revisa tu conexión e inténtalo de nuevo.';

const ETIQUETA_ESTADO = { abierto: 'Abierto', activo: 'Activo', terminado: 'Terminado' };

function simbolo(moneda) { return moneda === 'USD' ? 'US$' : 'Bs'; }
function cuotaDe(san) { return Math.round((san.monto / san.max_miembros) * 100) / 100; }
function estadoTexto(san) {
  if (san.estado === 'abierto' && san.lleno) return 'Lleno · esperando inicio';
  return ETIQUETA_ESTADO[san.estado] || san.estado;
}

// ========== Carga ==========
async function cargarAbiertos() {
  const { data, error } = await supabase.from('sanes')
    .select('id, nombre, tipo, monto, moneda, max_miembros, miembros, comision_fraccionada, comision_unica')
    .eq('estado', 'abierto').eq('lleno', false)
    .order('created_at', { ascending: true });
  if (error) throw error;
  return (data || []).filter(s => s.miembros < s.max_miembros);
}

async function cargarMias() {
  const { data, error } = await supabase.from('memberships')
    .select('id, san_id, turno, comision_tipo, comision_monto, cuotas_pagadas, joined_at, ' +
            'sanes(id, nombre, tipo, monto, moneda, max_miembros, miembros, estado, lleno, fecha_inicio)')
    .eq('user_id', usuario.id)
    .order('joined_at', { ascending: false });
  if (error) throw error;
  return (data || []).filter(m => m.sanes);
}

async function recargar() {
  try {
    [abiertos, misMembresias] = await Promise.all([cargarAbiertos(), cargarMias()]);
  } catch (_) {
    const falla = `<div class="empty-state"><p>No se pudieron cargar los ciclos.</p>
      <button class="btn-accent" style="margin-top:1rem;" onclick="recargarSanes()">Reintentar</button></div>`;
    availableSanesContainer.innerHTML = falla;
    mySanesContainer.innerHTML = '';
    return;
  }
  renderAvailableSanes();
  renderMySanes();
}
window.recargarSanes = recargar;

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

// Al volver a la app (otra pestaña, otra app) se refrescan los cupos
document.addEventListener('visibilitychange', async () => {
  if (document.hidden || !usuario) return;
  // Si mientras tanto la cuenta se bloqueó o la sesión se cerró, se vuelve al inicio
  const sesion = await getCurrentSession();
  if (!sesion) { window.location.href = '/index.html'; return; }
  recargar();
});

// ========== Listas ==========
function renderAvailableSanes() {
  if (abiertos.length === 0) {
    availableSanesContainer.innerHTML = `
      <div class="empty-state">
        <p>No hay ciclos abiertos en este momento</p>
      </div>
    `;
    return;
  }

  const alreadyJoined = misMembresias.map(m => m.san_id);
  const enCicloActivo = misMembresias.some(m => m.cuotas_pagadas < m.sanes.max_miembros);

  availableSanesContainer.innerHTML = abiertos.map(san => {
    const yaEsta = alreadyJoined.includes(san.id);
    const cupos = san.max_miembros - san.miembros;

    let boton = '';
    if (yaEsta) {
      boton = `<button class="btn-join" disabled>Ya estás unido</button>`;
    } else if (enCicloActivo) {
      boton = `<button class="btn-join" disabled>Ya estás en otro San</button>`;
    } else {
      boton = `<button class="btn-join" onclick="abrirModalUnirse('${esc(san.id)}')">Unirme</button>`;
    }

    return `
      <div class="san-card">
        <div class="san-card-header">
          <span class="san-tipo ${esc(san.tipo)}"${san.tipo === 'prueba' ? ' style="background:rgba(245,158,11,0.15);color:#fbbf24;"' : ''}>${etiquetaTipo(san.tipo)}</span>
          <span class="san-estado">${san.miembros}/${san.max_miembros}</span>
        </div>
        <div class="san-monto">${numero(san.monto)} <span>${simbolo(san.moneda)}</span></div>
        <div class="san-info">Cuota semanal: ${formatoMonto(san.moneda, cuotaDe(san))} • ${cupos} cupos</div>
        ${san.moneda === 'USD' ? '<div class="san-info">Se paga en bolívares a la tasa BCV del día</div>' : ''}
        <div class="san-progress">
          <div class="san-progress-bar" style="width:${(san.miembros / san.max_miembros) * 100}%"></div>
        </div>
        ${boton}
      </div>
    `;
  }).join('');
}

function renderMySanes() {
  if (misMembresias.length === 0) {
    mySanesContainer.innerHTML = `
      <div class="empty-state">
        <p>Aún no te has unido a ningún ciclo</p>
      </div>
    `;
    return;
  }

  mySanesContainer.innerHTML = misMembresias.map(mem => {
    const san = mem.sanes;
    const puedeRetirarse = san.estado === 'abierto';   // una vez activo, nadie sale
    const primerPago = san.fecha_inicio ? fechaCorta(san.fecha_inicio) : '';

    return `
      <div class="my-san-card">
        <div class="my-san-header">
          <div>
            <div style="font-weight:700;">${esc(san.nombre)}</div>
            <div style="font-size:0.8rem; color:#94a3b8;">
              ${etiquetaTipo(san.tipo)} • Recibes ${formatoMonto(san.moneda, san.monto)}
            </div>
          </div>
          <div class="turno-badge">Turno ${Number(mem.turno) || '?'}</div>
        </div>
        <div class="my-san-details">
          <div>
            <div class="detail-label">Cuota semanal</div>
            <div class="detail-value">${formatoMonto(san.moneda, cuotaDe(san))}</div>
          </div>
          <div>
            <div class="detail-label">Comisión</div>
            <div class="detail-value">${mem.comision_tipo === 'fraccionada' ? 'Fraccionada' : 'De una vez'}</div>
          </div>
          <div>
            <div class="detail-label">Estado</div>
            <div class="detail-value">${esc(estadoTexto(san))}</div>
          </div>
          <div>
            <div class="detail-label">Participantes</div>
            <div class="detail-value">${san.miembros}/${san.max_miembros}</div>
          </div>
          ${primerPago ? `
          <div>
            <div class="detail-label">Primer pago</div>
            <div class="detail-value">${esc(primerPago)}</div>
          </div>` : ''}
        </div>
        ${san.moneda === 'USD' ? '<div style="font-size:0.8rem;color:#94a3b8;margin-top:0.6rem;">Se paga en bolívares a la tasa BCV del día. El monto y los datos de pago se muestran 3 días antes de cada fecha de pago.</div>' : ''}

        ${puedeRetirarse ? `
          <button class="btn-retirarme" onclick="retirarmeDelSan('${esc(san.id)}')">
            Retirarme del San
          </button>
        ` : ''}
      </div>
    `;
  }).join('');
}

// ========== Avisos ==========
function mostrarAvisoApp(texto, boton) {
  document.getElementById('modal-aviso')?.remove();
  document.body.insertAdjacentHTML('beforeend', `
    <div id="modal-aviso" class="modal-overlay active">
      <div class="modal-backdrop" onclick="document.getElementById('modal-aviso').remove()"></div>
      <div class="modal-container">
        <div class="modal-content" style="max-width:340px;text-align:center;padding:2rem 1.5rem;">
          <p id="aviso-texto" style="margin-bottom:1.25rem;"></p>
          <button id="aviso-ok" class="btn-accent">Entendido</button>
        </div>
      </div>
    </div>`);
  document.getElementById('aviso-texto').textContent = texto;   // texto plano, nunca HTML
  document.getElementById('aviso-ok').onclick = () => document.getElementById('modal-aviso').remove();
}

// Cuenta bloqueada (se bloqueó mientras la app estaba abierta): se explica y se ofrece contactar a soporte
async function cuentaBloqueada() {
  const wa = await obtenerSoporte();
  const mensaje = `Hola, soy ${usuario.nombre} ${usuario.apellido} (documento ${usuario.cedula || ''}). ` +
                  'Mi cuenta de CicloSan está bloqueada y quiero recuperarla.';
  document.getElementById('modal-aviso')?.remove();
  document.body.insertAdjacentHTML('beforeend', `
    <div id="modal-aviso" class="modal-overlay active">
      <div class="modal-backdrop"></div>
      <div class="modal-container">
        <div class="modal-content" style="max-width:360px; text-align:center; padding:2rem 1.5rem;">
          <h3 style="font-size:1.15rem; font-weight:700; margin-bottom:0.75rem;">Tu cuenta está bloqueada</h3>
          <p style="color:#94a3b8; font-size:0.95rem; margin-bottom:1.25rem;">
            Para recuperarla, contacta a soporte${wa ? ': <strong>' + esc(telefonoLegible(wa)) + '</strong>' : '.'}
          </p>
          ${wa ? `<a class="btn-accent" style="display:block; text-decoration:none; margin-bottom:0.75rem;" href="${esc(enlaceWhatsapp(wa, mensaje))}" target="_blank" rel="noopener">Escribir por WhatsApp</a>` : ''}
          <button id="bloqueada-ok" class="btn-logout" style="width:100%;">Cerrar sesión</button>
        </div>
      </div>
    </div>`);
  document.getElementById('bloqueada-ok').onclick = async () => {
    await logout();
    window.location.href = '/index.html';
  };
}

function avisoPerfilIncompleto() {
  document.getElementById('modal-aviso')?.remove();
  document.body.insertAdjacentHTML('beforeend', `
    <div id="modal-aviso" class="modal-overlay active">
      <div class="modal-backdrop" onclick="document.getElementById('modal-aviso').remove()"></div>
      <div class="modal-container">
        <div class="modal-content" style="max-width:360px; text-align:center; padding:2rem 1.5rem;">
          <h3 style="font-size:1.15rem; font-weight:700; margin-bottom:0.75rem;">Completa tu perfil</h3>
          <p style="color:#94a3b8; font-size:0.95rem; margin-bottom:1.5rem;">
            Antes de unirte a un San debes registrar tu <strong>correo</strong> y tu <strong>dirección</strong> en Perfil.
          </p>
          <button class="btn-accent" onclick="window.location.href='perfil.html'">Ir a Perfil</button>
        </div>
      </div>
    </div>`);
}

// ========== Modal Unirse ==========
window.abrirModalUnirse = function (sanId) {
  const san = abiertos.find(s => s.id === sanId);
  if (!san) return;

  const cuota = cuotaDe(san);
  const comisionPorCuota = Math.round((san.comision_fraccionada / san.max_miembros) * 100) / 100;

  const html = `
    <div id="modal-unirse" class="modal-overlay active">
      <div class="modal-backdrop" onclick="cerrarModalUnirse()"></div>
      <div class="modal-container">
        <div class="modal-content" style="max-width:440px;">
          <button class="modal-close" onclick="cerrarModalUnirse()">×</button>

          <div style="padding:1.5rem;">
            <h2 style="font-size:1.3rem; font-weight:700; margin-bottom:0.3rem;">Unirse a ${esc(san.nombre)}</h2>
            <p style="color:#94a3b8; margin-bottom:1.25rem;">
              Monto que recibirás: <strong>${formatoMonto(san.moneda, san.monto)}</strong><br>
              Cuota semanal: <strong>${formatoMonto(san.moneda, cuota)}</strong>
              ${san.moneda === 'USD' ? '<br><span style="font-size:0.85rem;">Se paga en bolívares a la tasa BCV del día.</span>' : ''}
            </p>

            <p style="font-size:0.95rem; margin-bottom:1rem; font-weight:500;">¿Cómo prefieres pagar la comisión?</p>

            <div style="display:flex; flex-direction:column; gap:0.75rem; margin-bottom:1.25rem;">

              <label style="display:flex; align-items:flex-start; gap:0.85rem; background:#020617; border:2px solid #0ea5e9; border-radius:1rem; padding:1.1rem; cursor:pointer;">
                <input type="radio" name="comision" value="fraccionada" checked style="margin-top:0.2rem; accent-color:#0ea5e9;">
                <div>
                  <div style="font-weight:700; font-size:1.05rem;">Fraccionada (15%)</div>
                  <div style="font-size:1.25rem; font-weight:700; color:#38bdf8; margin:0.25rem 0;">
                    ${formatoMonto(san.moneda, comisionPorCuota)}
                  </div>
                  <div style="font-size:0.85rem; color:#94a3b8;">Se suma a cada cuota semanal</div>
                </div>
              </label>

              <label style="display:flex; align-items:flex-start; gap:0.85rem; background:#020617; border:1px solid #334155; border-radius:1rem; padding:1.1rem; cursor:pointer;">
                <input type="radio" name="comision" value="unica" style="margin-top:0.2rem; accent-color:#10b981;">
                <div>
                  <div style="font-weight:700; font-size:1.05rem;">De una sola vez (13%)</div>
                  <div style="font-size:1.25rem; font-weight:700; color:#34d399; margin:0.25rem 0;">
                    ${formatoMonto(san.moneda, san.comision_unica)}
                  </div>
                  <div style="font-size:0.85rem; color:#94a3b8;">Se paga completo solo en la primera cuota</div>
                </div>
              </label>
            </div>

            <div style="background:rgba(14,165,233,0.08); border:1px solid rgba(14,165,233,0.2); border-radius:0.9rem; padding:1rem; margin-bottom:1.5rem;">
              <div style="font-weight:600; font-size:0.9rem; margin-bottom:0.4rem; color:#38bdf8;">¿Para qué es la comisión?</div>
              <div style="font-size:0.85rem; color:#94a3b8; line-height:1.45;">
                Es el fondo que garantiza tu turno. Si alguien del grupo falla, CicloSan responde y tú cobras igual.
              </div>
            </div>

            <button id="btn-confirmar-unirse" class="btn-accent" style="width:100%; padding:0.95rem;" onclick="confirmarUnirse('${esc(san.id)}')">
              Confirmar y unirme
            </button>
          </div>
        </div>
      </div>
    </div>
  `;

  document.body.insertAdjacentHTML('beforeend', html);
};

window.cerrarModalUnirse = function () {
  document.getElementById('modal-unirse')?.remove();
};

window.confirmarUnirse = async function (sanId) {
  const radio = document.querySelector('input[name="comision"]:checked');
  const boton = document.getElementById('btn-confirmar-unirse');
  if (!radio) return mostrarAvisoApp(MENSAJES.COMISION_INVALIDA);
  if (boton) boton.disabled = true;

  try {
    const { data: membershipId, error } = await supabase.rpc('unirse_san', {
      p_san: sanId, p_comision_tipo: radio.value
    });
    if (error) throw error;

    // El turno lo asigna el servidor al azar: se lee de vuelta
    const { data: mem } = await supabase.from('memberships')
      .select('turno').eq('id', membershipId).maybeSingle();
    const san = abiertos.find(s => s.id === sanId);

    cerrarModalUnirse();
    mostrarRuletaTurno(Number(mem?.turno) || 1, san ? san.max_miembros : 10);
  } catch (error) {
    const codigo = codigoError(error);
    cerrarModalUnirse();
    if (codigo === 'PERFIL_INCOMPLETO') {
      avisoPerfilIncompleto();
    } else if (codigo === 'CUENTA_NO_ACTIVA') {
      cuentaBloqueada();
    } else {
      mostrarAvisoApp(MENSAJES[codigo] || MENSAJE_GENERAL);
      recargar();   // los cupos pudieron cambiar
    }
  }
};

// ========== Retirarse (solo mientras el San no está activo) ==========
window.retirarmeDelSan = function (sanId) {
  document.getElementById('modal-retirar')?.remove();
  document.body.insertAdjacentHTML('beforeend', `
    <div id="modal-retirar" class="modal-overlay active">
      <div class="modal-backdrop" onclick="document.getElementById('modal-retirar').remove()"></div>
      <div class="modal-container">
        <div class="modal-content" style="max-width:360px; text-align:center; padding:2rem 1.5rem;">
          <h3 style="font-size:1.15rem; font-weight:700; margin-bottom:0.75rem;">¿Retirarte de este San?</h3>
          <p style="color:#94a3b8; font-size:0.95rem; margin-bottom:1.5rem;">
            Si te retiras, perderás tu número de turno y podrás unirte a otro San.
            Solo puedes retirarte mientras el San no haya comenzado.
          </p>
          <div style="display:flex; gap:0.75rem;">
            <button class="btn-logout" style="flex:1;" onclick="document.getElementById('modal-retirar').remove()">Cancelar</button>
            <button id="btn-confirmar-retiro" class="btn-admin" style="flex:1; background:#ef4444;" onclick="confirmarRetiro('${esc(sanId)}')">Sí, retirarme</button>
          </div>
        </div>
      </div>
    </div>`);
};

window.confirmarRetiro = async function (sanId) {
  const boton = document.getElementById('btn-confirmar-retiro');
  if (boton) boton.disabled = true;
  try {
    const { error } = await supabase.rpc('salir_san', { p_san: sanId });
    if (error) throw error;
    document.getElementById('modal-retirar')?.remove();
  } catch (error) {
    document.getElementById('modal-retirar')?.remove();
    if (codigoError(error) === 'CUENTA_NO_ACTIVA') return cuentaBloqueada();
    mostrarAvisoApp(MENSAJES[codigoError(error)] || MENSAJE_GENERAL);
  }
  recargar();
};

// ========== Ruleta (animación; el número ya lo decidió el servidor) ==========
function mostrarRuletaTurno(turnoFinal, max) {
  const html = `
    <div id="modal-ruleta" class="modal-overlay active">
      <div class="modal-backdrop"></div>
      <div class="modal-container">
        <div class="modal-content" style="max-width:340px; text-align:center; padding:2rem 1.5rem;">
          <div style="font-size:0.95rem; color:#94a3b8; margin-bottom:1rem;">Asignando tu turno...</div>

          <div id="ruleta-numero" style="font-size:4.5rem; font-weight:800; color:#38bdf8; height:80px; display:flex; align-items:center; justify-content:center;">
            ?
          </div>

          <div style="font-size:1.1rem; font-weight:600; margin-bottom:0.5rem;">¡Tu número de turno es!</div>
          <div id="ruleta-resultado" style="font-size:2.8rem; font-weight:800; color:#10b981; opacity:0; transition:opacity 0.4s;">
            ${Number(turnoFinal)}
          </div>

          <button id="btn-cerrar-ruleta" class="btn-accent" style="width:100%; margin-top:1.75rem; display:none;" onclick="cerrarRuleta()">
            Continuar
          </button>
        </div>
      </div>
    </div>
  `;

  document.body.insertAdjacentHTML('beforeend', html);

  const numeroEl = document.getElementById('ruleta-numero');
  let contador = 0;
  const intervalo = setInterval(() => {
    numeroEl.textContent = Math.floor(Math.random() * max) + 1;
    contador++;

    if (contador > 18) {
      clearInterval(intervalo);
      numeroEl.style.display = 'none';
      document.getElementById('ruleta-resultado').style.opacity = '1';
      document.getElementById('btn-cerrar-ruleta').style.display = 'block';
    }
  }, 80);
}

window.cerrarRuleta = function () {
  document.getElementById('modal-ruleta')?.remove();
  recargar();
};

init();