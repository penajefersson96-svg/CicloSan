// ========================================
// CicloSan - Dashboard del Usuario
// ========================================

import { getCurrentSession } from './auth.js';

const userNameEl = document.getElementById('user-name');
const userCedulaEl = document.getElementById('user-cedula');
const userAvatarEl = document.getElementById('user-avatar');
const btnLogout = document.getElementById('btn-logout');
const availableSanesContainer = document.getElementById('available-sanes');
const mySanesContainer = document.getElementById('my-sanes');

function formatMoney(amount) {
  return 'Bs ' + Number(amount).toLocaleString('es-VE', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2
  });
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

function saveMemberships(memberships) {
  localStorage.setItem('ciclosan_memberships', JSON.stringify(memberships));
}

function getUsers() {
  return JSON.parse(localStorage.getItem('ciclosan_users') || '[]');
}

// Asignar turno aleatorio disponible
function assignRandomTurn(sanId, maxMiembros) {
  const memberships = getMemberships().filter(m => m.sanId === sanId);
  const usedTurns = memberships.map(m => m.turno).filter(t => t !== undefined && t !== null);
  const available = [];

  for (let i = 1; i <= maxMiembros; i++) {
    if (!usedTurns.includes(i)) {
      available.push(i);
    }
  }

  if (available.length === 0) return null;
  const randomIndex = Math.floor(Math.random() * available.length);
  return available[randomIndex];
}

async function init() {
  const session = await getCurrentSession();
  if (!session || !session.user) {
    window.location.href = '/index.html';
    return;
  }

  const user = session.user;
  userNameEl.textContent = `${user.nombre} ${user.apellido}`;
  userCedulaEl.textContent = user.cedula;
  userAvatarEl.textContent = user.nombre.charAt(0).toUpperCase();

  renderAvailableSanes(user.id);
  renderMySanes(user.id);
}

btnLogout?.addEventListener('click', () => {
  localStorage.removeItem('ciclosan_current_user');
  window.location.href = '/index.html';
});

function renderAvailableSanes(userId) {
  const sanes = getSanes().filter(s => s.estado === 'abierto' && (s.miembros || 0) < s.maxMiembros);
  const myMemberships = getMemberships().filter(m => m.userId === userId);
  const alreadyJoined = myMemberships.map(m => m.sanId);

  if (sanes.length === 0) {
    availableSanesContainer.innerHTML = `
      <div class="empty-state">
        <p>No hay ciclos abiertos en este momento</p>
      </div>
    `;
    return;
  }

  availableSanesContainer.innerHTML = sanes.map(san => {
    const yaEsta = alreadyJoined.includes(san.id);
    const cupos = san.maxMiembros - (san.miembros || 0);

    return `
      <div class="san-card">
        <div class="san-card-header">
          <span class="san-tipo ${san.tipo}">${san.tipo === 'rapido' ? 'Rápido' : 'Lento'}</span>
          <span class="san-estado">${san.miembros || 0}/${san.maxMiembros}</span>
        </div>
        <div class="san-monto">${formatMoney(san.monto).replace('Bs ', '')} <span>Bs</span></div>
        <div class="san-info">Cuota semanal • ${san.maxMiembros} turnos • ${cupos} cupos</div>
        <div class="san-progress">
          <div class="san-progress-bar" style="width:${((san.miembros || 0) / san.maxMiembros) * 100}%"></div>
        </div>
        ${yaEsta 
          ? `<button class="btn-join" disabled>Ya estás unido</button>`
          : `<button class="btn-join" onclick="abrirModalUnirse('${san.id}')">Unirme</button>`
        }
      </div>
    `;
  }).join('');
}

function renderMySanes(userId) {
  const myMemberships = getMemberships().filter(m => m.userId === userId);
  const sanes = getSanes();

  if (myMemberships.length === 0) {
    mySanesContainer.innerHTML = `
      <div class="empty-state">
        <p>Aún no te has unido a ningún ciclo</p>
      </div>
    `;
    return;
  }

  mySanesContainer.innerHTML = myMemberships.map(mem => {
    const san = sanes.find(s => s.id === mem.sanId);
    if (!san) return '';

    return `
      <div class="my-san-card">
        <div class="my-san-header">
          <div>
            <div style="font-weight:700;">${san.nombre}</div>
            <div style="font-size:0.8rem; color:#94a3b8;">${san.tipo === 'rapido' ? 'Rápido' : 'Lento'} • ${formatMoney(san.monto)}</div>
          </div>
          <div class="turno-badge">Turno ${mem.turno || '?'}</div>
        </div>
        <div class="my-san-details">
          <div>
            <div class="detail-label">Comisión</div>
            <div class="detail-value">${mem.comisionTipo === 'fraccionada' ? 'Fraccionada' : 'De una vez'}</div>
          </div>
          <div>
            <div class="detail-label">Monto comisión</div>
            <div class="detail-value">${formatMoney(mem.comisionMonto)}</div>
          </div>
          <div>
            <div class="detail-label">Estado</div>
            <div class="detail-value">${san.estado}</div>
          </div>
          <div>
            <div class="detail-label">Participantes</div>
            <div class="detail-value">${san.miembros || 0}/${san.maxMiembros}</div>
          </div>
        </div>
      </div>
    `;
  }).join('');
}

// ========== Modal Unirse ==========
window.abrirModalUnirse = function(sanId) {
  const san = getSanes().find(s => s.id === sanId);
  if (!san) return;

  const comisionPorCuota = san.comisionFraccionada / san.maxMiembros;

  const html = `
    <div id="modal-unirse" class="modal-overlay active">
      <div class="modal-backdrop" onclick="cerrarModalUnirse()"></div>
      <div class="modal-container">
        <div class="modal-content" style="max-width:440px;">
          <button class="modal-close" onclick="cerrarModalUnirse()">×</button>
          
          <div style="padding:1.5rem;">
            <h2 style="font-size:1.3rem; font-weight:700; margin-bottom:0.3rem;">Unirse a ${san.nombre}</h2>
            <p style="color:#94a3b8; margin-bottom:1.5rem;">Cuota semanal: <strong>${formatMoney(san.monto)}</strong></p>

            <p style="font-size:0.95rem; margin-bottom:1rem; font-weight:500;">¿Cómo prefieres pagar la comisión?</p>

            <div style="display:flex; flex-direction:column; gap:0.75rem; margin-bottom:1.25rem;">
              <!-- Fraccionada -->
              <label style="display:flex; align-items:flex-start; gap:0.85rem; background:#020617; border:2px solid #0ea5e9; border-radius:1rem; padding:1.1rem; cursor:pointer;">
                <input type="radio" name="comision" value="fraccionada" checked style="margin-top:0.2rem; accent-color:#0ea5e9;">
                <div>
                  <div style="font-weight:700; font-size:1.05rem;">Fraccionada</div>
                  <div style="font-size:1.25rem; font-weight:700; color:#38bdf8; margin:0.25rem 0;">
                    ${formatMoney(comisionPorCuota)}
                  </div>
                  <div style="font-size:0.85rem; color:#94a3b8;">Por cada cuota</div>
                </div>
              </label>

              <!-- De una sola vez -->
              <label style="display:flex; align-items:flex-start; gap:0.85rem; background:#020617; border:1px solid #334155; border-radius:1rem; padding:1.1rem; cursor:pointer;">
                <input type="radio" name="comision" value="unica" style="margin-top:0.2rem; accent-color:#10b981;">
                <div>
                  <div style="font-weight:700; font-size:1.05rem;">De una sola vez</div>
                  <div style="font-size:1.25rem; font-weight:700; color:#34d399; margin:0.25rem 0;">
                    ${formatMoney(san.comisionUnica)}
                  </div>
                  <div style="font-size:0.85rem; color:#94a3b8;">Un solo pago hoy y listo</div>
                </div>
              </label>
            </div>

            <!-- Explicación de la comisión -->
            <div style="background:rgba(14,165,233,0.08); border:1px solid rgba(14,165,233,0.2); border-radius:0.9rem; padding:1rem; margin-bottom:1.5rem;">
              <div style="font-weight:600; font-size:0.9rem; margin-bottom:0.4rem; color:#38bdf8;">¿Para qué es la comisión?</div>
              <div style="font-size:0.85rem; color:#94a3b8; line-height:1.45;">
                Es el fondo que garantiza tu turno. Si alguien del grupo falla, CicloSan responde y tú cobras igual.
              </div>
            </div>

            <button class="btn-accent" style="width:100%; padding:0.95rem;" onclick="confirmarUnirse('${san.id}')">
              Confirmar y unirme
            </button>
          </div>
        </div>
      </div>
    </div>
  `;

  document.body.insertAdjacentHTML('beforeend', html);
};

window.cerrarModalUnirse = function() {
  const modal = document.getElementById('modal-unirse');
  if (modal) modal.remove();
};

window.confirmarUnirse = function(sanId) {
  const sanes = getSanes();
  const san = sanes.find(s => s.id === sanId);
  if (!san) return;

  const comisionTipo = document.querySelector('input[name="comision"]:checked').value;
  const comisionMonto = comisionTipo === 'fraccionada' 
    ? san.comisionFraccionada 
    : san.comisionUnica;

  const currentUser = JSON.parse(localStorage.getItem('ciclosan_current_user'));
  const turno = assignRandomTurn(sanId, san.maxMiembros);

  if (!turno) {
    alert('Este San ya está lleno');
    return;
  }

  // Guardar membresía
  const memberships = getMemberships();
  memberships.push({
    id: Date.now().toString(),
    userId: currentUser.id,
    sanId: san.id,
    turno: turno,
    comisionTipo,
    comisionMonto,
    cuotasPagadas: 0,
    joinedAt: new Date().toISOString()
  });
  saveMemberships(memberships);

  // Actualizar San
  san.miembros = (san.miembros || 0) + 1;
  if (san.miembros >= san.maxMiembros) {
    san.estado = 'activo';
  }
  saveSanes(sanes);

  cerrarModalUnirse();
  mostrarRuletaTurno(turno, san.maxMiembros);
};

// Ruleta para revelar el turno
function mostrarRuletaTurno(turnoFinal, max) {
  const html = `
    <div id="modal-ruleta" class="modal-overlay active">
      <div class="modal-backdrop"></div>
      <div class="modal-container">
        <div class="modal-content" style="max-width:340px; text-align:center; padding:2rem 1.5rem;">
          <div style="font-size:0.95rem; color:#94a3b8; margin-bottom:1rem;">Asignando tu turno...</div>
          
          <div id="ruleta-numero" style="font-size:4.5rem; font-weight:800; color:#38bdf8; height:80px; display:flex; align-items:center; justify-content:center; margin-bottom:1.5rem;">
            ?
          </div>

          <div style="font-size:1.1rem; font-weight:600; margin-bottom:0.5rem;">¡Tu número de turno es!</div>
          <div id="ruleta-resultado" style="font-size:2.8rem; font-weight:800; color:#10b981; opacity:0; transition:opacity 0.4s;">
            ${turnoFinal}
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
    const random = Math.floor(Math.random() * max) + 1;
    numeroEl.textContent = random;
    contador++;

    if (contador > 18) {
      clearInterval(intervalo);
      numeroEl.style.display = 'none';
      document.getElementById('ruleta-resultado').style.opacity = '1';
      document.getElementById('btn-cerrar-ruleta').style.display = 'block';
    }
  }, 80);
}

window.cerrarRuleta = function() {
  const modal = document.getElementById('modal-ruleta');
  if (modal) modal.remove();

  const currentUser = JSON.parse(localStorage.getItem('ciclosan_current_user'));
  renderAvailableSanes(currentUser.id);
  renderMySanes(currentUser.id);
};

init();