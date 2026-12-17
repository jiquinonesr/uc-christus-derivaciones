/* Estado compartido, persistencia local (solo texto anonimizado) y piezas de interfaz. */
(function () {
  'use strict';
  const UCD = globalThis.UCD;
  const REVISION = 'Revisión humana';
  const CLAVES = { decisiones: 'ucd.decisiones.v1', nuevas: 'ucd.nuevas.v1', eventos: 'ucd.eventos.v1' };

  // --- Utilidades --------------------------------------------------------------
  const esc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const num = (x, d = 0) => (x == null || Number.isNaN(x) ? '—' : Number(x).toLocaleString('es-CL', { minimumFractionDigits: d, maximumFractionDigits: d }));
  const pct = (x, d = 1) => (x == null ? '—' : Number((x * 100).toFixed(d)).toLocaleString('es-CL') + ' %');
  const fecha = (iso) => new Date(iso).toLocaleString('es-CL', { dateStyle: 'short', timeStyle: 'short' });

  const ICONOS = {
    inicio: 'M3 11l9-7 9 7M5 10v10h14V10M10 20v-6h4v6', tablero: 'M4 20V10M10 20V4M16 20v-8M21 20H3', bandeja: 'M3 13l3-8h12l3 8v6H3zM3 13h5l1.5 3h5L16 13h5',
    nueva: 'M6 3h8l4 4v14H6zM14 3v4h4M12 11v6M9 14h6', revision: 'M9 11a4 4 0 100-8 4 4 0 000 8zM2 21v-1a6 6 0 016-6h2M14 18l2.5 2.5L22 15', evaluacion: 'M12 3a9 9 0 109 9h-9zM16 3.5A9 9 0 0120.5 8H16z',
    privacidad: 'M12 3l8 3v6c0 5-3.5 8-8 9-4.5-1-8-4-8-9V6zM9 12l2 2 4-4', reportes: 'M12 4v11M8 11l4 4 4-4M4 20h16', documentacion: 'M4 5a2 2 0 012-2h14v16H6a2 2 0 00-2 2zM4 19a2 2 0 012-2h14M8 7h8M8 11h6',
    menu: 'M4 7h16M4 12h16M4 17h16', ojo: 'M2 12s4-7 10-7 10 7 10 7-4 7-10 7-10-7-10-7zM12 15a3 3 0 100-6 3 3 0 000 6z', cerrar: 'M6 6l12 12M18 6L6 18', alarma: 'M12 3l10 18H2zM12 10v5M12 18v.01',
    candado: 'M6 11h12v10H6zM8 11V8a4 4 0 018 0v3', lupa: 'M11 18a7 7 0 100-14 7 7 0 000 14zM16 16l5 5', persona: 'M12 11a4 4 0 100-8 4 4 0 000 8zM4 21c0-4 3.5-7 8-7s8 3 8 7', imprimir: 'M7 8V3h10v5M7 17H4V8h16v9h-3M7 14h10v7H7z',
  };
  const icono = (n) => `<svg class="icono" viewBox="0 0 24 24" aria-hidden="true"><path d="${ICONOS[n]}"/></svg>`;
  const claseUrg = (u) => ({ Urgente: 'u-urgente', Preferente: 'u-preferente', Regular: 'u-regular' }[u] || 'u-revision');
  const etUrg = (u) => `<span class="et-urg ${claseUrg(u)}">${esc(u)}</span>`;
  const barraConf = (c) => `<span class="conf" title="Confianza heurística; no es una probabilidad clínica"><i><b style="width:${Math.round(c * 100)}%"></b></i>${num(c, 2)}</span>`;
  const COLOR = { Urgente: '#DC2626', Preferente: '#D97706', Regular: '#16A34A', [REVISION]: '#7C3AED', azul: '#307ED5', baseline: '#8A3FA0' };

  let tAviso;
  function avisar(msg) { const a = document.getElementById('aviso'); a.textContent = msg; a.classList.add('ver'); clearTimeout(tAviso); tAviso = setTimeout(() => a.classList.remove('ver'), 3200); }

  // --- Persistencia ---------------------------------------------------------------
  let persiste = true;
  const leer = (k, def) => { try { const v = localStorage.getItem(k); return v ? JSON.parse(v) : def; } catch (_) { return def; } };
  const guardar = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch (_) { persiste = false; } };

  const E = {
    simularFalla: false, resultados: [], decisiones: leer(CLAVES.decisiones, {}), nuevas: leer(CLAVES.nuevas, []), eventos: leer(CLAVES.eventos, []), evaluacion: null,
  };
  let tEventos;
  UCD.pipeline.alRegistrar((e) => { E.eventos.push(e); if (E.eventos.length > 300) E.eventos = E.eventos.slice(-300); clearTimeout(tEventos); tEventos = setTimeout(() => guardar(CLAVES.eventos, E.eventos), 50); });

  // --- Motor ------------------------------------------------------------------------
  function procesarTodo() {
    const op = { simularFalla: E.simularFalla };
    const base = UCD.datos.derivaciones.map((d) => Object.assign(UCD.pipeline.procesar(d, { ...op, conteos: d.conteos }), { etiqueta: d.etiqueta }));
    const nuevas = E.nuevas.map((d) => Object.assign(UCD.pipeline.procesar(d, { ...op, conteos: d.conteos }), { nueva: true }));
    E.resultados = [...base, ...nuevas];
  }
  const oficiales = () => E.resultados.filter((r) => !r.nueva);
  const casosEtiquetados = () => UCD.datos.derivaciones.filter((d) => d.etiqueta).map((d) => ({ id: d.id, texto: d.texto, especialidad: d.etiqueta.especialidad, urgencia: d.etiqueta.urgencia }));

  /** Evalúa en vivo los modelos sobre las 40 etiquetadas, en este navegador. */
  function evaluar() {
    if (E.evaluacion) return E.evaluacion;
    const casos = casosEtiquetados(), n = UCD.pipeline.eventos.length, previos = E.eventos.slice();
    const filas = { baseline: UCD.evaluation.correr(casos, 'baseline'), hibrido: UCD.evaluation.correr(casos, 'hibrido'), respaldo: UCD.evaluation.correr(casos, 'respaldo') };
    // La evaluación del respaldo simula fallas: no son eventos operativos.
    UCD.pipeline.eventos.length = n; E.eventos = previos; clearTimeout(tEventos);
    const modelos = Object.fromEntries(Object.entries(filas).map(([k, f]) => [k, UCD.evaluation.evaluar(f)]));
    E.evaluacion = { casos, filas, modelos, errores: UCD.evaluation.analizarErrores(casos, filas.baseline, filas.hibrido) };
    return E.evaluacion;
  }

  /** Motivo por el que un caso necesita una persona; null si puede seguir el flujo normal. */
  function motivoRevision(r) {
    if (r.urgencia === REVISION) return 'Definir prioridad';
    if (r.urgencia === 'Urgente') return 'Confirmar señal de alarma';
    if (r.confianza < 0.5) return 'Verificar especialidad';
    return null;
  }
  const cola = () => E.resultados.filter(motivoRevision);
  const pendientes = () => cola().filter((r) => !E.decisiones[r.id]);
  const porId = (id) => E.resultados.find((r) => r.id === id);

  function decidir(id, d) { E.decisiones[id] = d; guardar(CLAVES.decisiones, E.decisiones); document.dispatchEvent(new Event('ucd:cambio')); }
  function reabrir(id) { delete E.decisiones[id]; guardar(CLAVES.decisiones, E.decisiones); document.dispatchEvent(new Event('ucd:cambio')); }

  /** Recibe un resultado ya anonimizado. El texto original nunca se guarda. */
  function agregarNueva(r) {
    const n = E.nuevas.reduce((m, x) => Math.max(m, Number(x.id.split('-')[1])), 0) + 1;
    const nueva = { id: 'NUEVA-' + String(n).padStart(3, '0'), edad: r.edad, texto: r.texto, conteos: r.conteos };
    E.nuevas.push(nueva); guardar(CLAVES.nuevas, E.nuevas); procesarTodo();
    document.dispatchEvent(new Event('ucd:cambio'));
    return nueva.id;
  }
  function borrarLocal() {
    Object.values(CLAVES).forEach((k) => { try { localStorage.removeItem(k); } catch (_) { /* sin almacenamiento */ } });
    E.decisiones = {}; E.nuevas = []; E.eventos = []; UCD.pipeline.eventos.length = 0; procesarTodo();
    document.dispatchEvent(new Event('ucd:cambio'));
  }
  function fijarFalla(v) { E.simularFalla = v; procesarTodo(); document.dispatchEvent(new Event('ucd:cambio')); }

  // --- Texto con evidencia resaltada --------------------------------------------------
  function textoResaltado(r) {
    const n = r.texto.length, capa = new Array(n).fill(null);
    const peso = { afirmado: 1, historico: 0, negado: 2, incierto: 3 };
    const ALARMA = new Set(['dolor torácico', 'carácter opresivo', 'desmayo', 'sangrado digestivo', 'exposición ósea', 'pérdida de fuerza', 'compromiso de esfínteres', 'ideas de hacerse daño', 'plan definido', 'ampollas', 'posible riesgo vital']);
    (r.evidencia || []).forEach((e) => {
      if (e.estado === 'historico') return;
      let c = { afirmado: 'afirmado', negado: 'negado', incierto: 'incierto' }[e.estado];
      if (c === 'afirmado' && ALARMA.has(e.concepto)) c = 'alarma';
      for (let i = e.ini; i < e.fin; i++) if (!capa[i] || (peso[e.estado] >= peso[capa[i].estado] && !(capa[i].c === 'alarma' && c === 'afirmado'))) capa[i] = { c, estado: e.estado, t: e.concepto };
    });
    for (const m of r.texto.matchAll(/\[[A-Z]+_OCULTO\]/g)) for (let i = m.index; i < m.index + m[0].length; i++) capa[i] = { c: 'oculto', estado: 'x', t: 'Dato personal ocultado' };
    let out = '', i = 0;
    const igual = (a, b) => (a && a.c) === (b && b.c);
    while (i < n) {
      let j = i + 1;
      while (j < n && igual(capa[i], capa[j])) j++;
      const t = esc(r.texto.slice(i, j));
      out += capa[i] ? `<mark class="ev-${capa[i].c}" title="${esc(capa[i].t)}${capa[i].c === 'negado' ? ' (negado)' : ''}">${t}</mark>` : t;
      i = j;
    }
    return out || '<span class="sub">(texto vacío)</span>';
  }
  const leyenda = '<div class="leyenda"><span><i class="ev-alarma"></i>Señal de alarma</span><span><i class="ev-afirmado"></i>Evidencia usada</span><span><i class="ev-negado"></i>Negado</span><span><i class="ev-incierto"></i>Con duda</span><span><i class="ev-oculto"></i>Dato ocultado</span></div>';

  UCD.ui = {
    E, esc, num, pct, fecha, icono, etUrg, claseUrg, barraConf, COLOR, REVISION, avisar, procesarTodo, evaluar, oficiales, motivoRevision, cola, pendientes, porId,
    decidir, reabrir, agregarNueva, borrarLocal, fijarFalla, textoResaltado, leyenda, persiste: () => persiste, vistas: {},
    titulo: (t, s, der) => `<div class="titulo"><div><h1>${t}</h1>${s ? `<p>${s}</p>` : ''}</div>${der || ''}</div>`,
  };
})();
