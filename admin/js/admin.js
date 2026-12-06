const APP_VERSION = '0.1.0';

function repararReferidosPromotores() {
  try {
    const users = JSON.parse(localStorage.getItem('ciclosan_users') || '[]');
    const promos = JSON.parse(localStorage.getItem('ciclosan_promotores') || '[]');
    let changed = false;
    users.forEach(u => {
      if (!u.referredBy || u.eliminado) return;
      const code = String(u.referredBy).trim().toUpperCase();
      const pi = promos.findIndex(p => String(p.codigo || '').trim().toUpperCase() === code);
      if (pi === -1) return;
      promos[pi].referidos = promos[pi].referidos || [];
      if (!promos[pi].referidos.includes(u.id)) {
        promos[pi].referidos.push(u.id);
        changed = true;
      }
    });
    if (changed) localStorage.setItem('ciclosan_promotores', JSON.stringify(promos));
  } catch (e) {}
}

// ========================================
// CicloSan Admin - Con separación en 3 secciones
// ========================================

if (sessionStorage.getItem('ciclosan_admin') !== 'true') {
  window.location.href = 'index.html';
}

document.getElementById('btn-logout-admin').addEventListener('click', function () {
  sessionStorage.removeItem('ciclosan_admin');
  window.location.href = 'index.html';
});

const modalSan = document.getElementById('modal-san');
const formSan = document.getElementById('form-san');
const inputMonto = document.getElementById('san-monto');
const previewFraccionada = document.getElementById('preview-fraccionada');
const previewUnica = document.getElementById('preview-unica');
const btnCreate = document.getElementById('btn-create-san');

let currentEditId = null;

function formatBolivares(value) {
  let numbers = String(value).replace(/\D/g, '');
  if (numbers === '') return '';
  let amount = parseInt(numbers, 10) / 100;
  return amount.toLocaleString('es-VE', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
}

function parseBolivares(formatted) {
  if (!formatted) return 0;
  const cleaned = String(formatted).replace(/\./g, '').replace(',', '.');
  return parseFloat(cleaned) || 0;
}

function formatMoney(amount) {
  const n = Number(amount);
  if (!isFinite(n)) return 'Bs 0,00';
  return 'Bs ' + n.toLocaleString('es-VE', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2
  });
}

function getSanes() {
  try {
    return JSON.parse(localStorage.getItem('ciclosan_sanes') || '[]');
  } catch (e) {
    return [];
  }
}

function saveSanes(sanes) {
  localStorage.setItem('ciclosan_sanes', JSON.stringify(sanes));
}

function getMemberships() {
  try {
    return JSON.parse(localStorage.getItem('ciclosan_memberships') || '[]');
  } catch (e) {
    return [];
  }
}

function getUsers() {
  try {
    return JSON.parse(localStorage.getItem('ciclosan_users') || '[]');
  } catch (e) {
    return [];
  }
}

// ========== Renderizar las 3 secciones ==========
function renderSanes() {
  const sanes = getSanes();

  document.getElementById('stat-abiertos').textContent = sanes.filter(s => s.estado === 'abierto').length;
  document.getElementById('stat-activos').textContent = sanes.filter(s => s.estado === 'activo').length;
  document.getElementById('stat-participantes').textContent = sanes.reduce((acc, s) => acc + (s.miembros || 0), 0);

  const disponibles = sanes.filter(s => s.estado === 'abierto' && (s.miembros || 0) === 0);
  const enLlenado  = sanes.filter(s => s.estado === 'abierto' && (s.miembros || 0) > 0);
  const activos    = sanes.filter(s => s.estado === 'activo');

  function crearFilas(lista) {
    if (lista.length === 0) {
      return `<tr><td colspan="6" style="text-align:center; color:#64748b; padding:1.5rem;">No hay Sanes en esta categoría</td></tr>`;
    }

    return lista.map(san => {
      const tieneParticipantes = (san.miembros || 0) > 0;
      return `
        <tr>
          <td style="font-weight:600;">${san.nombre}</td>
          <td>${san.tipo === 'rapido' ? 'Rápido (5)' : 'Lento (10)'}</td>
          <td>${formatMoney(san.monto)}</td>
          <td>${san.miembros || 0} / ${san.maxMiembros}</td>
          <td>
            <span class="badge-estado ${san.estado === 'abierto' ? 'badge-abierto' : 'badge-activo'}">
              ${san.estado.charAt(0).toUpperCase() + san.estado.slice(1)}
            </span>
          </td>
          <td>
            <button class="actions-btn" onclick="verSan('${san.id}')">Ver</button>
            ${!tieneParticipantes ? `<button class="actions-btn" onclick="editarSan('${san.id}')">Editar</button>` : ''}
            ${(san.estado === 'abierto' && (san.miembros || 0) >= san.maxMiembros) ? `<button class="actions-btn" style="background:#059669;color:white;" onclick="activarSan('${san.id}')">Activar</button>` : ''}
            ${san.estado !== 'activo' ? `<button class="actions-btn" onclick="eliminarSan('${san.id}', '${san.nombre}')">Eliminar</button>` : ''}
          </td>
        </tr>
      `;
    }).join('');
  }

  const elDisp = document.getElementById('sanes-disponibles');
  const elLlen = document.getElementById('sanes-llenado');
  const elAct  = document.getElementById('sanes-activos');
  if (elDisp) elDisp.innerHTML = crearFilas(disponibles);
  if (elLlen) elLlen.innerHTML = crearFilas(enLlenado);
  if (elAct)  elAct.innerHTML  = crearFilas(activos);
}

// ========== Modal Crear ==========
btnCreate.addEventListener('click', function () {
  currentEditId = null;
  document.getElementById('modal-san-title').textContent = 'Crear nuevo San';
  document.getElementById('btn-save-san').textContent = 'Crear San';
  formSan.reset();
  previewFraccionada.textContent = 'Bs 0,00';
  previewUnica.textContent = 'Bs 0,00';
  modalSan.classList.add('active');
});

document.getElementById('modal-san-close').addEventListener('click', function () {
  modalSan.classList.remove('active');
});
document.getElementById('modal-san-backdrop').addEventListener('click', function () {
  modalSan.classList.remove('active');
});

inputMonto.addEventListener('input', function (e) {
  e.target.value = formatBolivares(e.target.value);
  const monto = parseBolivares(e.target.value);
  previewFraccionada.textContent = formatMoney(monto * 0.15);
  previewUnica.textContent = formatMoney(monto * 0.13);
});

formSan.addEventListener('submit', function (e) {
  e.preventDefault();

  const nombre = document.getElementById('san-nombre').value.trim();
  const tipo = document.getElementById('san-tipo').value;
  const monto = parseBolivares(document.getElementById('san-monto').value);

  if (!nombre || monto <= 0) {
    mostrarAviso('Completa el nombre y el monto correctamente');
    return;
  }

  const sanes = getSanes();

  if (currentEditId) {
    const index = sanes.findIndex(s => s.id === currentEditId);
    if (index !== -1) {
      sanes[index].nombre = nombre;
      sanes[index].tipo = tipo;
      sanes[index].monto = monto;
      sanes[index].maxMiembros = tipo === 'rapido' ? 5 : 10;
      sanes[index].comisionFraccionada = monto * 0.15;
      sanes[index].comisionUnica = monto * 0.13;
    }
  } else {
    sanes.unshift({
      id: csUid(),
      nombre: nombre,
      tipo: tipo,
      monto: monto,
      maxMiembros: tipo === 'rapido' ? 5 : 10,
      miembros: 0,
      estado: 'abierto',
      comisionFraccionada: monto * 0.15,
      comisionUnica: monto * 0.13,
      createdAt: new Date().toISOString()
    });
  }

  saveSanes(sanes);
  modalSan.classList.remove('active');
  renderSanes();
});

// ========== Aviso profesional ==========
function mostrarAviso(mensaje) {
  const html = `
    <div id="modal-aviso" class="modal-overlay active">
      <div class="modal-backdrop" onclick="document.getElementById('modal-aviso').remove()"></div>
      <div class="modal-container">
        <div class="modal-content" style="max-width:360px; text-align:center; padding:2rem 1.5rem;">
          <p style="color:#e2e8f0; font-size:1rem; margin-bottom:1.5rem;">${mensaje}</p>
          <button class="btn-admin" onclick="document.getElementById('modal-aviso').remove()">Entendido</button>
        </div>
      </div>
    </div>
  `;
  document.body.insertAdjacentHTML('beforeend', html);
}

// ========== Ver San ==========
window.verSan = function (id) {
  const san = getSanes().find(s => s.id === id);
  if (!san) return;

  const memberships = getMemberships().filter(m => m.sanId === id);
  const users = getUsers();

  let participantesHtml = '';
  if (memberships.length === 0) {
    participantesHtml = `<p style="color:#64748b; text-align:center; padding:1rem 0;">Aún no hay participantes</p>`;
  } else {
    participantesHtml = memberships
      .sort((a, b) => (a.turno || 999) - (b.turno || 999))
      .map(mem => {
        const user = users.find(u => u.id === mem.userId) || {};
        return `
          <div onclick="verParticipante('${mem.id}')" 
               style="display:flex; justify-content:space-between; align-items:center; padding:0.85rem 0; border-bottom:1px solid #1e293b; cursor:pointer;">
            <div>
              <div style="font-weight:600;">${user.nombre || '—'} ${user.apellido || ''}</div>
              <div style="font-size:0.8rem; color:#94a3b8;">
                Turno ${mem.turno ? mem.turno : 'Sin asignar'}
              </div>
            </div>
            <div style="font-size:0.85rem; color:#94a3b8;">Ver →</div>
          </div>
        `;
      }).join('');
  }

  const html = `
    <div id="modal-view" class="modal-overlay active">
      <div class="modal-backdrop" onclick="document.getElementById('modal-view').remove()"></div>
      <div class="modal-container">
        <div class="modal-content" style="max-width:440px;">
          <button class="modal-close" onclick="document.getElementById('modal-view').remove()">×</button>

          <div style="padding: 1.5rem;">
            <h2 style="font-size:1.3rem; font-weight:700; margin-bottom:1.25rem;">${san.nombre}</h2>

            <div style="display:grid; gap:0.9rem; font-size:0.95rem; margin-bottom:1.5rem;">
              <div style="display:flex; justify-content:space-between;">
                <span style="color:#94a3b8;">Tipo</span>
                <span style="font-weight:600;">${san.tipo === 'rapido' ? 'Rápido (5 personas)' : 'Lento (10 personas)'}</span>
              </div>
              <div style="display:flex; justify-content:space-between;">
                <span style="color:#94a3b8;">Monto cuota</span>
                <span style="font-weight:600;">${formatMoney(san.monto)}</span>
              </div>
              <div style="display:flex; justify-content:space-between;">
                <span style="color:#94a3b8;">Comisión fraccionada</span>
                <span style="font-weight:600;">${formatMoney(san.comisionFraccionada)}</span>
              </div>
              <div style="display:flex; justify-content:space-between;">
                <span style="color:#94a3b8;">Comisión de una vez</span>
                <span style="font-weight:600;">${formatMoney(san.comisionUnica)}</span>
              </div>
              <div style="display:flex; justify-content:space-between;">
                <span style="color:#94a3b8;">Miembros</span>
                <span style="font-weight:600;">${san.miembros || 0} / ${san.maxMiembros}</span>
              </div>
              <div style="display:flex; justify-content:space-between;">
                <span style="color:#94a3b8;">Estado</span>
                <span style="font-weight:600;">${san.estado.charAt(0).toUpperCase() + san.estado.slice(1)}</span>
              </div>
            </div>

            <h3 style="font-size:1rem; font-weight:600; margin-bottom:0.75rem;">Participantes</h3>
            ${participantesHtml}
          </div>
        </div>
      </div>
    </div>
  `;

  document.body.insertAdjacentHTML('beforeend', html);
};

window.verParticipante = function (membershipId) {
  const memberships = getMemberships();
  const mem = memberships.find(m => m.id === membershipId);
  if (!mem) return;

  const user = getUsers().find(u => u.id === mem.userId) || {};
  const san = getSanes().find(s => s.id === mem.sanId) || {};

  const html = `
    <div id="modal-participante" class="modal-overlay active">
      <div class="modal-backdrop" onclick="document.getElementById('modal-participante').remove()"></div>
      <div class="modal-container">
        <div class="modal-content" style="max-width:420px;">
          <button class="modal-close" onclick="document.getElementById('modal-participante').remove()">×</button>
          
          <div style="padding:1.5rem;">
            <h2 style="font-size:1.25rem; font-weight:700; margin-bottom:1.25rem;">
              ${user.nombre || ''} ${user.apellido || ''}
            </h2>

            <div class="participant-detail">
              <div class="participant-detail-row">
                <span class="participant-detail-label">Cédula</span>
                <span class="participant-detail-value">${user.cedula || '—'}</span>
              </div>
              <div class="participant-detail-row">
                <span class="participant-detail-label">Teléfono</span>
                <span class="participant-detail-value">${user.telefono || '—'}</span>
              </div>
              <div class="participant-detail-row">
                <span class="participant-detail-label">San</span>
                <span class="participant-detail-value">${san.nombre || '—'}</span>
              </div>
              <div class="participant-detail-row">
                <span class="participant-detail-label">Número de turno</span>
                <span class="participant-detail-value" style="color:#38bdf8; font-size:1.2rem;">
                  ${mem.turno ? mem.turno : 'Sin asignar'}
                </span>
              </div>
              <div class="participant-detail-row">
                <span class="participant-detail-label">Comisión elegida</span>
                <span class="participant-detail-value">${mem.comisionTipo === 'fraccionada' ? 'Fraccionada' : 'De una sola vez'}</span>
              </div>
              <div class="participant-detail-row">
                <span class="participant-detail-label">Monto comisión</span>
                <span class="participant-detail-value">${formatMoney(mem.comisionMonto)}</span>
              </div>
              <div class="participant-detail-row">
                <span class="participant-detail-label">Cuotas pagadas</span>
                <span class="participant-detail-value">${mem.cuotasPagadas || 0}</span>
              </div>
              <div class="participant-detail-row">
                <span class="participant-detail-label">Fecha de ingreso</span>
                <span class="participant-detail-value">${new Date(mem.joinedAt).toLocaleDateString('es-VE')}</span>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  `;
  document.body.insertAdjacentHTML('beforeend', html);
};

window.editarSan = function (id) {
  const san = getSanes().find(s => s.id === id);
  if (!san) return;

  if ((san.miembros || 0) > 0) {
    mostrarAviso('No se puede editar un San que ya tiene participantes.');
    return;
  }

  currentEditId = id;
  document.getElementById('san-nombre').value = san.nombre;
  document.getElementById('san-tipo').value = san.tipo;
  document.getElementById('san-monto').value = formatBolivares(String(Math.round(san.monto * 100)));
  previewFraccionada.textContent = formatMoney(san.comisionFraccionada);
  previewUnica.textContent = formatMoney(san.comisionUnica);
  document.getElementById('modal-san-title').textContent = 'Editar San';
  document.getElementById('btn-save-san').textContent = 'Guardar cambios';
  modalSan.classList.add('active');
};

window.eliminarSan = function (id, nombre) {
  const html = `
    <div id="modal-delete" class="modal-overlay active">
      <div class="modal-backdrop" onclick="document.getElementById('modal-delete').remove()"></div>
      <div class="modal-container">
        <div class="modal-content" style="max-width:400px; text-align:center; padding:2rem 1.5rem;">
          <h3 style="font-size:1.2rem; font-weight:700; margin-bottom:0.75rem;">¿Eliminar este San?</h3>
          <p style="color:#94a3b8; font-size:0.95rem; margin-bottom:1.75rem;">
            ¿Eliminar "<strong>${nombre}</strong>"? Esta acción no se puede deshacer.
          </p>
          <div style="display:flex; gap:0.75rem;">
            <button class="btn-logout-admin" style="flex:1; padding:0.8rem;" onclick="document.getElementById('modal-delete').remove()">Cancelar</button>
            <button class="btn-admin" style="flex:1; background:#ef4444;" onclick="confirmarEliminar('${id}')">Eliminar</button>
          </div>
        </div>
      </div>
    </div>
  `;
  document.body.insertAdjacentHTML('beforeend', html);
};

window.confirmarEliminar = function(id) {
  // 1. Eliminar el San
  let sanes = getSanes().filter(s => s.id !== id);
  saveSanes(sanes);
  
  // 2. Eliminar todas las membresías de ese San
  let memberships = getMemberships().filter(m => m.sanId !== id);
  localStorage.setItem('ciclosan_memberships', JSON.stringify(memberships));
  
  document.getElementById('modal-delete')?.remove();
  renderSanes();
};


function getPagos() {
  try {
    return JSON.parse(localStorage.getItem('ciclosan_pagos') || '[]');
  } catch (e) {
    return [];
  }
}

function savePagos(pagos) {
  localStorage.setItem('ciclosan_pagos', JSON.stringify(pagos));
}

function saveMemberships(memberships) {
  localStorage.setItem('ciclosan_memberships', JSON.stringify(memberships));
}

// ========== Tabs Admin ==========
window.mostrarTabAdmin = function(tab) {
  document.querySelectorAll('.admin-nav-btn').forEach(b => b.classList.remove('active'));
  document.querySelectorAll('.admin-tab').forEach(t => t.classList.remove('active'));
  document.querySelector(`[data-tab="${tab}"]`)?.classList.add('active');
  document.getElementById(`tab-${tab}`)?.classList.add('active');
  if (tab === 'pagos') renderPagosAdmin();
  if (tab === 'participantes') renderParticipantesAdmin();
  if (tab === 'promotores') { renderPromotores(); renderRetiros(); }
  if (tab === 'ajustes') cargarAjustesAdmin();
};

// ========== Reportes de pago ==========
function renderPagosAdmin() {
  const pagos = getPagos().slice().reverse();
  const users = getUsers();
  const sanes = getSanes();
  const memberships = getMemberships();
  const tbody = document.getElementById('tabla-pagos');
  const badge = document.getElementById('badge-pagos');
  const pendientes = pagos.filter(p => p.estado === 'pendiente').length;

  document.getElementById('stat-pendientes').textContent = pendientes;
  if (badge) {
    if (pendientes > 0) {
      badge.style.display = 'inline-block';
      badge.textContent = pendientes;
    } else {
      badge.style.display = 'none';
    }
  }

  if (!tbody) return;

  if (pagos.length === 0) {
    tbody.innerHTML = `<tr><td colspan="7" class="empty-table">No hay reportes de pago</td></tr>`;
    return;
  }

  tbody.innerHTML = pagos.map(p => {
    const user = users.find(u => u.id === p.userId);
    const mem = memberships.find(m => m.id === p.membershipId);
    const san = mem ? sanes.find(s => s.id === mem.sanId) : null;
    const nombre = user ? `${user.nombre} ${user.apellido}` : '—';
    const sanNombre = san ? san.nombre : '—';
    const fecha = p.fecha ? new Date(p.fecha).toLocaleString('es-VE', { day:'2-digit', month:'short', hour:'2-digit', minute:'2-digit' }) : '—';

    let acciones = '—';
    if (p.estado === 'pendiente') {
      acciones = `
        <button class="btn-sm btn-ok" onclick="aprobarPago('${p.id}')">Aprobar</button>
        <button class="btn-sm btn-no" onclick="rechazarPago('${p.id}')">Rechazar</button>
        <button class="btn-sm" onclick="verDetallePago('${p.id}')">Ver</button>
      `;
    } else {
      acciones = `<button class="btn-sm" onclick="verDetallePago('${p.id}')">Ver</button>`;
    }

    const estadoClass = p.estado === 'pendiente' ? 'estado-pendiente' : (p.estado === 'verificado' ? 'estado-ok' : 'estado-no');

    return `
      <tr>
        <td>${nombre}</td>
        <td>${sanNombre}</td>
        <td>${formatMoney(p.monto || 0)}</td>
        <td>${p.referencia || '—'}</td>
        <td>${fecha}</td>
        <td><span class="estado-badge ${estadoClass}">${p.estado}</span></td>
        <td style="white-space:nowrap;">${acciones}</td>
      </tr>
    `;
  }).join('');
}

window.verDetallePago = function(id) {
  const p = getPagos().find(x => x.id === id);
  if (!p) return;
  const user = getUsers().find(u => u.id === p.userId);
  const mem = getMemberships().find(m => m.id === p.membershipId);
  const san = mem ? getSanes().find(s => s.id === mem.sanId) : null;

  const html = `
    <div id="modal-pago-det" class="modal-overlay active">
      <div class="modal-backdrop" onclick="document.getElementById('modal-pago-det').remove()"></div>
      <div class="modal-container">
        <div class="modal-content" style="max-width:420px;">
          <button class="modal-close" onclick="document.getElementById('modal-pago-det').remove()">×</button>
          <div style="padding:1.5rem;">
            <h2 style="font-size:1.15rem;font-weight:700;margin-bottom:1rem;">Detalle del pago</h2>
            <div class="detail-list">
              <div class="detail-item"><span class="detail-k">Participante</span><span class="detail-v">${user ? user.nombre + ' ' + user.apellido : '—'}</span></div>
              <div class="detail-item"><span class="detail-k">Cédula</span><span class="detail-v">${user ? user.cedula : '—'}</span></div>
              <div class="detail-item"><span class="detail-k">San</span><span class="detail-v">${san ? san.nombre : '—'}</span></div>
              <div class="detail-item"><span class="detail-k">Monto</span><span class="detail-v highlight">${formatMoney(p.monto || 0)}</span></div>
              <div class="detail-item"><span class="detail-k">Referencia</span><span class="detail-v">${p.referencia || '—'}</span></div>
              <div class="detail-item"><span class="detail-k">Banco</span><span class="detail-v">${p.banco || '—'}</span></div>
              <div class="detail-item"><span class="detail-k">Teléfono</span><span class="detail-v">${p.telefono || '—'}</span></div>
              <div class="detail-item"><span class="detail-k">Cédula del pago</span><span class="detail-v">${p.cedula || '—'}</span></div>
              <div class="detail-item"><span class="detail-k">Estado</span><span class="detail-v">${p.estado}</span></div>
            </div>
            ${p.estado === 'pendiente' ? `
              <div style="display:flex;gap:0.75rem;margin-top:1.25rem;">
                <button class="btn-admin" style="flex:1;background:#059669;" onclick="aprobarPago('${p.id}');document.getElementById('modal-pago-det').remove();">Aprobar</button>
                <button class="btn-admin" style="flex:1;background:#ef4444;" onclick="rechazarPago('${p.id}');document.getElementById('modal-pago-det').remove();">Rechazar</button>
              </div>
            ` : ''}
          </div>
        </div>
      </div>
    </div>
  `;
  document.body.insertAdjacentHTML('beforeend', html);
};

window.aprobarPago = function(id) {
  const pagos = getPagos();
  const idx = pagos.findIndex(p => p.id === id);
  if (idx === -1) return;

  pagos[idx].estado = 'verificado';
  pagos[idx].verificadoAt = new Date().toISOString();
  savePagos(pagos);

  // Sumar cuota pagada a la membresía
  const memberships = getMemberships();
  const mIdx = memberships.findIndex(m => m.id === pagos[idx].membershipId);
  if (mIdx !== -1) {
    memberships[mIdx].cuotasPagadas = (memberships[mIdx].cuotasPagadas || 0) + 1;
    const mem = memberships[mIdx];
    const san = getSanes().find(s => s.id === mem.sanId);
    // Si terminó todas las cuotas → acreditar comisión al promotor
    if (san && mem.cuotasPagadas >= san.maxMiembros && !mem.promotorAcreditado) {
      const comision = Number(mem.comisionMonto) || 0;
      if (typeof acreditarPromotorPorUsuario === 'function') {
        acreditarPromotorPorUsuario(mem.userId, comision);
      }
      memberships[mIdx].promotorAcreditado = true;
    }
    saveMemberships(memberships);
  }

  renderPagosAdmin();
  renderSanes();
  if (typeof renderTurnosPorPagar === 'function') renderTurnosPorPagar();
  mostrarAvisoAdmin('Pago aprobado correctamente');
};

window.rechazarPago = function(id) {
  const pagos = getPagos();
  const idx = pagos.findIndex(p => p.id === id);
  if (idx === -1) return;
  pagos[idx].estado = 'rechazado';
  pagos[idx].rechazadoAt = new Date().toISOString();
  savePagos(pagos);
  renderPagosAdmin();
  mostrarAvisoAdmin('Pago rechazado');
};

// ========== Activar San ==========
window.activarSan = function(id) {
  const san = getSanes().find(s => s.id === id);
  if (!san) return;
  if ((san.miembros || 0) < san.maxMiembros) {
    mostrarAvisoAdmin('El San aún no está lleno');
    return;
  }

  const html = `
    <div id="modal-activar" class="modal-overlay active">
      <div class="modal-backdrop" onclick="document.getElementById('modal-activar').remove()"></div>
      <div class="modal-container">
        <div class="modal-content" style="max-width:400px;">
          <button class="modal-close" onclick="document.getElementById('modal-activar').remove()">×</button>
          <div style="padding:1.5rem;">
            <h2 style="font-size:1.15rem;font-weight:700;margin-bottom:0.5rem;">Activar San</h2>
            <p style="color:#94a3b8;font-size:0.9rem;margin-bottom:1.25rem;">
              Define la fecha del primer pago (ej. el sábado que comienza el ciclo).
              Los participantes verán monto y datos de pago 3 días antes.
            </p>
            <div class="form-group">
              <label>Fecha del primer pago</label>
              <input type="date" id="fecha-primer-pago" />
            </div>
            <button class="btn-admin" onclick="confirmarActivarSan('${id}')">Activar y comenzar ciclo</button>
          </div>
        </div>
      </div>
    </div>
  `;
  document.body.insertAdjacentHTML('beforeend', html);
};

window.confirmarActivarSan = function(id) {
  const fecha = document.getElementById('fecha-primer-pago').value;
  if (!fecha) {
    mostrarAvisoAdmin('Selecciona la fecha del primer pago');
    return;
  }

  const sanes = getSanes();
  const idx = sanes.findIndex(s => s.id === id);
  if (idx === -1) return;

  sanes[idx].estado = 'activo';
  sanes[idx].fechaInicio = fecha;
  sanes[idx].activadoAt = new Date().toISOString();
  saveSanes(sanes);

  document.getElementById('modal-activar')?.remove();
  renderSanes();
  mostrarAvisoAdmin('San activado. El ciclo comienza en la fecha indicada.');
};

function mostrarAvisoAdmin(msg) {
  const html = `
    <div id="modal-aviso-admin" class="modal-overlay active">
      <div class="modal-backdrop" onclick="document.getElementById('modal-aviso-admin').remove()"></div>
      <div class="modal-container">
        <div class="modal-content" style="max-width:340px;text-align:center;padding:2rem 1.5rem;">
          <p style="margin-bottom:1.25rem;">${msg}</p>
          <button class="btn-admin" onclick="document.getElementById('modal-aviso-admin').remove()">Entendido</button>
        </div>
      </div>
    </div>
  `;
  document.body.insertAdjacentHTML('beforeend', html);
}



// ========== Admin config ==========
function getAdminConfig() {
  const def = {
    usuario: 'admin',
    password: 'ciclosan2025', // TEMPORAL: igual que admin-config.js. Se elimina al migrar a Supabase
    email: '',
    pagoBanco: '',
    pagoCedula: '',
    pagoTelefono: ''
  };
  try {
    return { ...def, ...JSON.parse(localStorage.getItem('ciclosan_admin_config') || '{}') };
  } catch (e) {
    return def;
  }
}

function saveAdminConfig(cfg) {
  localStorage.setItem('ciclosan_admin_config', JSON.stringify(cfg));
}

window.cargarAjustesAdmin = function() {
  const cfg = getAdminConfig();
  const u = document.getElementById('admin-user-cfg');
  if (!u) return;
  u.value = cfg.usuario || '';
  document.getElementById('admin-email-cfg').value = cfg.email || '';
  document.getElementById('admin-pago-banco').value = cfg.pagoBanco || '';
  document.getElementById('admin-pago-cedula').value = cfg.pagoCedula || '';
  document.getElementById('admin-pago-telefono').value = cfg.pagoTelefono || '';
  document.getElementById('admin-pass-actual').value = '';
  document.getElementById('admin-pass-nueva').value = '';
};

window.guardarAjustesAdmin = function() {
  const cfg = getAdminConfig();
  const actual = document.getElementById('admin-pass-actual').value;
  const nueva = document.getElementById('admin-pass-nueva').value;

  if (actual && actual !== cfg.password) {
    mostrarAvisoAdmin('La clave actual es incorrecta');
    return;
  }
  if (nueva && nueva.length < 6) {
    mostrarAvisoAdmin('La nueva clave debe tener al menos 6 caracteres');
    return;
  }

  cfg.usuario = document.getElementById('admin-user-cfg').value.trim() || cfg.usuario;
  cfg.email = document.getElementById('admin-email-cfg').value.trim();
  cfg.pagoBanco = document.getElementById('admin-pago-banco').value.trim();
  cfg.pagoCedula = document.getElementById('admin-pago-cedula').value.trim();
  cfg.pagoTelefono = document.getElementById('admin-pago-telefono').value.trim();
  if (nueva) cfg.password = nueva;

  saveAdminConfig(cfg);
  mostrarAvisoAdmin('Ajustes guardados');
};

// ========== Promotores ==========
function getPromotores() {
  return JSON.parse(localStorage.getItem('ciclosan_promotores') || '[]');
}
function savePromotores(list) {
  localStorage.setItem('ciclosan_promotores', JSON.stringify(list));
}
function getRetiros() {
  return JSON.parse(localStorage.getItem('ciclosan_retiros') || '[]');
}
function saveRetiros(list) {
  localStorage.setItem('ciclosan_retiros', JSON.stringify(list));
}

function codigoPromotor() {
  return 'CS' + Math.random().toString(36).substring(2, 8).toUpperCase();
}

window.renderPromotores = function() {
  repararReferidosPromotores();
  const list = getPromotores();
  const wrap = document.getElementById('lista-promotores');
  const tbody = document.getElementById('tabla-promotores');
  const target = wrap || tbody;
  if (!target) return;
  if (list.length === 0) {
    target.innerHTML = `<div class="empty-table" style="padding:1rem;text-align:center;color:#64748b;">No hay promotores</div>`;
    return;
  }
  target.innerHTML = list.map(p => `
    <div class="participant-row" onclick="verPromotor('${p.id}')">
      <div>
        <div class="participant-row-name">${p.nombre || ''} ${p.apellido || ''}</div>
        <div class="participant-row-meta">${p.documento || '—'} · ${p.codigo || ''} · ${p.porcentaje || 0}%</div>
      </div>
      <div class="participant-row-arrow">›</div>
    </div>
  `).join('');
};

window.renderRetiros = function() {
  const retiros = getRetiros().slice().reverse();
  const promotores = getPromotores();
  const tbody = document.getElementById('tabla-retiros');
  if (!tbody) return;
  if (retiros.length === 0) {
    tbody.innerHTML = `<tr><td colspan="5" class="empty-table">No hay solicitudes</td></tr>`;
    return;
  }
  tbody.innerHTML = retiros.map(r => {
    const p = promotores.find(x => x.id === r.promotorId);
    return `
      <tr>
        <td>${p ? p.nombre + ' ' + p.apellido : '—'}</td>
        <td>${formatMoney(r.monto)}</td>
        <td>${new Date(r.fecha).toLocaleString('es-VE')}</td>
        <td><span class="estado-badge ${r.estado === 'pendiente' ? 'estado-pendiente' : 'estado-ok'}">${r.estado}</span></td>
        <td>
          ${r.estado === 'pendiente' ? `<button class="btn-sm btn-ok" onclick="marcarRetiroPagado('${r.id}')">Marcar pagado</button>` : '—'}
        </td>
      </tr>
    `;
  }).join('');
};

window.abrirModalPromotor = window.abrirCrearPromotor = function() {
  const html = `
    <div id="modal-promo" class="modal-overlay active">
      <div class="modal-backdrop" onclick="document.getElementById('modal-promo').remove()"></div>
      <div class="modal-container">
        <div class="modal-content" style="max-width:420px;">
          <button class="modal-close" onclick="document.getElementById('modal-promo').remove()">×</button>
          <div style="padding:1.5rem;">
            <h2 style="font-size:1.15rem;font-weight:700;margin-bottom:1rem;">Crear promotor</h2>
            <div class="form-group"><label>Nombre</label><input id="promo-nombre" /></div>
            <div class="form-group"><label>Apellido</label><input id="promo-apellido" /></div>
            <div class="form-group">
              <label>Documento</label>
              <div style="display:flex;gap:0.5rem;">
                <div class="custom-select" style="width:78px;flex-shrink:0;">
                  <div class="custom-select-trigger" onclick="togglePromoTipo()" style="padding:0.75rem 0.5rem;">
                    <span id="promo-tipo-text" style="color:#f1f5f9;">V</span><span>▾</span>
                  </div>
                  <div class="custom-select-options" id="promo-tipo-options">
                    <div class="custom-select-option" onclick="selPromoTipo('V')">V</div>
                    <div class="custom-select-option" onclick="selPromoTipo('E')">E</div>
                    <div class="custom-select-option" onclick="selPromoTipo('P')">P</div>
                    <div class="custom-select-option" onclick="selPromoTipo('J')">J</div>
                    <div class="custom-select-option" onclick="selPromoTipo('G')">G</div>
                  </div>
                </div>
                <input type="hidden" id="promo-tipo" value="V" />
                <input id="promo-doc" placeholder="12345678" inputmode="numeric" />
              </div>
            </div>
            <div class="form-group">
              <label>Teléfono</label>
              <div style="display:flex;gap:0.5rem;">
                <div class="custom-select" style="width:110px;flex-shrink:0;">
                  <div class="custom-select-trigger" onclick="togglePromoPrefijo()" style="padding:0.75rem 0.55rem;">
                    <span id="promo-prefijo-text" style="color:#f1f5f9;">0424</span><span>▾</span>
                  </div>
                  <div class="custom-select-options" id="promo-prefijo-options">
                    <div class="custom-select-option" onclick="selPromoPrefijo('0412')">0412</div>
                    <div class="custom-select-option" onclick="selPromoPrefijo('0422')">0422</div>
                    <div class="custom-select-option" onclick="selPromoPrefijo('0414')">0414</div>
                    <div class="custom-select-option" onclick="selPromoPrefijo('0424')">0424</div>
                    <div class="custom-select-option" onclick="selPromoPrefijo('0416')">0416</div>
                    <div class="custom-select-option" onclick="selPromoPrefijo('0426')">0426</div>
                  </div>
                </div>
                <input type="hidden" id="promo-prefijo" value="0424" />
                <input id="promo-tel" maxlength="7" placeholder="1234567" inputmode="numeric" />
              </div>
            </div>
            <div class="form-group"><label>Porcentaje comisión (%)</label><input id="promo-pct" type="number" min="1" max="100" value="30" /></div>
            <div class="form-group"><label>Clave temporal</label><input id="promo-pass" type="text" value="Promo123" /></div>
            <button class="btn-admin" onclick="guardarPromotor()">Crear promotor</button>
          </div>
        </div>
      </div>
    </div>`;
  document.body.insertAdjacentHTML('beforeend', html);
};

window.togglePromoTipo = function() {
  document.getElementById('promo-prefijo-options')?.classList.remove('open');
  document.getElementById('promo-tipo-options')?.classList.toggle('open');
};
window.selPromoTipo = function(v) {
  document.getElementById('promo-tipo').value = v;
  document.getElementById('promo-tipo-text').textContent = v;
  document.getElementById('promo-tipo-options').classList.remove('open');
};
window.togglePromoPrefijo = function() {
  document.getElementById('promo-tipo-options')?.classList.remove('open');
  document.getElementById('promo-prefijo-options')?.classList.toggle('open');
};
window.selPromoPrefijo = function(v) {
  document.getElementById('promo-prefijo').value = v;
  document.getElementById('promo-prefijo-text').textContent = v;
  document.getElementById('promo-prefijo-options').classList.remove('open');
};

window.guardarPromotor = function() {
  const nombre = document.getElementById('promo-nombre').value.trim();
  const apellido = document.getElementById('promo-apellido').value.trim();
  const tipo = document.getElementById('promo-tipo').value;
  const docNum = document.getElementById('promo-doc').value.replace(/\D/g, '');
  const prefijo = document.getElementById('promo-prefijo').value;
  const tel = document.getElementById('promo-tel').value.replace(/\D/g, '');
  const pct = Number(document.getElementById('promo-pct').value) || 30;
  const pass = document.getElementById('promo-pass').value;

  if (!nombre || !apellido || !docNum || tel.length !== 7) {
    mostrarAvisoAdmin('Completa nombre, documento y teléfono (7 dígitos)');
    return;
  }

  const list = getPromotores();
  const codigo = codigoPromotor();
  list.push({
    id: 'promo-' + csUid(),
    nombre, apellido,
    documento: tipo + docNum,
    telefono: prefijo + tel,
    porcentaje: pct,
    password: pass,
    codigo,
    saldo: 0,
    referidos: [],
    datosPago: null,
    comisionRecurrente: true,
    comisionUsuario: {},
    historial: [],
    createdAt: new Date().toISOString()
  });
  savePromotores(list);
  document.getElementById('modal-promo')?.remove();
  renderPromotores();
  mostrarAvisoAdmin('Promotor creado. Código: ' + codigo + ' | Usuario: ' + tipo + docNum + ' o teléfono | Clave: ' + pass);
};

window.verPromotor = function(id) {
  const p = getPromotores().find(x => x.id === id);
  if (!p) return;
  const users = getUsers();
  const memberships = getMemberships();
  const sanes = getSanes();
  const referidos = (p.referidos || []).map(uid => users.find(u => u.id === uid)).filter(Boolean);
  const jugando = referidos.filter(u => memberships.some(m => m.userId === u.id));
  const dp = p.datosPago || {};
  const retiros = getRetiros().filter(r => r.promotorId === p.id).slice().reverse();

  const html = `
    <div id="modal-promo-det" class="modal-overlay active">
      <div class="modal-backdrop" onclick="document.getElementById('modal-promo-det').remove()"></div>
      <div class="modal-container" style="max-height:92vh;overflow:auto;">
        <div class="modal-content" style="max-width:440px;max-height:92vh;overflow:auto;">
          <button class="modal-close" onclick="document.getElementById('modal-promo-det').remove()">×</button>
          <div style="padding:1.25rem;">
            <h2 style="font-size:1.15rem;font-weight:700;margin-bottom:1rem;">${p.nombre || ''} ${p.apellido || ''}</h2>

            <div class="detail-section-title">Datos del promotor</div>
            <div class="detail-list">
              <div class="detail-item"><span class="detail-k">Documento</span><span class="detail-v">${p.documento || '—'}</span></div>
              <div class="detail-item"><span class="detail-k">Teléfono</span><span class="detail-v">${p.telefono || '—'}</span></div>
              <div class="detail-item"><span class="detail-k">Código</span><span class="detail-v">${p.codigo}</span></div>
              <div class="detail-item"><span class="detail-k">Comisión</span><span class="detail-v">${p.porcentaje}%</span></div>
              <div class="detail-item"><span class="detail-k">Saldo</span><span class="detail-v">${formatMoney(p.saldo || 0)}</span></div>
              <div class="detail-item"><span class="detail-k">Registrados</span><span class="detail-v">${referidos.length}</span></div>
              <div class="detail-item"><span class="detail-k">Jugando</span><span class="detail-v">${jugando.length}</span></div>
            </div>

            <div class="detail-section-title">Datos de pago</div>
            <div class="detail-list">
              <div class="detail-item"><span class="detail-k">Banco</span><span class="detail-v">${dp.banco || '—'}</span></div>
              <div class="detail-item"><span class="detail-k">Teléfono</span><span class="detail-v">${dp.telefono || '—'}</span></div>
              <div class="detail-item"><span class="detail-k">Cédula</span><span class="detail-v">${dp.cedula || '—'}</span></div>
              <div class="detail-item"><span class="detail-k">Cuenta</span><span class="detail-v">${dp.cuenta || '—'}</span></div>
            </div>

            <div class="detail-section-title">Comisión recurrente</div>
            <label class="check-row" style="display:flex;align-items:center;gap:0.65rem;margin-bottom:0.35rem;cursor:pointer;">
              <input type="checkbox" id="check-comision-recurrente" ${p.comisionRecurrente !== false ? 'checked' : ''}
                onchange="toggleComisionRecurrentePromo('${p.id}', this.checked)"
                style="width:1.15rem;height:1.15rem;accent-color:#0ea5e9;flex-shrink:0;" />
              <span style="font-size:0.9rem;color:#e2e8f0;">Cobrar en cada San del mismo referido</span>
            </label>
            <p style="font-size:0.75rem;color:#64748b;margin:0 0 0.85rem;">
              Si no está marcado, solo gana la primera vez que cada invitado completa un San.
            </p>

            <div class="detail-section-title">Referidos</div>
            ${referidos.length === 0 ? '<p style="color:#64748b;font-size:0.85rem;">Sin referidos</p>' :
              referidos.map(u => {
                const m = memberships.find(x => x.userId === u.id);
                const s = m ? sanes.find(x => x.id === m.sanId) : null;
                return `<div class="detail-item"><span class="detail-k">${u.nombre || ''} ${u.apellido || ''}</span><span class="detail-v">${u.cedula || ''} · ${s ? s.nombre : '—'}</span></div>`;
              }).join('')
            }

            <div class="detail-section-title">Jugadores activos</div>
            ${jugando.length === 0 ? '<p style="color:#64748b;font-size:0.85rem;">Ninguno jugando</p>' : 
              jugando.map(u => {
                const m = memberships.find(x => x.userId === u.id);
                const s = m ? sanes.find(x => x.id === m.sanId) : null;
                return `<div class="detail-item"><span class="detail-k">${u.nombre} ${u.apellido || ''}</span><span class="detail-v">${s ? s.nombre : 'San'} · T${m && m.turno ? m.turno : '—'}</span></div>`;
              }).join('')
            }

            <div class="detail-section-title">Retiros</div>
            ${retiros.length === 0 ? '<p style="color:#64748b;font-size:0.85rem;">Sin retiros</p>' :
              retiros.slice(0, 8).map(r => `<div class="detail-item"><span class="detail-k">${formatMoney(r.monto)}</span><span class="detail-v">${r.estado}</span></div>`).join('')
            }

            <div style="display:flex;flex-direction:column;gap:0.5rem;margin-top:1rem;">
              <button class="btn-admin" onclick="claveTemporalPromotor('${p.id}')">Asignar clave temporal</button>
              <button class="btn-sm" onclick="navigator.clipboard.writeText(location.origin + '/index.html?ref=${p.codigo}');mostrarAvisoAdmin('Enlace copiado')">Copiar link</button>
              <button class="btn-sm btn-no" onclick="eliminarPromotor('${p.id}');document.getElementById('modal-promo-det')?.remove()">Eliminar</button>
            </div>
          </div>
        </div>
      </div>
    </div>`;
  document.body.insertAdjacentHTML('beforeend', html);
};


window.eliminarPromotor = function(id) {
  if (!confirm('¿Eliminar este promotor?')) return;
  savePromotores(getPromotores().filter(p => p.id !== id));
  renderPromotores();
};

window.marcarRetiroPagado = function(id) {
  const retiros = getRetiros();
  const r = retiros.find(x => x.id === id);
  if (!r) return;
  const p = getPromotores().find(x => x.id === r.promotorId) || {};
  const dp = r.datosPago || p.datosPago || {};

  const html = `
    <div id="modal-pago-retiro" class="modal-overlay active">
      <div class="modal-backdrop" onclick="document.getElementById('modal-pago-retiro').remove()"></div>
      <div class="modal-container">
        <div class="modal-content" style="max-width:420px;max-height:92vh;overflow:auto;">
          <button class="modal-close" onclick="document.getElementById('modal-pago-retiro').remove()">×</button>
          <div style="padding:1.25rem;">
            <h2 style="font-size:1.1rem;font-weight:700;margin-bottom:0.35rem;">Pago a promotor</h2>
            <p style="color:#94a3b8;font-size:0.85rem;margin-bottom:1rem;">
              ${p.nombre || ''} ${p.apellido || ''} · ${formatMoney(r.monto)}<br>
              Destino: ${dp.banco || '—'} · ${dp.telefono || '—'} · ${dp.cedula || p.documento || '—'}
            </p>
            <div class="form-group"><label>Monto pagado (Bs)</label>
              <input type="text" id="retiro-pago-monto" inputmode="decimal" value="${Number(r.monto).toLocaleString('es-VE',{minimumFractionDigits:2,maximumFractionDigits:2})}" />
            </div>
            <div class="form-group"><label>Referencia</label><input type="text" id="retiro-pago-ref" /></div>
            <div class="form-group"><label>Banco desde el que pagaste</label><input type="text" id="retiro-pago-banco" placeholder="0105 - Mercantil" /></div>
            <div class="form-group"><label>Cédula asociada al pago</label><input type="text" id="retiro-pago-ced" /></div>
            <div class="form-group"><label>Teléfono asociado al pago</label><input type="text" id="retiro-pago-tel" /></div>
            <button class="btn-admin" style="width:100%;margin-top:0.5rem;" onclick="confirmarPagoRetiro('${r.id}')">Generar factura y marcar pagado</button>
          </div>
        </div>
      </div>
    </div>`;
  document.body.insertAdjacentHTML('beforeend', html);
  const montoIn = document.getElementById('retiro-pago-monto');
  if (montoIn) {
    montoIn.addEventListener('input', (e) => {
      let numbers = String(e.target.value).replace(/\D/g, '');
      if (!numbers) { e.target.value = ''; return; }
      e.target.value = (parseInt(numbers, 10) / 100).toLocaleString('es-VE', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
    });
  }
};

window.confirmarPagoRetiro = function(retiroId) {
  const retiros = getRetiros();
  const i = retiros.findIndex(r => r.id === retiroId);
  if (i === -1) return;
  const r = retiros[i];
  const p = getPromotores().find(x => x.id === r.promotorId) || {};

  const montoStr = document.getElementById('retiro-pago-monto')?.value || '';
  const monto = parseFloat(String(montoStr).replace(/\./g, '').replace(',', '.')) || Number(r.monto);
  const referencia = (document.getElementById('retiro-pago-ref')?.value || '').trim();
  const bancoOrigen = (document.getElementById('retiro-pago-banco')?.value || '').trim();
  const cedulaPago = (document.getElementById('retiro-pago-ced')?.value || '').trim();
  const telefonoPago = (document.getElementById('retiro-pago-tel')?.value || '').trim();

  if (!referencia || !bancoOrigen) {
    mostrarAvisoAdmin('Completa referencia y banco de origen');
    return;
  }

  const factura = {
    id: 'FAC-P-' + csUid(),
    tipo: 'retiro_promotor',
    fecha: new Date().toISOString(),
    beneficiario: ((p.nombre || '') + ' ' + (p.apellido || '')).trim(),
    cedulaBenef: p.documento || (r.datosPago && r.datosPago.cedula) || '—',
    san: 'Retiro de comisión',
    turno: '—',
    monto: monto.toLocaleString('es-VE', { minimumFractionDigits: 2, maximumFractionDigits: 2 }),
    referencia,
    bancoOrigen,
    cedulaPago,
    telefonoPago,
    promotorId: p.id,
    retiroId: r.id
  };

  retiros[i].estado = 'pagado';
  retiros[i].pagadoAt = new Date().toISOString();
  retiros[i].comprobante = factura;
  saveRetiros(retiros);

  // Notificación al promotor
  const promos = getPromotores();
  const pi = promos.findIndex(x => x.id === r.promotorId);
  if (pi !== -1) {
    promos[pi].notificaciones = promos[pi].notificaciones || [];
    promos[pi].notificaciones.unshift({
      id: 'notif-' + csUid(),
      tipo: 'pago_retiro',
      titulo: 'Pago de retiro recibido',
      mensaje: 'Se acreditó un retiro de ' + formatMoney(monto) + '. Toca para ver la factura.',
      retiroId: r.id,
      factura,
      leida: false,
      at: new Date().toISOString()
    });
    // Keep last 20
    promos[pi].notificaciones = promos[pi].notificaciones.slice(0, 20);
    savePromotores(promos);
  }

  document.getElementById('modal-pago-retiro')?.remove();
  renderRetiros();
  mostrarAvisoAdmin('Retiro pagado y factura generada');
  if (typeof mostrarFacturaHTML === 'function') mostrarFacturaHTML(factura);
};


window.renderParticipantesAdmin = function(filtro) {
  const users = getUsers();
  const memberships = getMemberships();
  const sanes = getSanes();
  const wrap = document.getElementById('lista-participantes');
  const tbody = document.getElementById('tabla-participantes');
  const target = wrap || tbody;
  if (!target) return;

  const q = (filtro || document.getElementById('buscar-participante')?.value || '').trim().toLowerCase();
  const filtrados = users.filter(u => {
    if (u.eliminado) return false;
    if (!q) return true;
    const blob = `${u.nombre||''} ${u.apellido||''} ${u.cedula||''} ${u.telefono||''}`.toLowerCase();
    return blob.includes(q) || (u.cedula||'').replace(/\D/g,'').includes(q.replace(/\D/g,''));
  });

  if (!filtrados.length) {
    target.innerHTML = `<div class="empty-table" style="padding:1.25rem;text-align:center;color:#64748b;">No hay participantes</div>`;
    return;
  }

  target.innerHTML = filtrados.map(u => {
    const mem = memberships.find(m => m.userId === u.id);
    const san = mem ? sanes.find(s => s.id === mem.sanId) : null;
    const badge = u.bloqueado ? ' · bloqueado' : '';
    return `
      <div class="participant-row" onclick="verParticipanteCompleto('${u.id}')">
        <div>
          <div class="participant-row-name">${u.nombre || ''} ${u.apellido || ''}</div>
          <div class="participant-row-meta">${u.cedula || '—'}${san ? ' · ' + san.nombre : ''}${badge}</div>
        </div>
        <div class="participant-row-arrow">›</div>
      </div>
    `;
  }).join('');
};

window.filtrarParticipantes = function() {
  renderParticipantesAdmin();
};

window.verParticipanteCompleto = function(userId) {
  const u = getUsers().find(x => x.id === userId);
  if (!u) return;
  const mem = getMemberships().find(m => m.userId === userId);
  const san = mem ? getSanes().find(s => s.id === mem.sanId) : null;
  const dir = u.direccion || {};
  const banco = u.datosBancarios || {};
  const comisionTxt = mem
    ? (mem.comisionTipo === 'fraccionada' ? 'Fraccionada' : (mem.comisionTipo === 'unica' || mem.comisionTipo === 'de_una_vez') ? 'De una vez' : (mem.comisionTipo || '—'))
    : '—';

  // Solo mostrar "ya cobró" si el San está activo y estamos en la semana de su turno
  let puedeMarcarCobro = false;
  if (mem && san && san.estado === 'activo' && san.fechaInicio && mem.turno && !mem.cobroRecibido) {
    try {
      const [y,m,d] = san.fechaInicio.split('-').map(Number);
      const inicio = new Date(y, m-1, d, 12, 0, 0);
      const fechaTurno = new Date(inicio);
      fechaTurno.setDate(inicio.getDate() + (mem.turno - 1) * 7);
      const hoy = new Date();
      hoy.setHours(12,0,0,0);
      const dias = Math.round((fechaTurno - hoy) / 86400000);
      // Desde el día de cobro y unos días después
      puedeMarcarCobro = dias <= 0 && dias >= -7;
    } catch (e) {}
  }

  const permisos = u.permisosEdicion || {};

  const html = `
    <div id="modal-user-full" class="modal-overlay active">
      <div class="modal-backdrop" onclick="document.getElementById('modal-user-full').remove()"></div>
      <div class="modal-container" style="max-height:92vh;overflow:auto;">
        <div class="modal-content" style="max-width:440px;max-height:92vh;overflow:auto;">
          <button class="modal-close" onclick="document.getElementById('modal-user-full').remove()">×</button>
          <div style="padding:1.25rem 1.25rem 1.5rem;">
            <h2 style="font-size:1.15rem;font-weight:700;margin-bottom:1rem;padding-right:1.5rem;">${u.nombre || ''} ${u.apellido || ''}</h2>

            <div class="detail-section-title">Datos personales</div>
            <div class="detail-list">
              <div class="detail-item"><span class="detail-k">Documento</span><span class="detail-v">${u.cedula || '—'}</span></div>
              <div class="detail-item"><span class="detail-k">Teléfono</span><span class="detail-v">${u.telefono || '—'}</span></div>
              <div class="detail-item"><span class="detail-k">Correo</span><span class="detail-v">${u.email || '—'}</span></div>
            </div>

            <div class="detail-section-title">San actual</div>
            <div class="detail-list">
              <div class="detail-item"><span class="detail-k">San</span><span class="detail-v">${san ? san.nombre : 'Sin San'}</span></div>
              <div class="detail-item"><span class="detail-k">Turno</span><span class="detail-v">${mem && mem.turno ? mem.turno : '—'}</span></div>
              <div class="detail-item"><span class="detail-k">Cuotas pagadas</span><span class="detail-v">${mem ? (mem.cuotasPagadas || 0) : 0}</span></div>
              <div class="detail-item"><span class="detail-k">Comisión</span><span class="detail-v">${comisionTxt}</span></div>
              <div class="detail-item"><span class="detail-k">Cobró turno</span><span class="detail-v">${mem && mem.cobroRecibido ? 'Sí' : 'No'}</span></div>
            </div>

            <div class="detail-section-title">Dirección / País</div>
            <div class="detail-list">
              <div class="detail-item"><span class="detail-k">País</span><span class="detail-v">${u.pais || 'Venezuela'}</span></div>
              <div class="detail-item"><span class="detail-k">Estado</span><span class="detail-v">${dir.estado || '—'}</span></div>
              <div class="detail-item"><span class="detail-k">Municipio</span><span class="detail-v">${dir.municipio || '—'}</span></div>
              <div class="detail-item"><span class="detail-k">Detalle</span><span class="detail-v">${dir.detalle || dir.direccion || '—'}</span></div>
            </div>

            <div class="detail-section-title">Datos de pago del participante</div>
            <div class="detail-list">
              <div class="detail-item"><span class="detail-k">Banco</span><span class="detail-v">${banco.banco || '—'}</span></div>
              <div class="detail-item"><span class="detail-k">Teléfono</span><span class="detail-v">${banco.telefono || '—'}</span></div>
              <div class="detail-item"><span class="detail-k">Documento</span><span class="detail-v">${banco.documento || u.cedula || '—'}</span></div>
              <div class="detail-item"><span class="detail-k">Cuenta / ref.</span><span class="detail-v">${banco.cuenta || '—'}</span></div>
            </div>

            <div class="detail-section-title">Permisos de edición</div>
            <div style="display:flex;flex-wrap:wrap;gap:0.4rem;margin-bottom:0.75rem;">
              <button class="btn-sm" onclick="togglePermisoUser('${u.id}','email')">Correo ${permisos.email ? '✓' : ''}</button>
              <button class="btn-sm" onclick="togglePermisoUser('${u.id}','telefono')">Teléfono ${permisos.telefono ? '✓' : ''}</button>
              <button class="btn-sm" onclick="togglePermisoUser('${u.id}','direccion')">Dirección ${permisos.direccion ? '✓' : ''}</button>
              <button class="btn-sm" onclick="togglePermisoUser('${u.id}','banco')">Datos pago ${permisos.banco ? '✓' : ''}</button>
            </div>

            ${puedeMarcarCobro ? `
              <button class="btn-admin" style="margin-top:0.5rem;width:100%;" onclick="iniciarPagoTurno('${mem.id}')">Registrar pago del turno</button>
            ` : ''}
            ${(() => {
              if (!mem || !mem.cobroRecibido || !mem.comprobanteTurno) return '';
              // Ocultar si el San ya terminó (todos cobraron)
              const todos = getMemberships().filter(m => m.sanId === mem.sanId);
              const sanTerminado = todos.length > 0 && todos.every(m => m.cobroRecibido);
              if (sanTerminado) return '';
              return `<button class="btn-admin" style="margin-top:0.5rem;width:100%;background:#1e293b;" onclick="verFacturaTurno('${mem.id}')">Ver factura digital</button>`;
            })()}

            <button class="btn-sm btn-no" style="width:100%;margin-top:1rem;padding:0.7rem;" onclick="eliminarUsuarioAdmin('${u.id}')">Eliminar usuario</button>
          </div>
        </div>
      </div>
    </div>`;
  document.body.insertAdjacentHTML('beforeend', html);
};

window.marcarCobroRecibido = function(membershipId) {
  const memberships = getMemberships();
  const i = memberships.findIndex(m => m.id === membershipId);
  if (i === -1) return;
  memberships[i].cobroRecibido = true;
  memberships[i].cobroFecha = new Date().toISOString();
  saveMemberships(memberships);
  document.getElementById('modal-user-full')?.remove();
  renderParticipantesAdmin();
  mostrarAvisoAdmin('Marcado: el participante ya cobró su turno');
};


window.togglePermisoUser = function(userId, campo) {
  const users = getUsers();
  const i = users.findIndex(u => u.id === userId);
  if (i === -1) return;
  users[i].permisosEdicion = users[i].permisosEdicion || {};
  users[i].permisosEdicion[campo] = !users[i].permisosEdicion[campo];
  localStorage.setItem('ciclosan_users', JSON.stringify(users));
  document.getElementById('modal-user-full')?.remove();
  verParticipanteCompleto(userId);
  mostrarAvisoAdmin(users[i].permisosEdicion[campo]
    ? 'Permiso de edición activado: ' + campo
    : 'Permiso de edición desactivado: ' + campo);
};

window.iniciarPagoTurno = function(membershipId) {
  const mem = getMemberships().find(m => m.id === membershipId);
  if (!mem) return;
  const user = getUsers().find(u => u.id === mem.userId) || {};
  const san = getSanes().find(s => s.id === mem.sanId) || {};
  const banco = user.datosBancarios || {};
  document.getElementById('modal-user-full')?.remove();
  const html = `
    <div id="modal-pago-turno" class="modal-overlay active">
      <div class="modal-backdrop" onclick="document.getElementById('modal-pago-turno').remove()"></div>
      <div class="modal-container">
        <div class="modal-content" style="max-width:420px;max-height:92vh;overflow:auto;">
          <button class="modal-close" onclick="document.getElementById('modal-pago-turno').remove()">×</button>
          <div style="padding:1.25rem;">
            <h2 style="font-size:1.1rem;font-weight:700;margin-bottom:0.35rem;">Pago del turno</h2>
            <p style="color:#94a3b8;font-size:0.85rem;margin-bottom:1rem;">
              ${user.nombre || ''} ${user.apellido || ''} · Turno ${mem.turno}<br>
              Destino: ${banco.banco || '—'} · ${banco.telefono || '—'} · ${user.cedula || '—'}
            </p>
            <div class="form-group"><label>Monto pagado (Bs)</label><input id="pt-monto" placeholder="0,00" inputmode="decimal" /></div>
            <div class="form-group"><label>Referencia</label><input id="pt-ref" /></div>
            <div class="form-group"><label>Banco desde el que pagaste</label><input id="pt-banco" placeholder="0105 - Mercantil" /></div>
            <div class="form-group"><label>Cédula asociada al pago</label><input id="pt-cedula" /></div>
            <div class="form-group"><label>Teléfono asociado al pago</label><input id="pt-tel" /></div>
            <button class="btn-admin" onclick="generarFacturaTurno('${membershipId}')">Generar factura digital</button>
          </div>
        </div>
      </div>
    </div>`;
  document.body.insertAdjacentHTML('beforeend', html);

  // Formato bolívares desde el primer dígito
  const montoInput = document.getElementById('pt-monto');
  if (montoInput) {
    montoInput.addEventListener('input', (e) => {
      e.target.value = formatBolivares(e.target.value);
    });
  }
};

window.generarFacturaTurno = function(membershipId) {
  const montoRaw = document.getElementById('pt-monto').value.trim();
  const montoNum = parseBolivares(montoRaw);
  const monto = formatBolivares(String(Math.round(montoNum * 100)));
  const ref = document.getElementById('pt-ref').value.trim();
  const banco = document.getElementById('pt-banco').value.trim();
  const cedula = document.getElementById('pt-cedula').value.trim();
  const tel = document.getElementById('pt-tel').value.trim();
  if (!montoRaw || !montoNum || !ref || !banco || !cedula || !tel) {
    mostrarAvisoAdmin('Completa todos los campos de la factura');
    return;
  }
  const memberships = getMemberships();
  const i = memberships.findIndex(m => m.id === membershipId);
  if (i === -1) return;
  const mem = memberships[i];
  const user = getUsers().find(u => u.id === mem.userId) || {};
  const san = getSanes().find(s => s.id === mem.sanId) || {};
  const factura = {
    id: 'FAC-' + csUid(),
    membershipId,
    userId: mem.userId,
    beneficiario: ((user.nombre || '') + ' ' + (user.apellido || '')).trim(),
    cedulaBenef: user.cedula || '',
    san: san.nombre || '',
    turno: mem.turno,
    monto, referencia: ref, bancoOrigen: banco, cedulaPago: cedula, telefonoPago: tel,
    fecha: new Date().toISOString()
  };
  memberships[i].cobroRecibido = true;
  memberships[i].cobroFecha = factura.fecha;
  memberships[i].comprobanteTurno = factura;
  saveMemberships(memberships);
  document.getElementById('modal-pago-turno')?.remove();
  renderTurnosPorPagar();
  renderParticipantesAdmin();
  mostrarFacturaHTML(factura);
};

window.mostrarFacturaHTML = function(f) {
  const fecha = new Date(f.fecha).toLocaleString('es-VE', { timeZone: 'America/Caracas' });
  const W = 720, H = 1000;
  const canvas = document.createElement('canvas');
  canvas.width = W; canvas.height = H;
  const ctx = canvas.getContext('2d');

  function finish(dataUrl) {
    window._facturaDataUrl = dataUrl;
    window._facturaNombre = (f.id || 'comprobante') + '.png';
    const html = `
      <div id="modal-factura" class="modal-overlay active">
        <div class="modal-backdrop" onclick="document.getElementById('modal-factura').remove()"></div>
        <div class="modal-container">
          <div class="modal-content" style="max-width:400px;max-height:92vh;overflow:auto;">
            <button class="modal-close" onclick="document.getElementById('modal-factura').remove()">×</button>
            <div style="padding:1rem;text-align:center;">
              <div style="font-weight:700;margin-bottom:0.75rem;">Comprobante digital</div>
              <img id="factura-img" src="${dataUrl}" alt="Comprobante" style="width:100%;border-radius:0.75rem;border:1px solid #1e293b;" />
            </div>
            <div style="padding:0 1.25rem 1.5rem;display:flex;flex-direction:column;gap:0.5rem;">
              <button class="btn-admin" onclick="descargarFacturaImg()">Descargar imagen</button>
              <button class="btn-admin" style="background:#1e293b;" onclick="compartirFacturaImg()">Compartir</button>
            </div>
          </div>
        </div>
      </div>`;
    document.body.insertAdjacentHTML('beforeend', html);
  }

  function drawAll(logoImg) {
    ctx.fillStyle = '#0f172a';
    ctx.fillRect(0, 0, W, H);
    ctx.strokeStyle = '#0ea5e9';
    ctx.lineWidth = 4;
    ctx.strokeRect(24, 24, W - 48, H - 48);

    ctx.fillStyle = '#0284c7';
    ctx.fillRect(24, 24, W - 48, 120);

    if (logoImg) {
      try {
        ctx.save();
        const x = 48, y = 48, s = 72;
        ctx.beginPath();
        if (ctx.roundRect) ctx.roundRect(x, y, s, s, 14);
        else ctx.rect(x, y, s, s);
        ctx.clip();
        ctx.drawImage(logoImg, x, y, s, s);
        ctx.restore();
      } catch (e) {}
    }

    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 34px Inter, Arial, sans-serif';
    ctx.textAlign = 'left';
    ctx.fillText('CicloSan', logoImg ? 140 : 56, 88);
    ctx.font = '16px Inter, Arial, sans-serif';
    ctx.fillStyle = '#e0f2fe';
    ctx.fillText('Comprobante de pago de turno', logoImg ? 140 : 56, 118);

    const rows = [
      ['Nº Factura', f.id || '—'],
      ['Fecha', fecha],
      ['Beneficiario', f.beneficiario || '—'],
      ['Cédula', f.cedulaBenef || '—'],
      ['San', f.san || '—'],
      ['Turno', String(f.turno || '—')],
      ['Monto pagado', 'Bs ' + (f.monto || '—')],
      ['Referencia', f.referencia || '—'],
      ['Banco origen', f.bancoOrigen || '—'],
      ['Cédula del pago', f.cedulaPago || '—'],
      ['Teléfono del pago', f.telefonoPago || '—']
    ];
    let y = 200;
    rows.forEach((row, i) => {
      if (i % 2 === 0) {
        ctx.fillStyle = '#1e293b';
        ctx.fillRect(48, y - 28, W - 96, 52);
      }
      ctx.fillStyle = '#94a3b8';
      ctx.font = '16px Inter, Arial, sans-serif';
      ctx.textAlign = 'left';
      ctx.fillText(row[0], 64, y);
      ctx.fillStyle = row[0] === 'Monto pagado' ? '#38bdf8' : '#f1f5f9';
      ctx.font = row[0] === 'Monto pagado' ? 'bold 20px Inter, Arial, sans-serif' : 'bold 16px Inter, Arial, sans-serif';
      ctx.textAlign = 'right';
      ctx.fillText(String(row[1]), W - 64, y);
      y += 52;
    });

    ctx.fillStyle = '#334155';
    ctx.fillRect(48, H - 130, W - 96, 2);
    ctx.fillStyle = '#64748b';
    ctx.font = '14px Inter, Arial, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('Documento oficial de CicloSan', W / 2, H - 90);
    ctx.fillText('Conserva este documento como respaldo del pago', W / 2, H - 66);

    finish(canvas.toDataURL('image/png'));
  }

  const img = new Image();
  img.crossOrigin = 'anonymous';
  img.onload = () => drawAll(img);
  img.onerror = () => drawAll(null);
  img.src = '/icons/icon-192.png';
};


window.descargarFacturaImg = function() {
  if (!window._facturaDataUrl) return;
  const a = document.createElement('a');
  a.href = window._facturaDataUrl;
  a.download = window._facturaNombre || 'comprobante-ciclosan.png';
  document.body.appendChild(a);
  a.click();
  a.remove();
};

window.compartirFacturaImg = async function() {
  if (!window._facturaDataUrl) return;
  try {
    const res = await fetch(window._facturaDataUrl);
    const blob = await res.blob();
    const file = new File([blob], window._facturaNombre || 'comprobante-ciclosan.png', { type: 'image/png' });
    if (navigator.share && navigator.canShare && navigator.canShare({ files: [file] })) {
      await navigator.share({
        files: [file],
        title: 'Comprobante CicloSan',
        text: 'Comprobante de pago de turno'
      });
      return;
    }
  } catch (e) {}
  // Fallback: descargar
  descargarFacturaImg();
  mostrarAvisoAdmin('Imagen descargada. Puedes compartirla desde tu galería.');
};


window.verFacturaTurno = function(membershipId) {
  const mem = getMemberships().find(m => m.id === membershipId);
  if (mem && mem.comprobanteTurno) mostrarFacturaHTML(mem.comprobanteTurno);
};

window.compartirFactura = async function() {
  const el = document.getElementById('factura-contenido');
  const texto = el ? el.innerText : 'Comprobante CicloSan';
  if (navigator.share) {
    try { await navigator.share({ title: 'Comprobante CicloSan', text: texto }); return; } catch (e) {}
  }
  try {
    await navigator.clipboard.writeText(texto);
    mostrarAvisoAdmin('Comprobante copiado. Puedes pegarlo en WhatsApp.');
  } catch (e) {
    mostrarAvisoAdmin('Copia el texto del comprobante manualmente.');
  }
};

window.eliminarUsuarioAdmin = function(userId) {
  document.getElementById('modal-user-full')?.remove();
  const html = `
    <div id="modal-eliminar-user" class="modal-overlay active">
      <div class="modal-backdrop" onclick="document.getElementById('modal-eliminar-user').remove()"></div>
      <div class="modal-container">
        <div class="modal-content" style="max-width:400px;">
          <button class="modal-close" onclick="document.getElementById('modal-eliminar-user').remove()">×</button>
          <div style="padding:1.25rem;">
            <h2 style="font-size:1.1rem;font-weight:700;margin-bottom:0.5rem;">Eliminar usuario</h2>
            <p style="color:#94a3b8;font-size:0.85rem;margin-bottom:1rem;">Indica el motivo. No podrá registrarse de nuevo con el mismo documento.</p>
            <div class="form-group"><label>Motivo</label><textarea id="motivo-eliminar" rows="3" style="width:100%;background:#020617;border:1px solid #334155;border-radius:0.75rem;color:#f1f5f9;padding:0.75rem;"></textarea></div>
            <button class="btn-admin" style="background:#ef4444;" onclick="confirmarEliminarUsuario('${userId}')">Eliminar definitivamente</button>
          </div>
        </div>
      </div>
    </div>`;
  document.body.insertAdjacentHTML('beforeend', html);
};

window.confirmarEliminarUsuario = function(userId) {
  const motivo = document.getElementById('motivo-eliminar').value.trim();
  if (!motivo) { mostrarAvisoAdmin('Debes indicar el motivo'); return; }
  const users = getUsers();
  const i = users.findIndex(u => u.id === userId);
  if (i === -1) return;
  users[i].eliminado = true;
  users[i].bloqueado = true;
  users[i].motivoEliminacion = motivo;
  users[i].eliminadoAt = new Date().toISOString();
  localStorage.setItem('ciclosan_users', JSON.stringify(users));
  saveMemberships(getMemberships().filter(m => m.userId !== userId));
  const ban = JSON.parse(localStorage.getItem('ciclosan_banlist') || '[]');
  const ced = (users[i].cedula || '').toUpperCase();
  if (ced && !ban.includes(ced)) {
    ban.push(ced);
    localStorage.setItem('ciclosan_banlist', JSON.stringify(ban));
  }
  document.getElementById('modal-eliminar-user')?.remove();
  renderParticipantesAdmin();
  mostrarAvisoAdmin('Usuario eliminado. No podrá registrarse de nuevo.');
};

(function limpiarReportesViejos() {
  try {
    const pagos = getPagos();
    const limite = Date.now() - 60 * 86400000;
    const vivos = pagos.filter(p => {
      const ts = new Date(p.createdAt || p.fecha || 0).getTime();
      return isFinite(ts) && ts >= limite;
    });
    if (vivos.length !== pagos.length) savePagos(vivos);
  } catch (e) {}
})();



window.renderTurnosPorPagar = function() {
  const box = document.getElementById('avisos-turnos');
  if (!box) return;
  const avisos = [];
  const sanes = getSanes().filter(s => s.estado === 'activo' && s.fechaInicio);
  const memberships = getMemberships();
  const users = getUsers();
  const hoy = new Date();
  hoy.setHours(12,0,0,0);

  sanes.forEach(san => {
    const parts = String(san.fechaInicio).split('-').map(Number);
    if (parts.length < 3) return;
    const inicio = new Date(parts[0], parts[1]-1, parts[2], 12, 0, 0);
    memberships.filter(m => m.sanId === san.id && !m.cobroRecibido && m.turno).forEach(mem => {
      const fechaTurno = new Date(inicio);
      fechaTurno.setDate(inicio.getDate() + (mem.turno - 1) * 7);
      const dias = Math.round((fechaTurno - hoy) / 86400000);
      // Notificar desde el día del cobro y 3 días después
      if (dias <= 0 && dias >= -3) {
        const u = users.find(x => x.id === mem.userId);
        if (u && !u.eliminado) {
          avisos.push({ mem, san, u, fechaTurno, dias });
        }
      }
    });
  });

  if (avisos.length === 0) {
    box.innerHTML = '';
    box.style.display = 'none';
    return;
  }
  box.style.display = 'block';
  box.innerHTML = `
    <div class="aviso-turnos-card">
      <div class="aviso-turnos-title">Turnos por pagar (${avisos.length})</div>
      ${avisos.map(a => {
        const cuando = a.dias === 0 ? 'Hoy' : (a.dias < 0 ? `Hace ${Math.abs(a.dias)} día(s)` : '');
        return `
          <div class="aviso-turno-item" onclick="verParticipanteCompleto('${a.u.id}')">
            <div>
              <div class="aviso-turno-name">${a.u.nombre || ''} ${a.u.apellido || ''}</div>
              <div class="aviso-turno-meta">${a.san.nombre} · Turno ${a.mem.turno} · ${cuando}</div>
            </div>
            <button class="btn-sm btn-ok" onclick="event.stopPropagation();iniciarPagoTurno('${a.mem.id}')">Pagar</button>
          </div>`;
      }).join('')}
    </div>`;
};


window.acreditarPromotorPorUsuario = function(userId, comisionMonto) {
  const users = getUsers();
  const u = users.find(x => x.id === userId);
  if (!u || !u.referredBy) return;
  const promos = getPromotores();
  const i = promos.findIndex(p => (p.codigo || '').toUpperCase() === String(u.referredBy).toUpperCase());
  if (i === -1) return;
  const p = promos[i];
  p.historial = p.historial || [];

  // Si NO es recurrente: solo 1 comisión por cada referido (la primera vez)
  const yaCobroPorEste = p.historial.some(h => h.userId === userId);
  const recurrenteGlobal = p.comisionRecurrente !== false;
  if (yaCobroPorEste && !recurrenteGlobal) {
    return;
  }

  const pct = Number(p.porcentaje) || 0;
  const ganancia = (Number(comisionMonto) || 0) * (pct / 100);
  if (ganancia <= 0) return;
  p.saldo = (Number(p.saldo) || 0) + ganancia;
  p.historial.push({
    userId, monto: ganancia, comisionBase: comisionMonto, at: new Date().toISOString()
  });
  promos[i] = p;
  savePromotores(promos);
};

// Iniciar
renderSanes();
renderPagosAdmin();
renderTurnosPorPagar();

window.toggleComisionRecurrentePromo = function(id, checked) {
  const list = getPromotores();
  const i = list.findIndex(p => p.id === id);
  if (i === -1) return;
  // Si viene del checkbox usamos el valor; si no, invertimos
  if (typeof checked === 'boolean') {
    list[i].comisionRecurrente = checked;
  } else {
    list[i].comisionRecurrente = !(list[i].comisionRecurrente !== false);
  }
  savePromotores(list);
  mostrarAvisoAdmin(list[i].comisionRecurrente
    ? 'Comisión recurrente activada'
    : 'Comisión recurrente desactivada (solo 1ª vez)');
};

window.claveTemporalPromotor = function(id) {
  const temp = 'CS' + Math.random().toString(36).substring(2, 8).toUpperCase();
  const list = getPromotores();
  const i = list.findIndex(p => p.id === id);
  if (i === -1) return;
  list[i].password = temp;
  list[i].mustChangePassword = true;
  savePromotores(list);
  document.getElementById('modal-promo-det')?.remove();
  mostrarAvisoAdmin('Clave temporal: ' + temp + ' — El promotor deberá cambiarla al entrar.');
};
