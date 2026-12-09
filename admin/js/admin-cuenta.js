// ========================================
// CicloSan Admin · Seguridad de la cuenta (Ajustes): cambiar clave y cambiar correo
// ========================================
// Cada cambio pide primero la clave actual (se verifica con Supabase). El correo NO cambia
// al instante: Supabase manda un mensaje de confirmación y el cambio se aplica cuando se
// confirma, así un error de tipeo no puede dejarte sin acceso.
import { supabase } from './admin-supabase.js';
import { esc } from './admin-sanes-core.js';

const $ = (id) => document.getElementById(id);
// mostrarAvisoAdmin (de admin.js) inserta HTML: todo texto pasa por esc()
const aviso = (texto) => window.mostrarAvisoAdmin(esc(texto));
// Sin símbolos de código (< > & " ' `) además de los espacios
const EMAIL_RE = /^[^\s@<>&"'`]+@[^\s@<>&"'`]+\.[^\s@<>&"'`]{2,}$/;

// Misma regla que la página de nueva clave del admin
function claveSegura(c) {
  return c.length >= 10 && /[A-Z]/.test(c) && /[a-z]/.test(c) && /\d/.test(c);
}

function esLimite(error) {
  return error?.status === 429 || /rate limit|too many/i.test(String(error?.message || ''));
}

function limpiarClaves() {
  for (const id of ['cuenta-clave-actual', 'cuenta-clave-nueva', 'cuenta-clave-repite']) {
    if ($(id)) $(id).value = '';
  }
}

// Verifica que quien está frente al panel conoce la clave actual. Devuelve el correo de la sesión o null.
async function confirmarClaveActual() {
  const clave = $('cuenta-clave-actual').value;
  if (!clave) { aviso('Escribe tu clave actual para confirmar que eres tú.'); return null; }
  const { data } = await supabase.auth.getSession();
  const email = data?.session?.user?.email;
  if (!email) { aviso('Tu sesión venció. Vuelve a iniciar sesión.'); return null; }
  const { error } = await supabase.auth.signInWithPassword({ email, password: clave });
  if (error) {
    aviso(esLimite(error) ? 'Demasiados intentos. Espera unos minutos e inténtalo de nuevo.' : 'La clave actual no es correcta.');
    return null;
  }
  return email;
}

function bloquear(id, valor) { const b = $(id); if (b) b.disabled = valor; }

window.cambiarClaveAdmin = async function() {
  const nueva = $('cuenta-clave-nueva').value;
  const repite = $('cuenta-clave-repite').value;
  if (!claveSegura(nueva)) return aviso('La clave nueva debe tener mínimo 10 caracteres, con mayúscula, minúscula y número.');
  if (nueva !== repite) return aviso('Las claves nuevas no coinciden.');
  if (nueva === $('cuenta-clave-actual').value) return aviso('La clave nueva debe ser distinta a la actual.');
  
  bloquear('btn-cambiar-clave', true);
  try {
    if (!(await confirmarClaveActual())) return;
    const { error } = await supabase.auth.updateUser({ password: nueva });
    if (error) {
      const m = String(error.message || '').toLowerCase();
      return aviso(m.includes('different') ? 'La clave nueva debe ser distinta a la anterior.' :
        esLimite(error) ? 'Demasiados intentos. Espera unos minutos e inténtalo de nuevo.' :
        'No se pudo cambiar la clave. Inténtalo de nuevo.');
    }
    try { await supabase.auth.signOut({ scope: 'others' }); } catch (_) { /* opcional */ }
    limpiarClaves();
    aviso('Clave cambiada. Se cerró la sesión del panel en los demás dispositivos.');
  } finally {
    bloquear('btn-cambiar-clave', false);
  }
};

window.cambiarCorreoAdmin = async function() {
  const nuevo = $('cuenta-correo-nuevo').value.trim().toLowerCase();
  if (!EMAIL_RE.test(nuevo)) return aviso('Escribe un correo válido.');
  if (nuevo === ($('cuenta-email').textContent || '').trim().toLowerCase()) return aviso('Ese ya es tu correo actual.');
  
  bloquear('btn-cambiar-correo', true);
  try {
    if (!(await confirmarClaveActual())) return;
    // Al confirmar el mensaje, el enlace vuelve al acceso del administrador
    const emailRedirectTo = new URL('index.html', window.location.href).href;
    const { error } = await supabase.auth.updateUser({ email: nuevo }, { emailRedirectTo });
    if (error) {
      const m = String(error.message || '').toLowerCase();
      return aviso(error.code === 'email_exists' || m.includes('already') || m.includes('registered') ?
        'Ese correo ya lo usa otra cuenta.' :
        esLimite(error) ? 'Se pidieron demasiados cambios. Espera unos minutos e inténtalo de nuevo.' :
        'No se pudo pedir el cambio de correo. Inténtalo de nuevo.');
    }
    limpiarClaves();
    $('cuenta-correo-nuevo').value = '';
    $('cuenta-pendiente').textContent = 'Cambio pendiente de confirmar: ' + nuevo;
    aviso('Te enviamos un mensaje de confirmación a ' + nuevo + ' (y puede que otro al correo actual). ' +
      'El correo cambia cuando confirmes; hasta entonces sigues entrando con el actual.');
  } finally {
    bloquear('btn-cambiar-correo', false);
  }
};

(async function iniciar() {
  const ok = await window.adminListo; // lo define admin-session.js
  if (!ok) return;
  try {
    const { data } = await supabase.auth.getUser();
    const user = data?.user;
    if (user) {
      $('cuenta-email').textContent = user.email || '';
      if (user.new_email) $('cuenta-pendiente').textContent = 'Cambio pendiente de confirmar: ' + user.new_email;
    }
  } catch (_) { /* se queda con los puntos suspensivos */ }
})();