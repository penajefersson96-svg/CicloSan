// ========================================
// CicloSan Admin - Dashboard completo
// ========================================

if (sessionStorage.getItem('ciclosan_admin') !== 'true') {
  window.location.href = 'index.html';
}

document.getElementById('btn-logout-admin')?.addEventListener('click', () => {
  sessionStorage.removeItem('ciclosan_admin');
  window.location.href = 'index.html';
});

const modalSan = document.getElementById('modal-san');
const modalDelete = document.getElementById('modal-delete');
const modalView = document.getElementById('modal-view');
const formSan = document.getElementById('form-san');
const inputMonto = document.getElementById('san-monto');
const previewFraccionada = document.getElementById('preview-fraccionada');
const previewUnica = document.getElementById('preview-unica');
const tbody = document.getElementById('sanes-tbody');

let currentEditId = null;
let currentDeleteId = null;
let currentViewSanId = null;

function formatBolivares(value) {
  let numbers = value.replace(/\D/g, '');
  if (numbers === '') return '';
  let amount = parseInt(numbers, 10) / 100;
  return amount.toLocaleString('es-VE', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
}

function parseBolivares(formatted) {
  if (!formatted) return 0;
  const cleaned = formatted.replace(/\./g, '').replace(',', '.');
  return parseFloat(cleaned) || 0;
}

function formatMoney(amount) {
  return 'Bs ' + Number(amount).toLocaleString('es-VE', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
}

function getSanes() {
  return JSON.parse(localStorage.getItem('ciclosan_sanes') || '[]');
}

function saveSanes(sanes) {
  localStorage.setItem('ciclosan_sanes', JSON.stringify(sanes));
}

function getMemberships() {
  return JSON.parse(localStorage.getItem('ciclosan_memberships') || '[]');
}

function getUsers() {
  return JSON.parse(localStorage.getItem('ciclosan_users') || '[]');
}

function renderSanes() {
  const sanes = getSanes();

  document.getElementById('stat-abiertos').textContent = sanes.filter(s => s.estado === 'abierto').length;
  document.getElementById('stat-activos').textContent = sanes.filter(s => s.estado === 'activo').length;
  document.getElementById('stat-participantes').textContent = sanes.reduce((acc, s) => acc + (s.miembros || 0), 0);

  if (sanes.length === 0) {
    tbody.innerHTML = `<tr><td colspan="6" style="text-align:center; color:#64748b; padding:2rem;">Aún no hay Sanes creados</td></tr>`;
    return;
  }

  tbody.innerHTML = sanes.map(san => `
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
        <button class="actions-btn" onclick="editarSan('${san.id}')">Editar</button>
        <button class="actions-btn" onclick="confirmarEliminar('${san.id}', '${san.nombre}')">Eliminar</button>
      </td>
    </tr>
  `).join('');
}

// Modal Crear / Editar
function openSanModal(edit = false) {
  document.getElementById('modal-san-title').textContent = edit ? 'Editar San' : 'Crear nuevo San';
  document.getElementById('btn-save-san').textContent = edit ? 'Guardar cambios' : 'Crear San';
  modalSan.classList.add('active');
}

function closeSanModal() {
  modalSan.classList.remove('active');
  formSan.reset();
  currentEditId = null;
  previewFraccionada.textContent = 'Bs 0,00';
  previewUnica.textContent = 'Bs 0,00';
}

document.getElementById('btn-create-san')?.addEventListener('click', () => {
  currentEditId = null;
  openSanModal(false);
});

document.getElementById('modal-san-close')?.addEventListener('click', closeSanModal);
document.getElementById('modal-san-backdrop')?.addEventListener('click', closeSanModal);

inputMonto?.addEventListener('input', (e) => {
  e.target.value = formatBolivares(e.target.value);
  const monto = parseBolivares(e.target.value);
  previewFraccionada.textContent = formatMoney(monto * 0.03);
  previewUnica.textContent = formatMoney(monto * 0.026);
});

formSan?.addEventListener('submit', (e) => {
  e.preventDefault();

  const nombre = document.getElementById('san-nombre').value.trim();
  const tipo = document.getElementById('san-tipo').value;
  const monto = parseBolivares(document.getElementById('san-monto').value);

  if (!nombre || monto <= 0) return;

  const sanes = getSanes();

  if (currentEditId) {
    const index = sanes.findIndex(s => s.id === currentEditId);
    if (index !== -1) {
      sanes[index] = {
        ...sanes[index],
        nombre,
        tipo,
        monto,
        maxMiembros: tipo === 'rapido' ? 5 : 10,
        comisionFraccionada: monto * 0.03,
        comisionUnica: monto * 0.026
      };
    }
  } else {
    sanes.unshift({
      id: Date.now().toString(),
      nombre,
      tipo,
      monto,
      maxMiembros: tipo === 'rapido' ? 5 : 10,
      miembros: 0,
      estado: 'abierto',
      comisionFraccionada: monto * 0.03,
      comisionUnica: monto * 0.026,
      createdAt: new Date().toISOString()
    });
  }

  saveSanes(sanes);
  closeSanModal();
  renderSanes();
});

// Ver San + Lista de participantes
window.verSan = function(id) {
  const san = getSanes().find(s => s.id === id);
  if (!san) return;

  currentViewSanId = id;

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

  document.getElementById('view-nombre').textContent = san.nombre;
  document.getElementById('view-tipo').textContent = san.tipo === 'rapido' ? 'Rápido (5 personas)' : 'Lento (10 personas)';
  document.getElementById('view-monto').textContent = formatMoney(san.monto);
  document.getElementById('view-fraccionada').textContent = formatMoney(san.comisionFraccionada);
  document.getElementById('view-unica').textContent = formatMoney(san.comisionUnica);
  document.getElementById('view-miembros').textContent = `${san.miembros || 0} / ${san.maxMiembros}`;
  document.getElementById('view-estado').textContent = san.estado.charAt(0).toUpperCase() + san.estado.slice(1);

  let listaContainer = document.getElementById('lista-participantes');
  if (!listaContainer) {
    const viewContent = document.querySelector('#modal-view .modal-content > div');
    listaContainer = document.createElement('div');
    listaContainer.id = 'lista-participantes';
    listaContainer.style.marginTop = '1.5rem';
    viewContent.appendChild(listaContainer);
  }

  listaContainer.innerHTML = `
    <h3 style="font-size:1rem; font-weight:600; margin-bottom:0.75rem;">Participantes</h3>
    ${participantesHtml}
  `;

  modalView.classList.add('active');
};

document.getElementById('modal-view-close')?.addEventListener('click', () => modalView.classList.remove('active'));
document.getElementById('modal-view-backdrop')?.addEventListener('click', () => modalView.classList.remove('active'));

document.getElementById('btn-edit-from-view')?.addEventListener('click', () => {
  modalView.classList.remove('active');
  editarSan(currentViewSanId);
});

// Detalle de participante
window.verParticipante = function(membershipId) {
  const memberships = getMemberships();
  const mem = memberships.find(m => m.id === membershipId);
  if (!mem) return;

  const user = getUsers().find(u => u.id === mem.userId) || {};
  const san = getSanes().find(s => s.id === mem.sanId) || {};

  const html = `
    <div id="modal-participante" class="modal-overlay active">
      <div class="modal-backdrop" onclick="cerrarModalParticipante()"></div>
      <div class="modal-container">
        <div class="modal-content" style="max-width:420px;">
          <button class="modal-close" onclick="cerrarModalParticipante()">×</button>
          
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

window.cerrarModalParticipante = function() {
  const modal = document.getElementById('modal-participante');
  if (modal) modal.remove();
};

// Editar (bloqueado si ya tiene participantes)
window.editarSan = function(id) {
  const san = getSanes().find(s => s.id === id);
  if (!san) return;

  if ((san.miembros || 0) > 0) {
    alert('No se puede editar un San que ya tiene participantes.');
    return;
  }

  currentEditId = id;
  document.getElementById('san-nombre').value = san.nombre;
  document.getElementById('san-tipo').value = san.tipo;
  document.getElementById('san-monto').value = formatBolivares(String(Math.round(san.monto * 100)));
  previewFraccionada.textContent = formatMoney(san.comisionFraccionada);
  previewUnica.textContent = formatMoney(san.comisionUnica);

  openSanModal(true);
};

// Eliminar
window.confirmarEliminar = function(id, nombre) {
  currentDeleteId = id;
  document.getElementById('delete-san-name').textContent = `¿Eliminar "${nombre}"? Esta acción no se puede deshacer.`;
  modalDelete.classList.add('active');
};

document.getElementById('btn-cancel-delete')?.addEventListener('click', () => {
  modalDelete.classList.remove('active');
  currentDeleteId = null;
});

document.getElementById('modal-delete-backdrop')?.addEventListener('click', () => {
  modalDelete.classList.remove('active');
  currentDeleteId = null;
});

document.getElementById('btn-confirm-delete')?.addEventListener('click', () => {
  if (!currentDeleteId) return;
  let sanes = getSanes().filter(s => s.id !== currentDeleteId);
  saveSanes(sanes);
  modalDelete.classList.remove('active');
  currentDeleteId = null;
  renderSanes();
});

renderSanes();