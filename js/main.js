// Capturar código de promotor SOLO desde URL (?ref=XXXX) para esta visita
(function capturarRef() {
  try {
    const params = new URLSearchParams(location.search);
    const ref = (params.get('ref') || '').trim().toUpperCase();
    if (ref) {
      sessionStorage.setItem('ciclosan_ref', ref);
      // Limpiar legacy
      localStorage.removeItem('ciclosan_ref');
    }
  } catch (e) {}
})();

function prefillCodigoPromo() {
  const input = document.getElementById('reg-codigo-promo');
  if (!input) return;
  // Solo rellenar si el campo está vacío Y hay ref temporal de esta visita
  if (input.value && input.value.trim()) return;
  const ref = (sessionStorage.getItem('ciclosan_ref') || '').trim().toUpperCase();
  if (ref) input.value = ref;
}

function limpiarCodigoPromotorUI() {
  try {
    sessionStorage.removeItem('ciclosan_ref');
    localStorage.removeItem('ciclosan_ref');
  } catch (e) {}
  const codigoInput = document.getElementById('reg-codigo-promo');
  if (codigoInput) codigoInput.value = '';
  // Quitar ?ref= de la URL sin recargar
  try {
    const url = new URL(location.href);
    if (url.searchParams.has('ref')) {
      url.searchParams.delete('ref');
      history.replaceState({}, '', url.pathname + url.search + url.hash);
    }
  } catch (e) {}
}

document.addEventListener('DOMContentLoaded', prefillCodigoPromo);
document.getElementById('tab-register')?.addEventListener('click', () => setTimeout(prefillCodigoPromo, 50));

// ========================================
// CicloSan - Página de inicio (login / registro)
// ========================================

import { login, register, getCurrentSession, sendRecovery } from './auth.js';

import { telefonoLegible, enlaceWhatsapp } from './util.js';
const modal = document.getElementById('auth-modal');
const backdrop = document.getElementById('auth-backdrop');
const modalClose = document.getElementById('modal-close');
const formLogin = document.getElementById('form-login');
const formRegister = document.getElementById('form-register');
const tabLogin = document.getElementById('tab-login');
const tabRegister = document.getElementById('tab-register');
const toastEl = document.getElementById('toast');
const toastMsg = document.getElementById('toast-msg');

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
  if (document.body.classList.contains('is-app')) return;
  modal.classList.remove('active');
}

function showToast(message, isError = false) {
  toastMsg.textContent = message;
  toastEl.style.display = 'block';
  toastEl.style.borderColor = isError ? '#ef4444' : '#334155';
  toastEl.style.color = isError ? '#fca5a5' : '#f1f5f9';
  setTimeout(() => { toastEl.style.display = 'none'; }, 4500);
}

function esClaveSegura(clave) {
  if (clave.length < 8) return false;
  if (!/[A-Z]/.test(clave)) return false;
  if (!/[a-z]/.test(clave)) return false;
  if (!/[0-9]/.test(clave)) return false;
  return true;
}

// Ver / ocultar contraseña
const iconoOjo = `<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2"><path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z"/><circle cx="12" cy="12" r="3"/></svg>`;
const iconoOjoCerrado = `<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2"><path d="M17.94 17.94A10.07 10.07 0 0 1 12 20c-7 0-11-8-11-8a18.45 18.45 0 0 1 5.06-5.94M9.9 4.24A9.12 9.12 0 0 1 12 4c7 0 11 8 11 8a18.5 18.5 0 0 1-2.16 3.19m-6.72-1.07a3 3 0 1 1-4.24-4.24"/><line x1="1" y1="1" x2="23" y2="23"/></svg>`;

document.querySelectorAll('.toggle-password').forEach(btn => {
  btn.innerHTML = iconoOjo;
  btn.addEventListener('click', () => {
    const targetId = btn.getAttribute('data-target');
    const input = document.getElementById(targetId);
    if (!input) return;
    if (input.type === 'password') {
      input.type = 'text';
      btn.innerHTML = iconoOjoCerrado;
    } else {
      input.type = 'password';
      btn.innerHTML = iconoOjo;
    }
  });
});

// Solo números en teléfono (máx 7)
document.getElementById('reg-telefono')?.addEventListener('input', (e) => {
  e.target.value = e.target.value.replace(/\D/g, '').slice(0, 7);
});

document.getElementById('btn-login')?.addEventListener('click', () => showModal('login'));
document.getElementById('btn-register')?.addEventListener('click', () => showModal('register'));
document.getElementById('hero-login')?.addEventListener('click', () => showModal('login'));
document.getElementById('hero-register')?.addEventListener('click', () => showModal('register'));
// Ejemplo interactivo (5 o 10 personas)
(function ejemploSan() {
  const seg = document.getElementById('ex-seg');
  if (!seg) return;
  const MONTO = 100000;
  const fmt = (n) => 'Bs ' + Math.round(n).toLocaleString('es-VE');
  function pintar(n) {
    document.getElementById('ex-cuota').textContent = fmt(MONTO / n);
    document.getElementById('ex-semanas').textContent = n + ' semanas';
    document.getElementById('ex-frac').textContent = 'En el ejemplo: ' + fmt(MONTO * 0.15 / n) + ' por cuota';
    document.getElementById('ex-unica').textContent = 'En el ejemplo: ' + fmt(MONTO * 0.13) + ' en la 1ª cuota';
    seg.querySelectorAll('.seg-btn').forEach(b => b.classList.toggle('active', Number(b.dataset.n) === n));
  }
  seg.addEventListener('click', (e) => {
    const b = e.target.closest('.seg-btn');
    if (b) pintar(Number(b.dataset.n));
  });
  pintar(5);
})();
document.getElementById('cta-register')?.addEventListener('click', () => showModal('register'));
backdrop?.addEventListener('click', hideModal);
modalClose?.addEventListener('click', hideModal);
tabLogin?.addEventListener('click', () => showModal('login'));
tabRegister?.addEventListener('click', () => showModal('register'));

// Cuenta bloqueada: ventana que se queda hasta cerrarla (el aviso normal desaparece a los segundos)
function mostrarCuentaBloqueada(wa, identificador) {
  document.getElementById('modal-bloqueada')?.remove();
  const overlay = document.createElement('div');
  overlay.id = 'modal-bloqueada';
  overlay.style.cssText = 'position:fixed;inset:0;z-index:300;display:flex;align-items:center;justify-content:center;background:rgba(0,0,0,0.75);padding:1rem;';
  const caja = document.createElement('div');
  caja.style.cssText = 'max-width:360px;width:100%;background:#0f172a;border:1px solid #1e293b;border-radius:1rem;padding:1.75rem 1.5rem;text-align:center;color:#f1f5f9;';
  const titulo = document.createElement('h3');
  titulo.textContent = 'Tu cuenta está bloqueada';
  titulo.style.cssText = 'font-size:1.15rem;font-weight:700;margin-bottom:0.75rem;';
  const texto = document.createElement('p');
  texto.textContent = 'Para recuperarla, contacta a soporte' + (wa ? ': ' + telefonoLegible(wa) : '.');
  texto.style.cssText = 'color:#94a3b8;font-size:0.95rem;margin-bottom:1.25rem;';
  caja.append(titulo, texto);
  if (wa) {
    const enlace = document.createElement('a');
    enlace.href = enlaceWhatsapp(wa, 'Hola, mi cuenta de CicloSan (' + identificador + ') está bloqueada y quiero recuperarla.');
    enlace.target = '_blank';
    enlace.rel = 'noopener';
    enlace.textContent = 'Escribir por WhatsApp';
    enlace.style.cssText = 'display:block;background:#059669;color:#fff;font-weight:600;padding:0.85rem;border-radius:0.75rem;text-decoration:none;margin-bottom:0.75rem;';
    caja.append(enlace);
  }
  const cerrar = document.createElement('button');
  cerrar.textContent = 'Entendido';
  cerrar.style.cssText = 'width:100%;background:#1e293b;color:#e2e8f0;border:1px solid #334155;border-radius:0.75rem;padding:0.85rem;font-weight:600;cursor:pointer;';
  cerrar.onclick = () => overlay.remove();
  caja.append(cerrar);
  overlay.append(caja);
  document.body.append(overlay);
}

// LOGIN
formLogin?.addEventListener('submit', async (e) => {
  e.preventDefault();
  const identifier = document.getElementById('login-identifier').value.trim();
  const password = document.getElementById('login-password').value;
  try {
    await CSLoader.wrap(e.submitter, () => login(identifier, password));
    showToast('¡Bienvenido de nuevo!');
    setTimeout(() => { window.location.href = '/app.html'; }, 700);
  } catch (err) {
    if (err && err.cuentaBloqueada) { mostrarCuentaBloqueada(err.soporte, identifier); return; }
    showToast(err.message || 'Error al iniciar sesión', true);
  }
});

// REGISTRO
formRegister?.addEventListener('submit', async (e) => {
  e.preventDefault();

  const tipoDoc = document.getElementById('reg-tipodoc').value || 'V';
  const numDoc = document.getElementById('reg-cedula').value.trim().toUpperCase().replace(/[\s.\-]/g, '');
  if (tipoDoc === 'P') {
    if (!/^[A-Z0-9]{5,15}$/.test(numDoc)) {
      showToast('Pasaporte inválido: usa solo letras y números (5 a 15 caracteres)', true);
      return;
    }
  } else if (!/^\d{5,9}$/.test(numDoc)) {
    showToast('Escribe solo el número de tu documento, sin letra ni puntos (5 a 9 dígitos)', true);
    return;
  }
  const cedula = tipoDoc + numDoc;

  const emailReg = document.getElementById('reg-email').value.trim();
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(emailReg)) {
    showToast('Escribe un correo válido. Es obligatorio', true);
    return;
  }
  if (!document.getElementById('reg-terminos')?.checked) {
    showToast('Debes aceptar los Términos y la Política de Privacidad', true);
    return;
  }

  const prefijo = document.getElementById('reg-prefijo').value;
  const telefonoNum = document.getElementById('reg-telefono').value.trim();

  if (telefonoNum.length !== 7) {
    showToast('El teléfono debe tener exactamente 7 dígitos (11 en total con el prefijo)', true);
    return;
  }

  const telefono = prefijo + telefonoNum;
  const password = document.getElementById('reg-password').value;
  const password2 = document.getElementById('reg-password2').value;

  if (!esClaveSegura(password)) {
    showToast('La clave debe tener mínimo 8 caracteres, una mayúscula, una minúscula y un número', true);
    return;
  }
  if (password !== password2) {
    showToast('Las contraseñas no coinciden', true);
    return;
  }

  const data = {
    nombre: document.getElementById('reg-nombre').value.trim(),
    apellido: document.getElementById('reg-apellido').value.trim(),
    cedula,
    telefono,
    password,
    email: emailReg.toLowerCase(),
    pais: document.getElementById('reg-pais')?.value || 'Venezuela',
    aceptoTerminos: true,
    referredBy: (
      (document.getElementById('reg-codigo-promo')?.value || '').trim().toUpperCase()
      || (sessionStorage.getItem('ciclosan_ref') || '').trim().toUpperCase()
      || null
    ) || null
  };
  try {
    const r = await CSLoader.wrap(e.submitter, () => register(data));
    limpiarCodigoPromotorUI();
    if (r.necesitaConfirmar) {
      showToast('Cuenta creada. Revisa tu correo para confirmarla y luego inicia sesión.');
      showModal('login');
    } else {
      showToast('¡Cuenta creada!');
      setTimeout(() => { window.location.href = '/app.html'; }, 700);
    }
  } catch (err) {
    showToast(err.message || 'Error al crear la cuenta', true);
  }
});

// RECUPERAR CLAVE
document.getElementById('btn-forgot')?.addEventListener('click', () => {
  const html = `
    <div id="modal-recuperar" class="modal-overlay active">
      <div class="modal-backdrop" onclick="document.getElementById('modal-recuperar').remove()"></div>
      <div class="modal-container">
        <div class="modal-content" style="max-width:380px;">
          <button class="modal-close" onclick="document.getElementById('modal-recuperar').remove()">×</button>
          <div style="padding:1.5rem;">
            <h2 style="font-size:1.2rem;font-weight:700;margin-bottom:0.5rem;">Recuperar clave</h2>
            <p style="color:#94a3b8;font-size:0.9rem;margin-bottom:1.25rem;">
              Ingresa el correo con el que te registraste
            </p>
            <div class="form-group">
              <label>Correo electrónico</label>
              <input type="email" id="recuperar-email" placeholder="ejemplo@gmail.com" />
            </div>
            <button class="btn-accent" id="btn-enviar-recuperacion">Enviar enlace</button>
          </div>
        </div>
      </div>
    </div>
  `;
  document.body.insertAdjacentHTML('beforeend', html);

  document.getElementById('btn-enviar-recuperacion').onclick = async () => {
    const email = document.getElementById('recuperar-email').value.trim().toLowerCase();
    if (!email) {
      showToast('Escribe tu correo', true);
      return;
    }
    try {
      await sendRecovery(email);
      document.getElementById('modal-recuperar')?.remove();
      showToast('Si el correo está registrado, te llegará un enlace para cambiar tu clave.');
    } catch (err) {
      showToast(err.message || 'No se pudo enviar el enlace', true);
    }
  };
});

// Modo app (instalada o Play Store): se salta la presentación y va directo al acceso
const modoApp = window.matchMedia('(display-mode: standalone)').matches
  || window.navigator.standalone === true
  || new URLSearchParams(location.search).get('app') === '1';
if (modoApp) {
  document.body.classList.add('is-app');
  window.CSLoader?.show('Cargando…');
}
getCurrentSession().then(session => {
  if (session) { window.location.href = '/app.html'; return; }
  if (modoApp) showModal('login');
}).catch(() => {}).finally(() => { if (modoApp) window.CSLoader?.hide(); });


window.togglePaisReg = function() {
  document.querySelectorAll('#auth-modal .custom-select-options.open').forEach(el => {
    if (el.id !== 'pais-reg-options') el.classList.remove('open');
  });
  document.getElementById('pais-reg-options')?.classList.toggle('open');
};
window.seleccionarPaisReg = function(valor) {
  document.getElementById('reg-pais').value = valor;
  document.getElementById('pais-reg-text').textContent = valor;
  document.getElementById('pais-reg-options')?.classList.remove('open');
};


window.toggleTipoDocReg = function() {
  document.querySelectorAll('#auth-modal .custom-select-options.open').forEach(el => {
    if (el.id !== 'tipodoc-reg-options') el.classList.remove('open');
  });
  document.getElementById('tipodoc-reg-options')?.classList.toggle('open');
};
window.seleccionarTipoDocReg = function(val) {
  document.getElementById('reg-tipodoc').value = val;
  document.getElementById('tipodoc-reg-text').textContent = val;
  document.getElementById('tipodoc-reg-options')?.classList.remove('open');
  const inp = document.getElementById('reg-cedula');
  const hint = document.getElementById('doc-hint');
  if (val === 'P') {
    inp.inputMode = 'text'; inp.placeholder = 'A1234567';
    hint.textContent = 'Solo letras y números del pasaporte (5 a 15 caracteres)';
  } else {
    inp.inputMode = 'numeric'; inp.placeholder = '12345678';
    hint.textContent = 'Solo el número, sin puntos ni letra (entre 5 y 9 dígitos)';
  }
};

window.togglePrefijoReg = function() {
  document.querySelectorAll('#auth-modal .custom-select-options.open').forEach(el => {
    if (el.id !== 'prefijo-reg-options') el.classList.remove('open');
  });
  document.getElementById('prefijo-reg-options')?.classList.toggle('open');
};
window.seleccionarPrefijoReg = function(val) {
  document.getElementById('reg-prefijo').value = val;
  document.getElementById('prefijo-reg-text').textContent = val;
  document.getElementById('prefijo-reg-options')?.classList.remove('open');
};