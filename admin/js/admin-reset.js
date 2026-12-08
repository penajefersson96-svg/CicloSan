// ========================================
// Nueva clave del Admin (se abre desde el enlace del correo)
// ========================================
// Página exclusiva del administrador: solo acepta enlaces de una cuenta con rol admin y
// trabaja con la sesión separada del panel (admin-supabase.js).

import { supabase } from './admin-supabase.js';

const sub = document.getElementById('sub');
const form = document.getElementById('form');
const msg = document.getElementById('msg');
const detalle = document.getElementById('detalle');
const btn = document.getElementById('btn');

function decir(texto, ok) {
  msg.textContent = texto;
  msg.style.color = ok ? '#34d399' : '#f87171';
}

// Para el admin se exige una clave más fuerte que para los participantes
function esClaveSegura(c) {
  return c.length >= 10 && /[A-Z]/.test(c) && /[a-z]/.test(c) && /\d/.test(c);
}

// Supabase deja el motivo del fallo en la dirección del enlace (#error_code=...)
function codigoDeError() {
  const h = new URLSearchParams(window.location.hash.replace(/^#/, ''));
  const q = new URLSearchParams(window.location.search);
  return h.get('error_code') || q.get('error_code') || h.get('error') || q.get('error') || '';
}

let listo = false;
async function habilitar() {
  if (listo) return;
  listo = true;
  let esAdmin = false;
  try {
    const { data, error } = await supabase.rpc('is_admin');
    esAdmin = !error && data === true;
  } catch (_) { /* se trata como no admin */ }
  if (!esAdmin) {
    sub.textContent = '';
    decir('Este enlace no corresponde a una cuenta de administrador.', false);
    try { await supabase.auth.signOut({ scope: 'local' }); } catch (_) {}
    return;
  }
  sub.textContent = 'Escribe tu nueva clave (mínimo 10 caracteres, con mayúscula, minúscula y número).';
  form.hidden = false;
}

const codigo = codigoDeError();
if (codigo) {
  sub.textContent = '';
  decir(codigo === 'otp_expired' ?
    'El enlace ya venció o ya se usó. Pide uno nuevo y usa solo el correo más reciente.' :
    'El enlace no es válido. Pide uno nuevo desde el acceso del administrador.', false);
  detalle.textContent = 'Código: ' + codigo;
} else {
  // No se llama a Supabase directamente dentro de este callback (puede bloquearse): se difiere
  supabase.auth.onAuthStateChange((evento) => {
    if (evento === 'PASSWORD_RECOVERY') setTimeout(habilitar, 0);
  });
  // Respaldo: si el enlace ya fue procesado, hay sesión de recuperación
  supabase.auth.getSession().then(({ data }) => { if (data.session) habilitar(); });
  // Espera generosa: con conexión lenta o VPN la verificación puede tardar
  setTimeout(() => {
    if (!listo) {
      sub.textContent = '';
      decir('El enlace está tardando más de lo normal en verificarse. Recarga la página; si sigue igual, pide uno nuevo.', false);
    }
  }, 25000);
}

form.addEventListener('submit', async (e) => {
  e.preventDefault();
  const p1 = document.getElementById('p1').value;
  const p2 = document.getElementById('p2').value;
  if (!esClaveSegura(p1)) return decir('La clave debe tener mínimo 10 caracteres, con mayúscula, minúscula y número', false);
  if (p1 !== p2) return decir('Las claves no coinciden', false);
  btn.disabled = true;
  const { error } = await supabase.auth.updateUser({ password: p1 });
  if (error) {
    btn.disabled = false;
    const m = String(error.message || '').toLowerCase();
    return decir(m.includes('different') ? 'La nueva clave debe ser distinta a la anterior' :
      'No se pudo guardar. Pide un enlace nuevo e inténtalo de nuevo.', false);
  }
  decir('Clave actualizada. Te llevamos al acceso del administrador…', true);
  try { await supabase.auth.signOut(); } catch (_) {}
  setTimeout(() => { window.location.href = 'index.html'; }, 1500);
});