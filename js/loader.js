// CicloSan – pantalla de carga global. Uso: CSLoader.show('Cargando…') / CSLoader.hide()
// Si tarda más de 12 s, avisa y ofrece reintentar (así la app nunca parece "pegada").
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
    '<button type="button">Reintentar</button></div>';
  (document.body || document.documentElement).appendChild(el);
  el.querySelector('button').onclick = () => location.reload();

  let timer = null;
  window.CSLoader = {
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
