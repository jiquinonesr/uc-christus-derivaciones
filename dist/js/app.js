/* Arranque, menú, rutas (#/seccion) y estado operativo. */
(function () {
  'use strict';
  const UCD = globalThis.UCD, U = UCD.ui, $ = (s) => document.querySelector(s);
  const RUTAS = [['inicio', 'Inicio'], ['dashboard', 'Dashboard ejecutivo', 'tablero'], ['bandeja', 'Bandeja de derivaciones'], ['nueva', 'Nueva derivación'], ['revision', 'Revisión humana'], ['evaluacion', 'Evaluación de IA'], ['privacidad', 'Privacidad y seguridad'], ['reportes', 'Reportes'], ['documentacion', 'Documentación técnica']];
  let actual = null;

  // Una sola fuente para el logo: en el HTML autónomo es un data URI ya incrustado.
  U.logo = document.querySelector('[data-logo]').getAttribute('src');

  function menu() {
    const n = U.pendientes().length;
    $('#menu').innerHTML = RUTAS.map(([id, t, ic]) => `<a href="#/${id}"${id === actual ? ' aria-current="page"' : ''}>${U.icono(ic || id)}<span>${t}</span>${id === 'revision' && n ? `<span class="cuenta" aria-label="${n} pendientes">${n}</span>` : ''}</a>`).join('');
    $('#estado').classList.toggle('respaldo', U.E.simularFalla);
    $('#estado-texto').textContent = U.E.simularFalla ? 'Respaldo activo' : 'IA operativa';
  }
  function cerrarMenu() { $('#menu').classList.remove('abierto'); $('#velo').classList.remove('ver'); $('#btn-menu').setAttribute('aria-expanded', 'false'); }

  function pintar(params) {
    UCD.charts.ocultar();
    try { U.vistas[actual]($('#contenido'), params); } catch (e) {
      $('#contenido').innerHTML = '<section class="panel"><h1>No se pudo mostrar esta sección</h1><p class="sub" style="margin-top:8px">Recarga la página. Si se repite, borra los datos locales en Privacidad y seguridad.</p></section>';
      console.error('Error de interfaz:', e.name, e.stack ? e.stack.split('\n')[1] : '');
    }
  }
  function ruta() {
    const [r, q] = location.hash.replace(/^#\/?/, '').split('?');
    const nueva = RUTAS.some((x) => x[0] === r) ? r : 'inicio';
    const cambio = nueva !== actual; actual = nueva;
    const d = $('#detalle'); if (d.open) d.close();
    document.title = `${RUTAS.find((x) => x[0] === actual)[1]} | UC CHRISTUS Derivaciones Inteligentes (prototipo)`;
    cerrarMenu(); menu(); pintar(new URLSearchParams(q || ''));
    if (cambio) { scrollTo(0, 0); $('#contenido').focus({ preventScroll: true }); }
  }

  document.addEventListener('ucd:cambio', () => { menu(); if (['inicio', 'dashboard', 'bandeja', 'privacidad'].includes(actual)) pintar(); });
  addEventListener('hashchange', ruta);
  $('#btn-menu').innerHTML = U.icono('menu');
  $('#btn-menu').addEventListener('click', () => { const a = $('#menu').classList.toggle('abierto'); $('#velo').classList.toggle('ver', a); $('#btn-menu').setAttribute('aria-expanded', a); });
  $('#velo').addEventListener('click', cerrarMenu);
  addEventListener('keydown', (e) => { if (e.key === 'Escape') cerrarMenu(); });
  $('.saltar').addEventListener('click', (e) => { e.preventDefault(); $('#contenido').focus(); });
  $('#estado').addEventListener('click', () => { location.hash = '#/privacidad'; });
  $('#detalle').addEventListener('click', (e) => { if (e.target === e.currentTarget) e.currentTarget.close(); });
  addEventListener('beforeprint', () => U.armarReporte());

  // Deja pintar la cabecera antes de procesar las 120 derivaciones.
  requestAnimationFrame(() => setTimeout(() => { U.procesarTodo(); ruta(); document.documentElement.dataset.listo = '1'; }, 0));
})();
