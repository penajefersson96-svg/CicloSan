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
export async function register({ nombre, apellido, cedula, telefono, password, email, pais, referredBy }) {
  const users = getUsers();
  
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
    id: 'user-' + Date.now(),
    nombre,
    apellido,
    cedula: cedula.toUpperCase(),
    telefono: telefono.replace(/\D/g, ''),
    password, // En producción esto iría hasheado
    email: email || null,
    pais: pais || 'Venezuela',
    referredBy: referredBy || null,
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
  
  const cleanIdentifier = identifier.trim().toUpperCase().replace(/\D/g, '');
  
  const user = users.find(u => {
    const cleanCedula = u.cedula.replace(/\D/g, '');
    const cleanTelefono = u.telefono.replace(/\D/g, '');
    return (cleanCedula === cleanIdentifier || cleanTelefono === cleanIdentifier) && u.password === password;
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