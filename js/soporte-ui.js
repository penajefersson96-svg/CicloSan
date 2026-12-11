// ========================================
// CicloSan · botón flotante "Soporte" (WhatsApp) para las pantallas del participante
// ========================================
// Se carga desde navigation.js. El número viene de la base de datos (contacto_soporte) y se
// guarda en la sesión del navegador para no pedirlo en cada pantalla.
import { obtenerSoporte } from './auth.js';
import { enlaceWhatsapp } from './util.js';

const CLAVE = 'ciclosan_soporte_wa';

function numeroGuardado() {
  try { return sessionStorage.getItem(CLAVE); } catch (_) { return null; }
}
function guardarNumero(n) {
  try { sessionStorage.setItem(CLAVE, n); } catch (_) { /* sin almacenamiento */ }
}
// Nombre y documento del usuario, leídos de la copia local (sin pedir nada a la red)
function quienSoy() {
  try {
    const u = JSON.parse(localStorage.getItem('ciclosan_current_user') || 'null');
    return u && u.nombre ? `${u.nombre} ${u.apellido || ''} (documento ${u.cedula || ''})`.replace(/\s+/g, ' ') : '';
  } catch (_) { return ''; }
}

(async function montar() {
  if (document.getElementById('btn-soporte-flotante')) return;
  let wa = numeroGuardado();
  if (wa === null) {
    wa = await obtenerSoporte();
    guardarNumero(wa);
  }
  if (!wa) return;                                  // sin número configurado: no se muestra

  const yo = quienSoy();
  const texto = yo ? `Hola, soy ${yo}. Necesito ayuda con CicloSan.` : 'Hola, necesito ayuda con CicloSan.';
  const a = document.createElement('a');
  a.id = 'btn-soporte-flotante';
  a.href = enlaceWhatsapp(wa, texto);
  a.target = '_blank';
  a.rel = 'noopener';
  a.setAttribute('aria-label', 'Contactar a soporte por WhatsApp');
  a.textContent = '💬 Soporte';
  a.style.cssText = 'position:fixed;right:1rem;bottom:5.5rem;z-index:45;background:#059669;color:#fff;' +
    'padding:0.6rem 1rem;border-radius:999px;font-weight:600;font-size:0.9rem;text-decoration:none;' +
    'box-shadow:0 4px 14px rgba(0,0,0,0.45);';
  document.body.appendChild(a);
})();