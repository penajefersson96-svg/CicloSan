// ========================================
// CicloSan · botón flotante "Soporte" (WhatsApp) para las pantallas del participante
// ========================================
// Se carga desde navigation.js y solo se muestra en las pantallas donde se necesita ayuda:
// Pagos y Perfil (no en la página de inicio, el login ni el Inicio de la app). El número viene de la base de datos (contacto_soporte) y se
// guarda en la sesión del navegador para no pedirlo en cada pantalla.
import { obtenerSoporte } from './auth.js';
import { enlaceWhatsapp } from './util.js';

const CLAVE = 'ciclosan_soporte_wa';
const PANTALLAS = /\/(pagos|perfil)(\.html)?\/?$/i;   // dónde aparece el botón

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
  if (!PANTALLAS.test(window.location.pathname)) return;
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
  // Logo de WhatsApp (SVG fijo, sin datos de usuarios) + texto
  a.innerHTML = '<svg viewBox="0 0 24 24" width="22" height="22" fill="#fff" aria-hidden="true" style="flex:none"><path d="M17.472 14.382c-.297-.149-1.758-.867-2.03-.967-.273-.099-.471-.148-.67.15-.197.297-.767.966-.94 1.164-.173.199-.347.223-.644.075-.297-.15-1.255-.463-2.39-1.475-.883-.788-1.48-1.761-1.653-2.059-.173-.297-.018-.458.13-.606.134-.133.298-.347.446-.52.149-.174.198-.298.298-.497.099-.198.05-.371-.025-.52-.075-.149-.669-1.612-.916-2.207-.242-.579-.487-.5-.669-.51-.173-.008-.371-.01-.57-.01-.198 0-.52.074-.792.372-.272.297-1.04 1.016-1.04 2.479 0 1.462 1.065 2.875 1.213 3.074.149.198 2.096 3.2 5.077 4.487.709.306 1.262.489 1.694.625.712.227 1.36.195 1.871.118.571-.085 1.758-.719 2.006-1.413.248-.694.248-1.289.173-1.413-.074-.124-.272-.198-.57-.347m-5.421 7.403h-.004a9.87 9.87 0 01-5.031-1.378l-.361-.214-3.741.982.998-3.648-.235-.374a9.86 9.86 0 01-1.51-5.26c.001-5.45 4.436-9.884 9.888-9.884 2.64 0 5.122 1.03 6.988 2.898a9.825 9.825 0 012.893 6.994c-.003 5.45-4.437 9.884-9.885 9.884m8.413-18.297A11.815 11.815 0 0012.05 0C5.495 0 .16 5.335.157 11.892c0 2.096.547 4.142 1.588 5.945L.057 24l6.305-1.654a11.882 11.882 0 005.683 1.448h.005c6.554 0 11.89-5.335 11.893-11.893a11.821 11.821 0 00-3.48-8.413Z"/></svg><span>Soporte</span>';
  a.style.cssText = 'position:fixed;right:1rem;bottom:5.5rem;z-index:45;background:#25D366;color:#fff;display:flex;align-items:center;gap:0.5rem;' +
    'padding:0.6rem 1rem;border-radius:999px;font-weight:600;font-size:0.9rem;text-decoration:none;' +
    'box-shadow:0 4px 14px rgba(0,0,0,0.45);';
  document.body.appendChild(a);
})();