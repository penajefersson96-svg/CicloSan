// ========================================
// CicloSan Admin · Lógica pura de los Sanes (sin HTML ni Supabase)
// Se prueba con: node --test tests/admin-sanes-core.test.mjs
// ========================================

// Escapa texto antes de meterlo en HTML (regla de seguridad: todo dato dinámico pasa por aquí)
export function esc(v) {
  return String(v ?? '').replace(/[&<>"'`]/g, (c) => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;', '`': '&#96;'
  }[c]));
}

// Los mismos porcentajes que usa el servidor (crear_san / editar_san). Aquí solo se muestran.
export const PORCENTAJE_FRACCIONADA = 0.15;
export const PORCENTAJE_UNICA = 0.13;

export function round2(n) {
  return Math.round((Number(n) + Number.EPSILON) * 100) / 100;
}

export function maxMiembros(tipo) {
  return tipo === 'rapido' ? 5 : tipo === 'prueba' ? 1 : 10;
}

export function simbolo(moneda) {
  return moneda === 'USD' ? 'US$' : 'Bs';
}

export function formatNumero(n) {
  const x = Number(n);
  return (isFinite(x) ? x : 0).toLocaleString('es-VE', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
}

export function formatMoney(amount, moneda = 'VES') {
  return simbolo(moneda) + ' ' + formatNumero(amount);
}

// Mientras se escribe: 12345 → "123,45" (los dígitos se interpretan como centavos)
export function formatMontoInput(value) {
  const digitos = String(value ?? '').replace(/\D/g, '').slice(0, 13);
  if (digitos === '') return '';
  return formatNumero(parseInt(digitos, 10) / 100);
}

// "1.234,50" → 1234.5
export function parseMonto(formateado) {
  if (!formateado) return 0;
  const n = parseFloat(String(formateado).replace(/\./g, '').replace(',', '.'));
  return isFinite(n) ? n : 0;
}

// Tasa escrita a mano: acepta "936,35" y "936.35" (y "1.234,56"). Devuelve NaN si no es válida.
export function parseTasa(texto) {
  const t = String(texto ?? '').trim().replace(/\s/g, '');
  if (t === '') return NaN;
  const normalizado = t.includes(',') ? t.replace(/\./g, '').replace(',', '.') : t;
  if (!/^\d+(\.\d+)?$/.test(normalizado)) return NaN;
  return round2(parseFloat(normalizado));
}

export function comisiones(monto) {
  const m = Number(monto) || 0;
  return { fraccionada: round2(m * PORCENTAJE_FRACCIONADA), unica: round2(m * PORCENTAJE_UNICA) };
}

export function cuotaBase(monto, tipo) {
  return round2((Number(monto) || 0) / maxMiembros(tipo));
}

// "2026-12-07" → "07/12/2026" (sin pasar por Date para no correr el día por zona horaria)
export function formatFecha(iso) {
  const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(String(iso ?? ''));
  return m ? `${m[3]}/${m[2]}/${m[1]}` : '—';
}

export function labelEstado(estado) {
  const e = String(estado ?? '');
  return e.charAt(0).toUpperCase() + e.slice(1);
}

// Fila de la tabla "sanes" de Supabase → objeto que usa el panel
export function mapSan(row) {
  return {
    id: row.id,
    nombre: row.nombre,
    tipo: row.tipo,
    monto: Number(row.monto),
    maxMiembros: row.max_miembros,
    miembros: row.miembros || 0,
    lleno: !!row.lleno,
    estado: row.estado,
    fechaInicio: row.fecha_inicio || null,
    comisionFraccionada: Number(row.comision_fraccionada),
    comisionUnica: Number(row.comision_unica),
    esCopia: !!row.es_copia,
    moneda: row.moneda || 'VES',
    paisCodigo: row.pais_codigo || 'VE',
    createdAt: row.created_at
  };
}

// Las 3 secciones de la pestaña Sanes
export function clasificarSanes(sanes) {
  return {
    disponibles: sanes.filter((s) => s.estado === 'abierto' && s.miembros === 0),
    llenado: sanes.filter((s) => s.estado === 'abierto' && s.miembros > 0),
    activos: sanes.filter((s) => s.estado === 'activo')
  };
}

// Mismos criterios que _texto_seguro del servidor
export function textoSeguro(t, max) {
  const s = String(t ?? '').trim();
  return s.length >= 1 && s.length <= max && !/[<>&"`{}\\]/.test(s) && !/[\u0000-\u001f\u007f]/.test(s);
}

export function validarFormularioSan({ nombre, tipo, monto, moneda }) {
  if (!textoSeguro(nombre, 60)) {
    return 'Escribe un nombre de máximo 60 caracteres, sin los símbolos < > & " ` { } \\';
  }
  if (tipo !== 'rapido' && tipo !== 'lento' && tipo !== 'prueba') return 'Elige el tipo de San';
  if (moneda !== 'VES' && moneda !== 'USD') return 'Elige la moneda del San';
  if (!(Number(monto) >= 0.01)) return 'Escribe un monto mayor a cero';
  if (Number(monto) >= 100000000000) return 'El monto es demasiado grande';
  return null;
}

// Códigos de error del servidor → mensaje para el admin (nunca se muestra el texto crudo del servidor)
export const MENSAJES_ERROR = {
  NO_ADMIN: 'Tu cuenta no tiene permiso para hacer esto. Vuelve a iniciar sesión.',
  NO_AUTH: 'Tu sesión venció. Vuelve a iniciar sesión.',
  NO_ENCONTRADO: 'No se encontró el registro. Actualiza la pantalla e intenta de nuevo.',
  NOMBRE_INVALIDO: 'El nombre no es válido: máximo 60 caracteres y sin los símbolos < > & " ` { } \\',
  TIPO_INVALIDO: 'El tipo de San no es válido',
  MONEDA_INVALIDA: 'La moneda del San no es válida',
  USD_SOLO_VENEZUELA: 'Los Sanes en dólares solo existen para Venezuela',
  MONTO_INVALIDO: 'El monto no es válido',
  PAIS_NO_DISPONIBLE: 'El país no está disponible',
  SAN_NO_EDITABLE: 'Solo se puede editar un San que todavía está abierto',
  SAN_CON_PARTICIPANTES: 'No se puede editar un San que ya tiene participantes',
  SAN_NO_DISPONIBLE: 'Este San ya no está abierto',
  SAN_INCOMPLETO: 'El San aún no está lleno',
  SAN_ACTIVO_NO_SE_ELIMINA: 'No se puede eliminar un San activo porque ya tiene pagos',
  FECHA_INVALIDA: 'La fecha no es válida: no puede ser anterior a hoy',
  TASA_INVALIDA: 'La tasa no es válida',
  CAMPO_PROTEGIDO: 'Ese dato no se puede modificar',
  pais_pagos_texto_seguro: 'Los datos de pago tienen símbolos no permitidos o son demasiado largos'
};

export function mensajeError(err) {
  const crudo = String(err?.message ?? err ?? '');
  for (const [codigo, texto] of Object.entries(MENSAJES_ERROR)) {
    if (crudo.includes(codigo)) return texto;
  }
  return 'No se pudo completar la acción. Intenta de nuevo.';
}

// Nombre del tipo de San para mostrar en el panel ("larga" agrega la cantidad de personas)
export function etiquetaTipo(tipo, larga = false) {
  const n = maxMiembros(tipo);
  const base = { rapido: 'Rápido', lento: 'Lento', prueba: 'Prueba' }[tipo] || String(tipo || '');
  return larga ? `${base} (${n} ${n === 1 ? 'persona' : 'personas'})` : `${base} (${n})`;
}