// ========================================
// CicloSan - Página de Perfil (completo)
// ========================================

import { getCurrentSession } from './auth.js';

const userNameEl = document.getElementById('user-name');
const userAvatarEl = document.getElementById('user-avatar');
const btnLogout = document.getElementById('btn-logout');

let currentUser = null;

function getUsers() {
  return JSON.parse(localStorage.getItem('ciclosan_users') || '[]');
}

function saveUsers(users) {
  localStorage.setItem('ciclosan_users', JSON.stringify(users));
}

async function init() {
  const session = await getCurrentSession();
  if (!session || !session.user) {
    window.location.href = '/index.html';
    return;
  }

  currentUser = session.user;
  userNameEl.textContent = `${currentUser.nombre} ${currentUser.apellido}`;
  userAvatarEl.textContent = currentUser.nombre.charAt(0).toUpperCase();

  mostrarSeccion('datos');
}

btnLogout?.addEventListener('click', () => {
  localStorage.removeItem('ciclosan_current_user');
  window.location.href = '/index.html';
});

// ========== Cambiar sección ==========
window.mostrarSeccion = function(seccion) {
  document.querySelectorAll('.perfil-menu-item').forEach(btn => btn.classList.remove('active'));
  document.querySelectorAll('.perfil-seccion').forEach(sec => sec.classList.remove('active'));

  document.querySelector(`[data-section="${seccion}"]`)?.classList.add('active');
  document.getElementById(`seccion-${seccion}`)?.classList.add('active');

  if (seccion === 'datos') renderDatos();
  if (seccion === 'direccion') renderDireccion();
  if (seccion === 'bancarios') renderBancarios();
};

// ========== MIS DATOS ==========
function renderDatos() {
  const container = document.getElementById('seccion-datos');
  if (!container || !currentUser) return;

  const inicial = currentUser.nombre.charAt(0).toUpperCase();

  container.innerHTML = `
    <div class="perfil-card">
      <div class="perfil-avatar-grande">${inicial}</div>

      <div class="perfil-dato">
        <div class="perfil-dato-label">Nombre completo</div>
        <div class="perfil-dato-valor">${currentUser.nombre} ${currentUser.apellido}</div>
      </div>

      <div class="perfil-dato">
        <div class="perfil-dato-label">Cédula</div>
        <div class="perfil-dato-valor">${currentUser.cedula}</div>
      </div>

      <div class="perfil-dato">
        <div class="perfil-dato-label">Teléfono</div>
        <div class="perfil-dato-valor">${currentUser.telefono || '—'}</div>
      </div>

      <div class="form-group" style="margin-top:1.25rem;">
        <label>Correo electrónico</label>
        <input type="email" id="input-correo" value="${currentUser.email || ''}" placeholder="ejemplo@gmail.com" />
      </div>

      <button class="btn-accent" onclick="guardarCorreo()">
        Guardar correo
      </button>
    </div>
  `;
}

window.guardarCorreo = function() {
  const nuevoCorreo = document.getElementById('input-correo').value.trim();

  const users = getUsers();
  const index = users.findIndex(u => u.id === currentUser.id);
  if (index !== -1) {
    users[index].email = nuevoCorreo;
    saveUsers(users);
  }

  currentUser.email = nuevoCorreo;
  localStorage.setItem('ciclosan_current_user', JSON.stringify(currentUser));

  mostrarExito('Correo guardado correctamente');
};

// ========== DIRECCIÓN ==========
const venezuela = {
  "Amazonas": ["Alto Orinoco", "Atabapo", "Atures", "Autana", "Manapiare", "Maroa", "Río Negro"],
  "Anzoátegui": ["Anaco", "Aragua", "Diego Bautista Urbaneja", "Fernando de Peñalver", "Francisco del Carmen Carvajal", "Francisco de Miranda", "Guanta", "Independencia", "José Gregorio Monagas", "Juan Antonio Sotillo", "Juan Manuel Cajigal", "Libertad", "Manuel Ezequiel Bruzual", "Pedro María Freites", "Píritu", "San José de Guanipa", "San Juan de Capistrano", "Santa Ana", "Simón Bolívar", "Simón Rodríguez", "Sir Arthur McGregor"],
  "Apure": ["Achaguas", "Biruaca", "Muñoz", "Páez", "Pedro Camejo", "Rómulo Gallegos", "San Fernando"],
  "Aragua": ["Bolívar", "Camatagua", "Francisco Linares Alcántara", "Girardot", "José Ángel Lamas", "José Félix Ribas", "José Rafael Revenga", "Libertador", "Mario Briceño Iragorry", "Ocumare de la Costa de Oro", "San Casimiro", "San Sebastián", "Santiago Mariño", "Santos Michelena", "Sucre", "Tovar", "Urdaneta", "Zamora"],
  "Barinas": ["Alberto Arvelo Torrealba", "Andrés Eloy Blanco", "Antonio José de Sucre", "Arismendi", "Barinas", "Bolívar", "Cruz Paredes", "Ezequiel Zamora", "Obispos", "Pedraza", "Rojas", "Sosa"],
  "Bolívar": ["Angostura del Orinoco", "Bolivariano Angostura", "Caroní", "Cedeño", "El Callao", "Gran Sabana", "Padre Pedro Chien", "Piar", "Roscio", "Sifontes", "Sucre"],
  "Carabobo": ["Bejuma", "Carlos Arvelo", "Diego Ibarra", "Guacara", "Juan José Mora", "Libertador", "Los Guayos", "Miranda", "Montalbán", "Naguanagua", "Puerto Cabello", "San Diego", "San Joaquín", "Valencia"],
  "Cojedes": ["Anzoátegui", "Tinaquillo", "Girardot", "Lima Blanco", "Pao de San Juan Bautista", "Ricaurte", "Rómulo Gallegos", "San Carlos", "Tinaco"],
  "Delta Amacuro": ["Antonio Díaz", "Casacoima", "Pedernales", "Tucupita"],
  "Distrito Capital": ["Libertador"],
  "Falcón": ["Acosta", "Bolívar", "Buchivacoa", "Cacique Manaure", "Carirubana", "Colina", "Dabajuro", "Democracia", "Falcón", "Federación", "Jacura", "Los Taques", "Mauroa", "Miranda", "Monseñor Iturriza", "Palmasola", "Petit", "Píritu", "San Francisco", "Silva", "Sucre", "Tocópero", "Unión", "Urumaco", "Zamora"],
  "Guárico": ["Camaguán", "Chaguaramas", "El Socorro", "Francisco de Miranda", "José Félix Ribas", "José Tadeo Monagas", "Juan Germán Roscio", "Juan José Rondón", "Julián Mellado", "Leonardo Infante", "Ortiz", "Pedro Zaraza", "San Gerónimo de Guayabal", "San José de Guaribe", "Santa María de Ipire"],
  "La Guaira": ["Vargas"],
  "Lara": ["Andrés Eloy Blanco", "Crespo", "Iribarren", "Jiménez", "Morán", "Palavecino", "Simón Planas", "Torres", "Urdaneta"],
  "Mérida": ["Alberto Adriani", "Andrés Bello", "Antonio Pinto Salinas", "Aricagua", "Arzobispo Chacón", "Campo Elías", "Caracciolo Parra Olmedo", "Cardenal Quintero", "Guaraque", "Julio César Salas", "Justo Briceño", "Libertador", "Miranda", "Obispo Ramos de Lora", "Padre Noguera", "Pueblo Llano", "Rangel", "Rivas Dávila", "Santos Marquina", "Sucre", "Tovar", "Tulio Febres Cordero", "Zea"],
  "Miranda": ["Acevedo", "Andrés Bello", "Baruta", "Brión", "Buroz", "Carrizal", "Chacao", "Cristóbal Rojas", "El Hatillo", "Guaicaipuro", "Independencia", "Lander", "Los Salias", "Páez", "Paz Castillo", "Pedro Gual", "Plaza", "Simón Bolívar", "Sucre", "Urdaneta", "Zamora"],
  "Monagas": ["Acosta", "Aguasay", "Bolívar", "Caripe", "Cedeño", "Ezequiel Zamora", "Libertador", "Maturín", "Piar", "Punceres", "Santa Bárbara", "Sotillo", "Uracoa"],
  "Nueva Esparta": ["Antolín del Campo", "Arismendi", "Díaz", "García", "Gómez", "Maneiro", "Marcano", "Mariño", "Península de Macanao", "Tubores", "Villalba"],
  "Portuguesa": ["Agua Blanca", "Araure", "Esteller", "Guanare", "Guanarito", "Monseñor José Vicente de Unda", "Ospino", "Páez", "Papelón", "San Genaro de Boconoíto", "San Rafael de Onoto", "Santa Rosalía", "Sucre", "Turén"],
  "Sucre": ["Andrés Eloy Blanco", "Andrés Mata", "Arismendi", "Benítez", "Bermúdez", "Bolívar", "Cajigal", "Cruz Salmerón Acosta", "Libertador", "Mariño", "Mejía", "Montes", "Ribero", "Sucre", "Valdez"],
  "Táchira": ["Andrés Bello", "Antonio Rómulo Costa", "Ayacucho", "Bolívar", "Cárdenas", "Córdoba", "Fernández Feo", "Francisco de Miranda", "García de Hevia", "Guásimos", "Independencia", "Jáuregui", "José María Vargas", "Junín", "Libertad", "Libertador", "Lobatera", "Michelena", "Panamericano", "Pedro María Ureña", "Rafael Urdaneta", "Samuel Darío Maldonado", "San Cristóbal", "San Judas Tadeo", "Seboruco", "Simón Rodríguez", "Sucre", "Torbes", "Uribante"],
  "Trujillo": ["Andrés Bello", "Boconó", "Bolívar", "Candelaria", "Carache", "Escuque", "José Felipe Márquez Cañizales", "Juan Vicente Campos Elías", "La Ceiba", "Miranda", "Monte Carmelo", "Motatán", "Pampán", "Pampanito", "Rafael Rangel", "San Rafael de Carvajal", "Sucre", "Trujillo", "Urdaneta", "Valera"],
  "Yaracuy": ["Arístides Bastidas", "Bolívar", "Bruzual", "Cocorote", "Independencia", "José Antonio Páez", "La Trinidad", "Manuel Monge", "Nirgua", "Peña", "San Felipe", "Sucre", "Urachiche", "Veroes"],
  "Zulia": ["Almirante Padilla", "Baralt", "Cabimas", "Catatumbo", "Colón", "Francisco Javier Pulgar", "Guajira", "Jesús Enrique Lossada", "Jesús María Semprún", "La Cañada de Urdaneta", "Lagunillas", "Machiques de Perijá", "Mara", "Maracaibo", "Miranda", "Rosario de Perijá", "San Francisco", "Santa Rita", "Simón Bolívar", "Sucre", "Valmore Rodríguez"]
};

function renderDireccion() {
  const container = document.getElementById('seccion-direccion');
  if (!container) return;
  
  const dir = currentUser.direccion;
  
  if (dir && dir.guardada) {
    container.innerHTML = `
      <div class="perfil-card">
        <div style="font-size:0.9rem; color:#94a3b8; margin-bottom:1rem;">
          Tu dirección (no se puede modificar)
        </div>
        <div class="perfil-dato">
          <div class="perfil-dato-label">Estado</div>
          <div class="perfil-dato-valor">${dir.estado}</div>
        </div>
        <div class="perfil-dato">
          <div class="perfil-dato-label">Municipio</div>
          <div class="perfil-dato-valor">${dir.municipio}</div>
        </div>
        <div class="perfil-dato">
          <div class="perfil-dato-label">Dirección</div>
          <div class="perfil-dato-valor">${dir.detalle}</div>
        </div>
      </div>
    `;
    return;
  }
  
  container.innerHTML = `
    <div class="perfil-card">
      <div style="font-size:0.9rem; color:#94a3b8; margin-bottom:1.25rem;">
        Completa tu dirección. Una vez guardada no podrás modificarla.
      </div>

      <!-- Estado -->
      <div class="form-group">
        <label>Estado</label>
        <div class="custom-select" id="estado-select">
          <div class="custom-select-trigger" onclick="toggleEstadoSelect()">
            <span id="estado-selected-text">Selecciona un estado</span>
            <span>▾</span>
          </div>
          <div class="custom-select-options" id="estado-options">
            <div class="custom-select-search">
              <input type="text" id="estado-search" placeholder="Buscar estado..." oninput="filtrarEstados()" />
            </div>
            <div id="estado-list"></div>
          </div>
        </div>
        <input type="hidden" id="dir-estado" value="" />
      </div>

      <!-- Municipio -->
      <div class="form-group">
        <label>Municipio</label>
        <div class="custom-select" id="municipio-select">
          <div class="custom-select-trigger" onclick="toggleMunicipioSelect()">
            <span id="municipio-selected-text">Primero elige un estado</span>
            <span>▾</span>
          </div>
          <div class="custom-select-options" id="municipio-options">
            <div class="custom-select-search">
              <input type="text" id="municipio-search" placeholder="Buscar o escribir municipio..." oninput="filtrarMunicipios()" />
            </div>
            <div id="municipio-list"></div>
          </div>
        </div>
        <input type="hidden" id="dir-municipio" value="" />
      </div>

      <div class="form-group">
        <label>Dirección exacta</label>
        <input type="text" id="dir-detalle" placeholder="Calle, casa, punto de referencia..." />
      </div>

      <button class="btn-accent" onclick="guardarDireccion()">
        Guardar dirección
      </button>
    </div>
  `;
  
  renderEstados();
}

window.guardarDireccion = function() {
  const estado = document.getElementById('dir-estado').value.trim();
  const municipio = document.getElementById('dir-municipio').value.trim();
  const detalle = document.getElementById('dir-detalle').value.trim();

  if (!estado || !municipio || !detalle) {
    mostrarAviso('Completa todos los campos');
    return;
  }

  const direccion = {
    estado,
    municipio,
    detalle,
    guardada: true,
    fecha: new Date().toISOString()
  };

  const users = getUsers();
  const index = users.findIndex(u => u.id === currentUser.id);
  if (index !== -1) {
    users[index].direccion = direccion;
    saveUsers(users);
  }

  currentUser.direccion = direccion;
  localStorage.setItem('ciclosan_current_user', JSON.stringify(currentUser));

  renderDireccion();
  mostrarExito('Dirección guardada correctamente');
};

// ========== DATOS BANCARIOS ==========
const bancos = [
  { codigo: "0102", nombre: "Banco de Venezuela" },
  { codigo: "0104", nombre: "Venezolano de Crédito" },
  { codigo: "0105", nombre: "Banco Mercantil" },
  { codigo: "0108", nombre: "Banco Provincial" },
  { codigo: "0114", nombre: "Bancaribe" },
  { codigo: "0115", nombre: "Banco Exterior" },
  { codigo: "0128", nombre: "Banco Caroní" },
  { codigo: "0134", nombre: "Banesco" },
  { codigo: "0137", nombre: "Banco Sofitasa" },
  { codigo: "0138", nombre: "Banco Plaza" },
  { codigo: "0146", nombre: "Bangente" },
  { codigo: "0151", nombre: "BFC Banco Fondo Común" },
  { codigo: "0156", nombre: "100% Banco" },
  { codigo: "0157", nombre: "DelSur" },
  { codigo: "0163", nombre: "Banco del Tesoro" },
  { codigo: "0166", nombre: "Banco Agrícola de Venezuela" },
  { codigo: "0168", nombre: "Bancrecer" },
  { codigo: "0169", nombre: "R4 Banco Microfinanciero" },
  { codigo: "0171", nombre: "Banco Activo" },
  { codigo: "0172", nombre: "Bancamiga" },
  { codigo: "0173", nombre: "Banco Internacional de Desarrollo" },
  { codigo: "0174", nombre: "Banplus" },
  { codigo: "0175", nombre: "Banco Digital de los Trabajadores" },
  { codigo: "0177", nombre: "Banfanb" },
  { codigo: "0178", nombre: "N58 Banco Digital" },
  { codigo: "0191", nombre: "Banco Nacional de Crédito (BNC)" },
  { codigo: "0601", nombre: "Instituto Municipal de Crédito Popular" }
];

function renderBancarios() {
  const container = document.getElementById('seccion-bancarios');
  if (!container) return;
  
  const bancarios = currentUser.datosBancarios || {};
  
  container.innerHTML = `
    <div class="perfil-card">
      <div style="font-size:0.9rem; color:#94a3b8; margin-bottom:1.25rem;">
        Estos datos se usarán cuando te toque recibir el San.
      </div>

      <div class="form-group">
        <label>Número de documento</label>
        <input type="text" value="${currentUser.cedula}" disabled style="opacity:0.7;" />
      </div>

      <!-- Teléfono con prefijo personalizado -->
      <div class="form-group">
        <label>Teléfono de la cuenta</label>
        <div style="display:flex; gap:0.5rem;">
          <div class="custom-select" style="width:110px; flex-shrink:0;">
            <div class="custom-select-trigger" onclick="togglePrefijoBanco()" style="padding:0.8rem 0.6rem;">
              <span id="prefijo-banco-text">${bancarios.telefono ? bancarios.telefono.slice(0,4) : '0424'}</span>
              <span>▾</span>
            </div>
            <div class="custom-select-options" id="prefijo-banco-options">
              <div class="custom-select-option" onclick="seleccionarPrefijoBanco('0412')">0412</div>
              <div class="custom-select-option" onclick="seleccionarPrefijoBanco('0414')">0414</div>
              <div class="custom-select-option" onclick="seleccionarPrefijoBanco('0424')">0424</div>
              <div class="custom-select-option" onclick="seleccionarPrefijoBanco('0416')">0416</div>
              <div class="custom-select-option" onclick="seleccionarPrefijoBanco('0426')">0426</div>
            </div>
          </div>
          <input type="text" id="banco-telefono" placeholder="1234567" maxlength="7" 
                 value="${bancarios.telefono ? bancarios.telefono.slice(4) : ''}" />
          <input type="hidden" id="banco-prefijo" value="${bancarios.telefono ? bancarios.telefono.slice(0,4) : '0424'}" />
        </div>
      </div>

      <!-- Banco personalizado -->
      <div class="form-group">
        <label>Banco</label>
        <div class="custom-select" id="banco-select-perfil">
          <div class="custom-select-trigger" onclick="toggleBancoPerfil()">
            <span id="banco-selected-text">${bancarios.banco ? bancos.find(b => b.codigo === bancarios.banco)?.codigo + ' - ' + bancos.find(b => b.codigo === bancarios.banco)?.nombre : 'Selecciona un banco'}</span>
            <span>▾</span>
          </div>
          <div class="custom-select-options" id="banco-options-perfil">
            <div class="custom-select-search">
              <input type="text" id="banco-search-perfil" placeholder="Buscar por código o nombre..." oninput="filtrarBancosPerfil()" />
            </div>
            <div id="banco-list-perfil"></div>
          </div>
        </div>
        <input type="hidden" id="banco-nombre" value="${bancarios.banco || ''}" />
      </div>

      <div class="form-group">
        <label>Número de cuenta (20 dígitos)</label>
        <input type="text" id="banco-cuenta" placeholder="0102..." maxlength="20" value="${bancarios.cuenta || ''}" />
      </div>

      <button class="btn-accent" onclick="guardarDatosBancarios()">
        Guardar datos bancarios
      </button>
    </div>
  `;
  
  // Cargar lista de bancos al abrir
  renderBancosPerfil();
}

window.guardarDatosBancarios = function() {
  const prefijo = document.getElementById('banco-prefijo').value;
  const telefono = document.getElementById('banco-telefono').value.trim();
  const banco = document.getElementById('banco-nombre').value;
  const cuenta = document.getElementById('banco-cuenta').value.trim();

  if (!telefono || !banco || !cuenta) {
    mostrarAviso('Completa todos los campos');
    return;
  }

  const datosBancarios = {
    telefono: prefijo + telefono,
    banco,
    cuenta,
    actualizado: new Date().toISOString()
  };

  const users = getUsers();
  const index = users.findIndex(u => u.id === currentUser.id);
  if (index !== -1) {
    users[index].datosBancarios = datosBancarios;
    saveUsers(users);
  }

  currentUser.datosBancarios = datosBancarios;
  localStorage.setItem('ciclosan_current_user', JSON.stringify(currentUser));

  mostrarExito('Datos bancarios guardados');
};

// ========== Utilidades ==========
function mostrarExito(mensaje) {
  const html = `
    <div id="modal-exito" class="modal-overlay active">
      <div class="modal-backdrop" onclick="document.getElementById('modal-exito').remove()"></div>
      <div class="modal-container">
        <div class="modal-content" style="max-width:340px; text-align:center; padding:2rem 1.5rem;">
          <div style="font-size:2.2rem; margin-bottom:0.75rem;">✓</div>
          <h3 style="font-size:1.15rem; font-weight:700; margin-bottom:1.25rem;">${mensaje}</h3>
          <button class="btn-accent" onclick="document.getElementById('modal-exito').remove()">Entendido</button>
        </div>
      </div>
    </div>
  `;
  document.body.insertAdjacentHTML('beforeend', html);
}

function mostrarAviso(mensaje) {
  const html = `
    <div id="modal-aviso" class="modal-overlay active">
      <div class="modal-backdrop" onclick="document.getElementById('modal-aviso').remove()"></div>
      <div class="modal-container">
        <div class="modal-content" style="max-width:340px; text-align:center; padding:2rem 1.5rem;">
          <p style="margin-bottom:1.5rem;">${mensaje}</p>
          <button class="btn-accent" onclick="document.getElementById('modal-aviso').remove()">Entendido</button>
        </div>
      </div>
    </div>
  `;
  document.body.insertAdjacentHTML('beforeend', html);
}

// Cierra todos los custom-select abiertos excepto el indicado
function cerrarOtrosSelects(exceptoId) {
  document.querySelectorAll('.custom-select-options.open').forEach(el => {
    if (el.id !== exceptoId) el.classList.remove('open');
  });
}

// ========== Prefijo teléfono (Datos Bancarios) ==========
window.togglePrefijoBanco = function() {
  cerrarOtrosSelects('prefijo-banco-options');
  document.getElementById('prefijo-banco-options').classList.toggle('open');
};

window.seleccionarPrefijoBanco = function(valor) {
  document.getElementById('banco-prefijo').value = valor;
  document.getElementById('prefijo-banco-text').textContent = valor;
  document.getElementById('prefijo-banco-options').classList.remove('open');
};

// ========== Banco personalizado (Datos Bancarios) ==========
function renderBancosPerfil(filtro = "") {
  const list = document.getElementById('banco-list-perfil');
  if (!list) return;
  
  const filtrados = bancos.filter(b =>
    b.codigo.includes(filtro) ||
    b.nombre.toLowerCase().includes(filtro.toLowerCase())
  );
  
  list.innerHTML = filtrados.map(b => `
    <div class="custom-select-option" onclick="seleccionarBancoPerfil('${b.codigo}', '${b.codigo} - ${b.nombre}')">
      ${b.codigo} - ${b.nombre}
    </div>
  `).join('');
}

window.toggleBancoPerfil = function() {
  cerrarOtrosSelects('banco-options-perfil');
  const options = document.getElementById('banco-options-perfil');
  options.classList.toggle('open');
  if (options.classList.contains('open')) {
    renderBancosPerfil();
    setTimeout(() => document.getElementById('banco-search-perfil')?.focus(), 50);
  }
};

window.filtrarBancosPerfil = function() {
  const valor = document.getElementById('banco-search-perfil').value;
  renderBancosPerfil(valor);
};

window.seleccionarBancoPerfil = function(codigo, texto) {
  document.getElementById('banco-nombre').value = codigo;
  document.getElementById('banco-selected-text').textContent = texto;
  document.getElementById('banco-selected-text').style.color = '#f1f5f9';
  document.getElementById('banco-options-perfil').classList.remove('open');
};

// ========== Estado ==========
function renderEstados(filtro = "") {
  const list = document.getElementById('estado-list');
  if (!list) return;
  
  const estados = Object.keys(venezuela).filter(e =>
    e.toLowerCase().includes(filtro.toLowerCase())
  );
  
  list.innerHTML = estados.map(e => `
    <div class="custom-select-option" onclick="seleccionarEstado('${e}')">
      ${e}
    </div>
  `).join('');
}

window.toggleEstadoSelect = function() {
  cerrarOtrosSelects('estado-options');
  const options = document.getElementById('estado-options');
  options.classList.toggle('open');
  if (options.classList.contains('open')) {
    renderEstados();
    setTimeout(() => document.getElementById('estado-search')?.focus(), 50);
  }
};

window.filtrarEstados = function() {
  const valor = document.getElementById('estado-search').value;
  renderEstados(valor);
};

window.seleccionarEstado = function(estado) {
  document.getElementById('dir-estado').value = estado;
  document.getElementById('estado-selected-text').textContent = estado;
  document.getElementById('estado-selected-text').style.color = '#f1f5f9';
  document.getElementById('estado-options').classList.remove('open');
  
  // Reset municipio
  document.getElementById('dir-municipio').value = '';
  document.getElementById('municipio-selected-text').textContent = 'Selecciona un municipio';
  document.getElementById('municipio-selected-text').style.color = '#64748b';
  
  renderMunicipios();
};

// ========== Municipio ==========
function renderMunicipios(filtro = "") {
  const list = document.getElementById('municipio-list');
  if (!list) return;
  
  const estado = document.getElementById('dir-estado').value;
  if (!estado || !venezuela[estado]) {
    list.innerHTML = `<div class="custom-select-option" style="color:#64748b;">Primero selecciona un estado</div>`;
    return;
  }
  
  const municipios = venezuela[estado].filter(m =>
    m.toLowerCase().includes(filtro.toLowerCase())
  );
  
  // Permitir escribir uno que no esté en la lista
  let html = municipios.map(m => `
    <div class="custom-select-option" onclick="seleccionarMunicipio('${m}')">
      ${m}
    </div>
  `).join('');
  
  if (filtro && !municipios.includes(filtro)) {
    html = `
      <div class="custom-select-option" onclick="seleccionarMunicipio('${filtro}')" style="color:#38bdf8;">
        Usar: "${filtro}"
      </div>
    ` + html;
  }
  
  list.innerHTML = html || `<div class="custom-select-option" style="color:#64748b;">No se encontraron municipios</div>`;
}

window.toggleMunicipioSelect = function() {
  const estado = document.getElementById('dir-estado').value;
  if (!estado) {
    mostrarAviso('Primero selecciona un estado');
    return;
  }
  cerrarOtrosSelects('municipio-options');
  const options = document.getElementById('municipio-options');
  options.classList.toggle('open');
  if (options.classList.contains('open')) {
    renderMunicipios();
    setTimeout(() => document.getElementById('municipio-search')?.focus(), 50);
  }
};

window.filtrarMunicipios = function() {
  const valor = document.getElementById('municipio-search').value;
  renderMunicipios(valor);
};

window.seleccionarMunicipio = function(municipio) {
  document.getElementById('dir-municipio').value = municipio;
  document.getElementById('municipio-selected-text').textContent = municipio;
  document.getElementById('municipio-selected-text').style.color = '#f1f5f9';
  document.getElementById('municipio-options').classList.remove('open');
};

init();