// Campana de notificaciones del panel de administración.
import { supabase } from './admin-supabase.js';
import { montarCampana } from '../../js/notificaciones.js';

(async function() {
  const ok = await window.adminListo; // lo define admin-session.js
  if (!ok) return;
  const salir = document.getElementById('btn-logout-admin');
  if (!salir) return;
  try {
    const { data } = await supabase.auth.getSession();
    const id = data && data.session && data.session.user && data.session.user.id;
    if (id) montarCampana({ supabase, userId: id, antesDe: salir });
  } catch (_) { /* sin campana si algo falla */ }
})();