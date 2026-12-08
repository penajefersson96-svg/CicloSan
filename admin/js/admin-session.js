// ========================================
// Sesión del Admin en el dashboard
// ========================================
// La página arranca oculta (clase "admin-pendiente" en dashboard.html). Solo se muestra cuando
// Supabase confirma una sesión abierta Y is_admin() devuelve true. Si no, vuelve al login.
// Esto es solo comodidad de pantalla: la seguridad real la aplican el RLS y las funciones del
// servidor, que vuelven a comprobar is_admin() en cada operación.

import { supabase } from '../../js/supabase-client.js';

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