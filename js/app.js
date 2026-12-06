// ========================================
// CicloSan - Dashboard del Usuario
// ========================================

import { getCurrentSession } from './auth.js';

const userNameEl = document.getElementById('user-name');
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

// Limpiar membresías de Sanes que ya no existen
function limpiarMembresiasHuerfanas() {
  const sanes = getSanes();
  const sanIds = sanes.map(s => s.id);
  let memberships = getMemberships();

  const membresiasValidas = memberships.filter(m => sanIds.includes(m.sanId));

  if (membresiasValidas.length !== memberships.length) {
    saveMemberships(membresiasValidas);
    console.log('Membresías huérfanas eliminadas');
  }
}

// Asignar turnos faltantes
function fixMissingTurns() {
  const memberships = getMemberships();
  const sanes = getSanes();
  let changed = false;

  memberships.forEach(mem => {
    if (mem.turno === undefined || mem.turno === null || mem.turno === '') {
      const san = sanes.find(s => s.id === mem.sanId);
      if (!san) return;

      const usedTurns = memberships
        .filter(m => m.sanId === mem.sanId && m.turno !== undefined && m.turno !== null)
        .map(m => m.turno);

      const available = [];
      for (let i = 1; i <= san.maxMiembros; i++) {
        if (!usedTurns.includes(i)) {
          available.push(i);
        }
      }

      if (available.length > 0) {
        mem.turno = available[0];
        changed = true;
      }
    }
  });

  if (changed) {
    saveMemberships(memberships);
  }
}

// Asignar turno aleatorio
function assignRandomTurn(sanId, maxMiembros) {
  const memberships = getMemberships().filter(m => m.sanId === sanId);
  const usedTurns = memberships
    .map(m => m.turno)
    .filter(t => t !== undefined && t !== null);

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
  fixMissingTurns();
  limpiarMembresiasHuerfanas();

  const session = await getCurrentSession();
  if (!session || !session.user) {
    window.location.href = '/index.html';
    return;
  }

  const user = session.user;
  userNameEl.textContent = `${user.nombre} ${user.apellido}`;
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
  const yaEstaEnAlgunSan = myMemberships.length > 0;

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
    const cuotaSemanal = san.monto / san.maxMiembros;

    let boton = '';
    if (yaEsta) {
      boton = `<button class="btn-join" disabled>Ya estás unido</button>`;
    } else if (yaEstaEnAlgunSan) {
      boton = `<button class="btn-join" disabled>Ya estás en otro San</button>`;
    } else {
      boton = `<button class="btn-join" onclick="abrirModalUnirse('${san.id}')">Unirme</button>`;
    }

    return `
      <div class="san-card">
        <div class="san-card-header">
          <span class="san-tipo ${san.tipo}">${san.tipo === 'rapido' ? 'Rápido' : 'Lento'}</span>
          <span class="san-estado">${san.miembros || 0}/${san.maxMiembros}</span>
        </div>
        <div class="san-monto">${formatMoney(san.monto).replace('Bs ', '')} <span>Bs</span></div>
        <div class="san-info">Cuota semanal: ${formatMoney(cuotaSemanal)} • ${cupos} cupos</div>
        <div class="san-progress">
          <div class="san-progress-bar" style="width:${((san.miembros || 0) / san.maxMiembros) * 100}%"></div>
        </div>
        ${boton}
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

    const cuotaSemanal = san.monto / san.maxMiembros;
    const puedeRetirarse = san.estado !== 'activo';

    return `
      <div class="my-san-card">
        <div class="my-san-header">
          <div>
            <div style="font-weight:700;">${san.nombre}</div>
            <div style="font-size:0.8rem; color:#94a3b8;">
              ${san.tipo === 'rapido' ? 'Rápido' : 'Lento'} • Recibes ${formatMoney(san.monto)}
            </div>
          </div>
          <div class="turno-badge">Turno ${mem.turno || '?'}</div>
        </div>
        <div class="my-san-details">
          <div>
            <div class="detail-label">Cuota semanal</div>
            <div class="detail-value">${formatMoney(cuotaSemanal)}</div>
          </div>
          <div>
            <div class="detail-label">Comisión</div>
            <div class="detail-value">${mem.comisionTipo === 'fraccionada' ? 'Fraccionada' : 'De una vez'}</div>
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

        ${puedeRetirarse ? `
          <button class="btn-retirarme" onclick="retirarmeDelSan('${mem.id}', '${san.id}')">
            Retirarme del San
          </button>
        ` : ''}
      </div>
    `;
  }).join('');
}

// ========== Modal Unirse ==========
window.abrirModalUnirse = function(sanId) {
  const san = getSanes().find(s => s.id === sanId);
  if (!san) return;

  const cuotaSemanal = san.monto / san.maxMiembros;
  const comisionPorCuota = san.comisionFraccionada / san.maxMiembros;

  const html = `
    <div id="modal-unirse" class="modal-overlay active">
      <div class="modal-backdrop" onclick="cerrarModalUnirse()"></div>
      <div class="modal-container">
        <div class="modal-content" style="max-width:440px;">
          <button class="modal-close" onclick="cerrarModalUnirse()">×</button>
          
          <div style="padding:1.5rem;">
            <h2 style="font-size:1.3rem; font-weight:700; margin-bottom:0.3rem;">Unirse a ${san.nombre}</h2>
            <p style="color:#94a3b8; margin-bottom:1.25rem;">
              Monto que recibirás: <strong>${formatMoney(san.monto)}</strong><br>
              Cuota semanal: <strong>${formatMoney(cuotaSemanal)}</strong>
            </p>

            <p style="font-size:0.95rem; margin-bottom:1rem; font-weight:500;">¿Cómo prefieres pagar la comisión?</p>

            <div style="display:flex; flex-direction:column; gap:0.75rem; margin-bottom:1.25rem;">
              
              <label style="display:flex; align-items:flex-start; gap:0.85rem; background:#020617; border:2px solid #0ea5e9; border-radius:1rem; padding:1.1rem; cursor:pointer;">
                <input type="radio" name="comision" value="fraccionada" checked style="margin-top:0.2rem; accent-color:#0ea5e9;">
                <div>
                  <div style="font-weight:700; font-size:1.05rem;">Fraccionada (15%)</div>
                  <div style="font-size:1.25rem; font-weight:700; color:#38bdf8; margin:0.25rem 0;">
                    ${formatMoney(comisionPorCuota)}
                  </div>
                  <div style="font-size:0.85rem; color:#94a3b8;">Se suma a cada cuota semanal</div>
                </div>
              </label>

              <label style="display:flex; align-items:flex-start; gap:0.85rem; background:#020617; border:1px solid #334155; border-radius:1rem; padding:1.1rem; cursor:pointer;">
                <input type="radio" name="comision" value="unica" style="margin-top:0.2rem; accent-color:#10b981;">
                <div>
                  <div style="font-weight:700; font-size:1.05rem;">De una sola vez (13%)</div>
                  <div style="font-size:1.25rem; font-weight:700; color:#34d399; margin:0.25rem 0;">
                    ${formatMoney(san.comisionUnica)}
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

  const currentUser = JSON.parse(localStorage.getItem('ciclosan_current_user'));

  // Usuario eliminado / bloqueado
  if (currentUser.bloqueado || currentUser.eliminado) {
    mostrarAvisoApp('Tu cuenta no puede unirse a Sanes. Contacta soporte.');
    return;
  }

  // Perfil incompleto: correo + dirección obligatorios
  const dir = currentUser.direccion || {};
  const perfilOk = !!(currentUser.email && dir.estado && dir.municipio);
  if (!perfilOk) {
    const html = `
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
      </div>`;
    document.body.insertAdjacentHTML('beforeend', html);
    return;
  }

  const yaEstaEnOtro = getMemberships().some(m => m.userId === currentUser.id);
  if (yaEstaEnOtro) {
    const html = `
      <div id="modal-aviso" class="modal-overlay active">
        <div class="modal-backdrop" onclick="document.getElementById('modal-aviso').remove()"></div>
        <div class="modal-container">
          <div class="modal-content" style="max-width:360px; text-align:center; padding:2rem 1.5rem;">
            <h3 style="font-size:1.15rem; font-weight:700; margin-bottom:0.75rem;">Ya estás en un San</h3>
            <p style="color:#94a3b8; font-size:0.95rem; margin-bottom:1.5rem;">
              Solo puedes participar en un San a la vez.
            </p>
            <button class="btn-accent" onclick="document.getElementById('modal-aviso').remove()">Entendido</button>
          </div>
        </div>
      </div>
    `;
    document.body.insertAdjacentHTML('beforeend', html);
    return;
  }

  const comisionTipo = document.querySelector('input[name="comision"]:checked').value;
  const comisionMonto = comisionTipo === 'fraccionada' 
    ? san.comisionFraccionada 
    : san.comisionUnica;

  const turno = assignRandomTurn(sanId, san.maxMiembros);

  if (!turno) {
    const html = `
      <div id="modal-aviso" class="modal-overlay active">
        <div class="modal-backdrop" onclick="document.getElementById('modal-aviso').remove()"></div>
        <div class="modal-container">
          <div class="modal-content" style="max-width:360px; text-align:center; padding:2rem 1.5rem;">
            <h3 style="font-size:1.15rem; font-weight:700; margin-bottom:0.75rem;">San lleno</h3>
            <p style="color:#94a3b8; font-size:0.95rem; margin-bottom:1.5rem;">
              Este San ya no tiene cupos disponibles.
            </p>
            <button class="btn-accent" onclick="document.getElementById('modal-aviso').remove()">Entendido</button>
          </div>
        </div>
      </div>
    `;
    document.body.insertAdjacentHTML('beforeend', html);
    return;
  }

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

  san.miembros = (san.miembros || 0) + 1;

  // Al llenarse: se clona, pero NO se activa solo (lo activa el Admin)
  if (san.miembros >= san.maxMiembros) {
    san.lleno = true;

    const nuevoSan = {
      id: Date.now().toString() + '-auto',
      nombre: san.nombre,
      tipo: san.tipo,
      monto: san.monto,
      maxMiembros: san.maxMiembros,
      miembros: 0,
      estado: 'abierto',
      comisionFraccionada: san.comisionFraccionada,
      comisionUnica: san.comisionUnica,
      createdAt: new Date().toISOString(),
      esCopia: true
    };

    sanes.unshift(nuevoSan);
  }

  saveSanes(sanes);

  cerrarModalUnirse();
  mostrarRuletaTurno(turno, san.maxMiembros);
};

// Retirarse del San
window.retirarmeDelSan = function(membershipId, sanId) {
  const html = `
    <div id="modal-retirar" class="modal-overlay active">
      <div class="modal-backdrop" onclick="document.getElementById('modal-retirar').remove()"></div>
      <div class="modal-container">
        <div class="modal-content" style="max-width:360px; text-align:center; padding:2rem 1.5rem;">
          <h3 style="font-size:1.15rem; font-weight:700; margin-bottom:0.75rem;">¿Retirarte de este San?</h3>
          <p style="color:#94a3b8; font-size:0.95rem; margin-bottom:1.5rem;">
            Si te retiras, perderás tu número de turno y podrás unirte a otro San.
          </p>
          <div style="display:flex; gap:0.75rem;">
            <button class="btn-logout" style="flex:1;" onclick="document.getElementById('modal-retirar').remove()">Cancelar</button>
            <button class="btn-admin" style="flex:1; background:#ef4444;" onclick="confirmarRetiro('${membershipId}', '${sanId}')">Sí, retirarme</button>
          </div>
        </div>
      </div>
    </div>
  `;
  document.body.insertAdjacentHTML('beforeend', html);
};

window.confirmarRetiro = function(membershipId, sanId) {
  let memberships = getMemberships().filter(m => m.id !== membershipId);
  saveMemberships(memberships);

  const sanes = getSanes();
  const san = sanes.find(s => s.id === sanId);
  if (san) {
    san.miembros = Math.max(0, (san.miembros || 0) - 1);
    if (san.estado === 'activo' && san.miembros < san.maxMiembros) {
      san.estado = 'abierto';
    }
    saveSanes(sanes);
  }

  document.getElementById('modal-retirar')?.remove();

  const currentUser = JSON.parse(localStorage.getItem('ciclosan_current_user'));
  renderAvailableSanes(currentUser.id);
  renderMySanes(currentUser.id);
};

// Ruleta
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
function mostrarAvisoApp(msg) {
  const html = `
    <div id="modal-aviso" class="modal-overlay active">
      <div class="modal-backdrop" onclick="document.getElementById('modal-aviso').remove()"></div>
      <div class="modal-container">
        <div class="modal-content" style="max-width:340px;text-align:center;padding:2rem 1.5rem;">
          <p style="margin-bottom:1.25rem;">${msg}</p>
          <button class="btn-accent" onclick="document.getElementById('modal-aviso').remove()">Entendido</button>
        </div>
      </div>
    </div>`;
  document.body.insertAdjacentHTML('beforeend', html);
}
