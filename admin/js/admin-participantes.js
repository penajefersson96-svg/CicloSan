// ========================================
// CicloSan Admin · pestaña Participantes (Supabase)
// ========================================
// Lista de cuentas registradas, búsqueda, detalle, bloquear/desbloquear y eliminar.
// Se carga DESPUÉS de admin.js y reemplaza sus funciones de Participantes (que usaban datos locales).
// Los permisos reales los aplica el servidor: ver quién está registrado depende de las políticas
// de profiles, y bloquear/eliminar son funciones que vuelven a comprobar que eres admin.
import { supabase } from './admin-supabase.js';
import { esc } from './admin-sanes-core.js';

const $ = (id) => document.getElementById(id);
const aviso = (texto) => window.mostrarAvisoAdmin(esc(texto));

let usuarios = [];   // cuentas cargadas (sin administradores ni eliminadas)

const MENSAJES = {
  NO_ADMIN: 'No tienes permisos de administrador.',
  NO_PERMITIDO: 'Esa cuenta no se puede modificar (es de administración, ya está eliminada o eres tú).',
  NO_ENCONTRADO: 'No se encontró la cuenta.',
  EN_SAN_ACTIVO: 'No se puede bloquear ni eliminar a un participante mientras su San esté activo. Podrás hacerlo cuando el San termine.'
};
function mensajeError(error) {
  const m = String(error?.message || '').match(/[A-Z][A-Z_]{3,}/);
  return (m && MENSAJES[m[0]]) || 'No se pudo completar la acción. Revisa tu conexión e inténtalo de nuevo.';
}

function fechaLarga(iso) {
  const d = new Date(iso);
  return isNaN(d) ? '—' : d.toLocaleDateString('es-VE', { day: '2-digit', month: '2-digit', year: 'numeric' });
}
function fechaHora(iso) {
  const d = new Date(iso);
  return isNaN(d) ? '—' : d.toLocaleString('es-VE', { timeZone: 'America/Caracas', day: '2-digit', month: '2-digit',
                                                       year: 'numeric', hour: '2-digit', minute: '2-digit' });
}
function sanPrincipal(u) {
  const ms = (u.memberships || []).filter(m => m.sanes);
  return ms.find(m => m.cuotas_pagadas < m.sanes.max_miembros) || ms[0] || null;
}

// ---------------------------------------------------------------------------
// Carga y lista
// ---------------------------------------------------------------------------
async function cargar() {
  const { data, error } = await supabase.from('profiles')
    .select('id, nombre, apellido, cedula, telefono, email, pais, direccion, role, estado, es_prueba, created_at, ' +
            'memberships(id, turno, comision_tipo, cuotas_pagadas, cobro_recibido, ' +
            'sanes(id, nombre, moneda, estado, max_miembros, fecha_inicio))')
    .order('created_at', { ascending: false });
  if (error) throw error;
  usuarios = (data || []).filter(u => u.role !== 'admin' && u.estado !== 'eliminado');
}

function dibujar() {
  const wrap = $('lista-participantes');
  if (!wrap) return;
  const q = ($('buscar-participante')?.value || '').trim().toLowerCase();
  const qDigitos = q.replace(/\D/g, '');
  const filtrados = usuarios.filter(u => {
    if (!q) return true;
    const texto = `${u.nombre} ${u.apellido} ${u.cedula} ${u.telefono} ${u.email}`.toLowerCase();
    return texto.includes(q) || (qDigitos && String(u.cedula).replace(/\D/g, '').includes(qDigitos));
  });

  if (!filtrados.length) {
    wrap.innerHTML = '<div class="empty-table" style="padding:1.25rem;text-align:center;color:#64748b;">No hay participantes</div>';
    return;
  }
  wrap.innerHTML = filtrados.map(u => {
    const mem = sanPrincipal(u);
    const san = mem ? mem.sanes.nombre : '';
    const bloqueado = u.estado === 'bloqueado' ? ' · bloqueado' : '';
    return `
      <div class="participant-row" onclick="verParticipanteCompleto('${esc(u.id)}')">
        <div>
          <div class="participant-row-name">${esc(u.nombre)} ${esc(u.apellido)}</div>
          <div class="participant-row-meta">${esc(u.cedula)}${san ? ' · ' + esc(san) : ''}${bloqueado}</div>
        </div>
        <div class="participant-row-arrow">›</div>
      </div>`;
  }).join('');
}

window.renderParticipantesAdmin = async function () {
  const wrap = $('lista-participantes');
  if (!wrap) return;
  wrap.innerHTML = '<div style="padding:1.25rem;text-align:center;color:#64748b;">Cargando…</div>';
  try {
    await cargar();
    dibujar();
  } catch (_) {
    wrap.innerHTML = '<div style="padding:1.25rem;text-align:center;color:#64748b;">No se pudo cargar la lista. ' +
                     '<a href="#" onclick="renderParticipantesAdmin();return false;" style="color:#38bdf8;">Reintentar</a></div>';
  }
};

// La búsqueda filtra la lista ya cargada (no vuelve a pedir datos en cada letra)
window.filtrarParticipantes = function () { dibujar(); };

// ---------------------------------------------------------------------------
// Detalle
// ---------------------------------------------------------------------------
function fila(k, v) {
  return `<div class="detail-item"><span class="detail-k">${esc(k)}</span><span class="detail-v">${esc(v ?? '—')}</span></div>`;
}

window.verParticipanteCompleto = function (userId) {
  const u = usuarios.find(x => x.id === userId);
  if (!u) return;                                   // (ids locales del código viejo: no aplican)
  const mem = sanPrincipal(u);
  const san = mem ? mem.sanes : null;
  const dir = (u.direccion && typeof u.direccion === 'object') ? u.direccion : {};
  const dirFilas = [['estado', 'Estado'], ['municipio', 'Municipio'], ['detalle', 'Dirección']]
    .filter(([k]) => typeof dir[k] === 'string' && dir[k].trim())
    .map(([k, etiqueta]) => fila(etiqueta, dir[k])).join('')
    // "fecha" no es parte de la dirección: es el momento en que el participante la guardó
    + (dir.fecha ? fila('Guardada el', fechaHora(dir.fecha)) : '');
  const bloqueado = u.estado === 'bloqueado';
  // Con un San activo no se puede bloquear ni eliminar (el servidor también lo impide)
  const enActivo = (u.memberships || []).some(m => m.sanes && m.sanes.estado === 'activo');
  const estiloOff = 'opacity:0.45;cursor:not-allowed;';

  document.getElementById('modal-user-full')?.remove();
  document.body.insertAdjacentHTML('beforeend', `
    <div id="modal-user-full" class="modal-overlay active">
      <div class="modal-backdrop" onclick="document.getElementById('modal-user-full').remove()"></div>
      <div class="modal-container" style="max-height:92vh;overflow:auto;">
        <div class="modal-content" style="max-width:440px;max-height:92vh;overflow:auto;">
          <button class="modal-close" onclick="document.getElementById('modal-user-full').remove()">×</button>
          <div style="padding:1.25rem 1.25rem 1.5rem;">
            <h2 style="font-size:1.15rem;font-weight:700;margin-bottom:0.25rem;padding-right:1.5rem;">${esc(u.nombre)} ${esc(u.apellido)}</h2>
            <p style="font-size:0.85rem;margin-bottom:1rem;color:${bloqueado ? '#f87171' : '#34d399'};">${bloqueado ? 'Cuenta bloqueada' : 'Cuenta activa'}</p>

            <div class="detail-section-title">Datos personales</div>
            <div class="detail-list">
              ${fila('Documento', u.cedula)}
              ${fila('Teléfono', u.telefono)}
              ${fila('Correo', u.email)}
              ${fila('País', u.pais)}
              ${fila('Registrado', fechaLarga(u.created_at))}
              ${u.es_prueba ? fila('Cuenta de pruebas', 'Sí (ve los sanes de prueba)') : ''}
            </div>

            <div class="detail-section-title">San actual</div>
            <div class="detail-list">
              ${fila('San', san ? san.nombre : 'Sin San')}
              ${fila('Moneda', san ? (san.moneda === 'USD' ? 'Dólares (se paga en Bs)' : 'Bolívares') : '—')}
              ${fila('Estado del San', san ? san.estado : '—')}
              ${fila('Turno', mem ? mem.turno : '—')}
              ${fila('Cuotas pagadas', mem ? mem.cuotas_pagadas : 0)}
              ${fila('Comisión', mem ? (mem.comision_tipo === 'fraccionada' ? 'Fraccionada' : 'De una vez') : '—')}
              ${fila('Cobró turno', mem && mem.cobro_recibido ? 'Sí' : 'No')}
            </div>

            ${dirFilas ? `<div class="detail-section-title">Dirección</div><div class="detail-list">${dirFilas}</div>` : ''}

            ${enActivo ? `<p style="color:#fbbf24;font-size:0.85rem;margin-top:1.25rem;line-height:1.4;">
              Su San está activo: no se puede bloquear ni eliminar hasta que el San termine.</p>` : ''}
            <div style="display:flex;gap:0.75rem;margin-top:${enActivo ? '0.75rem' : '1.5rem'};">
              <button class="btn-admin" ${enActivo && !bloqueado ? 'disabled' : ''} style="flex:1;background:#334155;${enActivo && !bloqueado ? estiloOff : ''}" onclick="bloquearParticipante('${esc(u.id)}', ${bloqueado ? 'false' : 'true'})">${bloqueado ? 'Desbloquear' : 'Bloquear'}</button>
              <button class="btn-admin" ${enActivo ? 'disabled' : ''} style="flex:1;background:#ef4444;${enActivo ? estiloOff : ''}" onclick="eliminarParticipante('${esc(u.id)}')">Eliminar</button>
            </div>
          </div>
        </div>
      </div>
    </div>`);
};

// ---------------------------------------------------------------------------
// Acciones
// ---------------------------------------------------------------------------
function modalConfirmar(html) {
  document.getElementById('modal-part-accion')?.remove();
  document.body.insertAdjacentHTML('beforeend', `
    <div id="modal-part-accion" class="modal-overlay active" style="z-index:210;">
      <div class="modal-backdrop" onclick="document.getElementById('modal-part-accion').remove()"></div>
      <div class="modal-container">
        <div class="modal-content" style="max-width:380px;padding:1.5rem;">${html}</div>
      </div>
    </div>`);
}
const cerrarAccion = () => document.getElementById('modal-part-accion')?.remove();

window.bloquearParticipante = function (userId, bloquear) {
  const u = usuarios.find(x => x.id === userId);
  if (!u) return;
  modalConfirmar(`
    <h3 style="font-size:1.1rem;font-weight:700;margin-bottom:0.75rem;text-align:center;">${bloquear ? '¿Bloquear' : '¿Desbloquear'} esta cuenta?</h3>
    <p id="acc-nombre" style="font-weight:600;text-align:center;margin-bottom:0.5rem;"></p>
    <p style="color:#94a3b8;font-size:0.9rem;text-align:center;margin-bottom:1.25rem;">
      ${bloquear
        ? 'No podrá iniciar sesión: verá que su cuenta está bloqueada y, para recuperarla, tendrá que contactarte. Si está en un San que aún no empezó, sale del San y su turno queda libre para otra persona.'
        : 'Podrá volver a iniciar sesión. No recupera el lugar que dejó en un San.'}
    </p>
    <div style="display:flex;gap:0.75rem;">
      <button class="btn-logout" style="flex:1;" onclick="document.getElementById('modal-part-accion').remove()">Cancelar</button>
      <button id="btn-acc-ok" class="btn-admin" style="flex:1;">Confirmar</button>
    </div>`);
  $('acc-nombre').textContent = `${u.nombre} ${u.apellido}`;
  $('btn-acc-ok').onclick = async () => {
    $('btn-acc-ok').disabled = true;
    const { error } = await supabase.rpc('bloquear_usuario', { p_user: userId, p_bloqueado: !!bloquear });
    cerrarAccion();
    if (error) return aviso(mensajeError(error));
    document.getElementById('modal-user-full')?.remove();
    await window.renderParticipantesAdmin();
    aviso(bloquear ? 'Cuenta bloqueada.' : 'Cuenta desbloqueada.');
  };
};

window.eliminarParticipante = function (userId) {
  const u = usuarios.find(x => x.id === userId);
  if (!u) return;
  modalConfirmar(`
    <h3 style="font-size:1.1rem;font-weight:700;margin-bottom:0.75rem;text-align:center;">¿Eliminar esta cuenta?</h3>
    <p id="acc-nombre" style="font-weight:600;text-align:center;margin-bottom:0.5rem;"></p>
    <p style="color:#94a3b8;font-size:0.85rem;margin-bottom:1rem;line-height:1.45;">
      La cuenta queda cerrada y su cédula en la lista negra: <strong>no podrá volver a registrarse</strong>.
      Si está en un San que aún no empezó, sale del San y su turno queda libre para otra persona. Si su San ya terminó, su historial de pagos se conserva.
    </p>
    <div class="form-group">
      <label for="acc-motivo">Motivo (obligatorio)</label>
      <input type="text" id="acc-motivo" maxlength="200" autocomplete="off" />
    </div>
    <div style="display:flex;gap:0.75rem;margin-top:1rem;">
      <button class="btn-logout" style="flex:1;" onclick="document.getElementById('modal-part-accion').remove()">Cancelar</button>
      <button id="btn-acc-ok" class="btn-admin" style="flex:1;background:#ef4444;">Eliminar</button>
    </div>`);
  $('acc-nombre').textContent = `${u.nombre} ${u.apellido}`;
  $('btn-acc-ok').onclick = async () => {
    const motivo = $('acc-motivo').value.replace(/[\u0000-\u001f]/g, ' ').trim();
    if (motivo.length < 3) return aviso('Escribe el motivo de la eliminación (mínimo 3 letras).');
    $('btn-acc-ok').disabled = true;
    const { error } = await supabase.rpc('eliminar_usuario', { p_user: userId, p_motivo: motivo });
    cerrarAccion();
    if (error) return aviso(mensajeError(error));
    document.getElementById('modal-user-full')?.remove();
    await window.renderParticipantesAdmin();
    aviso('Cuenta eliminada.');
  };
};

// Si la pestaña ya estaba abierta cuando cargó este módulo, se dibuja con datos reales
(async function iniciar() {
  const ok = await window.adminListo;
  if (!ok) return;
  if ($('tab-participantes')?.classList.contains('active')) window.renderParticipantesAdmin();
})();