/**
 * CicloSan – Botón Atrás del sistema
 * - Si hay un modal abierto → lo cierra
 * - En páginas de la app (Inicio / Pagos / Perfil) → vuelve a Inicio
 * - Evita salir del preview / de la PWA de golpe
 */
// ID único (UUID si hay contexto seguro, con respaldo para http local)
window.csUid = function() {
  try { if (crypto && crypto.randomUUID) return crypto.randomUUID(); } catch (e) {}
  return Date.now().toString(36) + '-' + Math.random().toString(36).slice(2, 10);
};

(function() {
  const isAppShell = /\/(app|pagos|perfil)\.html/i.test(location.pathname) ||
    /\/(app|pagos|perfil)\.html/i.test(location.href);
  
  // Estado base al entrar a la app
  if (isAppShell) {
    try {
      history.replaceState({ csApp: true, page: location.pathname }, '', location.href);
    } catch (e) {}
  }
  
  function getActiveModals() {
    return Array.from(document.querySelectorAll('.modal-overlay.active, .modal-overlay'))
      .filter((el) => {
        if (el.classList.contains('active')) return true;
        // algunos se insertan ya visibles sin .active en el sentido CSS pero con clase modal-overlay
        const style = window.getComputedStyle(el);
        return style.display !== 'none' && style.visibility !== 'hidden';
      });
  }
  
  function closeTopModal() {
    const modals = getActiveModals();
    if (!modals.length) return false;
    const top = modals[modals.length - 1];
    top.remove();
    return true;
  }
  
  // Cada vez que aparece un modal en el DOM, apilar un estado de historial
  const seen = new WeakSet();
  const obs = new MutationObserver((mutations) => {
    for (const m of mutations) {
      m.addedNodes.forEach((node) => {
        if (node.nodeType !== 1) return;
        let modal = null;
        if (node.classList && node.classList.contains('modal-overlay')) modal = node;
        else if (node.querySelector) modal = node.querySelector('.modal-overlay');
        if (modal && !seen.has(modal)) {
          seen.add(modal);
          try {
            history.pushState({ csModal: true }, '');
          } catch (e) {}
        }
      });
    }
  });
  
  function startObserver() {
    if (!document.body) return;
    obs.observe(document.body, { childList: true, subtree: true });
  }
  if (document.body) startObserver();
  else document.addEventListener('DOMContentLoaded', startObserver);
  
  // Cerrar modal con el botón X también sincroniza el historial
  document.addEventListener('click', (e) => {
    const btn = e.target.closest('.modal-close, [data-close-modal]');
    if (!btn) return;
    // dejar que el onclick normal quite el modal; luego balancear historial
    setTimeout(() => {
      if (history.state && history.state.csModal) {
        try { history.back(); } catch (err) {}
      }
    }, 0);
  }, true);
  
  window.addEventListener('popstate', (e) => {
    // 1) Prioridad: cerrar modal
    if (closeTopModal()) {
      // si aún quedan modales, no hacer más
      return;
    }
    
    // 2) Dentro del shell de la app: si no estamos en inicio, ir a app.html
    if (isAppShell) {
      const path = location.pathname || '';
      const isInicio = /app\.html/i.test(path) || /app\.html/i.test(location.href);
      if (!isInicio) {
        // Evitar salir del preview: navegar a Inicio
        location.href = 'app.html';
        return;
      }
      // En inicio: volver a empujar estado para que el próximo "atrás" no salga de inmediato
      // (doble atrás sí puede salir, comportamiento normal)
      try {
        history.pushState({ csApp: true, page: 'app' }, '', location.href);
      } catch (err) {}
    }
  });
})();

// Botón flotante de soporte (WhatsApp)
import('/js/soporte-ui.js').catch(function() {});

// Campana de notificaciones
import('/js/notificaciones-init.js').catch(function() {});