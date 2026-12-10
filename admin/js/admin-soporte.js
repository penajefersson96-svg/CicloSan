// ========================================
// CicloSan Admin · contacto de soporte (WhatsApp) en Ajustes
// ========================================
// Es el número que ven las personas con la cuenta bloqueada para contactarte.
import { supabase } from './admin-supabase.js';
import { esc } from './admin-sanes-core.js';

const $ = (id) => document.getElementById(id);
const aviso = (texto) => window.mostrarAvisoAdmin(esc(texto));

// '584242300131' → '0424-2300131'
function legible(d) {
  const n = String(d || '').replace(/\D/g, '');
  return n.startsWith('58') && n.length === 12 ? '0' + n.slice(2, 5) + '-' + n.slice(5) : n;
}

async function cargarSoporte() {
  const campo = $('soporte-whatsapp');
  if (!campo) return;
  const { data, error } = await supabase.rpc('contacto_soporte');
  campo.value = error ? '' : legible(data?.whatsapp);
}

window.guardarContactoSoporte = async function() {
  const { error } = await supabase.rpc('guardar_contacto_soporte', { p_whatsapp: $('soporte-whatsapp').value.trim() });
  if (error) {
    return aviso(/TELEFONO_INVALIDO/.test(String(error.message)) ?
      'Escribe un número válido, con el código de operadora (ejemplo: 0424-2300131).' :
      'No se pudo guardar el contacto. Inténtalo de nuevo.');
  }
  await cargarSoporte();
  aviso('Contacto de soporte guardado.');
};

// Cuando se abre Ajustes, además de lo suyo, se carga el contacto
const base = window.cargarAjustesAdmin;
window.cargarAjustesAdmin = async function() {
  if (base) await base();
  await cargarSoporte();
};

(async function iniciar() {
  const ok = await window.adminListo;
  if (!ok) return;
  if ($('tab-ajustes')?.classList.contains('active')) cargarSoporte();
})();