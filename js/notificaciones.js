// ========================================
// CicloSan · campana de notificaciones (la usan la app de participantes y el panel de admin)
// ========================================
// Muestra un contador, la lista de avisos, avisa en vivo (Supabase Realtime) y suena una
// campanita corta cuando llega uno nuevo. Todo el texto se inserta como texto, nunca como HTML.

const LIMITE = 30;                       // avisos que se muestran
const CLAVE_SONIDO = 'ciclosan_sonido';  // 'off' = silenciado

// ---------- Sonido: campanita de dos notas, generada en el teléfono (no usa archivos) ----------
let ctx = null;
function audio() {
  try {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return null;
    ctx = ctx || new AC();
    if (ctx.state === 'suspended') ctx.resume();
    return ctx;
  } catch (_) { return null; }
}
// Los navegadores solo dejan sonar después de que la persona toca la pantalla una vez
['pointerdown', 'touchstart', 'keydown'].forEach((ev) =>
  window.addEventListener(ev, () => audio(), { once: true, passive: true }));

export function sonidoActivado() {
  try { return localStorage.getItem(CLAVE_SONIDO) !== 'off'; } catch (_) { return true; }
}
function guardarSonido(activo) {
  try { localStorage.setItem(CLAVE_SONIDO, activo ? 'on' : 'off'); } catch (_) { /* sin almacenamiento */ }
}
function nota(c, frecuencia, t) {
  [[frecuencia, 0.22], [frecuencia * 2, 0.07]].forEach(([f, volumen]) => {   // tono + armónico = timbre de campana
    const osc = c.createOscillator();
    const gan = c.createGain();
    osc.type = 'sine';
    osc.frequency.value = f;
    gan.gain.setValueAtTime(0.0001, t);
    gan.gain.exponentialRampToValueAtTime(volumen, t + 0.01);
    gan.gain.exponentialRampToValueAtTime(0.0001, t + 0.9);
    osc.connect(gan).connect(c.destination);
    osc.start(t);
    osc.stop(t + 0.95);
  });
}
export function reproducirCampanita() {
  const c = audio();
  if (!c || c.state !== 'running') return false;
  nota(c, 1046.5, c.currentTime);          // do agudo
  nota(c, 1318.5, c.currentTime + 0.14);   // mi agudo
  return true;
}

// ---------- Tiempo relativo ----------
export function haceCuanto(iso, ahora = Date.now()) {
  const s = Math.max(0, Math.round((ahora - new Date(iso).getTime()) / 1000));
  if (!Number.isFinite(s)) return '';
  if (s < 60) return 'ahora';
  if (s < 3600) return 'hace ' + Math.floor(s / 60) + ' min';
  if (s < 86400) return 'hace ' + Math.floor(s / 3600) + ' h';
  return 'hace ' + Math.floor(s / 86400) + ' d';
}

function el(tag, estilo, texto) {
  const e = document.createElement(tag);
  if (estilo) e.style.cssText = estilo;
  if (texto !== undefined) e.textContent = texto;
  return e;
}

const CAMPANA_SVG = '<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2" ' +
  'stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M6 8a6 6 0 0 1 12 0c0 7 3 9 3 9H3s3-2 3-9"/>' +
  '<path d="M10.3 21a1.94 1.94 0 0 0 3.4 0"/></svg>';

// ---------- Campana ----------
export function montarCampana({ supabase, userId, antesDe }) {
  if (!supabase || !userId || !antesDe || !antesDe.parentNode || document.getElementById('campana-notif')) return null;

  const items = new Map();      // id → aviso
  let noLeidas = 0;
  let panel = null;
  let vivo = false;

  // Botón con contador
  const boton = el('button', 'position:relative;background:transparent;border:1px solid #334155;color:#e2e8f0;' +
    'border-radius:999px;width:2.4rem;height:2.4rem;display:inline-flex;align-items:center;justify-content:center;' +
    'cursor:pointer;margin-right:0.5rem;flex:none;');
  boton.id = 'campana-notif';
  boton.type = 'button';
  boton.setAttribute('aria-label', 'Notificaciones');
  boton.innerHTML = CAMPANA_SVG;                      // SVG fijo
  const globo = el('span', 'position:absolute;top:-5px;right:-5px;min-width:1.1rem;height:1.1rem;padding:0 0.25rem;' +
    'border-radius:999px;background:#ef4444;color:#fff;font-size:0.7rem;font-weight:700;display:none;' +
    'align-items:center;justify-content:center;');
  boton.append(globo);
  antesDe.parentNode.insertBefore(boton, antesDe);

  function pintarGlobo() {
    globo.textContent = noLeidas > 99 ? '99+' : String(noLeidas);
    globo.style.display = noLeidas > 0 ? 'inline-flex' : 'none';
  }
  const ordenados = () => [...items.values()].sort((a, b) => new Date(b.created_at) - new Date(a.created_at)).slice(0, LIMITE);

  // ----- datos -----
  async function cargar() {
    try {
      const [lista, cuenta] = await Promise.all([
        supabase.from('notificaciones').select('id, tipo, titulo, mensaje, leida, created_at')
          .eq('user_id', userId).order('created_at', { ascending: false }).limit(LIMITE),
        supabase.from('notificaciones').select('id', { count: 'exact', head: true })
          .eq('user_id', userId).eq('leida', false),
      ]);
      if (lista.error || cuenta.error) return;
      items.clear();
      (lista.data || []).forEach((n) => items.set(n.id, n));
      noLeidas = cuenta.count || 0;
      pintarGlobo();
      if (panel) pintarLista();
    } catch (_) { /* sin conexión: se reintenta luego */ }
  }

  async function marcarLeida(id) {
    const n = items.get(id);
    if (!n || n.leida) return;
    n.leida = true;
    noLeidas = Math.max(0, noLeidas - 1);
    pintarGlobo();
    pintarLista();
    try { await supabase.from('notificaciones').update({ leida: true }).eq('id', id).eq('user_id', userId); } catch (_) {}
  }
  async function marcarTodas() {
    items.forEach((n) => { n.leida = true; });
    noLeidas = 0;
    pintarGlobo();
    pintarLista();
    try { await supabase.from('notificaciones').update({ leida: true }).eq('user_id', userId).eq('leida', false); } catch (_) {}
  }

  // ----- aviso emergente al llegar uno nuevo -----
  function emergente(n) {
    document.getElementById('campana-emergente')?.remove();
    const caja = el('div', 'position:fixed;top:0.75rem;left:50%;transform:translateX(-50%);z-index:400;width:min(92vw,360px);' +
      'background:#0f172a;border:1px solid #0ea5e9;border-radius:0.9rem;padding:0.8rem 1rem;color:#f1f5f9;' +
      'box-shadow:0 8px 24px rgba(0,0,0,0.5);cursor:pointer;');
    caja.id = 'campana-emergente';
    caja.append(el('div', 'font-weight:700;font-size:0.95rem;', n.titulo), el('div', 'color:#94a3b8;font-size:0.85rem;margin-top:0.15rem;', n.mensaje || ''));
    caja.onclick = () => { caja.remove(); abrir(); };
    document.body.append(caja);
    setTimeout(() => caja.remove(), 5000);
  }

  function nueva(n) {
    if (!n || !n.id || items.has(n.id)) return;
    items.set(n.id, { leida: false, ...n });
    if (!n.leida) { noLeidas += 1; pintarGlobo(); }
    if (panel) pintarLista();
    if (sonidoActivado()) reproducirCampanita();
    emergente(n);
  }

  // ----- panel -----
  function pintarLista() {
    const lista = document.getElementById('campana-lista');
    if (!lista) return;
    lista.replaceChildren();
    const datos = ordenados();
    if (!datos.length) {
      lista.append(el('div', 'padding:1.5rem;text-align:center;color:#64748b;', 'No tienes notificaciones'));
      return;
    }
    datos.forEach((n) => {
      const fila = el('div', 'display:flex;gap:0.6rem;padding:0.85rem 1rem;border-bottom:1px solid #1e293b;cursor:pointer;' +
        (n.leida ? '' : 'background:rgba(14,165,233,0.08);'));
      fila.append(el('span', 'flex:none;width:0.55rem;height:0.55rem;border-radius:50%;margin-top:0.35rem;background:' + (n.leida ? 'transparent' : '#38bdf8') + ';'));
      const cuerpo = el('div', 'min-width:0;');
      cuerpo.append(
        el('div', 'font-weight:' + (n.leida ? '500' : '700') + ';font-size:0.92rem;', n.titulo),
        el('div', 'color:#94a3b8;font-size:0.85rem;margin-top:0.1rem;', n.mensaje || ''),
        el('div', 'color:#64748b;font-size:0.75rem;margin-top:0.25rem;', haceCuanto(n.created_at)));
      fila.append(cuerpo);
      fila.onclick = () => marcarLeida(n.id);
      lista.append(fila);
    });
  }

  function cerrar() { panel?.remove(); panel = null; }
  function abrir() {
    if (panel) return;
    panel = el('div', 'position:fixed;inset:0;z-index:300;background:rgba(0,0,0,0.6);display:flex;justify-content:center;align-items:flex-start;padding:4rem 0.75rem 0;');
    panel.id = 'campana-panel';
    panel.onclick = (e) => { if (e.target === panel) cerrar(); };
    const caja = el('div', 'width:100%;max-width:420px;max-height:80vh;display:flex;flex-direction:column;background:#0f172a;' +
      'border:1px solid #1e293b;border-radius:1rem;color:#f1f5f9;overflow:hidden;');
    const cab = el('div', 'display:flex;align-items:center;justify-content:space-between;padding:0.9rem 1rem;border-bottom:1px solid #1e293b;');
    const x = el('button', 'background:transparent;border:0;color:#94a3b8;font-size:1.4rem;cursor:pointer;line-height:1;', '×');
    x.type = 'button'; x.setAttribute('aria-label', 'Cerrar'); x.onclick = cerrar;
    cab.append(el('div', 'font-weight:700;font-size:1.05rem;', 'Notificaciones'), x);

    const barra = el('div', 'display:flex;gap:0.5rem;padding:0.6rem 1rem;border-bottom:1px solid #1e293b;flex-wrap:wrap;');
    const estiloBtn = 'background:#1e293b;color:#e2e8f0;border:1px solid #334155;border-radius:0.6rem;padding:0.4rem 0.7rem;font-size:0.8rem;cursor:pointer;';
    const todas = el('button', estiloBtn, 'Marcar todas como leídas'); todas.type = 'button'; todas.onclick = marcarTodas;
    const sonido = el('button', estiloBtn, sonidoActivado() ? 'Sonido: activado' : 'Sonido: silenciado'); sonido.type = 'button';
    sonido.onclick = () => { const activo = !sonidoActivado(); guardarSonido(activo); sonido.textContent = activo ? 'Sonido: activado' : 'Sonido: silenciado'; if (activo) reproducirCampanita(); };
    barra.append(todas, sonido);

    const lista = el('div', 'overflow-y:auto;');
    lista.id = 'campana-lista';
    caja.append(cab, barra, lista);
    panel.append(caja);
    document.body.append(panel);
    pintarLista();
    cargar();
  }
  boton.onclick = () => (panel ? cerrar() : abrir());

  // ----- en vivo + respaldos -----
  supabase.channel('notificaciones-' + userId)
    .on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'notificaciones', filter: 'user_id=eq.' + userId },
        (p) => nueva(p.new))
    .subscribe((estado) => { vivo = estado === 'SUBSCRIBED'; });
  document.addEventListener('visibilitychange', () => { if (!document.hidden) cargar(); });
  setInterval(() => { if (!vivo && !document.hidden) cargar(); }, 60000);   // solo si el canal en vivo no está conectado

  cargar();
  return { cargar, nueva, abrir, cerrar };
}