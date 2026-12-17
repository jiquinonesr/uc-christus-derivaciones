/* Evaluación de IA, privacidad y seguridad, reportes. */
(function () {
  'use strict';
  const UCD = globalThis.UCD, U = UCD.ui, { esc, num, pct, icono, etUrg, REVISION } = U;

  // --- Evaluación ------------------------------------------------------------------
  let soloDif = true;
  U.vistas.evaluacion = (el) => {
    const ev = U.evaluar(), m = ev.modelos, M = [m.baseline, m.hibrido, m.respaldo];
    const fila = (n, f, o = {}) => `<tr><td>${n}${o.ay ? `<div class="sub chico">${o.ay}</div>` : ''}</td>${M.map((e, i) => `<td class="n">${i === 1 ? '<b>' : ''}${f(e)}${i === 1 ? '</b>' : ''}</td>`).join('')}</tr>`;
    const sec = (t) => `<tr><th colspan="4" style="padding-top:18px">${t}</th></tr>`;
    const porClase = (dim, clases) => `<div class="tabla-caja"><table><thead><tr><th rowspan="2">Clase</th><th colspan="3" style="text-align:center">Baseline</th><th colspan="3" style="text-align:center">Híbrido</th><th rowspan="2" class="n">Casos</th></tr><tr>${'<th class="n">Precisión</th><th class="n">Recall</th><th class="n">F1</th>'.repeat(2)}</tr></thead><tbody>${clases.map((c) => `<tr><td>${esc(c)}</td>${[m.baseline, m.hibrido].map((e) => { const x = e[dim].clases[c]; return `<td class="n">${num(x.precision, 2)}</td><td class="n">${num(x.recall, 2)}</td><td class="n">${num(x.f1, 2)}</td>`; }).join('')}<td class="n">${m.hibrido[dim].clases[c].soporte}</td></tr>`).join('')}<tr><td><b>Macro</b></td>${[m.baseline, m.hibrido].map((e) => ['precision', 'recall', 'f1'].map((k) => `<td class="n"><b>${num(e[dim].macro[k], 2)}</b></td>`).join('')).join('')}<td></td></tr></tbody></table></div>`;
    const lotes = UCD.datos.parafrasis || [];
    const crit = (r, c) => r === 'Urgente' && c === 'Regular';

    el.innerHTML = U.titulo('Evaluación de inteligencia artificial', 'Se calcula ahora, en este navegador, con las 40 derivaciones etiquetadas del desafío.') + `
      <section class="panel"><h2>Resultado principal</h2>
        <p class="explica" style="margin-top:6px">El híbrido dejó <b>${m.hibrido.seguridad.erroresCriticos} de ${m.hibrido.seguridad.urgentes}</b> urgentes como Regular. El baseline dejó <b>${m.baseline.seguridad.erroresCriticos} de ${m.baseline.seguridad.urgentes}</b>.</p>
        <div class="tabla-caja mt"><table><thead><tr><th>Métrica</th><th class="n">Baseline</th><th class="n">Híbrido</th><th class="n">Respaldo</th></tr></thead><tbody>
          ${sec('Seguridad')}
          ${fila('Errores críticos', (e) => `${e.seguridad.erroresCriticos} de ${e.seguridad.urgentes}`, { ay: 'Urgente propuesta como Regular' })}
          ${fila('Urgentes propuestas como Preferente', (e) => e.seguridad.subpriorizadas)}
          ${fila('Urgentes enviadas a revisión humana', (e) => e.seguridad.enRevision)}
          ${fila('Recall de Urgente', (e) => pct(e.seguridad.recallUrgente))}
          ${fila('Tasa de seguridad', (e) => pct(e.seguridad.tasaSeguridad), { ay: 'Urgentes que quedan como Urgente o en revisión' })}
          ${fila('No urgentes propuestas como Urgente', (e) => e.seguridad.sobrepriorizadas)}
          ${sec('Acierto')}
          ${fila('Accuracy de especialidad', (e) => pct(e.especialidad.accuracy))}
          ${fila('F1 macro de especialidad', (e) => num(e.especialidad.macro.f1, 3))}
          ${fila('Accuracy estricta de urgencia', (e) => pct(e.urgencia.accuracy), { ay: 'La revisión humana cuenta como desacierto' })}
          ${fila('F1 macro de urgencia', (e) => num(e.urgencia.macro.f1, 3))}
          ${fila('Accuracy de urgencia sin abstención', (e) => pct(e.urgencia.accuracyCubiertos))}
          ${sec('Operación')}
          ${fila('Tasa de revisión humana', (e) => pct(e.revision.tasa))}
          ${fila('Cobertura automática', (e) => pct(e.revision.cobertura))}
          ${fila('Tiempo por derivación (mediana)', (e) => num(e.tiempo.medianaMs, 2) + ' ms', { ay: 'Medido en este equipo' })}
        </tbody></table></div>
        <p class="nota aten mt"><b>Cómo leer el 100 % del híbrido.</b> Las 40 etiquetas se usaron para revisar y corregir las reglas, así que es un resultado de desarrollo. Además, las 120 derivaciones son 40 motivos repetidos tres veces: las 80 sin etiqueta no prueban redacciones nuevas. La tabla siguiente sí lo hace.</p>
      </section>

      <section class="panel mt"><h2>Con redacciones nuevas</h2><p class="sub">Textos escritos para este proyecto con otras palabras. Cada lote se corrió una sola vez con el motor congelado y ese primer resultado es el que se muestra.</p>
        <div class="tabla-caja"><table><thead><tr><th>Medida</th>${lotes.map((l) => `<th class="n">${esc(l.nombre)}<br>Baseline</th><th class="n">${esc(l.nombre)}<br>Híbrido</th>`).join('')}</tr></thead><tbody>
          ${[['Urgentes propuestas como Regular', (x) => `${x.urgentes_como_regular} de ${x.urgentes}`], ['Urgentes propuestas como Preferente', (x) => x.urgentes_como_preferente], ['Urgentes enviadas a revisión humana', (x) => x.urgentes_en_revision], ['Accuracy estricta de urgencia', (x) => pct(x.urgencia_accuracy_estricta)], ['Accuracy de urgencia cuando decide', (x) => pct(x.urgencia_accuracy_cubiertos)], ['Casos decidibles enviados a revisión', (x) => `${x.revision_en_decidibles} de ${x.decidibles}`], ['Ambiguos tratados con cautela', (x) => `${x.ambiguos_a_revision_o_urgente} de ${x.ambiguos}`], ['Accuracy de especialidad', (x) => pct(x.especialidad_accuracy_todos)]]
            .map(([n, f]) => `<tr><td>${n}</td>${lotes.map((l) => `<td class="n">${f(l.baseline)}</td><td class="n"><b>${f(l.hibrido)}</b></td>`).join('')}</tr>`).join('')}
        </tbody></table></div>
        <p class="sub chico mt">Las etiquetas de estos textos las asignó el equipo del proyecto leyendo la guía; no son oficiales ni de un clínico. El lote 1 sirvió después para corregir el motor. El lote 2 mide el motor final.</p>
      </section>

      <div class="rejilla r2 mt">
        <section class="panel"><h2>Matriz de urgencia: híbrido</h2><p class="sub">Filas: etiqueta real. Columnas: propuesta.</p>${UCD.charts.matriz(m.hibrido.urgencia.matriz, m.hibrido.urgencia.filas, m.hibrido.urgencia.columnas, crit)}</section>
        <section class="panel"><h2>Matriz de urgencia: baseline</h2><p class="sub">El borde rojo es el error crítico.</p>${UCD.charts.matriz(m.baseline.urgencia.matriz, m.baseline.urgencia.filas, m.baseline.urgencia.columnas, crit)}</section>
      </div>
      <section class="panel mt"><h2>Precisión, recall y F1 por urgencia</h2>${porClase('urgencia', UCD.evaluation.NIVELES)}</section>
      <section class="panel mt"><h2>Precisión, recall y F1 por especialidad</h2>${porClase('especialidad', UCD.lexicon.ESPECIALIDADES)}</section>

      <section class="panel mt"><h2>Análisis de errores</h2><p class="sub">${ev.errores.length} desacuerdos con la etiqueta: ${ev.errores.filter((e) => e.falla !== 'Baseline').length} del híbrido y ${ev.errores.filter((e) => e.falla !== 'Híbrido').length} del baseline.</p>
        <div class="tabla-caja"><table class="fichas"><thead><tr><th>ID</th><th>Falla</th><th>Tipo</th><th>Referencia</th><th>Baseline</th><th>Híbrido</th><th>Causa e impacto</th></tr></thead><tbody>
        ${ev.errores.map((e) => `<tr><td data-t="ID"><button class="btn enlace" data-ver="${e.id}">${e.id}</button></td><td data-t="Falla"><span class="chip ${e.falla === 'Baseline' ? '' : 'alerta'}">${e.falla}</span></td><td data-t="Tipo">${esc(e.tipo)}</td><td data-t="Referencia">${esc(e.referencia)}</td><td data-t="Baseline">${esc(e.baseline)}</td><td data-t="Híbrido">${esc(e.hibrido)}</td><td data-t="Causa"><span>${esc(e.causa)} <span class="sub">${esc(e.impacto)}</span></span></td></tr>`).join('')}</tbody></table></div></section>

      <section class="panel mt"><div class="titulo" style="margin-bottom:10px"><div><h2>Las 40 derivaciones etiquetadas</h2></div><div class="pestanas" role="group" aria-label="Filtro"><button data-d="1" aria-pressed="${soloDif}">Solo desacuerdos</button><button data-d="0" aria-pressed="${!soloDif}">Las 40</button></div></div><div id="e-casos"></div></section>`;

    const pintar = () => {
      const ok = (a, b) => (a === b ? '<span class="chip ok">Acierta</span>' : a === REVISION ? '<span class="chip alerta">A revisión</span>' : '<span class="chip mal">Falla</span>');
      const L = ev.casos.map((c, i) => ({ c, b: ev.filas.baseline[i], h: ev.filas.hibrido[i] })).filter((x) => !soloDif || x.b.esp !== x.c.especialidad || x.b.urg !== x.c.urgencia || x.h.esp !== x.c.especialidad || x.h.urg !== x.c.urgencia);
      const celda = (f, c) => `<span>${esc(f.esp)} ${ok(f.esp, c.especialidad)}<br>${esc(f.urg)} ${ok(f.urg, c.urgencia)}</span>`;
      const t = el.querySelector('#e-casos');
      t.innerHTML = `<div class="tabla-caja"><table class="fichas"><thead><tr><th>ID</th><th>Referencia</th><th>Baseline</th><th>Híbrido</th></tr></thead><tbody>${L.map((x) => `<tr class="fila"><td data-t="ID"><button class="btn enlace" data-ver="${x.c.id}">${x.c.id}</button></td><td data-t="Referencia"><span>${esc(x.c.especialidad)}<br>${etUrg(x.c.urgencia)}</span></td><td data-t="Baseline">${celda(x.b, x.c)}</td><td data-t="Híbrido">${celda(x.h, x.c)}</td></tr>`).join('')}</tbody></table></div>`;
      el.querySelectorAll('[data-ver]').forEach((b) => { b.onclick = () => U.abrirDetalle(b.dataset.ver); });
    };
    el.querySelectorAll('[data-d]').forEach((b) => b.addEventListener('click', () => { soloDif = b.dataset.d === '1'; el.querySelectorAll('[data-d]').forEach((x) => x.setAttribute('aria-pressed', x === b)); pintar(); }));
    pintar();
  };

  // --- Privacidad y seguridad -----------------------------------------------------------
  const TIPO_EV = { respaldo_activado: 'Se activó el respaldo', baseline_fallido: 'Falló también el baseline', error_anonimizacion: 'Falla de anonimización', corrida_respaldo: 'Corrida completa con respaldo' };
  U.vistas.privacidad = (el) => {
    const t = { rut: 0, telefono: 0, correo: 0, nombre: 0, otro: 0 };
    U.E.resultados.forEach((r) => Object.keys(t).forEach((k) => { t[k] += r.conteos[k] || 0; }));
    const p = UCD.datos.pruebas, a = UCD.datos.privacidad, falla = U.E.simularFalla;
    const k = (n, v, s) => `<div class="kpi"><span class="et">${n}</span><div class="val">${v}</div>${s ? `<div class="pie-kpi">${s}</div>` : ''}</div>`;
    // Los eventos de una misma corrida se agrupan para que la bitácora sea legible.
    const grupos = [];
    U.E.eventos.forEach((e) => { const u = grupos[grupos.length - 1]; if (u && u.tipo === e.tipo && u.detalle === e.detalle && new Date(e.fecha) - new Date(u.ult) < 3000) { u.n++; u.ult = e.fecha; } else grupos.push({ ...e, n: 1, ult: e.fecha }); });
    el.innerHTML = U.titulo('Privacidad y seguridad', 'La anonimización corre antes que cualquier otro paso. Aquí solo hay conteos, nunca los datos originales.') + `
      <div class="kpis">${k('RUT ocultados', t.rut)}${k('Teléfonos ocultados', t.telefono)}${k('Correos ocultados', t.correo)}${k('Nombres ocultados', t.nombre)}${k('Registros anonimizados', U.E.resultados.filter((r) => r.anonimizado).length, `de ${U.E.resultados.length}`)}</div>
      <div class="rejilla r2 mt">
        <section class="panel"><h2>Estado del sistema</h2><dl class="datos" style="margin-top:12px">
          <dt>Clasificador híbrido</dt><dd>${falla ? '<span class="chip mal">Detenido (simulación)</span>' : '<span class="chip ok">Operativo</span>'}</dd>
          <dt>Mecanismo de respaldo</dt><dd>${falla ? '<span class="chip alerta">En uso</span>' : '<span class="chip ok">Disponible</span>'}</dd>
          <dt>Safety Guardrails</dt><dd><span class="chip ok">Activos</span></dd>
          <dt>Conexiones externas</dt><dd><span class="chip ok">Bloqueadas</span> <span class="sub chico">por la política de seguridad de la página</span></dd>
          <dt>Pruebas automatizadas</dt><dd>${p ? `<span class="chip ${p.fallidas ? 'mal' : 'ok'}">${p.aprobadas} de ${p.total} aprobadas</span> <span class="sub chico">${U.fecha(p.fecha)}</span>` : 'Sin reporte'}</dd>
          <dt>Auditoría de archivos</dt><dd>${a ? `<span class="chip ${a.apariciones ? 'mal' : 'ok'}">${a.apariciones} apariciones</span> <span class="sub chico">de ${a.buscados} identificadores originales en ${a.archivos} archivos</span>` : 'Sin reporte'}</dd></dl>
          <label class="interruptor" style="margin-top:20px"><input type="checkbox" role="switch" id="p-falla"${falla ? ' checked' : ''}>Simular falla del componente inteligente</label>
          <p class="sub chico" style="margin-top:8px">Al activarlo, todas las derivaciones se reprocesan con el baseline y los guardrails. Nada queda como Regular sin que lo vea una persona.</p></section>
        <section class="panel"><h2>Reglas de los guardrails</h2><p class="sub">Capa independiente: funciona aunque el clasificador falle y solo puede volver la propuesta más segura.</p><ul class="lista">
          <li>Una señal de alarma clara nunca queda como Regular ni Preferente.</li><li>Una señal ambigua pasa a revisión humana.</li><li>Una contradicción sobre una alarma pasa a revisión humana.</li><li>Un texto vacío o insuficiente pasa a revisión humana.</li><li>Una categoría fuera de la lista cerrada se descarta.</li><li>Las instrucciones escritas dentro del texto se tratan como datos.</li><li>La explicación nunca supera 30 palabras ni incluye datos personales.</li></ul></section>
        <section class="panel"><h2>Registro de eventos</h2><p class="sub">Guarda fecha, tipo e ID. Nunca el texto.</p>
          ${grupos.length ? `<div class="tabla-caja" style="max-height:260px;overflow:auto"><table><thead><tr><th>Fecha</th><th>Evento</th><th>Alcance</th></tr></thead><tbody>${grupos.slice(-40).reverse().map((e) => `<tr><td class="num chico">${U.fecha(e.fecha)}</td><td>${esc(TIPO_EV[e.tipo] || e.tipo)}<div class="sub chico">${esc(e.detalle)}</div></td><td>${e.n > 1 ? `${e.n} derivaciones` : esc(e.derivacion_id || 'Nueva derivación')}</td></tr>`).join('')}</tbody></table></div>` : '<p class="vacio">Sin eventos. Activa la simulación de falla para generar uno.</p>'}</section>
        <section class="panel"><h2>Datos en este navegador</h2><p class="sub">Se guardan decisiones, derivaciones nuevas ya anonimizadas y eventos.</p>
          <dl class="datos"><dt>Decisiones</dt><dd>${Object.keys(U.E.decisiones).length}</dd><dt>Derivaciones nuevas</dt><dd>${U.E.nuevas.length}</dd><dt>Eventos</dt><dd>${U.E.eventos.length}</dd></dl>
          <button class="btn" id="p-borrar" style="margin-top:16px">Borrar datos locales</button>
          <h3 style="margin:22px 0 6px">Límites de la detección</h3><ul class="lista chico"><li>Los nombres se reconocen por contexto y por un diccionario corto. Un nombre poco común, en minúsculas y sin contexto puede no detectarse.</li><li>Las direcciones y fichas se cubren solo en sus formatos habituales.</li><li>Un relato muy específico puede identificar a alguien aunque no tenga nombre. Por eso la plataforma es solo para casos ficticios.</li></ul></section>
      </div>`;
    el.querySelector('#p-falla').addEventListener('change', (e) => { U.fijarFalla(e.target.checked); U.avisar(e.target.checked ? 'Respaldo activo: 120 derivaciones reprocesadas' : 'Clasificador híbrido restablecido'); });
    el.querySelector('#p-borrar').addEventListener('click', () => { if (confirm('Se borrarán las decisiones, las derivaciones nuevas y los eventos guardados en este navegador. No se puede deshacer.')) { U.borrarLocal(); U.avisar('Datos locales borrados'); } });
  };

  // --- Reportes ------------------------------------------------------------------------------
  U.vistas.reportes = (el) => {
    const D = UCD.exportar, hoy = () => new Date().toISOString().slice(0, 10);
    const L = [
      ['Resultados de clasificación', 'salida.csv con el formato exacto del desafío: 120 filas y 5 columnas.', 'CSV', () => U.bajarSalida()],
      ['Auditoría de la clasificación', 'Método, alarmas, motivos e intervenciones por derivación.', 'CSV', () => D.descargar('auditoria.csv', D.auditoriaCSV(U.E.resultados))],
      ['Comparación entre modelos', 'Todas las métricas de baseline, híbrido y respaldo.', 'CSV', () => D.descargar('metricas.csv', D.metricasCSV(U.evaluar().modelos))],
      ['Evaluación completa', 'Métricas, matrices y resultados con redacciones nuevas.', 'JSON', () => D.descargar('evaluacion.json', JSON.stringify({ generado: new Date().toISOString(), desarrollo_40_etiquetadas: U.evaluar().modelos, redacciones_nuevas: UCD.datos.parafrasis }, null, 2), 'application/json')],
      ['Análisis de errores', 'Cada desacuerdo con su causa, impacto y mejora.', 'CSV', () => D.descargar('analisis_errores.csv', D.erroresCSV(U.evaluar().errores))],
      ['Reporte de privacidad', 'Solo conteos de datos ocultados.', 'JSON', () => { const t = { rut: 0, telefono: 0, correo: 0, nombre: 0, otro: 0 }; U.E.resultados.forEach((r) => Object.keys(t).forEach((k) => { t[k] += r.conteos[k] || 0; })); D.descargar('reporte_privacidad.json', JSON.stringify({ generado: new Date().toISOString(), derivaciones: U.E.resultados.length, con_identificadores: U.E.resultados.filter((r) => r.anonimizado).length, identificadores_ocultados: t, auditoria_de_archivos: UCD.datos.privacidad }, null, 2), 'application/json'); }],
      ['Decisiones humanas', 'Propuesta de la IA y decisión final de cada caso revisado.', 'CSV', () => U.bajarDecisiones()],
      ['Reporte ejecutivo', 'Se abre la impresión del navegador: elige «Guardar como PDF».', 'PDF', () => { armarReporte(); window.print(); }],
    ];
    el.innerHTML = U.titulo('Reportes', 'Todos se generan en este navegador, con los datos que estás viendo.') + `<section class="panel" style="padding:6px 20px"><table><tbody>${L.map((x, i) => `<tr><td><b>${x[0]}</b><div class="sub chico">${x[1]}</div></td><td class="n"><button class="btn" data-r="${i}" aria-label="${x[2] === 'PDF' ? 'Imprimir' : 'Descargar'} ${esc(x[0])}">${icono(x[2] === 'PDF' ? 'imprimir' : 'reportes')}${x[2]}</button></td></tr>`).join('')}</tbody></table></section>`;
    el.querySelectorAll('[data-r]').forEach((b) => b.addEventListener('click', () => { const x = L[b.dataset.r]; x[3](); if (['CSV', 'JSON'].includes(x[2]) && !/Decisiones|Resultados/.test(x[0])) U.avisar(`${x[0]}: descargado`); }));
  };

  function armarReporte() {
    const k = U.indicadores(), m = U.evaluar().modelos, l2 = (UCD.datos.parafrasis || []).slice(-1)[0], f = (n, a, b) => `<tr><td>${n}</td><td>${a}</td><td>${b}</td></tr>`;
    const e = U.evaluar().errores.slice(0, 3);
    document.getElementById('reporte').innerHTML = `<img src="${U.logo}" width="189" height="21" alt="UC CHRISTUS"><h1>Derivaciones Inteligentes: reporte ejecutivo</h1><p>${new Date().toLocaleDateString('es-CL', { dateStyle: 'long' })} · ${U.E.simularFalla ? 'Mecanismo de respaldo activo' : 'Clasificador híbrido'}</p>
      <h2>Situación</h2><table><tbody><tr><td>Derivaciones procesadas</td><td>${k.total}</td></tr><tr><td>Urgentes / Preferentes / Regulares / Revisión humana</td><td>${k.urgentes} / ${k.preferentes} / ${k.regulares} / ${k.sinPrioridad}</td></tr><tr><td>Casos que esperan a una persona</td><td>${k.pendientes} de ${k.cola}</td></tr><tr><td>Decisiones humanas registradas</td><td>${Object.keys(U.E.decisiones).length}</td></tr><tr><td>Registros con datos personales ocultados</td><td>${k.anon}</td></tr></tbody></table>
      <h2>Desempeño en las 40 etiquetadas (desarrollo)</h2><table><thead><tr><th>Métrica</th><th>Baseline</th><th>Híbrido</th></tr></thead><tbody>${f('Urgentes propuestas como Regular', `${m.baseline.seguridad.erroresCriticos} de 8`, `${m.hibrido.seguridad.erroresCriticos} de 8`)}${f('Accuracy de especialidad', pct(m.baseline.especialidad.accuracy), pct(m.hibrido.especialidad.accuracy))}${f('Accuracy estricta de urgencia', pct(m.baseline.urgencia.accuracy), pct(m.hibrido.urgencia.accuracy))}${f('F1 macro de urgencia', num(m.baseline.urgencia.macro.f1, 3), num(m.hibrido.urgencia.macro.f1, 3))}</tbody></table>
      ${l2 ? `<h2>Desempeño con redacciones nuevas (etiquetas del equipo, no oficiales)</h2><table><thead><tr><th>Métrica</th><th>Baseline</th><th>Híbrido</th></tr></thead><tbody>${f('Urgentes propuestas como Regular', `${l2.baseline.urgentes_como_regular} de ${l2.baseline.urgentes}`, `${l2.hibrido.urgentes_como_regular} de ${l2.hibrido.urgentes}`)}${f('Accuracy estricta de urgencia', pct(l2.baseline.urgencia_accuracy_estricta), pct(l2.hibrido.urgencia_accuracy_estricta))}${f('Accuracy cuando decide', pct(l2.baseline.urgencia_accuracy_cubiertos), pct(l2.hibrido.urgencia_accuracy_cubiertos))}${f('Decidibles enviadas a revisión', `${l2.baseline.revision_en_decidibles} de ${l2.baseline.decidibles}`, `${l2.hibrido.revision_en_decidibles} de ${l2.hibrido.decidibles}`)}</tbody></table>` : ''}
      <h2>Tres errores analizados</h2><table><thead><tr><th>Caso</th><th>Referencia</th><th>Propuesta</th><th>Causa</th></tr></thead><tbody>${e.map((x) => `<tr><td>${x.id} (${x.falla})</td><td>${esc(x.referencia)}</td><td>${esc(x.falla === 'Baseline' ? x.baseline : x.hibrido)}</td><td>${esc(x.causa)}</td></tr>`).join('')}</tbody></table>
      <p class="pie-rep">Prototipo desarrollado para el desafío técnico UC CHRISTUS. Datos 100 % ficticios. Sistema de apoyo a la gestión de derivaciones. No reemplaza la evaluación profesional.</p>`;
  }
  U.armarReporte = armarReporte;
})();
