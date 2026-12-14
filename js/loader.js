// CicloSan – pantalla de carga global. Uso: CSLoader.show('Cargando…') / CSLoader.hide()
// Si tarda más de 12 s, avisa y ofrece reintentar (así la app nunca parece "pegada").
// Si un archivo de la app falla, la pantalla de carga dice QUÉ archivo y en QUÉ línea (para poder corregirlo).
(function () {
  const st = document.createElement('style');
  st.textContent = `
    #cs-loader{position:fixed;inset:0;z-index:9999;background:rgba(2,6,23,.92);display:none;
      flex-direction:column;align-items:center;justify-content:center;gap:1rem;color:#e2e8f0;
      font:500 .95rem Inter,system-ui,sans-serif;text-align:center;padding:1.5rem}
    #cs-loader.show{display:flex}
    #cs-loader .cs-spin{width:46px;height:46px;border-radius:50%;border:4px solid #1e293b;
      border-top-color:#38bdf8;animation:cs-rot .8s linear infinite}
    #cs-loader .cs-slow{display:none;max-width:18rem;color:#fbbf24;font-size:.85rem}
    #cs-loader .cs-detalle{display:none;max-width:20rem;margin-top:.9rem;padding:.6rem .75rem;border-radius:.6rem;
      background:rgba(15,23,42,.9);border:1px solid #334155;color:#94a3b8;font:400 .72rem ui-monospace,monospace;
      text-align:left;word-break:break-word}
    #cs-loader .cs-slow button{margin-top:.75rem;background:#0284c7;color:#fff;border:0;border-radius:.65rem;
      padding:.6rem 1.1rem;font-weight:600;cursor:pointer}
    @keyframes cs-rot{to{transform:rotate(360deg)}}
    .btn-loading{pointer-events:none;opacity:.75;position:relative}
    .btn-loading::after{content:"";display:inline-block;width:14px;height:14px;margin-left:.6rem;vertical-align:-2px;
      border:2px solid rgba(255,255,255,.4);border-top-color:#fff;border-radius:50%;animation:cs-rot .7s linear infinite}
  `;
  document.head.appendChild(st);

  const el = document.createElement('div');
  el.id = 'cs-loader';
  el.setAttribute('role', 'status');
  el.innerHTML = '<div class="cs-spin"></div><div class="cs-msg">Cargando…</div>' +
    '<div class="cs-slow">Está tardando más de lo normal. Revisa tu conexión a internet.<br>' +
    '<button type="button">Reintentar</button>' +
    '<div class="cs-detalle"></div></div>';
  (document.body || document.documentElement).appendChild(el);
  el.querySelector('button').onclick = () => location.reload();

  // ---- Qué falló y dónde (se ve en la pantalla de carga; sirve para una captura de pantalla) ----
  const detalle = el.querySelector('.cs-detalle');
  function describirError(ev, origen, ua) {
    const nav = (/Chrome\/(\d+)/.exec(ua || '') || [])[1];
    const navegador = nav ? ' · Chrome ' + nav : '';
    const t = ev && ev.target;
    if (t && t !== window && (t.src || t.href)) {                       // un archivo no se pudo descargar
      return 'No se pudo descargar ' + String(t.src || t.href).replace(origen || '', '') + navegador;
    }
    const archivo = String((ev && ev.filename) || '').replace(origen || '', '') || 'archivo desconocido';
    const lugar = archivo + (ev && ev.lineno ? ' línea ' + ev.lineno + (ev.colno ? ':' + ev.colno : '') : '');
    const msg = String((ev && ev.message) || (ev && ev.reason && ev.reason.message) || ev && ev.reason || 'error').replace(/^Uncaught /, '');
    return msg.slice(0, 160) + ' · ' + lugar + navegador;
  }
  function ruido(ev) {                                                  // errores que no son de la app
    const f = String((ev && ev.filename) || '');
    return /^(chrome|moz|safari)-extension:/.test(f) || /ResizeObserver loop/.test(String((ev && ev.message) || ''));
  }
  function mostrarFallo(ev) {
    if (ruido(ev)) return;
    const texto = describirError(ev, location.origin, navigator.userAgent);
    try { sessionStorage.setItem('ciclosan_ultimo_error', texto); } catch (_) { /* sin almacenamiento */ }
    detalle.textContent = 'Detalle técnico: ' + texto;
    detalle.style.display = 'block';
    if (el.classList.contains('show')) el.querySelector('.cs-slow').style.display = 'block';   // sin esperar 12 s
  }
  window.addEventListener('error', mostrarFallo, true);
  window.addEventListener('unhandledrejection', mostrarFallo);

  let timer = null;
  window.CSLoader = {
    describirError,
    show(msg) {
      el.querySelector('.cs-msg').textContent = msg || 'Cargando…';
      el.querySelector('.cs-slow').style.display = 'none';
      el.classList.add('show');
      clearTimeout(timer);
      timer = setTimeout(() => { el.querySelector('.cs-slow').style.display = 'block'; }, 12000);
    },
    hide() { clearTimeout(timer); el.classList.remove('show'); },
    /** Botón con spinner mientras se espera una respuesta */
    async wrap(btn, fn) {
      if (btn) btn.classList.add('btn-loading');
      try { return await fn(); } finally { if (btn) btn.classList.remove('btn-loading'); }
    }
  };
})();