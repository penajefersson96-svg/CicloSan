// Pone la campana en las pantallas del participante (se carga desde navigation.js).
// Solo aparece donde hay botón "Salir" (es decir, con la sesión abierta), no en el inicio ni el login.
import { supabase } from './supabase-client.js';
import { montarCampana } from './notificaciones.js';

(async function() {
  const salir = document.getElementById('btn-logout');
  if (!salir) return;
  try {
    const { data } = await supabase.auth.getSession(); // lee la sesión guardada, sin pedir nada a la red
    const id = data && data.session && data.session.user && data.session.user.id;
    if (id) montarCampana({ supabase, userId: id, antesDe: salir });
  } catch (_) { /* sin campana si algo falla */ }
})();