// ========================================
// Autenticación del Admin (Supabase)
// ========================================
// El acceso se concede SOLO si Supabase confirma la sesión y la función is_admin() devuelve
// true (rol 'admin' activo en profiles). Esta pantalla no decide nada por sí sola: los permisos
// reales los aplica el servidor (RLS y funciones) en cada operación.

import { supabase } from './admin-supabase.js';

const form = document.getElementById('admin-login-form');
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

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

function cerrarModal() {
  document.getElementById('admin-modal-tmp')?.remove();
}

// Mensaje de una sola línea con botón "Entendido" (el texto se inserta como texto, nunca como HTML)
function modalAviso(texto) {
  modalDark(`
    <p id="admin-aviso-txt" style="margin-bottom:1.25rem;text-align:center;"></p>
    <button id="admin-aviso-ok" style="width:100%;background:#0284c7;color:white;border:none;border-radius:0.75rem;padding:0.85rem;font-weight:600;cursor:pointer;">Entendido</button>
  `);
  document.getElementById('admin-aviso-txt').textContent = texto;
  document.getElementById('admin-aviso-ok').onclick = cerrarModal;
}

function mensajeLogin(error) {
  const m = String(error?.message || '').toLowerCase();
  if (m.includes('invalid login credentials')) return 'Correo o contraseña incorrectos';
  if (m.includes('email not confirmed')) return 'Debes confirmar tu correo antes de entrar';
  if (error?.status === 429 || m.includes('rate limit')) return 'Demasiados intentos. Espera unos minutos e inténtalo de nuevo';
  return 'No se pudo iniciar sesión. Revisa tu conexión e inténtalo de nuevo';
}

// La verdad la tiene el servidor: is_admin() mira el rol en la base de datos
async function esAdmin() {
  const { data, error } = await supabase.rpc('is_admin');
  return !error && data === true;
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

form?.addEventListener('submit', async (e) => {
  e.preventDefault();
  const email = document.getElementById('admin-user').value.trim().toLowerCase();
  const password = document.getElementById('admin-password').value;
  const btn = form.querySelector('button[type="submit"]');
  const textoBtn = btn ? btn.textContent : '';

  if (!EMAIL_RE.test(email)) {
    modalAviso('Escribe el correo del administrador');
    return;
  }
  if (btn) { btn.disabled = true; btn.textContent = 'Entrando…'; }

  try {
    const { error } = await supabase.auth.signInWithPassword({ email, password });
    if (error) throw error;

    if (!(await esAdmin())) {
      await supabase.auth.signOut();
      modalAviso('Esta cuenta no tiene permisos de administrador');
      return;
    }
    window.location.href = 'dashboard.html';
  } catch (err) {
    modalAviso(mensajeLogin(err));
  } finally {
    if (btn) { btn.disabled = false; btn.textContent = textoBtn; }
  }
});

let enviandoRecuperacion = false;
document.getElementById('btn-admin-forgot')?.addEventListener('click', async () => {
  if (enviandoRecuperacion) return;
  enviandoRecuperacion = true;
  try {
    // El servidor envía el enlace al correo del administrador y lo manda a admin/reset.html.
    // El correo nunca pasa por esta pantalla: solo se cambia desde adentro del panel.
    const { data, error } = await supabase.rpc('admin_solicitar_recuperacion');
    if (error) throw error;
    if (data === 'enviado') {
      modalAviso('Enviamos el enlace al correo del administrador. Ábrelo desde ese correo y usa solo el más reciente.');
    } else if (data === 'espera') {
      modalAviso('Ya se envió un enlace hace unos minutos. Revisa el correo del administrador (también la carpeta de spam) y usa el más reciente. Si no llegó, espera unos minutos y vuelve a intentarlo.');
    } else {
      modalAviso('No se pudo enviar el enlace en este momento. Inténtalo de nuevo más tarde.');
    }
  } catch (_) {
    modalAviso('No se pudo enviar el enlace. Revisa tu conexión e inténtalo de nuevo.');
  } finally {
    enviandoRecuperacion = false;
  }
});

// Si ya hay una sesión de administrador abierta, entra directo al panel
(async () => {
  try {
    const { data } = await supabase.auth.getSession();
    if (data.session && (await esAdmin())) window.location.replace('dashboard.html');
  } catch (_) { /* se queda en el login */ }
})();