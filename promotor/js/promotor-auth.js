function getPromotores() {
  return JSON.parse(localStorage.getItem('ciclosan_promotores') || '[]');
}

document.getElementById('toggle-promo-pass')?.addEventListener('click', function() {
  const input = document.getElementById('promo-pass');
  if (!input) return;
  input.type = input.type === 'password' ? 'text' : 'password';
});

document.getElementById('promo-login-form')?.addEventListener('submit', function(e) {
  e.preventDefault();
  const user = document.getElementById('promo-user').value.trim().toUpperCase().replace(/\s/g, '');
  const pass = document.getElementById('promo-pass').value;
  const list = getPromotores();

  const clean = (s) => String(s || '').toUpperCase().replace(/\D/g, '');
  const promo = list.find(p => {
    const doc = clean(p.documento);
    const tel = clean(p.telefono);
    const u = clean(user);
    return (doc === u || tel === u || p.documento.toUpperCase() === user || p.telefono === user) && p.password === pass;
  });

  if (!promo) {
    mostrarModal('Usuario o contraseña incorrectos');
    return;
  }

  localStorage.setItem('ciclosan_promotor_session', JSON.stringify(promo));
  window.location.href = 'dashboard.html';
});

function mostrarModal(msg) {
  const html = `
    <div class="modal-overlay active" id="m-tmp">
      <div class="modal-backdrop" onclick="document.getElementById('m-tmp').remove()"></div>
      <div class="modal-box" style="text-align:center;">
        <p style="margin-bottom:1.25rem;">${msg}</p>
        <button class="btn-promo" onclick="document.getElementById('m-tmp').remove()">Entendido</button>
      </div>
    </div>`;
  document.body.insertAdjacentHTML('beforeend', html);
}

if (localStorage.getItem('ciclosan_promotor_session')) {
  window.location.href = 'dashboard.html';
}


document.getElementById('btn-forgot-promo')?.addEventListener('click', () => {
  const html = `
    <div class="modal-overlay active" id="m-rec-promo">
      <div class="modal-backdrop" onclick="document.getElementById('m-rec-promo').remove()"></div>
      <div class="modal-box">
        <h3 style="margin-bottom:0.5rem;">Recuperar clave de promotor</h3>
        <p style="color:#94a3b8;font-size:0.85rem;margin-bottom:1rem;">
          Se enviará un enlace a tu correo de promotor. Esto es independiente de tu cuenta de participante.
        </p>
        <div class="form-group"><label>Correo del promotor</label><input type="email" id="promo-rec-email" placeholder="correo@ejemplo.com" /></div>
        <button class="btn-promo" id="btn-send-promo-rec">Enviar enlace</button>
      </div>
    </div>`;
  document.body.insertAdjacentHTML('beforeend', html);
  document.getElementById('btn-send-promo-rec').onclick = () => {
    const email = (document.getElementById('promo-rec-email').value || '').trim().toLowerCase();
    if (!email) return;
    const promos = JSON.parse(localStorage.getItem('ciclosan_promotores') || '[]');
    const p = promos.find(x => (x.email || '').toLowerCase() === email);
    document.getElementById('m-rec-promo')?.remove();
    alert(p
      ? 'Se enviará un enlace a ' + email + ' (completo con Supabase).'
      : 'Si el correo está registrado como promotor, recibirás un enlace. (Completo con Supabase)');
  };
});
