// CicloSan - Pantalla "Nueva clave" (se abre desde el enlace del correo de recuperación)
import { supabase } from './supabase-client.js';

const form = document.getElementById('form');
const sub = document.getElementById('sub');
const msg = document.getElementById('msg');
const btn = document.getElementById('btn');

function esClaveSegura(c) {
  return c.length >= 8 && /[A-Z]/.test(c) && /[a-z]/.test(c) && /\d/.test(c);
}
function decir(t, ok) { msg.textContent = t; msg.className = ok ? 'ok' : 'err'; }

let listo = false;
function habilitar() {
  if (listo) return;
  listo = true;
  sub.textContent = 'Escribe tu nueva clave (mínimo 8 caracteres, con mayúscula, minúscula y número).';
  form.hidden = false;
}

supabase.auth.onAuthStateChange((evento) => {
  if (evento === 'PASSWORD_RECOVERY') habilitar();
});
// Respaldo: si el enlace ya fue procesado, hay sesión de recuperación
supabase.auth.getSession().then(({ data }) => { if (data.session) habilitar(); });
// Supabase deja el motivo del fallo en la dirección del enlace (#error_code=...)
const errUrl = new URLSearchParams(location.hash.replace(/^#/, '')).get('error_code')
            || new URLSearchParams(location.search).get('error_code');
if (errUrl) {
  sub.textContent = '';
  decir(errUrl === 'otp_expired'
    ? 'El enlace ya venció o ya se usó. Pide uno nuevo desde "¿Olvidaste tu clave?" y usa solo el correo más reciente.'
    : 'El enlace no es válido. Pide uno nuevo desde "¿Olvidaste tu clave?".', false);
} else {
  // Espera generosa: con conexión lenta o VPN la verificación puede tardar más de 4 segundos
  setTimeout(() => {
    if (!listo) { sub.textContent = ''; decir('El enlace está tardando más de lo normal en verificarse. Recarga la página; si sigue igual, pide uno nuevo desde "¿Olvidaste tu clave?".', false); }
  }, 25000);
}

form.addEventListener('submit', async (e) => {
  e.preventDefault();
  const p1 = document.getElementById('p1').value;
  const p2 = document.getElementById('p2').value;
  if (!esClaveSegura(p1)) return decir('La clave debe tener mínimo 8 caracteres, mayúscula, minúscula y número', false);
  if (p1 !== p2) return decir('Las claves no coinciden', false);
  btn.disabled = true;
  const { error } = await supabase.auth.updateUser({ password: p1 });
  if (error) {
    btn.disabled = false;
    const m = String(error.message || '').toLowerCase();
    return decir(m.includes('different') ? 'La nueva clave debe ser distinta a la anterior' : 'No se pudo guardar. Pide un enlace nuevo e intenta de nuevo.', false);
  }
  decir('Clave actualizada. Te llevamos al inicio…', true);
  await supabase.auth.signOut();
  setTimeout(() => { location.href = '/index.html'; }, 1500);
});