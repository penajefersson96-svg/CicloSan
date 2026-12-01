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
export async function register({ nombre, apellido, cedula, telefono, password, email }) {
  const users = getUsers();
  
  // Verificar si ya existe cédula o teléfono
  const exists = users.find(u =>
    u.cedula === cedula.toUpperCase() ||
    u.telefono === telefono.replace(/\D/g, '')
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
    createdAt: new Date().toISOString()
  };
  
  users.push(newUser);
  saveUsers(users);
  
  return { user: newUser };
}

/**
 * Iniciar sesión
 */
export async function login(identifier, password) {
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