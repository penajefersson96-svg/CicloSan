// ========================================
// CicloSan - Lógica de la página de inicio
// ========================================

import { login, register, getCurrentSession } from './auth.js';

// ---------- Elementos del DOM ----------
const modal = document.getElementById('auth-modal');
const backdrop = document.getElementById('auth-backdrop');
const modalClose = document.getElementById('modal-close');
const formLogin = document.getElementById('form-login');
const formRegister = document.getElementById('form-register');
const tabLogin = document.getElementById('tab-login');
const tabRegister = document.getElementById('tab-register');
const toastEl = document.getElementById('toast');
const toastMsg = document.getElementById('toast-msg');

// ---------- Helpers de UI ----------
function showModal(tab = 'login') {
  modal.classList.add('active');
  
  if (tab === 'login') {
    formLogin.classList.add('active');
    formRegister.classList.remove('active');
    tabLogin.classList.add('active');
    tabRegister.classList.remove('active');
  } else {
    formRegister.classList.add('active');
    formLogin.classList.remove('active');
    tabRegister.classList.add('active');
    tabLogin.classList.remove('active');
  }
}

function hideModal() {
  modal.classList.remove('active');
}

function showToast(message, isError = false) {
  toastMsg.textContent = message;
  toastEl.classList.toggle('error', isError);
  toastEl.classList.add('active');
  
  setTimeout(() => {
    toastEl.classList.remove('active');
  }, 4500);
}

// ---------- Mostrar / Ocultar contraseña ----------
document.querySelectorAll('.toggle-password').forEach(btn => {
  btn.addEventListener('click', () => {
    const targetId = btn.getAttribute('data-target');
    const input = document.getElementById(targetId);
    
    if (input.type === 'password') {
      input.type = 'text';
      btn.innerHTML = `
        <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" stroke="currentColor">
          <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M13.875 18.825A10.05 10.05 0 0112 19c-4.478 0-8.268-2.943-9.543-7a9.97 9.97 0 011.563-3.029m5.858.908a3 3 0 114.243 4.243M9.878 9.878l4.242 4.242M9.88 9.88l-3.29-3.29m7.532 7.532l3.29 3.29M3 3l3.59 3.59m0 0A9.953 9.953 0 0112 5c4.478 0 8.268 2.943 9.543 7a10.025 10.025 0 01-4.132 5.411m0 0L21 21" />
        </svg>
      `;
    } else {
      input.type = 'password';
      btn.innerHTML = `
        <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" stroke="currentColor">
          <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M15 12a3 3 0 11-6 0 3 3 0 016 0z" />
          <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M2.458 12C3.732 7.943 7.523 5 12 5c4.478 0 8.268 2.943 9.542 7-1.274 4.057-5.064 7-9.542 7-4.477 0-8.268-2.943-9.542-7z" />
        </svg>
      `;
    }
  });
});

// ---------- Scroll automático cuando se enfoca un input (móvil) ----------
document.querySelectorAll('input').forEach(input => {
  input.addEventListener('focus', () => {
    setTimeout(() => {
      input.scrollIntoView({ behavior: 'smooth', block: 'center' });
    }, 300);
  });
});

// ---------- Eventos de botones ----------
document.getElementById('btn-login')?.addEventListener('click', () => showModal('login'));
document.getElementById('btn-register')?.addEventListener('click', () => showModal('register'));
document.getElementById('hero-login')?.addEventListener('click', () => showModal('login'));
document.getElementById('hero-register')?.addEventListener('click', () => showModal('register'));

backdrop?.addEventListener('click', hideModal);
modalClose?.addEventListener('click', hideModal);

tabLogin?.addEventListener('click', () => showModal('login'));
tabRegister?.addEventListener('click', () => showModal('register'));

// ---------- Formulario Login ----------
formLogin?.addEventListener('submit', async (e) => {
  e.preventDefault();
  
  const identifier = document.getElementById('login-identifier').value.trim();
  const password = document.getElementById('login-password').value;
  
  try {
    await login(identifier, password);
    showToast('¡Bienvenido de nuevo!');
    setTimeout(() => {
      window.location.href = '/app.html';
    }, 800);
  } catch (err) {
    console.error(err);
    showToast(err.message || 'Error al iniciar sesión', true);
  }
});

// ---------- Formulario Registro ----------
formRegister?.addEventListener('submit', async (e) => {
  e.preventDefault();
  
  // Normalizar cédula (quita espacios y convierte a mayúscula)
  let cedula = document.getElementById('reg-cedula').value.trim().toUpperCase();
  // Si no tiene V y es solo números, le agregamos V
  if (/^\d+$/.test(cedula)) {
    cedula = 'V' + cedula;
  }
  
  // Normalizar teléfono (quita guiones y espacios)
  let telefono = document.getElementById('reg-telefono').value.trim().replace(/[-\s]/g, '');
  
  const data = {
    nombre: document.getElementById('reg-nombre').value.trim(),
    apellido: document.getElementById('reg-apellido').value.trim(),
    cedula,
    telefono,
    password: document.getElementById('reg-password').value,
    email: document.getElementById('reg-email').value.trim() || null
  };
  
  try {
    await register(data);
    showToast('Cuenta creada correctamente. Ya puedes iniciar sesión.');
    showModal('login');
  } catch (err) {
    console.error(err);
    showToast(err.message || 'Error al crear la cuenta. Revisa que Supabase esté configurado.', true);
  }
});

// ---------- Si ya hay sesión, redirigir ----------
getCurrentSession().then(session => {
  if (session) {
    window.location.href = '/app.html';
  }
});