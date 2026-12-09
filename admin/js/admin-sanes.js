// ========================================
// CicloSan Admin · Pestañas Sanes y Ajustes conectadas a Supabase
// Se carga DESPUÉS de admin.js y reemplaza sus funciones de Sanes y Ajustes (y sus eventos viejos).
// Las demás pestañas (pagos, participantes, promotores…) siguen en localStorage por ahora.
// ========================================
import { supabase } from './admin-supabase.js';
import {
  esc, formatMoney, formatMontoInput, parseMonto, parseTasa, comisiones, cuotaBase, simbolo,
  mapSan, clasificarSanes, labelEstado, formatFecha, formatNumero, textoSeguro,
  validarFormularioSan, mensajeError
} from './admin-sanes-core.js';

// Único país activo por ahora. Cuando haya otro, aquí va el selector de país.
const PAIS_ACTUAL = 'VE';

const $ = (id) => document.getElementById(id);
// Todo mensaje pasa por esc(): mostrarAvisoAdmin (de admin.js) inserta HTML
const aviso = (texto) => window.mostrarAvisoAdmin(esc(texto));

let sanes = [];
let editId = null;

// ---------------------------------------------------------------------------
// 1. Sesión: la verifica admin-session.js (window.adminListo). Las políticas y funciones del
//    servidor vuelven a comprobar que eres admin en cada operación.
// ---------------------------------------------------------------------------
// admin.js (código viejo, con datos locales) ya registró sus propios eventos sobre estos
// elementos: se reemplazan por copias limpias para que no se ejecuten los dos a la vez.
function sinEventosViejos(id) {
  const viejo = $(id);
  if (!viejo) return;
  viejo.replaceWith(viejo.cloneNode(true));
}

// ---------------------------------------------------------------------------
// 2. Lista de Sanes
// ---------------------------------------------------------------------------
async function cargarSanes() {
  const { data, error } = await supabase
    .from('sanes')
    .select('id, nombre, tipo, monto, max_miembros, miembros, estado, lleno, fecha_inicio, ' +
            'comision_fraccionada, comision_unica, es_copia, moneda, pais_codigo, created_at')
    .order('created_at', { ascending: false });
  if (error) throw error;
  sanes = data.map(mapSan);
}

function filaSan(san) {
  const tieneParticipantes = san.miembros > 0;
  const listoParaActivar = san.estado === 'abierto' && san.miembros >= san.maxMiembros;
  const id = esc(san.id);
  return `
    <tr>
      <td style="font-weight:600;">${esc(san.nombre)}${san.moneda === 'USD'
        ? ' <span class="badge-estado badge-activo" style="margin-left:0.4rem;">US$</span>' : ''}</td>
      <td>${san.tipo === 'rapido' ? 'Rápido (5)' : 'Lento (10)'}</td>
      <td>${esc(formatMoney(san.monto, san.moneda))}</td>
      <td>${san.miembros} / ${san.maxMiembros}</td>
      <td>
        <span class="badge-estado ${san.estado === 'abierto' ? 'badge-abierto' : 'badge-activo'}">
          ${esc(labelEstado(san.estado))}
        </span>
      </td>
      <td>
        <button class="actions-btn" onclick="verSan('${id}')">Ver</button>
        ${san.estado === 'abierto' && !tieneParticipantes
          ? `<button class="actions-btn" onclick="editarSan('${id}')">Editar</button>` : ''}
        ${listoParaActivar
          ? `<button class="actions-btn" style="background:#059669;color:white;" onclick="activarSan('${id}')">Activar</button>` : ''}
        ${san.estado === 'abierto'
          ? `<button class="actions-btn" onclick="eliminarSan('${id}')">Eliminar</button>` : ''}
      </td>
    </tr>`;
}

function filasDe(lista) {
  if (lista.length === 0) {
    return '<tr><td colspan="6" style="text-align:center; color:#64748b; padding:1.5rem;">No hay Sanes en esta categoría</td></tr>';
  }
  return lista.map(filaSan).join('');
}

async function renderSanes() {
  try {
    await cargarSanes();
  } catch (e) {
    console.error(e);
    aviso('No se pudieron cargar los Sanes. Revisa tu conexión e intenta de nuevo.');
    return;
  }
  const { disponibles, llenado, activos } = clasificarSanes(sanes);
  $('stat-abiertos').textContent = sanes.filter((s) => s.estado === 'abierto').length;
  $('stat-activos').textContent = activos.length;
  $('stat-participantes').textContent = sanes.reduce((acc, s) => acc + s.miembros, 0);
  if ($('sanes-disponibles')) $('sanes-disponibles').innerHTML = filasDe(disponibles);
  if ($('sanes-llenado')) $('sanes-llenado').innerHTML = filasDe(llenado);
  if ($('sanes-activos')) $('sanes-activos').innerHTML = filasDe(activos);
}
window.renderSanes = renderSanes;

// ---------------------------------------------------------------------------
// 3. Crear / editar San (con selector de moneda Bs / US$)
// ---------------------------------------------------------------------------
function prepararModalSan() {
  sinEventosViejos('btn-create-san');
  sinEventosViejos('form-san');   // incluye el campo de monto y sus eventos viejos
  const modal = $('modal-san');
  const form = $('form-san');
  const inputMonto = $('san-monto');
  const selMoneda = $('san-moneda');
  const selTipo = $('san-tipo');

  const cerrar = () => modal.classList.remove('active');

  const actualizarVista = () => {
    const moneda = selMoneda.value;
    const monto = parseMonto(inputMonto.value);
    const c = comisiones(monto);
    $('san-monto-label').textContent = `Monto del San (${simbolo(moneda)}) · lo que cobra cada turno`;
    $('preview-fraccionada').textContent = formatMoney(c.fraccionada, moneda);
    $('preview-unica').textContent = formatMoney(c.unica, moneda);
    $('preview-cuota').textContent = formatMoney(cuotaBase(monto, selTipo.value), moneda);
    $('san-moneda-nota').textContent = moneda === 'USD'
      ? 'Los participantes pagan en bolívares a la tasa BCV del día. El monto y los datos de pago se muestran 3 días antes.'
      : 'Los participantes pagan en bolívares.';
  };

  $('btn-create-san').addEventListener('click', () => {
    editId = null;
    $('modal-san-title').textContent = 'Crear nuevo San';
    $('btn-save-san').textContent = 'Crear San';
    form.reset();
    selMoneda.value = 'VES';
    actualizarVista();
    modal.classList.add('active');
  });
  $('modal-san-close').addEventListener('click', cerrar);
  $('modal-san-backdrop').addEventListener('click', cerrar);
  inputMonto.addEventListener('input', (e) => { e.target.value = formatMontoInput(e.target.value); actualizarVista(); });
  selMoneda.addEventListener('change', actualizarVista);
  selTipo.addEventListener('change', actualizarVista);

  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    const datos = {
      nombre: $('san-nombre').value.trim(),
      tipo: selTipo.value,
      monto: parseMonto(inputMonto.value),
      moneda: selMoneda.value
    };
    const falla = validarFormularioSan(datos);
    if (falla) return aviso(falla);

    const btn = $('btn-save-san');
    btn.disabled = true;
    try {
      const { error } = editId
        ? await supabase.rpc('editar_san', {
            p_san: editId, p_nombre: datos.nombre, p_tipo: datos.tipo, p_monto: datos.monto, p_moneda: datos.moneda })
        : await supabase.rpc('crear_san', {
            p_nombre: datos.nombre, p_tipo: datos.tipo, p_monto: datos.monto, p_moneda: datos.moneda, p_pais: PAIS_ACTUAL });
      if (error) throw error;
      cerrar();
      await renderSanes();
    } catch (err) {
      aviso(mensajeError(err));
    } finally {
      btn.disabled = false;
    }
  });

  window.editarSan = function (id) {
    const san = sanes.find((s) => s.id === id);
    if (!san) return;
    if (san.miembros > 0) return aviso('No se puede editar un San que ya tiene participantes.');
    editId = id;
    $('san-nombre').value = san.nombre;
    selTipo.value = san.tipo;
    selMoneda.value = san.moneda;
    inputMonto.value = formatMontoInput(String(Math.round(san.monto * 100)));
    $('modal-san-title').textContent = 'Editar San';
    $('btn-save-san').textContent = 'Guardar cambios';
    actualizarVista();
    modal.classList.add('active');
  };
}

// ---------------------------------------------------------------------------
// 4. Ver San (con sus participantes)
// ---------------------------------------------------------------------------
window.verSan = async function (id) {
  const san = sanes.find((s) => s.id === id);
  if (!san) return;

  const { data, error } = await supabase
    .from('memberships')
    .select('id, turno, comision_tipo, cuotas_pagadas, cobro_recibido, profiles(nombre, apellido, cedula)')
    .eq('san_id', id)
    .order('turno', { ascending: true });
  if (error) return aviso(mensajeError(error));

  const participantes = data.length === 0
    ? '<p style="color:#64748b; text-align:center; padding:1rem 0;">Aún no hay participantes</p>'
    : data.map((m) => {
        const p = m.profiles || {};
        return `
          <div style="display:flex; justify-content:space-between; align-items:center; padding:0.85rem 0; border-bottom:1px solid #1e293b;">
            <div>
              <div style="font-weight:600;">${esc(p.nombre || '—')} ${esc(p.apellido || '')}</div>
              <div style="font-size:0.8rem; color:#94a3b8;">
                Turno ${esc(m.turno)} · ${esc(p.cedula || '')} · comisión ${m.comision_tipo === 'unica' ? 'de una vez' : 'fraccionada'}
              </div>
            </div>
            <div style="font-size:0.85rem; color:#94a3b8;">
              ${esc(m.cuotas_pagadas)}/${esc(san.maxMiembros)} cuotas${m.cobro_recibido ? ' · turno cobrado' : ''}
            </div>
          </div>`;
      }).join('');

  const fila = (etiqueta, valor) => `
    <div style="display:flex; justify-content:space-between;">
      <span style="color:#94a3b8;">${esc(etiqueta)}</span>
      <span style="font-weight:600;">${esc(valor)}</span>
    </div>`;

  $('modal-view')?.remove();
  document.body.insertAdjacentHTML('beforeend', `
    <div id="modal-view" class="modal-overlay active">
      <div class="modal-backdrop" onclick="document.getElementById('modal-view').remove()"></div>
      <div class="modal-container">
        <div class="modal-content" style="max-width:440px;">
          <button class="modal-close" onclick="document.getElementById('modal-view').remove()">×</button>
          <div style="padding: 1.5rem;">
            <h2 style="font-size:1.3rem; font-weight:700; margin-bottom:1.25rem;">${esc(san.nombre)}</h2>
            <div style="display:grid; gap:0.9rem; font-size:0.95rem; margin-bottom:1.5rem;">
              ${fila('Tipo', san.tipo === 'rapido' ? 'Rápido (5 personas)' : 'Lento (10 personas)')}
              ${fila('Moneda', san.moneda === 'USD' ? 'Dólares (se paga en Bs a tasa BCV)' : 'Bolívares')}
              ${fila('Monto del San', formatMoney(san.monto, san.moneda))}
              ${fila('Cuota por persona', formatMoney(cuotaBase(san.monto, san.tipo), san.moneda))}
              ${fila('Comisión fraccionada', formatMoney(san.comisionFraccionada, san.moneda))}
              ${fila('Comisión de una vez', formatMoney(san.comisionUnica, san.moneda))}
              ${fila('Miembros', `${san.miembros} / ${san.maxMiembros}`)}
              ${fila('Estado', labelEstado(san.estado))}
              ${san.fechaInicio ? fila('Primer pago', formatFecha(san.fechaInicio)) : ''}
            </div>
            <h3 style="font-size:1rem; font-weight:600; margin-bottom:0.75rem;">Participantes</h3>
            ${participantes}
          </div>
        </div>
      </div>
    </div>`);
};

// ---------------------------------------------------------------------------
// 5. Eliminar San (los participantes quedan libres y reciben un aviso)
// ---------------------------------------------------------------------------
window.eliminarSan = function (id) {
  const san = sanes.find((s) => s.id === id);
  if (!san) return;
  const detalle = san.miembros > 0
    ? `${san.miembros} participante(s) quedarán libres para elegir otro San y recibirán un aviso.`
    : 'Esta acción no se puede deshacer.';
  $('modal-delete')?.remove();
  document.body.insertAdjacentHTML('beforeend', `
    <div id="modal-delete" class="modal-overlay active">
      <div class="modal-backdrop" onclick="document.getElementById('modal-delete').remove()"></div>
      <div class="modal-container">
        <div class="modal-content" style="max-width:400px; text-align:center; padding:2rem 1.5rem;">
          <h3 style="font-size:1.2rem; font-weight:700; margin-bottom:0.75rem;">¿Eliminar este San?</h3>
          <p style="color:#94a3b8; font-size:0.95rem; margin-bottom:1.75rem;">
            ¿Eliminar "<strong>${esc(san.nombre)}</strong>"? ${esc(detalle)}
          </p>
          <div style="display:flex; gap:0.75rem;">
            <button class="btn-logout-admin" style="flex:1; padding:0.8rem;" onclick="document.getElementById('modal-delete').remove()">Cancelar</button>
            <button class="btn-admin" style="flex:1; background:#ef4444;" onclick="confirmarEliminar('${esc(san.id)}')">Eliminar</button>
          </div>
        </div>
      </div>
    </div>`);
};

window.confirmarEliminar = async function (id) {
  const { error } = await supabase.rpc('eliminar_san', { p_san: id, p_motivo: null });
  $('modal-delete')?.remove();
  if (error) return aviso(mensajeError(error));
  await renderSanes();
};

// ---------------------------------------------------------------------------
// 6. Activar San (define la fecha del primer pago; avisa a los participantes)
// ---------------------------------------------------------------------------
function hoyLocalISO() {
  return new Date().toLocaleDateString('en-CA');   // AAAA-MM-DD en la hora del dispositivo
}

window.activarSan = function (id) {
  const san = sanes.find((s) => s.id === id);
  if (!san) return;
  if (san.miembros < san.maxMiembros) return aviso('El San aún no está lleno');
  $('modal-activar')?.remove();
  document.body.insertAdjacentHTML('beforeend', `
    <div id="modal-activar" class="modal-overlay active">
      <div class="modal-backdrop" onclick="document.getElementById('modal-activar').remove()"></div>
      <div class="modal-container">
        <div class="modal-content" style="max-width:400px;">
          <button class="modal-close" onclick="document.getElementById('modal-activar').remove()">×</button>
          <div style="padding:1.5rem;">
            <h2 style="font-size:1.15rem;font-weight:700;margin-bottom:0.5rem;">Activar San</h2>
            <p style="color:#94a3b8;font-size:0.9rem;margin-bottom:1.25rem;">
              Define la fecha del primer pago (ej. el sábado que comienza el ciclo).
              Los participantes verán el monto y los datos de pago 3 días antes de cada fecha de pago,
              y recibirán un aviso con su turno.
            </p>
            <div class="form-group">
              <label>Fecha del primer pago</label>
              <input type="date" id="fecha-primer-pago" min="${hoyLocalISO()}" />
            </div>
            <button class="btn-admin" id="btn-confirmar-activar" onclick="confirmarActivarSan('${esc(san.id)}')">Activar y comenzar ciclo</button>
          </div>
        </div>
      </div>
    </div>`);
};

window.confirmarActivarSan = async function (id) {
  const fecha = $('fecha-primer-pago')?.value;
  if (!fecha) return aviso('Selecciona la fecha del primer pago');
  const btn = $('btn-confirmar-activar');
  if (btn) btn.disabled = true;
  const { error } = await supabase.rpc('activar_san', { p_san: id, p_fecha: fecha });
  if (btn) btn.disabled = false;
  if (error) return aviso(mensajeError(error));
  $('modal-activar')?.remove();
  await renderSanes();
  aviso('San activado. El ciclo comienza en la fecha indicada y los participantes ya recibieron su aviso.');
};

// ---------------------------------------------------------------------------
// 7. Ajustes: Pago Móvil del admin (por país) y tasa BCV
// ---------------------------------------------------------------------------
async function cargarTasa() {
  const caja = $('tasa-actual-box');
  if (!caja) return;
  const { data, error } = await supabase.rpc('tasa_actual');
  if (error || !data || data.tasa == null) {
    caja.innerHTML = '<span style="color:#f87171;">Todavía no hay tasa guardada. Se actualiza sola cada hora; también puedes cargarla a mano.</span>';
    return;
  }
  const origen = data.fuente === 'manual' ? 'cargada a mano' : 'automática (API)';
  const cuando = new Date(data.actualizada_at).toLocaleString('es-VE');
  caja.innerHTML = `
    <div style="font-size:1.4rem;font-weight:700;">${esc(formatNumero(data.tasa))} <span style="font-size:0.9rem;color:#94a3b8;">Bs por US$</span></div>
    <div style="font-size:0.8rem;color:#94a3b8;">Rige desde ${esc(formatFecha(data.fecha))} · ${esc(origen)} · actualizada ${esc(cuando)}</div>
    ${data.desactualizada
      ? '<div style="font-size:0.8rem;color:#f87171;margin-top:0.35rem;">Hace más de 36 horas que no se actualiza. Revisa la API o cárgala a mano.</div>' : ''}`;
}

window.cargarAjustesAdmin = async function () {
  const { data, error } = await supabase
    .from('pais_pagos').select('pago_banco, pago_cedula, pago_telefono').eq('pais_codigo', PAIS_ACTUAL).maybeSingle();
  if (error) aviso(mensajeError(error));
  if ($('admin-pago-banco')) {
    $('admin-pago-banco').value = data?.pago_banco ?? '';
    $('admin-pago-cedula').value = data?.pago_cedula ?? '';
    $('admin-pago-telefono').value = data?.pago_telefono ?? '';
  }
  await cargarTasa();
};

window.guardarAjustesAdmin = async function () {
  const banco = $('admin-pago-banco').value.trim();
  const cedula = $('admin-pago-cedula').value.trim();
  const telefono = $('admin-pago-telefono').value.trim();
  const valido = (t, max) => t === '' || textoSeguro(t, max);
  if (!valido(banco, 60) || !valido(cedula, 20) || !valido(telefono, 20)) {
    return aviso('Revisa los datos de pago: no uses los símbolos < > & " ` { } \\ y respeta el largo máximo (banco 60, cédula y teléfono 20).');
  }
  const { data, error } = await supabase
    .from('pais_pagos')
    .update({ pago_banco: banco, pago_cedula: cedula, pago_telefono: telefono, updated_at: new Date().toISOString() })
    .eq('pais_codigo', PAIS_ACTUAL)
    .select('pais_codigo');
  if (error) return aviso(mensajeError(error));
  if (!data || data.length === 0) return aviso('No se encontró la configuración de pago del país. Avisa al soporte.');
  aviso('Datos de pago guardados. Los participantes los verán 3 días antes de su fecha de pago.');
};

window.cargarTasaManual = async function () {
  const tasa = parseTasa($('tasa-manual').value);
  if (!isFinite(tasa) || tasa <= 0) return aviso('Escribe una tasa válida, por ejemplo 936,35');
  const { error } = await supabase.rpc('cargar_tasa_manual', { p_tasa: tasa });
  if (error) return aviso(mensajeError(error));
  $('tasa-manual').value = '';
  await cargarTasa();
  aviso('Tasa cargada: ' + formatNumero(tasa) + ' Bs por US$.');
};

// ---------------------------------------------------------------------------
// Arranque
// ---------------------------------------------------------------------------
(async function iniciar() {
  const ok = await window.adminListo;          // lo define admin-session.js
  if (!ok) return;                             // no es admin: admin-session.js ya lo sacó del panel
  prepararModalSan();
  await renderSanes();
})();