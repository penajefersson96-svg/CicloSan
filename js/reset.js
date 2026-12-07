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
setTimeout(() => {
  if (!listo) { sub.textContent = ''; decir('El enlace no es válido o ya venció. Pide uno nuevo desde "¿Olvidaste tu clave?".', false); }
}, 4000);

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
