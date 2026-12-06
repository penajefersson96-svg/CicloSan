// ========================================
// Autenticación del Admin
// ========================================

import { ADMIN_USER, ADMIN_PASSWORD } from './admin-config.js';

const form = document.getElementById('admin-login-form');

// MODO PRUEBA: mostrar credenciales. Quitar al lanzar.
const MODO_PRUEBA = false;

function getAdminConfig() {
  const def = { usuario: ADMIN_USER, password: ADMIN_PASSWORD, email: '' };
  try {
    return { ...def, ...JSON.parse(localStorage.getItem('ciclosan_admin_config') || '{}') };
  } catch (e) {
    return def;
  }
}

function modalDark(htmlInner) {
  const id = 'admin-modal-tmp';
  document.getElementById(id)?.remove();
  const html = `
    <div id="${id}" style="position:fixed;inset:0;z-index:200;">
      <div onclick="document.getElementById('${id}').remove()" style="position:absolute;inset:0;background:rgba(0,0,0,0.75);"></div>
      <div style="position:relative;max-width:380px;margin:18vh auto 0;background:#0f172a;border:1px solid #1e293b;border-radius:1rem;padding:1.5rem;color:#f1f5f9;">
        ${htmlInner}
      </div>
    </div>`;
  document.body.insertAdjacentHTML('beforeend', html);
}

if (MODO_PRUEBA) {
  const hint = document.createElement('div');
  hint.style.cssText = 'margin-top:1rem;padding:0.75rem;background:rgba(14,165,233,0.1);border:1px solid rgba(14,165,233,0.25);border-radius:0.75rem;font-size:0.8rem;color:#94a3b8;text-align:center;';
  hint.innerHTML = `<strong style="color:#38bdf8;">Modo prueba</strong><br>Usuario: <b style="color:#e2e8f0">${ADMIN_USER}</b> · Clave: <b style="color:#e2e8f0">${ADMIN_PASSWORD}</b>`;
  document.querySelector('.admin-login-card')?.appendChild(hint);
}

document.querySelectorAll('.toggle-password').forEach(btn => {
  btn.addEventListener('click', () => {
    const targetId = btn.getAttribute('data-target');
    const input = document.getElementById(targetId);
    if (!input) return;
    const open = `<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2"><path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z"/><circle cx="12" cy="12" r="3"/></svg>`;
    const closed = `<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2"><path d="M17.94 17.94A10.07 10.07 0 0 1 12 20c-7 0-11-8-11-8a18.45 18.45 0 0 1 5.06-5.94M9.9 4.24A9.12 9.12 0 0 1 12 4c7 0 11 8 11 8a18.5 18.5 0 0 1-2.16 3.19m-6.72-1.07a3 3 0 1 1-4.24-4.24"/><line x1="1" y1="1" x2="23" y2="23"/></svg>`;
    if (input.type === 'password') {
      input.type = 'text';
      btn.innerHTML = closed;
    } else {
      input.type = 'password';
      btn.innerHTML = open;
    }
  });
});

form?.addEventListener('submit', (e) => {
  e.preventDefault();
  const user = document.getElementById('admin-user').value.trim();
  const password = document.getElementById('admin-password').value;
  const cfg = getAdminConfig();

  const okUser = user === cfg.usuario || user === ADMIN_USER;
  const okPass = password === cfg.password || password === ADMIN_PASSWORD;

  if (okUser && okPass) {
    sessionStorage.setItem('ciclosan_admin', 'true');
    window.location.href = 'dashboard.html';
  } else {
    modalDark(`
      <p style="margin-bottom:1.25rem;text-align:center;">Usuario o contraseña incorrectos</p>
      ${MODO_PRUEBA ? `<p style="font-size:0.8rem;color:#94a3b8;text-align:center;margin-bottom:1rem;">Prueba: ${ADMIN_USER} / ${ADMIN_PASSWORD}</p>` : ''}
      <button onclick="document.getElementById('admin-modal-tmp').remove()" style="width:100%;background:#0284c7;color:white;border:none;border-radius:0.75rem;padding:0.85rem;font-weight:600;cursor:pointer;">Entendido</button>
    `);
  }
});

document.getElementById('btn-admin-forgot')?.addEventListener('click', () => {
  const cfg = getAdminConfig();

  modalDark(`
    <h3 style="font-size:1.1rem;font-weight:700;margin-bottom:0.75rem;text-align:center;">Recuperar acceso</h3>
    <p style="color:#94a3b8;font-size:0.9rem;margin-bottom:1.25rem;text-align:center;">¿Qué deseas recuperar?</p>
    <button id="btn-rec-clave" style="width:100%;background:#0284c7;color:white;border:none;border-radius:0.75rem;padding:0.85rem;font-weight:600;cursor:pointer;margin-bottom:0.6rem;">Recuperar clave</button>
    <button id="btn-rec-user" style="width:100%;background:#1e293b;color:#e2e8f0;border:1px solid #334155;border-radius:0.75rem;padding:0.85rem;font-weight:600;cursor:pointer;">Recuperar usuario</button>
  `);

  document.getElementById('btn-rec-clave').onclick = () => enviarRecuperacion('clave', cfg);
  document.getElementById('btn-rec-user').onclick = () => enviarRecuperacion('usuario', cfg);
});

function enviarRecuperacion(tipo, cfg) {
  if (!cfg.email) {
    modalDark(`
      <p style="margin-bottom:1rem;text-align:center;">Aún no hay correo en Ajustes.</p>
      <p style="font-size:0.85rem;color:#94a3b8;margin-bottom:1rem;text-align:center;">Entra al panel y configura tu correo una vez.</p>
      ${MODO_PRUEBA ? `<p style="font-size:0.8rem;color:#38bdf8;text-align:center;margin-bottom:1rem;">Prueba: ${ADMIN_USER} / ${ADMIN_PASSWORD}</p>` : ''}
      <button onclick="document.getElementById('admin-modal-tmp').remove()" style="width:100%;background:#0284c7;color:white;border:none;border-radius:0.75rem;padding:0.85rem;font-weight:600;cursor:pointer;">Entendido</button>
    `);
    return;
  }

  // Como eres el único admin, usamos el correo ya guardado (no pedirlo de nuevo)
  modalDark(`
    <p style="margin-bottom:0.75rem;text-align:center;">Se enviará el enlace para recuperar tu <strong>${tipo}</strong> a:</p>
    <p style="color:#38bdf8;text-align:center;margin-bottom:1rem;font-weight:600;">${cfg.email}</p>
    <p style="font-size:0.8rem;color:#94a3b8;text-align:center;margin-bottom:1rem;">(Envío real cuando conectemos Supabase)</p>
    <button onclick="document.getElementById('admin-modal-tmp').remove()" style="width:100%;background:#0284c7;color:white;border:none;border-radius:0.75rem;padding:0.85rem;font-weight:600;cursor:pointer;">Entendido</button>
  `);
}

if (sessionStorage.getItem('ciclosan_admin') === 'true') {
  window.location.href = 'dashboard.html';
}
