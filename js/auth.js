// ========================================
// CicloSan - Autenticación con Supabase
// Los usuarios entran con su CORREO. Los datos viven en Supabase;
// "ciclosan_current_user" es solo una copia local para que la pantalla cargue rápido.
// ========================================
import { supabase } from './supabase-client.js';

const CACHE = 'ciclosan_current_user';
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

import { telefonoLegible } from './util.js';

// Número de soporte (público a propósito: lo necesita quien tiene la cuenta bloqueada)
export async function obtenerSoporte() {
  try {
    const { data, error } = await supabase.rpc('contacto_soporte');
    return error ? '' : String((data && data.whatsapp) || '');
  } catch (_) { return ''; }
}
// Error de cuenta bloqueada: lleva el número de soporte para que la pantalla muestre el botón de WhatsApp
async function errorBloqueada() {
  const wa = await obtenerSoporte();
  const e = new Error('Tu cuenta está bloqueada. Para recuperarla, contacta a soporte' +
                      (wa ? ' por WhatsApp: ' + telefonoLegible(wa) : '') + '.');
  e.cuentaBloqueada = true;
  e.soporte = wa;
  return e;
}

function traducirError(error) {
  const m = String((error && (error.message || error.code)) || '').toLowerCase();
  if (m.includes('invalid login')) return 'Correo o contraseña incorrectos';
  if (m.includes('banned')) return 'Tu cuenta está bloqueada. Para recuperarla, contacta al administrador.';
  if (m.includes('cedula_bloqueada')) return 'No se puede crear una cuenta con esa cédula. Si crees que es un error, contacta al administrador.';
  if (m.includes('nombre_invalido')) return 'El nombre y el apellido no pueden llevar símbolos (< > & " ` { } \\).';
  if (m.includes('pais_no_disponible')) return 'CicloSan todavía no está disponible en ese país.';
  if (m.includes('email not confirmed')) return 'Debes confirmar tu correo. Revisa tu bandeja de entrada (y spam).';
  if (m.includes('already registered') || m.includes('already been registered')) return 'Ya existe una cuenta con esos datos';
  if (m.includes('rate limit') || m.includes('too many') || m.includes('security purposes')) return 'Demasiados intentos. Espera unos minutos e intenta de nuevo.';
  if (m.includes('database error saving new user')) return 'No pudimos crear la cuenta. Revisa tus datos e intenta de nuevo.';
  if (m.includes('same password') || m.includes('different from the old')) return 'La nueva clave debe ser distinta a la actual';
  if (m.includes('failed to fetch') || m.includes('network')) return 'Sin conexión. Revisa tu internet e intenta de nuevo.';
  if (m.includes('bloqueado')) return 'Esta información está bloqueada. Pide al administrador que habilite la edición.';
  if (m.includes('datos_invalidos')) return 'Hay símbolos que no se permiten (< > & " ` { } \\). Quítalos e intenta de nuevo.';
  if (m.includes('datos_incompletos')) return 'Completa todos los campos';
  const codigo = [error && error.status, error && error.code].filter(Boolean).join(' ');
  return 'Ocurrió un error inesperado. Intenta de nuevo.' + (codigo ? ' (código: ' + codigo + ')' : '');
}

// Convierte la fila de la base de datos al formato que ya usa el resto de la app
function mapProfile(p) {
  const vacio = (o) => !o || Object.keys(o).length === 0;
  return {
    id: p.id,
    nombre: p.nombre,
    apellido: p.apellido,
    cedula: p.cedula,
    telefono: p.telefono,
    email: p.email,
    pais: p.pais,
    direccion: vacio(p.direccion) ? undefined : p.direccion,
    datosBancarios: vacio(p.datos_bancarios) ? undefined : p.datos_bancarios,
    permisosEdicion: p.permisos_edicion || {},
    role: p.role,
    estado: p.estado,
    bloqueado: p.estado === 'bloqueado',
    eliminado: p.estado === 'eliminado',
    terminosAceptados: p.terminos || null,
    createdAt: p.created_at
  };
}

function guardarCache(user) {
  try { localStorage.setItem(CACHE, JSON.stringify(user)); } catch (e) {}
}
function leerCache() {
  try { return JSON.parse(localStorage.getItem(CACHE) || 'null'); } catch (e) { return null; }
}

async function cargarPerfil(uid) {
  const { data, error } = await supabase.from('profiles').select('*').eq('id', uid).maybeSingle();
  if (error) throw error;
  return data ? mapProfile(data) : null;
}

/** Registrar nuevo usuario */
export async function register({ nombre, apellido, cedula, telefono, password, email, pais, referredBy }) {
  const emailNorm = String(email || '').trim().toLowerCase();
  if (!EMAIL_RE.test(emailNorm)) throw new Error('El correo es obligatorio y debe ser válido');
  const ced = String(cedula || '').trim().toUpperCase();
  const tel = String(telefono || '').replace(/\D/g, '');

  const { data: disp, error: e1 } = await supabase.rpc('registro_disponible', {
    p_cedula: ced, p_telefono: tel, p_email: emailNorm
  });
  if (e1) throw new Error(traducirError(e1));
  if (disp === 'bloqueado') throw new Error('Este documento no puede registrarse en CicloSan');
  if (disp === 'duplicado') throw new Error('Ya existe una cuenta con esa cédula, teléfono o correo');

  const { data, error } = await supabase.auth.signUp({
    email: emailNorm,
    password,
    options: {
      emailRedirectTo: location.origin + '/index.html',
      data: {
        nombre: String(nombre || '').trim(),
        apellido: String(apellido || '').trim(),
        cedula: ced,
        telefono: tel,
        pais: pais || 'Venezuela',
        referido_codigo: referredBy || '',
        terminos: { version: '1.0' }
      }
    }
  });
  if (error) throw new Error(traducirError(error));
  // Correo ya registrado: Supabase responde "éxito" pero sin identidades
  if (data.user && Array.isArray(data.user.identities) && data.user.identities.length === 0) {
    throw new Error('Ya existe una cuenta con esos datos');
  }
  return { necesitaConfirmar: !data.session };
}

/** Iniciar sesión con correo y clave */
export async function login(identifier, password) {
  const emailNorm = String(identifier || '').trim().toLowerCase();
  if (!EMAIL_RE.test(emailNorm)) throw new Error('Escribe el correo con el que te registraste');

  const { data, error } = await supabase.auth.signInWithPassword({ email: emailNorm, password });
  if (error) {
    // Supabase rechaza con "User is banned" a las cuentas bloqueadas o eliminadas
    if (/banned/i.test(String(error.message || error.code || ''))) throw await errorBloqueada();
    throw new Error(traducirError(error));
  }

  const user = await cargarPerfil(data.user.id);
  if (!user || user.estado !== 'activo') {
    const bloqueada = !!user && user.estado === 'bloqueado';
    await supabase.auth.signOut();
    localStorage.removeItem(CACHE);
    throw bloqueada ? await errorBloqueada() : new Error('Esta cuenta fue deshabilitada y no puede iniciar sesión');
  }
  if (user.role === 'admin') {
    // scope local: no se cierra la sesión del panel de administración (es otra sesión)
    await supabase.auth.signOut({ scope: 'local' });
    localStorage.removeItem(CACHE);
    throw new Error('Esta cuenta es de administración y no se usa aquí. Entra por el panel de administración.');
  }
  guardarCache(user);
  return { user };
}

/** Sesión actual (null si no hay). Siempre refresca el perfil desde Supabase. */
export async function getCurrentSession() {
  const { data } = await supabase.auth.getSession();
  const session = data && data.session;
  if (!session) {
    localStorage.removeItem(CACHE);
    return null;
  }
  try {
    const user = await cargarPerfil(session.user.id);
    if (!user || user.estado !== 'activo') {
      await supabase.auth.signOut();
      localStorage.removeItem(CACHE);
      return null;
    }
    if (user.role === 'admin') {
      await supabase.auth.signOut({ scope: 'local' });
      localStorage.removeItem(CACHE);
      return null;
    }
    guardarCache(user);
    return { user };
  } catch (e) {
    // Sin internet: usar la copia local si es de la misma persona
    const c = leerCache();
    return c && c.id === session.user.id ? { user: c } : null;
  }
}

export async function refreshProfile() {
  const s = await getCurrentSession();
  return s ? s.user : null;
}

/** Cerrar sesión */
export async function logout() {
  try { await supabase.auth.signOut(); } catch (e) {}
  localStorage.removeItem(CACHE);
}

/** Enviar enlace para cambiar la clave */
export async function sendRecovery(email) {
  const emailNorm = String(email || '').trim().toLowerCase();
  if (!EMAIL_RE.test(emailNorm)) throw new Error('Escribe un correo válido');
  const { error } = await supabase.auth.resetPasswordForEmail(emailNorm, { redirectTo: location.origin + '/reset.html' });
  if (error) throw new Error(traducirError(error));
}

/** Cambiar clave estando dentro (verifica la clave actual primero) */
export async function changePassword(actual, nueva) {
  const { data } = await supabase.auth.getSession();
  const email = data && data.session && data.session.user.email;
  if (!email) throw new Error('Sesión vencida. Inicia sesión de nuevo.');
  const { error: e1 } = await supabase.auth.signInWithPassword({ email, password: actual });
  if (e1) throw new Error('La clave actual es incorrecta');
  const { error: e2 } = await supabase.auth.updateUser({ password: nueva });
  if (e2) throw new Error(traducirError(e2));
}

/** Cambiar el correo (Supabase envía un enlace de confirmación) */
export async function updateEmail(nuevo) {
  const emailNorm = String(nuevo || '').trim().toLowerCase();
  if (!EMAIL_RE.test(emailNorm)) throw new Error('Escribe un correo válido');
  const { error } = await supabase.auth.updateUser({ email: emailNorm }, { emailRedirectTo: location.origin + '/index.html' });
  if (error) throw new Error(traducirError(error));
}

export async function saveDireccion({ estado, municipio, ciudad, detalle }) {
  const { error } = await supabase.rpc('guardar_direccion', { p_estado: estado, p_municipio: municipio, p_ciudad: ciudad, p_detalle: detalle });
  if (error) throw new Error(traducirError(error));
}

export async function saveBancarios({ telefono, banco, cuenta }) {
  const { error } = await supabase.rpc('guardar_datos_bancarios', { p_telefono: telefono, p_banco: banco, p_cuenta: cuenta });
  if (error) throw new Error(traducirError(error));
}

export async function saveTelefono(telefono) {
  const { error } = await supabase.rpc('actualizar_telefono', { p_telefono: telefono });
  if (error) throw new Error(traducirError(error));
}