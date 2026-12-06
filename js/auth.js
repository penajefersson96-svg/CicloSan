// ========================================
// CicloSan - Autenticación (modo prueba con localStorage)
// ========================================

// Obtener todos los usuarios guardados
function getUsers() {
  return JSON.parse(localStorage.getItem('ciclosan_users') || '[]');
}

function saveUsers(users) {
  localStorage.setItem('ciclosan_users', JSON.stringify(users));
}

/**
 * Registrar nuevo usuario (localStorage)
 */
export async function register({ nombre, apellido, cedula, telefono, password, email, pais, referredBy, aceptoTerminos }) {
  const users = getUsers();
  
  const emailNorm = String(email || '').trim().toLowerCase();
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(emailNorm)) {
    throw new Error('El correo es obligatorio y debe ser válido');
  }
  if (users.find(u => !u.eliminado && String(u.email || '').toLowerCase() === emailNorm)) {
    throw new Error('Ya existe una cuenta con ese correo');
  }

  const cedNorm = cedula.toUpperCase();
  const ban = JSON.parse(localStorage.getItem('ciclosan_banlist') || '[]');
  if (ban.includes(cedNorm) || ban.includes(cedNorm.replace(/\D/g, ''))) {
    throw new Error('Este documento no puede registrarse en CicloSan');
  }

  // Verificar si ya existe cédula o teléfono
  const exists = users.find(u =>
    (!u.eliminado) && (u.cedula === cedNorm || u.telefono === telefono.replace(/\D/g, ''))
  );
  
  if (exists) {
    throw new Error('Ya existe una cuenta con esa cédula o teléfono');
  }
  
  const newUser = {
    id: 'user-' + csUid(),
    nombre,
    apellido,
    cedula: cedula.toUpperCase(),
    telefono: telefono.replace(/\D/g, ''),
    password, // En producción esto iría hasheado
    email: emailNorm,
    pais: pais || 'Venezuela',
    referredBy: referredBy || null,
    terminosAceptados: aceptoTerminos ? { version: '1.0', at: new Date().toISOString() } : null,
    createdAt: new Date().toISOString()
  };
  
  users.push(newUser);
  saveUsers(users);

  // Vincular con promotor si hay código
  if (newUser.referredBy) {
    try {
      const code = String(newUser.referredBy).trim().toUpperCase();
      const promos = JSON.parse(localStorage.getItem('ciclosan_promotores') || '[]');
      const pi = promos.findIndex(p => String(p.codigo || '').trim().toUpperCase() === code);
      if (pi !== -1) {
        promos[pi].referidos = promos[pi].referidos || [];
        if (!promos[pi].referidos.includes(newUser.id)) {
          promos[pi].referidos.push(newUser.id);
        }
        localStorage.setItem('ciclosan_promotores', JSON.stringify(promos));
      }
    } catch (e) {
      console.error('Error vinculando promotor', e);
    }
  }
  
  return { user: newUser };
}

/**
 * Iniciar sesión
 */
export async function login(identifier, password) {
  // check ban after find

  const users = getUsers();
  
  const rawId = identifier.trim().toUpperCase().replace(/[\s-]/g, '');
  const cleanIdentifier = rawId.replace(/\D/g, '');
  const tieneLetra = /^[VEPJG]/.test(rawId);
  
  const user = users.find(u => {
    const cedulaNorm = String(u.cedula || '').toUpperCase().replace(/[\s-]/g, '');
    const cleanCedula = cedulaNorm.replace(/\D/g, '');
    const cleanTelefono = String(u.telefono || '').replace(/\D/g, '');
    const okCedula = tieneLetra ? cedulaNorm === rawId : cleanCedula === cleanIdentifier;
    return (okCedula || cleanTelefono === cleanIdentifier) && u.password === password;
  });
  
  if (!user) {
    throw new Error('Cédula/teléfono o contraseña incorrectos');
  }

  if (user.bloqueado || user.eliminado) {
    throw new Error('Esta cuenta fue deshabilitada y no puede iniciar sesión');
  }
  
  // Guardar sesión actual
  localStorage.setItem('ciclosan_current_user', JSON.stringify(user));
  return { user };
}

/**
 * Obtener sesión actual
 */
export async function getCurrentSession() {
  const user = localStorage.getItem('ciclosan_current_user');
  return user ? { user: JSON.parse(user) } : null;
}

/**
 * Cerrar sesión
 */
export function logout() {
  localStorage.removeItem('ciclosan_current_user');
}