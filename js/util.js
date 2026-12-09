// ========================================
// CicloSan · utilidades compartidas de la app de participantes
// ========================================

// Escapa texto antes de ponerlo dentro de HTML (nombres, textos de la base de datos, etc.)
export function esc(v) {
  return String(v ?? '').replace(/[&<>"'`]/g, (c) => (
    { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;', '`': '&#96;' }[c]));
}

// Número con 2 decimales y formato venezolano (1.234,56)
export function numero(valor) {
  return Number(valor).toLocaleString('es-VE', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
}

// "Bs 1.234,56" o "US$ 100,00" según la moneda del San
export function formatoMonto(moneda, valor) {
  return (moneda === 'USD' ? 'US$ ' : 'Bs ') + numero(valor);
}

// Los errores del servidor llegan como texto con un código en mayúsculas (SAN_LLENO, YA_EN_SAN...)
export function codigoError(error) {
  const m = String(error?.message || '').match(/[A-Z][A-Z_]{3,}/);
  return m ? m[0] : '';
}

// Fecha 'YYYY-MM-DD' de la base de datos → 'DD/MM/YYYY' sin desfase de zona horaria
export function fechaCorta(iso) {
  const p = String(iso || '').split('-');
  return p.length === 3 ? `${p[2]}/${p[1]}/${p[0]}` : '';
}