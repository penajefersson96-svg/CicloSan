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
  return 'Bs ' + Number(amount).toLocaleString('es-VE', {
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
            <button class="actions-btn" onclick="eliminarSan('${san.id}', '${san.nombre}')">Eliminar</button>
          </td>
        </tr>
      `;
    }).join('');
  }

  document.getElementById('sanes-disponibles').innerHTML = crearFilas(disponibles);
  document.getElementById('sanes-llenado').innerHTML     = crearFilas(enLlenado);
  document.getElementById('sanes-activos').innerHTML     = crearFilas(activos);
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
      sanes[index].comisionFraccionada = monto * 0.03;
      sanes[index].comisionUnica = monto * 0.026;
    }
  } else {
    sanes.unshift({
      id: Date.now().toString(),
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

// Iniciar
renderSanes();