// ========================================
// Sesión del Admin en el dashboard
// ========================================
// La página arranca oculta (clase "admin-pendiente" en dashboard.html). Solo se muestra cuando
// Supabase confirma una sesión abierta Y is_admin() devuelve true. Si no, vuelve al login.
// Esto es solo comodidad de pantalla: la seguridad real la aplican el RLS y las funciones del
// servidor, que vuelven a comprobar is_admin() en cada operación.

import { supabase } from './admin-supabase.js';

async function verificar() {
  try {
    const { data } = await supabase.auth.getSession();
    if (!data.session) return false;
    const { data: ok, error } = await supabase.rpc('is_admin');
    return !error && ok === true;
  } catch (_) {
    return false;
  }
}

// Para el resto del panel (admin.js es un script clásico)
window.adminSb = supabase;
window.adminSignOut = async function() {
  try { await supabase.auth.signOut(); } finally { window.location.replace('index.html'); }
};
window.adminListo = verificar().then((ok) => {
  if (ok) {
    sessionStorage.removeItem('ciclosan_admin'); // restos del login antiguo
    document.documentElement.classList.remove('admin-pendiente');
  } else {
    window.location.replace('index.html');
  }
  return ok;
});

// Si la sesión se cierra en otra pestaña, se sale del panel
supabase.auth.onAuthStateChange((evento) => {
  if (evento === 'SIGNED_OUT') window.location.replace('index.html');
});

// La versión mostrada sale del archivo VERSION del sitio (así siempre coincide con lo publicado)
fetch('/VERSION', { cache: 'no-store' })
  .then((r) => (r.ok ? r.text() : ''))
  .then((t) => {
    const v = (t || '').trim();
    if (!/^\d+\.\d+\.\d+$/.test(v)) return;
    document.querySelectorAll('[data-version]').forEach((el) => {
      el.textContent = el.dataset.version === 'corta' ? 'v' + v : 'CicloSan Admin · v' + v;
    });
  })
  .catch(() => { /* se queda con el texto de respaldo */ });