/* Inicio y dashboard ejecutivo. Todos los números salen del motor en vivo. */
(function () {
  'use strict';
  const UCD = globalThis.UCD, U = UCD.ui, { esc, num, pct, icono, COLOR, REVISION } = U;

  function indicadores() {
    const R = U.E.resultados, c = (u) => R.filter((r) => r.urgencia === u).length, ev = U.evaluar().modelos[U.E.simularFalla ? 'respaldo' : 'hibrido'];
    return {
      total: R.length, nuevas: R.length - U.oficiales().length, urgentes: c('Urgente'), preferentes: c('Preferente'), regulares: c('Regular'), sinPrioridad: c(REVISION),
      cola: U.cola().length, pendientes: U.pendientes().length, anon: R.filter((r) => r.anonimizado).length,
      conf: R.reduce((s, r) => s + r.confianza, 0) / (R.length || 1), ev,
    };
  }
  const kpi = (et, val, pie, o = {}) => `<${o.ir ? `a href="${o.ir}"` : 'div'} class="kpi"><span class="et">${o.color ? `<i class="marcador" style="background:${o.color}"></i>` : ''}${et}</span><div class="val">${val}</div>${pie ? `<div class="pie-kpi">${pie}</div>` : ''}</${o.ir ? 'a' : 'div'}>`;

  U.vistas.inicio = (el) => {
    const k = indicadores();
    el.innerHTML = `
      <section class="hero">
        <div>
          <img class="logo" data-logo src="${U.logo}" width="297" height="33" alt="UC CHRISTUS">
          <h1>Cada derivación, con su especialidad y su prioridad</h1>
          <p>La plataforma lee derivaciones en texto libre, oculta los datos personales y propone especialidad y urgencia con una explicación breve. Una persona toma siempre la decisión final.</p>
          <div class="acciones"><a class="btn pri" href="#/nueva">${icono('nueva')}Analizar una derivación</a><a class="btn" href="#/dashboard">${icono('tablero')}Ver dashboard</a></div>
        </div>
        <ol class="flujo" aria-label="Cómo funciona">
          <li><span class="ic">${icono('candado')}</span><div><b>Oculta datos personales</b><span>RUT, teléfonos, correos y nombres, antes de todo lo demás.</span></div></li>
          <li><span class="ic">${icono('lupa')}</span><div><b>Interpreta el texto</b><span>Distingue «dolor de pecho» de «sin dolor de pecho».</span></div></li>
          <li><span class="ic">${icono('privacidad')}</span><div><b>Revisa la seguridad</b><span>Una capa aparte impide que una alarma quede como Regular.</span></div></li>
          <li><span class="ic">${icono('persona')}</span><div><b>Decide una persona</b><span>Confirma o corrige, y queda registrado.</span></div></li>
        </ol>
      </section>
      <div class="kpis mt">
        ${kpi('Derivaciones procesadas', num(k.total), k.nuevas ? `${k.nuevas} ingresadas aquí` : 'Corpus del desafío', { ir: '#/bandeja' })}
        ${kpi('Urgentes', num(k.urgentes), 'Primeras de la fila', { color: COLOR.Urgente, ir: '#/bandeja?urgencia=Urgente' })}
        ${kpi('Esperan a una persona', num(k.pendientes), `de ${k.cola} en revisión`, { color: COLOR[REVISION], ir: '#/revision' })}
        ${kpi('Urgentes dejadas como Regular', `${k.ev.seguridad.erroresCriticos} de ${k.ev.seguridad.urgentes}`, 'En las 40 con etiqueta', { ir: '#/evaluacion' })}
        ${kpi('Datos enviados a terceros', '0', 'Todo ocurre en este navegador', { ir: '#/privacidad' })}
      </div>`;
  };

  U.vistas.dashboard = (el) => {
    const k = indicadores(), m = U.evaluar().modelos, S = k.ev.seguridad, R = U.E.resultados;
    el.innerHTML = U.titulo('Dashboard ejecutivo', U.E.simularFalla ? 'El clasificador híbrido está detenido por la simulación: estos resultados son del mecanismo de respaldo.' : 'Propuestas del clasificador híbrido. Las métricas de acierto usan las 40 derivaciones con etiqueta oficial.') + `
      <div class="kpis">
        ${kpi('Procesadas', num(k.total), k.nuevas ? `120 del corpus y ${k.nuevas} nuevas` : 'Corpus del desafío', { ir: '#/bandeja' })}
        ${kpi('Urgentes', num(k.urgentes), pct(k.urgentes / k.total, 0), { color: COLOR.Urgente, ir: '#/bandeja?urgencia=Urgente' })}
        ${kpi('Preferentes', num(k.preferentes), pct(k.preferentes / k.total, 0), { color: COLOR.Preferente, ir: '#/bandeja?urgencia=Preferente' })}
        ${kpi('Regulares', num(k.regulares), pct(k.regulares / k.total, 0), { color: COLOR.Regular, ir: '#/bandeja?urgencia=Regular' })}
        ${kpi('En revisión humana', num(k.cola), `${k.sinPrioridad} sin prioridad propuesta`, { color: COLOR[REVISION], ir: '#/revision' })}
        ${kpi('Con datos ocultados', num(k.anon), 'Anonimizadas', { ir: '#/privacidad' })}
        ${kpi('Confianza promedio', num(k.conf, 2), 'Heurística, de 0 a 1')}
        ${kpi('Errores críticos', `${S.erroresCriticos} de ${S.urgentes}`, 'Urgente dejada como Regular', { ir: '#/evaluacion' })}
        ${kpi('Recall de urgencias', pct(S.recallUrgente), `${Math.round(S.recallUrgente * S.urgentes)} de ${S.urgentes} detectadas`, { ir: '#/evaluacion' })}
        ${kpi('Tasa de seguridad', pct(S.tasaSeguridad), 'Urgente o revisión humana', { ir: '#/evaluacion' })}
      </div>
      <div class="rejilla r2 mt">
        <section class="panel"><h2>Derivaciones por especialidad</h2><p class="sub">Selecciona una barra para ver sus casos.</p><div id="g-esp"></div></section>
        <section class="panel"><h2>Derivaciones por urgencia</h2><p class="sub">Propuesta del sistema, antes de la decisión humana.</p><div id="g-urg"></div></section>
        <section class="panel"><h2>Pendientes de revisión</h2><p class="sub">${k.pendientes} de ${k.cola} casos siguen sin decisión humana.</p><div id="g-rev"></div></section>
        <section class="panel"><h2>Distribución de confianza</h2><p class="sub">Bajo 0,5 el caso pasa a una persona.</p><div id="g-conf"></div></section>
        <section class="panel"><h2>Baseline frente a híbrido</h2><p class="sub">Sobre las 40 etiquetadas, usadas para desarrollar las reglas.</p><div id="g-mod"></div></section>
        <section class="panel"><div class="titulo" style="margin-bottom:10px"><div><h2>Matriz de confusión de urgencia</h2></div><div class="pestanas" role="group" aria-label="Modelo"><button data-m="hibrido" aria-pressed="true">Híbrido</button><button data-m="baseline" aria-pressed="false">Baseline</button></div></div><div id="g-mat"></div><p class="sub chico mt">El borde rojo marca el error más grave: una Urgente propuesta como Regular.</p></section>
      </div>`;
    const G = UCD.charts, $ = (id) => el.querySelector('#' + id);
    const esp = UCD.lexicon.ESPECIALIDADES.map((e) => ({ nombre: e, valor: R.filter((r) => r.especialidad === e).length, color: COLOR.azul, ir: '#/bandeja?especialidad=' + encodeURIComponent(e) }));
    G.barras($('g-esp'), esp.sort((a, b) => (a.nombre === 'Otra') - (b.nombre === 'Otra') || b.valor - a.valor), { titulo: 'Por especialidad', col: 'Especialidad' });
    G.barras($('g-urg'), UCD.lexicon.URGENCIAS.map((u) => ({ nombre: u, valor: R.filter((r) => r.urgencia === u).length, color: COLOR[u], ir: '#/bandeja?urgencia=' + encodeURIComponent(u) })), { titulo: 'Por urgencia', col: 'Urgencia' });
    const motivos = {}; U.pendientes().forEach((r) => { const x = U.motivoRevision(r); motivos[x] = (motivos[x] || 0) + 1; });
    G.barras($('g-rev'), ['Confirmar señal de alarma', 'Definir prioridad', 'Verificar especialidad'].map((x) => ({ nombre: x, valor: motivos[x] || 0, color: COLOR[REVISION], ir: '#/revision' })), { izq: 186, titulo: 'Pendientes por motivo', col: 'Motivo' });
    G.histograma($('g-conf'), R.map((r) => r.confianza), COLOR.azul);
    const f = (n, g) => ({ nombre: n, a: g(m.hibrido), b: g(m.baseline) });
    G.comparar($('g-mod'), [f('Seguridad de urgentes', (e) => e.seguridad.tasaSeguridad), f('Acierto en especialidad', (e) => e.especialidad.accuracy), f('Acierto en urgencia', (e) => e.urgencia.accuracy), f('F1 macro de urgencia', (e) => e.urgencia.macro.f1)], [{ nombre: 'Híbrido', color: COLOR.azul }, { nombre: 'Baseline', color: COLOR.baseline }]);
    const mat = (x) => { const u = m[x].urgencia; $('g-mat').innerHTML = G.matriz(u.matriz, u.filas, u.columnas, (r, c) => r === 'Urgente' && c === 'Regular'); };
    mat('hibrido');
    el.querySelectorAll('[data-m]').forEach((b) => b.addEventListener('click', () => { el.querySelectorAll('[data-m]').forEach((x) => x.setAttribute('aria-pressed', x === b)); mat(b.dataset.m); }));
  };
  U.indicadores = indicadores;
})();
