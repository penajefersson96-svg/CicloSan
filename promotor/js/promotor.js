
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

function getPromotores() {
  return JSON.parse(localStorage.getItem('ciclosan_promotores') || '[]');
}
function savePromotores(list) {
  localStorage.setItem('ciclosan_promotores', JSON.stringify(list));
}
function getUsers() {
  return JSON.parse(localStorage.getItem('ciclosan_users') || '[]');
}
function getMemberships() {
  return JSON.parse(localStorage.getItem('ciclosan_memberships') || '[]');
}
function getSanes() {
  return JSON.parse(localStorage.getItem('ciclosan_sanes') || '[]');
}
function getRetiros() {
  return JSON.parse(localStorage.getItem('ciclosan_retiros') || '[]');
}
function saveRetiros(list) {
  localStorage.setItem('ciclosan_retiros', JSON.stringify(list));
}
function formatMoney(n) {
  const x = Number(n);
  if (!isFinite(x)) return 'Bs 0,00';
  return 'Bs ' + x.toLocaleString('es-VE', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
}
function formatBolivares(value) {
  let numbers = String(value).replace(/\D/g, '');
  if (numbers === '') return '';
  let amount = parseInt(numbers, 10) / 100;
  return amount.toLocaleString('es-VE', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
}
function parseBolivares(formatted) {
  if (!formatted) return 0;
  return parseFloat(String(formatted).replace(/\./g, '').replace(',', '.')) || 0;
}

let current = null;
try {
  current = JSON.parse(localStorage.getItem('ciclosan_promotor_session') || 'null');
} catch (e) {}

if (!current) {
  window.location.href = 'index.html';
}

function refreshCurrent() {
  const list = getPromotores();
  current = list.find(p => p.id === current.id) || current;
  localStorage.setItem('ciclosan_promotor_session', JSON.stringify(current));
}

document.getElementById('btn-logout-promo')?.addEventListener('click', () => {
  localStorage.removeItem('ciclosan_promotor_session');
  window.location.href = 'index.html';
});

window.mostrarTabPromo = function(tab) {
  document.querySelectorAll('.promo-tab').forEach(b => b.classList.toggle('active', b.dataset.tab === tab));
  document.querySelectorAll('.promo-tab-panel').forEach(p => p.classList.remove('active'));
  document.getElementById('tab-' + tab)?.classList.add('active');
};



function buildInviteText() {
  const link = document.getElementById('promo-link')?.value || (location.origin + '/index.html?ref=' + current.codigo);
  return (
    '¡Únete a CicloSan! 💰\n' +
    'Ahorra en comunidad de forma ordenada y segura.\n\n' +
    'Mi código de invitación: *' + current.codigo + '*\n' +
    'Regístrate aquí:\n' + link + '\n\n' +
    'Si descargas la app desde Play Store, escribe el código al registrarte.'
  );
}

function generarTarjetaInvitacion(cb) {
  const W = 720, H = 960;
  const canvas = document.createElement('canvas');
  canvas.width = W; canvas.height = H;
  const ctx = canvas.getContext('2d');

  function draw(logo) {
    // fondo
    const grad = ctx.createLinearGradient(0, 0, 0, H);
    grad.addColorStop(0, '#0c4a6e');
    grad.addColorStop(0.45, '#0f172a');
    grad.addColorStop(1, '#020617');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, W, H);

    // borde
    ctx.strokeStyle = '#38bdf8';
    ctx.lineWidth = 5;
    ctx.strokeRect(28, 28, W - 56, H - 56);

    // logo
    if (logo) {
      try {
        ctx.save();
        ctx.beginPath();
        if (ctx.roundRect) ctx.roundRect(W/2 - 56, 70, 112, 112, 24);
        else ctx.rect(W/2 - 56, 70, 112, 112);
        ctx.clip();
        ctx.drawImage(logo, W/2 - 56, 70, 112, 112);
        ctx.restore();
      } catch (e) {}
    }

    ctx.textAlign = 'center';
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 42px Inter, Arial, sans-serif';
    ctx.fillText('CicloSan', W/2, logo ? 230 : 160);

    ctx.fillStyle = '#7dd3fc';
    ctx.font = '20px Inter, Arial, sans-serif';
    ctx.fillText('Ahorra en comunidad', W/2, logo ? 268 : 200);

    // caja código
    ctx.fillStyle = '#1e293b';
    roundRect(ctx, 90, 330, W - 180, 160, 24);
    ctx.fill();
    ctx.strokeStyle = '#0ea5e9';
    ctx.lineWidth = 2;
    roundRect(ctx, 90, 330, W - 180, 160, 24);
    ctx.stroke();

    ctx.fillStyle = '#94a3b8';
    ctx.font = '16px Inter, Arial, sans-serif';
    ctx.fillText('Código de invitación', W/2, 380);
    ctx.fillStyle = '#38bdf8';
    ctx.font = 'bold 48px Inter, Arial, sans-serif';
    ctx.fillText(current.codigo || '—', W/2, 450);

    ctx.fillStyle = '#e2e8f0';
    ctx.font = '20px Inter, Arial, sans-serif';
    const lines = [
      'Regístrate en CicloSan e ingresa este código',
      'en el formulario de creación de cuenta.',
      '',
      'Invitado por: ' + (current.nombre || '') + ' ' + (current.apellido || '')
    ];
    let y = 560;
    lines.forEach(line => {
      ctx.fillText(line, W/2, y);
      y += 36;
    });

    ctx.fillStyle = '#64748b';
    ctx.font = '15px Inter, Arial, sans-serif';
    ctx.fillText('ciclosan · ahorro colaborativo', W/2, H - 70);

    cb(canvas.toDataURL('image/png'));
  }

  function roundRect(ctx, x, y, w, h, r) {
    ctx.beginPath();
    if (ctx.roundRect) ctx.roundRect(x, y, w, h, r);
    else ctx.rect(x, y, w, h);
  }

  const img = new Image();
  img.crossOrigin = 'anonymous';
  img.onload = () => draw(img);
  img.onerror = () => draw(null);
  img.src = '/icons/icon-192.png';
}

window.verTarjetaInvitacion = function() {
  generarTarjetaInvitacion(function(dataUrl) {
    window._inviteCardUrl = dataUrl;
    const html = `
      <div class="modal-overlay active" id="m-tarjeta">
        <div class="modal-backdrop" onclick="document.getElementById('m-tarjeta').remove()"></div>
        <div class="modal-box" style="max-width:380px;padding:1rem;">
          <div style="text-align:center;font-weight:700;margin-bottom:0.75rem;">Tarjeta de invitación</div>
          <img src="${dataUrl}" alt="Tarjeta" style="width:100%;border-radius:0.75rem;border:1px solid #1e293b;" />
          <div style="display:flex;flex-direction:column;gap:0.5rem;margin-top:0.85rem;">
            <button class="btn-promo" onclick="descargarTarjetaPromo()">Descargar tarjeta</button>
            <button class="btn-promo-outline" onclick="compartirTarjetaPromo()">Compartir tarjeta</button>
            <button class="btn-promo-outline" onclick="document.getElementById('m-tarjeta').remove()">Cerrar</button>
          </div>
        </div>
      </div>`;
    document.body.insertAdjacentHTML('beforeend', html);
  });
};

window.descargarTarjetaPromo = function() {
  if (!window._inviteCardUrl) return;
  const a = document.createElement('a');
  a.href = window._inviteCardUrl;
  a.download = 'CicloSan-invitacion-' + (current.codigo || 'promo') + '.png';
  document.body.appendChild(a); a.click(); a.remove();
};

window.compartirTarjetaPromo = async function() {
  if (!window._inviteCardUrl) return;
  const text = buildInviteText();
  try {
    const res = await fetch(window._inviteCardUrl);
    const blob = await res.blob();
    const file = new File([blob], 'CicloSan-invitacion.png', { type: 'image/png' });
    if (navigator.share && navigator.canShare && navigator.canShare({ files: [file] })) {
      await navigator.share({ files: [file], title: 'CicloSan', text: text });
      return;
    }
  } catch (e) {}
  descargarTarjetaPromo();
  alertDark('Tarjeta descargada. Compártela por WhatsApp junto con tu código.');
};

window.compartirInvitacionPromo = async function() {
  const text = buildInviteText();
  const link = document.getElementById('promo-link')?.value || '';
  // Intentar compartir con tarjeta
  generarTarjetaInvitacion(async function(dataUrl) {
    try {
      const res = await fetch(dataUrl);
      const blob = await res.blob();
      const file = new File([blob], 'CicloSan-invitacion.png', { type: 'image/png' });
      if (navigator.share && navigator.canShare && navigator.canShare({ files: [file] })) {
        await navigator.share({ files: [file], title: 'Únete a CicloSan', text: text });
        return;
      }
      if (navigator.share) {
        await navigator.share({ title: 'Únete a CicloSan', text: text, url: link });
        return;
      }
    } catch (e) {}
    try {
      await navigator.clipboard.writeText(text);
      alertDark('Mensaje de invitación copiado. Pégalo en WhatsApp.');
    } catch (e2) {
      alertDark(text);
    }
  });
};

window.copiarLinkPromo = async function() {
  const link = document.getElementById('promo-link').value;
  const text = buildInviteText();
  try {
    await navigator.clipboard.writeText(text);
    alertDark('Invitación copiada (código + enlace). Pégala en WhatsApp.');
  } catch (e) {
    try {
      await navigator.clipboard.writeText(link);
      alertDark('Enlace copiado');
    } catch (e2) {
      alertDark('Copia manualmente: ' + link);
    }
  }
};



function renderNotificacionesPromo() {
  refreshCurrent();
  const list = (current.notificaciones || []).filter(n => !n.leida && !n.descartada);
  let box = document.getElementById('promo-notificaciones');
  if (!box) {
    const main = document.querySelector('.promo-main');
    if (!main) return;
    box = document.createElement('div');
    box.id = 'promo-notificaciones';
    main.insertBefore(box, main.firstChild);
  }
  if (!list.length) {
    box.innerHTML = '';
    return;
  }
  box.innerHTML = list.map(n => `
    <div class="promo-card" style="border-color:#0ea5e9;margin-bottom:0.75rem;">
      <div style="font-weight:700;margin-bottom:0.25rem;">${n.titulo || 'Aviso'}</div>
      <div style="font-size:0.85rem;color:#94a3b8;margin-bottom:0.75rem;">${n.mensaje || ''}</div>
      <div style="display:flex;gap:0.5rem;">
        ${n.factura ? `<button class="btn-promo" style="flex:1;" onclick="verFacturaNotifPromo('${n.id}')">Ver factura</button>` : ''}
        <button class="btn-promo-outline" style="flex:1;" onclick="descartarNotifPromo('${n.id}')">Entendido</button>
      </div>
    </div>
  `).join('');
}

window.verFacturaNotifPromo = function(notifId) {
  refreshCurrent();
  const n = (current.notificaciones || []).find(x => x.id === notifId);
  if (!n || !n.factura) return;
  // Reuse simple image generator if available; else text modal
  if (typeof mostrarComprobanteImagen === 'function') {
    mostrarComprobanteImagen(n.factura);
  } else {
    generarFacturaPromoLocal(n.factura);
  }
};

window.descartarNotifPromo = function(notifId) {
  const list = getPromotores();
  const i = list.findIndex(p => p.id === current.id);
  if (i === -1) return;
  list[i].notificaciones = (list[i].notificaciones || []).map(n =>
    n.id === notifId ? { ...n, leida: true, descartada: true } : n
  );
  savePromotores(list);
  current = list[i];
  localStorage.setItem('ciclosan_promotor_session', JSON.stringify(current));
  renderNotificacionesPromo();
};

function generarFacturaPromoLocal(f) {
  const fecha = new Date(f.fecha).toLocaleString('es-VE', { timeZone: 'America/Caracas' });
  const W = 720, H = 900;
  const canvas = document.createElement('canvas');
  canvas.width = W; canvas.height = H;
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = '#0f172a'; ctx.fillRect(0,0,W,H);
  ctx.strokeStyle = '#0ea5e9'; ctx.lineWidth = 4; ctx.strokeRect(24,24,W-48,H-48);
  ctx.fillStyle = '#0284c7'; ctx.fillRect(24,24,W-48,100);
  ctx.fillStyle = '#fff'; ctx.font = 'bold 32px Inter,Arial'; ctx.textAlign = 'center';
  ctx.fillText('CicloSan', W/2, 80);
  ctx.font = '16px Inter,Arial'; ctx.fillStyle = '#e0f2fe';
  ctx.fillText('Comprobante de pago a promotor', W/2, 108);
  const rows = [
    ['Nº Factura', f.id], ['Fecha', fecha], ['Beneficiario', f.beneficiario],
    ['Documento', f.cedulaBenef], ['Concepto', f.san || 'Retiro'],
    ['Monto', 'Bs ' + f.monto], ['Referencia', f.referencia],
    ['Banco origen', f.bancoOrigen], ['Cédula pago', f.cedulaPago || '—'],
    ['Teléfono pago', f.telefonoPago || '—']
  ];
  let y = 180;
  rows.forEach((row, i) => {
    if (i % 2 === 0) { ctx.fillStyle = '#1e293b'; ctx.fillRect(48, y-28, W-96, 48); }
    ctx.fillStyle = '#94a3b8'; ctx.font = '15px Inter,Arial'; ctx.textAlign = 'left'; ctx.fillText(row[0], 64, y);
    ctx.fillStyle = row[0]==='Monto' ? '#38bdf8' : '#f1f5f9'; ctx.textAlign = 'right'; ctx.font = 'bold 15px Inter,Arial';
    ctx.fillText(String(row[1]), W-64, y); y += 48;
  });
  ctx.fillStyle = '#64748b'; ctx.textAlign = 'center'; ctx.font = '13px Inter,Arial';
  ctx.fillText('Documento oficial de CicloSan', W/2, H-60);
  const dataUrl = canvas.toDataURL('image/png');
  window._facturaDataUrl = dataUrl;
  window._facturaNombre = (f.id || 'comprobante') + '.png';
  const html = `
    <div class="modal-overlay active" id="m-fac-promo">
      <div class="modal-backdrop" onclick="document.getElementById('m-fac-promo').remove()"></div>
      <div class="modal-box" style="max-width:380px;padding:1rem;">
        <div style="font-weight:700;text-align:center;margin-bottom:0.75rem;">Comprobante digital</div>
        <img src="${dataUrl}" style="width:100%;border-radius:0.75rem;border:1px solid #1e293b;" />
        <button class="btn-promo" style="margin-top:0.75rem;" onclick="(function(){const a=document.createElement('a');a.href=window._facturaDataUrl;a.download=window._facturaNombre;a.click();})()">Descargar</button>
        <button class="btn-promo-outline" style="margin-top:0.5rem;" onclick="document.getElementById('m-fac-promo').remove()">Cerrar</button>
      </div>
    </div>`;
  document.body.insertAdjacentHTML('beforeend', html);
}

function init() {
  repararReferidosPromotores();
  refreshCurrent();
  renderNotificacionesPromo();
  if (current.mustChangePassword) {
    mostrarForzarCambioClave();
    return;
  }
  document.getElementById('promo-name').textContent = current.nombre + ' ' + (current.apellido || '');
  document.getElementById('promo-codigo').textContent = current.codigo;
  document.getElementById('promo-saldo').textContent = formatMoney(current.saldo || 0);

  const link = location.origin + '/index.html?ref=' + current.codigo;
  document.getElementById('promo-link').value = link;
  const help = document.getElementById('promo-link-help');
  if (help) {
    help.textContent = 'En el taller agrega ?ref=' + current.codigo + ' a la URL de registro.';
  }

  const referidos = current.referidos || [];
  const users = getUsers();
  const memberships = getMemberships();
  const sanes = getSanes();

  const regs = referidos.map(uid => users.find(u => u.id === uid)).filter(Boolean);
  const jugando = referidos.filter(uid => memberships.some(m => m.userId === uid));

  document.getElementById('promo-regs').textContent = regs.length;
  document.getElementById('promo-jugando').textContent = jugando.length;

  const listaReg = document.getElementById('promo-lista-registrados');
  if (regs.length === 0) {
    listaReg.innerHTML = '<p class="promo-empty">Aún no hay registrados con tu código</p>';
  } else {
    listaReg.innerHTML = regs.map(u => {
      const enSan = memberships.some(m => m.userId === u.id);
      return `<div class="promo-list-item">
        <div>
          <div class="promo-list-name">${u.nombre || ''} ${u.apellido || ''}</div>
          <div class="promo-list-meta">${u.cedula || ''} · ${enSan ? 'En San' : 'Solo registrado'}</div>
        </div>
      </div>`;
    }).join('');
  }

  const cartera = document.getElementById('promo-cartera');
  const activos = referidos.map(uid => {
    const u = users.find(x => x.id === uid);
    const m = memberships.find(x => x.userId === uid);
    const s = m ? sanes.find(x => x.id === m.sanId) : null;
    if (!u || !m) return null;
    return { u, m, s };
  }).filter(Boolean);

  if (activos.length === 0) {
    cartera.innerHTML = '<p class="promo-empty">Ningún referido está jugando aún</p>';
  } else {
    cartera.innerHTML = activos.map(({ u, m, s }) => `
      <div class="promo-list-item">
        <div>
          <div class="promo-list-name">${u.nombre || ''} ${u.apellido || ''}</div>
          <div class="promo-list-meta">${s ? s.nombre : 'San'} · Turno ${m.turno || '—'} · Cuotas ${m.cuotasPagadas || 0}</div>
        </div>
      </div>
    `).join('');
  }

  // Historial retiros
  const hist = document.getElementById('promo-historial');
  const misRetiros = getRetiros().filter(r => r.promotorId === current.id).slice().reverse();
  if (misRetiros.length === 0) {
    hist.innerHTML = '<p class="promo-empty">Sin retiros todavía</p>';
  } else {
    hist.innerHTML = misRetiros.map(r => `
      <div class="promo-list-item">
        <div>
          <div class="promo-list-name">${formatMoney(r.monto)}</div>
          <div class="promo-list-meta">${new Date(r.fecha).toLocaleString('es-VE')} · ${r.estado}</div>
        </div>
      </div>
    `).join('');
  }

  // Comisiones
  const histC = document.getElementById('promo-historial-comisiones');
  const coms = (current.historial || []).slice().reverse();
  if (coms.length === 0) {
    histC.innerHTML = '<p class="promo-empty">Aún no has ganado comisiones</p>';
  } else {
    histC.innerHTML = coms.map(c => `
      <div class="promo-list-item">
        <div>
          <div class="promo-list-name">+ ${formatMoney(c.monto)}</div>
          <div class="promo-list-meta">${new Date(c.at).toLocaleString('es-VE')}</div>
        </div>
      </div>
    `).join('');
  }

  const emailInput = document.getElementById('promo-email');
  if (emailInput) emailInput.value = current.email || '';

  // Datos de pago form
  const dp = current.datosPago || {};
  document.getElementById('promo-datos-pago').innerHTML = `
    <div class="form-group"><label>Banco</label><input id="pd-banco" value="${dp.banco || ''}" placeholder="0105 - Mercantil" /></div>
    <div class="form-group"><label>Teléfono</label><input id="pd-tel" value="${dp.telefono || ''}" placeholder="04241234567" /></div>
    <div class="form-group"><label>Cédula</label><input id="pd-ced" value="${dp.cedula || current.documento || ''}" /></div>
    <div class="form-group"><label>Cuenta / ref.</label><input id="pd-cuenta" value="${dp.cuenta || ''}" /></div>
    <button class="btn-promo" onclick="guardarDatosPagoPromo()">Guardar datos de pago</button>
  `;

  const retiroInput = document.getElementById('retiro-monto');
  if (retiroInput && !retiroInput._bound) {
    retiroInput._bound = true;
    retiroInput.addEventListener('input', (e) => {
      e.target.value = formatBolivares(e.target.value);
    });
  }
}

window.guardarEmailPromo = function() {
  const email = (document.getElementById('promo-email').value || '').trim().toLowerCase();
  if (!email || !email.includes('@')) return alertDark('Correo no válido');
  current.email = email;
  const list = getPromotores();
  const i = list.findIndex(p => p.id === current.id);
  if (i !== -1) { list[i] = current; savePromotores(list); }
  localStorage.setItem('ciclosan_promotor_session', JSON.stringify(current));
  alertDark('Correo guardado');
};

window.guardarDatosPagoPromo = function() {
  const datosPago = {
    banco: document.getElementById('pd-banco').value.trim(),
    telefono: document.getElementById('pd-tel').value.trim(),
    cedula: document.getElementById('pd-ced').value.trim(),
    cuenta: document.getElementById('pd-cuenta').value.trim()
  };
  if (!datosPago.banco || !datosPago.telefono || !datosPago.cedula) {
    return alertDark('Completa banco, teléfono y cédula');
  }
  current.datosPago = datosPago;
  const list = getPromotores();
  const i = list.findIndex(p => p.id === current.id);
  if (i !== -1) { list[i] = current; savePromotores(list); }
  localStorage.setItem('ciclosan_promotor_session', JSON.stringify(current));
  alertDark('Datos de pago guardados');
};

window.solicitarRetiro = function() {
  refreshCurrent();
  const saldo = Number(current.saldo || 0);
  if (saldo <= 0) return alertDark('Fondo insuficiente');
  if (!current.datosPago || !current.datosPago.banco) {
    return alertDark('Primero guarda tus datos de pago en Ajustes');
  }
  const montoStr = document.getElementById('retiro-monto').value.trim();
  let monto = parseBolivares(montoStr);
  if (!monto || monto <= 0) monto = saldo;
  if (monto > saldo) return alertDark('No puedes retirar más de tu saldo');

  const html = `
    <div class="modal-overlay active" id="m-retiro">
      <div class="modal-backdrop" onclick="document.getElementById('m-retiro').remove()"></div>
      <div class="modal-box" style="text-align:center;">
        <h3 style="margin-bottom:0.75rem;">Confirmar retiro</h3>
        <p style="color:#94a3b8;font-size:0.9rem;margin-bottom:1rem;">
          Monto: <strong style="color:#38bdf8;">${formatMoney(monto)}</strong><br><br>
          El pago puede tardar hasta 1 día en procesarse.
        </p>
        <button class="btn-promo" onclick="confirmarRetiro(${monto})">Confirmar</button>
      </div>
    </div>`;
  document.body.insertAdjacentHTML('beforeend', html);
};

window.confirmarRetiro = function(monto) {
  monto = Number(monto);
  refreshCurrent();
  if (monto > Number(current.saldo || 0)) return alertDark('Fondo insuficiente');

  const retiros = getRetiros();
  retiros.push({
    id: 'ret-' + Date.now(),
    promotorId: current.id,
    monto,
    estado: 'pendiente',
    fecha: new Date().toISOString(),
    datosPago: current.datosPago || {}
  });
  saveRetiros(retiros);

  current.saldo = Number(current.saldo || 0) - monto;
  const list = getPromotores();
  const i = list.findIndex(p => p.id === current.id);
  if (i !== -1) { list[i] = current; savePromotores(list); }
  localStorage.setItem('ciclosan_promotor_session', JSON.stringify(current));

  document.getElementById('m-retiro')?.remove();
  init();
  alertDark('Solicitud enviada. Puede tardar hasta 1 día.');
};

window.cambiarClavePromo = function() {
  const actual = document.getElementById('promo-clave-actual').value;
  const nueva = document.getElementById('promo-clave-nueva').value;
  const nueva2 = document.getElementById('promo-clave-nueva2').value;
  if (!actual || !nueva || !nueva2) return alertDark('Completa todos los campos');
  if (actual !== current.password) return alertDark('Clave actual incorrecta');
  if (nueva.length < 6) return alertDark('La nueva clave debe tener al menos 6 caracteres');
  if (nueva !== nueva2) return alertDark('Las claves nuevas no coinciden');

  current.password = nueva;
  const list = getPromotores();
  const i = list.findIndex(p => p.id === current.id);
  if (i !== -1) { list[i] = current; savePromotores(list); }
  localStorage.setItem('ciclosan_promotor_session', JSON.stringify(current));
  document.getElementById('promo-clave-actual').value = '';
  document.getElementById('promo-clave-nueva').value = '';
  document.getElementById('promo-clave-nueva2').value = '';
  alertDark('Clave actualizada');
};


function mostrarForzarCambioClave() {
  const html = `
    <div class="modal-overlay active" id="m-force-pass">
      <div class="modal-backdrop"></div>
      <div class="modal-box">
        <h3 style="margin-bottom:0.5rem;">Cambia tu clave</h3>
        <p style="color:#94a3b8;font-size:0.85rem;margin-bottom:1rem;">Debes crear una nueva clave antes de continuar.</p>
        <div class="form-group"><label>Nueva clave</label><input type="password" id="force-pass1" /></div>
        <div class="form-group"><label>Repetir clave</label><input type="password" id="force-pass2" /></div>
        <button class="btn-promo" onclick="confirmarForzarClave()">Guardar y continuar</button>
      </div>
    </div>`;
  document.body.insertAdjacentHTML('beforeend', html);
}
window.confirmarForzarClave = function() {
  const p1 = document.getElementById('force-pass1').value;
  const p2 = document.getElementById('force-pass2').value;
  if (!p1 || p1.length < 6) return alertDark('Mínimo 6 caracteres');
  if (p1 !== p2) return alertDark('Las claves no coinciden');
  current.password = p1;
  current.mustChangePassword = false;
  const list = getPromotores();
  const i = list.findIndex(p => p.id === current.id);
  if (i !== -1) { list[i] = current; savePromotores(list); }
  localStorage.setItem('ciclosan_promotor_session', JSON.stringify(current));
  document.getElementById('m-force-pass')?.remove();
  location.reload();
};

function alertDark(msg) {
  const html = `
    <div class="modal-overlay active" id="m-alert">
      <div class="modal-backdrop" onclick="document.getElementById('m-alert').remove()"></div>
      <div class="modal-box" style="text-align:center;">
        <p style="margin-bottom:1.25rem;">${msg}</p>
        <button class="btn-promo" onclick="document.getElementById('m-alert').remove()">Entendido</button>
      </div>
    </div>`;
  document.body.insertAdjacentHTML('beforeend', html);
}

init();
