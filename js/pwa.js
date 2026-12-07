// CicloSan PWA – instalación y actualizaciones
(function () {
  let deferredPrompt = null;

  function ensureBannerStyles() {
    if (document.getElementById('pwa-banner-style')) return;
    const s = document.createElement('style');
    s.id = 'pwa-banner-style';
    s.textContent = `
      #pwa-install-banner {
        position: fixed; left: 0.75rem; right: 0.75rem; bottom: 5.25rem;
        z-index: 120; background: #0f172a; border: 1px solid #1e293b;
        border-radius: 1rem; padding: 0.9rem 1rem; display: none;
        box-shadow: 0 12px 40px rgba(0,0,0,0.45);
      }
      #pwa-install-banner.show { display: block; }
      #pwa-install-banner .pwa-title { font-weight: 700; font-size: 0.95rem; margin-bottom: 0.25rem; }
      #pwa-install-banner .pwa-sub { font-size: 0.8rem; color: #94a3b8; margin-bottom: 0.75rem; }
      #pwa-install-banner .pwa-actions { display: flex; gap: 0.5rem; }
      #pwa-install-banner button {
        flex: 1; border: none; border-radius: 0.65rem; padding: 0.65rem;
        font-weight: 600; font-size: 0.88rem; cursor: pointer;
      }
      #pwa-install-banner .pwa-install { background: #0284c7; color: #fff; }
      #pwa-install-banner .pwa-later { background: #1e293b; color: #e2e8f0; }
      #pwa-update-toast {
        position: fixed; left: 0.75rem; right: 0.75rem; bottom: 5.25rem;
        z-index: 121; background: #064e3b; border: 1px solid #10b981;
        color: #ecfdf5; border-radius: 0.9rem; padding: 0.85rem 1rem;
        display: none; font-size: 0.88rem;
      }
      #pwa-update-toast.show { display: flex; justify-content: space-between; align-items: center; gap: 0.75rem; }
      #pwa-update-toast button {
        background: #10b981; color: #042f2e; border: none; border-radius: 0.55rem;
        padding: 0.45rem 0.75rem; font-weight: 700; cursor: pointer;
      }
    `;
    document.head.appendChild(s);
  }

  function showInstallBanner() {
    if (localStorage.getItem('ciclosan_pwa_dismissed') === '1') return;
    if (window.matchMedia('(display-mode: standalone)').matches) return;
    ensureBannerStyles();
    let el = document.getElementById('pwa-install-banner');
    if (!el) {
      el = document.createElement('div');
      el.id = 'pwa-install-banner';
      el.innerHTML = `
        <div class="pwa-title">Instala CicloSan</div>
        <div class="pwa-sub">Agrégala a tu pantalla de inicio para usarla como app. Se actualizará sola.</div>
        <div class="pwa-actions">
          <button class="pwa-later" type="button">Ahora no</button>
          <button class="pwa-install" type="button">Instalar</button>
        </div>`;
      document.body.appendChild(el);
      el.querySelector('.pwa-later').onclick = () => {
        localStorage.setItem('ciclosan_pwa_dismissed', '1');
        el.classList.remove('show');
      };
      el.querySelector('.pwa-install').onclick = async () => {
        if (!deferredPrompt) {
          alert('En Android/Chrome: menú ⋮ → “Instalar app” o “Agregar a pantalla de inicio”.');
          return;
        }
        deferredPrompt.prompt();
        await deferredPrompt.userChoice;
        deferredPrompt = null;
        el.classList.remove('show');
      };
    }
    el.classList.add('show');
  }

  window.addEventListener('beforeinstallprompt', (e) => {
    e.preventDefault();
    deferredPrompt = e;
    setTimeout(showInstallBanner, 1800);
  });

  // iOS hint
  const isIos = /iphone|ipad|ipod/i.test(navigator.userAgent);
  const isStandalone = window.matchMedia('(display-mode: standalone)').matches || window.navigator.standalone;
  if (isIos && !isStandalone && localStorage.getItem('ciclosan_pwa_dismissed') !== '1') {
    setTimeout(showInstallBanner, 2500);
  }

  // Actualizaciones: el servicio nuevo espera y se avisa al usuario (sin recargar a mitad de un pago).
  if ('serviceWorker' in navigator) {
    let userAccepted = false;

    function showUpdateToast(worker) {
      ensureBannerStyles();
      let t = document.getElementById('pwa-update-toast');
      if (!t) {
        t = document.createElement('div');
        t.id = 'pwa-update-toast';
        t.innerHTML = '<span>Nueva versión disponible</span><button type="button">Actualizar</button>';
        document.body.appendChild(t);
      }
      t.querySelector('button').onclick = () => {
        userAccepted = true;
        worker.postMessage('SKIP_WAITING');
      };
      t.classList.add('show');
    }

    navigator.serviceWorker.register('/sw.js').then((reg) => {
      // Ya había una versión nueva esperando (se descargó en otra visita)
      if (reg.waiting && navigator.serviceWorker.controller) showUpdateToast(reg.waiting);

      reg.addEventListener('updatefound', () => {
        const nw = reg.installing;
        if (!nw) return;
        nw.addEventListener('statechange', () => {
          if (nw.state === 'installed' && navigator.serviceWorker.controller) showUpdateToast(nw);
        });
      });

      // Buscar versión nueva al volver a la app y cada 30 minutos con la app abierta
      const check = () => reg.update().catch(() => {});
      document.addEventListener('visibilitychange', () => { if (!document.hidden) check(); });
      setInterval(check, 30 * 60 * 1000);
    }).catch(() => {});

    // Recargar solo si el usuario tocó "Actualizar" (nunca en la primera instalación)
    navigator.serviceWorker.addEventListener('controllerchange', () => {
      if (userAccepted) window.location.reload();
    });
  }
})();
