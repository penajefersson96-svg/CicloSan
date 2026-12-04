// ========================================
// Autenticación del Admin
// ========================================

import { ADMIN_USER, ADMIN_PASSWORD } from './admin-config.js';

const form = document.getElementById('admin-login-form');

// Mostrar / ocultar contraseña
document.querySelectorAll('.toggle-password').forEach(btn => {
  btn.addEventListener('click', () => {
    const targetId = btn.getAttribute('data-target');
    const input = document.getElementById(targetId);
    
    if (input.type === 'password') {
      input.type = 'text';
      btn.innerHTML = `
        <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" stroke="currentColor" width="20" height="20">
          <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M13.875 18.825A10.05 10.05 0 0112 19c-4.478 0-8.268-2.943-9.543-7a9.97 9.97 0 011.563-3.029m5.858.908a3 3 0 114.243 4.243M9.878 9.878l4.242 4.242M9.88 9.88l-3.29-3.29m7.532 7.532l3.29 3.29M3 3l3.59 3.59m0 0A9.953 9.953 0 0112 5c4.478 0 8.268 2.943 9.543 7a10.025 10.025 0 01-4.132 5.411m0 0L21 21" />
        </svg>
      `;
    } else {
      input.type = 'password';
      btn.innerHTML = `
        <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" stroke="currentColor" width="20" height="20">
          <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M15 12a3 3 0 11-6 0 3 3 0 016 0z" />
          <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M2.458 12C3.732 7.943 7.523 5 12 5c4.478 0 8.268 2.943 9.542 7-1.274 4.057-5.064 7-9.542 7-4.477 0-8.268-2.943-9.542-7z" />
        </svg>
      `;
    }
  });
});

form?.addEventListener('submit', (e) => {
  e.preventDefault();
  
  const user = document.getElementById('admin-user').value.trim();
  const password = document.getElementById('admin-password').value;
  
  if (user === ADMIN_USER && password === ADMIN_PASSWORD) {
    sessionStorage.setItem('ciclosan_admin', 'true');
    window.location.href = 'dashboard.html';
  } else {
    alert('Usuario o contraseña incorrectos');
  }
});

// Si ya está logueado
if (sessionStorage.getItem('ciclosan_admin') === 'true') {
  window.location.href = 'dashboard.html';
}