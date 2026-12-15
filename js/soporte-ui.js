// ========================================
// CicloSan · tarjeta de Soporte (WhatsApp) dentro de Perfil
// ========================================
// Se carga desde navigation.js y solo aparece en la pantalla de Perfil, al final, debajo de las
// pestañas (fija en la página, no flotante: así no tapa nada). Quien necesite ayuda la busca ahí.
// El número viene de la base de datos (contacto_soporte) y se guarda en la sesión del navegador.
import { obtenerSoporte } from './auth.js';
import { enlaceWhatsapp, telefonoLegible } from './util.js';

const CLAVE = 'ciclosan_soporte_wa';
const PANTALLAS = /\/perfil(\.html)?\/?$/i;   // dónde aparece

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
  if (document.getElementById('tarjeta-soporte')) return;
  const principal = document.querySelector('main');
  if (!principal) return;

  let wa = numeroGuardado();
  if (wa === null) {
    wa = await obtenerSoporte();
    guardarNumero(wa);
  }
  if (!wa) return;                                  // sin número configurado: no se muestra

  const yo = quienSoy();
  const texto = yo ? `Hola, soy ${yo}. Necesito ayuda con CicloSan.` : 'Hola, necesito ayuda con CicloSan.';

  const tarjeta = document.createElement('div');
  tarjeta.id = 'tarjeta-soporte';
  tarjeta.style.cssText = 'margin:1.5rem 0 1rem;padding:1.1rem 1.25rem;background:#0f172a;border:1px solid #1e293b;border-radius:1rem;';

  const titulo = document.createElement('div');
  titulo.textContent = 'Soporte';
  titulo.style.cssText = 'font-weight:700;font-size:1rem;margin-bottom:0.35rem;color:#f1f5f9;';

  const explica = document.createElement('div');
  explica.textContent = '¿Tienes un problema con tu cuenta, un pago o tu San? Escríbenos por WhatsApp (' + telefonoLegible(wa) + ').';
  explica.style.cssText = 'color:#94a3b8;font-size:0.875rem;line-height:1.45;margin-bottom:0.9rem;';

  const boton = document.createElement('a');
  boton.href = enlaceWhatsapp(wa, texto);
  boton.target = '_blank';
  boton.rel = 'noopener';
  boton.setAttribute('aria-label', 'Contactar a soporte por WhatsApp');
  // Logo de WhatsApp (SVG fijo, sin datos de usuarios) + texto
  boton.innerHTML = '<svg viewBox="0 0 24 24" width="22" height="22" fill="#fff" aria-hidden="true" style="flex:none"><path d="M17.472 14.382c-.297-.149-1.758-.867-2.03-.967-.273-.099-.471-.148-.67.15-.197.297-.767.966-.94 1.164-.173.199-.347.223-.644.075-.297-.15-1.255-.463-2.39-1.475-.883-.788-1.48-1.761-1.653-2.059-.173-.297-.018-.458.13-.606.134-.133.298-.347.446-.52.149-.174.198-.298.298-.497.099-.198.05-.371-.025-.52-.075-.149-.669-1.612-.916-2.207-.242-.579-.487-.5-.669-.51-.173-.008-.371-.01-.57-.01-.198 0-.52.074-.792.372-.272.297-1.04 1.016-1.04 2.479 0 1.462 1.065 2.875 1.213 3.074.149.198 2.096 3.2 5.077 4.487.709.306 1.262.489 1.694.625.712.227 1.36.195 1.871.118.571-.085 1.758-.719 2.006-1.413.248-.694.248-1.289.173-1.413-.074-.124-.272-.198-.57-.347m-5.421 7.403h-.004a9.87 9.87 0 01-5.031-1.378l-.361-.214-3.741.982.998-3.648-.235-.374a9.86 9.86 0 01-1.51-5.26c.001-5.45 4.436-9.884 9.888-9.884 2.64 0 5.122 1.03 6.988 2.898a9.825 9.825 0 012.893 6.994c-.003 5.45-4.437 9.884-9.885 9.884m8.413-18.297A11.815 11.815 0 0012.05 0C5.495 0 .16 5.335.157 11.892c0 2.096.547 4.142 1.588 5.945L.057 24l6.305-1.654a11.882 11.882 0 005.683 1.448h.005c6.554 0 11.89-5.335 11.893-11.893a11.821 11.821 0 00-3.48-8.413Z"/></svg><span>Escribir a soporte</span>';
  boton.style.cssText = 'display:flex;align-items:center;justify-content:center;gap:0.6rem;background:#25D366;color:#fff;' +
    'font-weight:600;padding:0.8rem 1rem;border-radius:0.75rem;text-decoration:none;';

  tarjeta.append(titulo, explica, boton);
  principal.append(tarjeta);
})();