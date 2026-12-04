// ========================================
// CicloSan - Página de Pagos
// ========================================

import { getCurrentSession } from './auth.js';

const userNameEl = document.getElementById('user-name');
const userCedulaEl = document.getElementById('user-cedula');
const userAvatarEl = document.getElementById('user-avatar');
const btnLogout = document.getElementById('btn-logout');
const pagoActualContainer = document.getElementById('pago-actual');

function formatMoney(amount) {
  return 'Bs ' + Number(amount).toLocaleString('es-VE', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2
  });
}

function getSanes() {
  return JSON.parse(localStorage.getItem('ciclosan_sanes') || '[]');
}

function getMemberships() {
  return JSON.parse(localStorage.getItem('ciclosan_memberships') || '[]');
}

function saveMemberships(memberships) {
  localStorage.setItem('ciclosan_memberships', JSON.stringify(memberships));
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
  
  renderPagos(user.id);
}

btnLogout?.addEventListener('click', () => {
  localStorage.removeItem('ciclosan_current_user');
  window.location.href = '/index.html';
});

function generarCalendario(san, mem, cuotasPagadas) {
  const hoy = new Date();
  const fechas = [];
  
  // Generamos fechas semanales a partir de hoy (temporal hasta que el Admin defina las fechas reales)
  for (let i = 0; i < san.maxMiembros; i++) {
    const fecha = new Date(hoy);
    fecha.setDate(hoy.getDate() + (i * 7));
    fechas.push(fecha);
  }
  
  const fechaCobro = fechas[mem.turno - 1];
  const fechaCobroStr = fechaCobro.toLocaleDateString('es-VE', {
    weekday: 'long',
    day: '2-digit',
    month: 'long'
  });
  
  let html = `
    <div style="margin-top:1.75rem;">
      <!-- Resumen del cobro -->
      <div class="calendario-resumen">
        <div class="calendario-resumen-label">Tu fecha de cobro</div>
        <div class="calendario-resumen-fecha">Turno ${mem.turno} · ${fechaCobroStr}</div>
      </div>

      <div style="font-size:0.95rem; font-weight:600; margin:1.25rem 0 0.9rem; color:#94a3b8;">
        Calendario de cuotas
      </div>
  `;
  
  fechas.forEach((fecha, index) => {
    const numeroCuota = index + 1;
    const esMiTurno = numeroCuota === mem.turno;
    const yaPagada = numeroCuota <= cuotasPagadas;
    
    let estadoTexto = 'Pendiente';
    let clase = '';
    
    if (yaPagada) {
      estadoTexto = 'Pagada';
      clase = 'pagada';
    } else if (esMiTurno) {
      estadoTexto = 'Tu cobro';
      clase = 'mi-turno';
    }
    
    const fechaStr = fecha.toLocaleDateString('es-VE', {
      weekday: 'short',
      day: '2-digit',
      month: 'short'
    });
    
    html += `
      <div class="calendario-item ${clase}">
        <div class="calendario-izquierda">
          <div class="calendario-cuota">Cuota ${numeroCuota}</div>
          <div class="calendario-fecha">${fechaStr}</div>
        </div>
        <div class="calendario-estado">${estadoTexto}</div>
      </div>
    `;
  });
  
  html += `</div>`;
  return html;
}

function renderPagos(userId) {
  const memberships = getMemberships().filter(m => m.userId === userId);
  const sanes = getSanes();
  const reportes = JSON.parse(localStorage.getItem('ciclosan_pagos') || '[]');
  
  if (memberships.length === 0) {
    pagoActualContainer.innerHTML = `
      <div class="empty-state">
        <p>No estás unido a ningún San actualmente</p>
        <p style="font-size:0.85rem; color:#64748b; margin-top:0.5rem;">
          Ve a Inicio para unirte a un ciclo disponible
        </p>
      </div>
    `;
    return;
  }
  
  const mem = memberships[0];
  const san = sanes.find(s => s.id === mem.sanId);
  
  if (!san) {
    pagoActualContainer.innerHTML = `
      <div class="empty-state">
        <p>No se encontró información del San</p>
      </div>
    `;
    return;
  }
  
  const cuotaSemanal = san.monto / san.maxMiembros;
  const comisionPorCuota = mem.comisionTipo === 'fraccionada' ?
    mem.comisionMonto / san.maxMiembros :
    0;
  
  // Monto a pagar esta semana
  let montoEstaSemana = cuotaSemanal;
  let detalleComision = '';
  
  if (mem.comisionTipo === 'fraccionada') {
    montoEstaSemana += comisionPorCuota;
    detalleComision = ` + Comisión: ${formatMoney(comisionPorCuota)}`;
  } else if ((mem.cuotasPagadas || 0) === 0) {
    montoEstaSemana += mem.comisionMonto;
    detalleComision = ` + Comisión única: ${formatMoney(mem.comisionMonto)}`;
  }
  
  // Reportes de este usuario
  const misReportes = reportes.filter(r => r.membershipId === mem.id);
  const cuotasPagadas = mem.cuotasPagadas || 0;
  const cuotaActual = cuotasPagadas + 1;
  
  // ¿Ya tiene un reporte pendiente o verificado?
  const yaReportoEstaCuota = misReportes.some(r =>
    r.estado === 'pendiente' || r.estado === 'verificado'
  );
  
  // Generar lista de cuotas
  let cuotasHtml = '';
  for (let i = 1; i <= san.maxMiembros; i++) {
    let estado = 'pendiente';
    let texto = 'Pendiente';
    
    if (i <= cuotasPagadas) {
      estado = 'pagada';
      texto = 'Pagada';
    } else if (i === cuotaActual && yaReportoEstaCuota) {
      estado = 'revision';
      texto = 'En revisión';
    }
    
    cuotasHtml += `
      <div class="cuota-item ${estado}">
        <div class="cuota-numero">Cuota ${i}</div>
        <div class="cuota-estado">${texto}</div>
      </div>
    `;
  }
  
  // Botón de reportar
  let botonReportar = '';
  if (yaReportoEstaCuota) {
    botonReportar = `
      <button class="btn-join" disabled style="width:100%; margin-top:1.25rem;">
        Pago en revisión
      </button>
    `;
  } else {
    botonReportar = `
      <button class="btn-accent" style="width:100%; margin-top:1.25rem;"
              onclick="abrirModalReportarPago('${mem.id}', ${montoEstaSemana})">
        Reportar pago
      </button>
    `;
  }
  
  pagoActualContainer.innerHTML = `
    <div class="pago-card">
      <div class="pago-card-header">
        <div>
          <div class="pago-san-nombre">${san.nombre}</div>
          <div class="pago-san-info">${san.tipo === 'rapido' ? 'Rápido' : 'Lento'} • Turno ${mem.turno}</div>
        </div>
        <div class="pago-estado ${san.estado}">${san.estado}</div>
      </div>

      <div class="pago-monto-box">
        <div class="pago-monto-label">Debes pagar esta semana</div>
        <div class="pago-monto-valor">${formatMoney(montoEstaSemana)}</div>
        <div class="pago-monto-detalle">
          Cuota: ${formatMoney(cuotaSemanal)}${detalleComision}
        </div>
      </div>

      <!-- Lista de cuotas -->
      <div style="margin-bottom:1.25rem;">
        <div style="font-size:0.9rem; font-weight:600; margin-bottom:0.75rem; color:#94a3b8;">
          Estado de tus cuotas
        </div>
        <div class="cuotas-grid">
          ${cuotasHtml}
        </div>
      </div>

      <div class="pago-info-grid">
        <div>
          <div class="detail-label">Cuotas pagadas</div>
          <div class="detail-value">${cuotasPagadas} de ${san.maxMiembros}</div>
        </div>
        <div>
          <div class="detail-label">Comisión</div>
          <div class="detail-value">${mem.comisionTipo === 'fraccionada' ? 'Fraccionada' : 'De una vez'}</div>
        </div>
        <div>
          <div class="detail-label">Recibirás</div>
          <div class="detail-value">${formatMoney(san.monto)}</div>
        </div>
        <div>
          <div class="detail-label">Participantes</div>
          <div class="detail-value">${san.miembros}/${san.maxMiembros}</div>
        </div>
      </div>

            ${ generarCalendario(san, mem, cuotasPagadas) }
      
      ${ botonReportar }
    </div>
  `;
}

// ========== Modal Reportar Pago ==========
window.abrirModalReportarPago = function(membershipId, monto) {
  const existente = document.getElementById('modal-reportar');
  if (existente) existente.remove();
  
  const html = `
    <div id="modal-reportar" class="modal-overlay active">
      <div class="modal-backdrop" onclick="document.getElementById('modal-reportar').remove()"></div>
      <div class="modal-container">
        <div class="modal-content" style="max-width:420px;">
          <button class="modal-close" onclick="document.getElementById('modal-reportar').remove()">×</button>
          
          <div style="padding:1.5rem;">
            <h2 style="font-size:1.25rem; font-weight:700; margin-bottom:0.35rem;">Reportar pago</h2>
            <p style="color:#94a3b8; font-size:0.9rem; margin-bottom:1.25rem;">
              Realiza el pago y luego llena los datos
            </p>

            <!-- Datos de pago -->
            <div style="background:rgba(14,165,233,0.08); border:1px solid rgba(14,165,233,0.25); border-radius:0.9rem; padding:1rem; margin-bottom:1.25rem;">
              <div style="font-weight:600; font-size:0.9rem; color:#38bdf8; margin-bottom:0.6rem;">
                Datos para Pago Móvil
              </div>
              <div style="font-size:0.9rem; line-height:1.6;">
                <div><strong>Banco:</strong> Mercantil</div>
                <div><strong>Código:</strong> 0105</div>
                <div><strong>Cédula:</strong> V29951589</div>
                <div><strong>Teléfono:</strong> 0424-2300131</div>
              </div>
            </div>

            <!-- Monto a pagar -->
            <div style="text-align:center; margin-bottom:1.5rem;">
              <div style="font-size:0.85rem; color:#94a3b8;">Monto a pagar</div>
              <div style="font-size:1.7rem; font-weight:800; color:#38bdf8;">
                ${formatMoney(monto)}
              </div>
            </div>

            <!-- Formulario -->
            <div class="form-group">
              <label>Número de referencia</label>
              <input type="text" id="pago-referencia" placeholder="Ej: 123456789" />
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
              <input type="text" id="pago-monto" value="${formatMoney(monto).replace('Bs ', '')}" />
            </div>

            <div class="form-group">
              <label>Fecha del pago</label>
              <input type="date" id="pago-fecha" />
            </div>

            <button class="btn-accent" style="margin-top:0.5rem;" onclick="enviarReportePago('${membershipId}')">
              Enviar reporte
            </button>
          </div>
        </div>
      </div>
    </div>
  `;
  
  document.body.insertAdjacentHTML('beforeend', html);
  
  // Fecha de hoy por defecto
  const hoy = new Date().toISOString().split('T')[0];
  document.getElementById('pago-fecha').value = hoy;
};

window.enviarReportePago = function(membershipId) {
  const referencia = document.getElementById('pago-referencia').value.trim();
  const banco = document.getElementById('pago-banco').value;
  const prefijo = document.getElementById('pago-prefijo').value;
  const telefono = document.getElementById('pago-telefono').value.trim();
  const tipoDoc = document.getElementById('pago-tipo-doc').value;
  const cedula = document.getElementById('pago-cedula').value.trim();
  const monto = document.getElementById('pago-monto').value.trim();
  const fecha = document.getElementById('pago-fecha').value;
  
  if (!referencia || !banco || !prefijo || !telefono || !cedula || !monto || !fecha) {
    const aviso = `
      <div id="modal-aviso" class="modal-overlay active">
        <div class="modal-backdrop" onclick="document.getElementById('modal-aviso').remove()"></div>
        <div class="modal-container">
          <div class="modal-content" style="max-width:340px; text-align:center; padding:2rem 1.5rem;">
            <p style="margin-bottom:1.5rem;">Por favor completa todos los campos</p>
            <button class="btn-accent" onclick="document.getElementById('modal-aviso').remove()">Entendido</button>
          </div>
        </div>
      </div>
    `;
    document.body.insertAdjacentHTML('beforeend', aviso);
    return;
  }
  
  // ========== Guardar el reporte ==========
  const reportes = JSON.parse(localStorage.getItem('ciclosan_pagos') || '[]');
  
  const nuevoReporte = {
    id: Date.now().toString(),
    membershipId: membershipId,
    userId: JSON.parse(localStorage.getItem('ciclosan_current_user')).id,
    referencia: referencia,
    banco: banco,
    telefono: prefijo + telefono,
    cedula: tipoDoc + cedula,
    monto: monto,
    fecha: fecha,
    estado: 'pendiente', // pendiente | verificado | rechazado
    createdAt: new Date().toISOString()
  };
  
  reportes.push(nuevoReporte);
  localStorage.setItem('ciclosan_pagos', JSON.stringify(reportes));
  
  // Cerrar modal de reporte
  document.getElementById('modal-reportar')?.remove();
  
  // Mostrar confirmación
  const confirmacion = `
    <div id="modal-exito" class="modal-overlay active">
      <div class="modal-backdrop" onclick="document.getElementById('modal-exito').remove()"></div>
      <div class="modal-container">
        <div class="modal-content" style="max-width:360px; text-align:center; padding:2rem 1.5rem;">
          <div style="font-size:2.5rem; margin-bottom:0.75rem;">✓</div>
          <h3 style="font-size:1.2rem; font-weight:700; margin-bottom:0.5rem;">Reporte enviado</h3>
          <p style="color:#94a3b8; font-size:0.95rem; margin-bottom:1.5rem;">
            Tu pago está en revisión. Te notificaremos cuando sea verificado.
          </p>
          <button class="btn-accent" onclick="document.getElementById('modal-exito').remove()">
            Entendido
          </button>
        </div>
      </div>
    </div>
  `;
  document.body.insertAdjacentHTML('beforeend', confirmacion);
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