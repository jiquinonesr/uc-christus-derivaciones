/* CSV y descargas. La misma función arma salida.csv en Node y en el navegador. */
(function (root) {
  'use strict';
  const UCD = (root.UCD = root.UCD || {});

  function celda(v) {
    let s = v == null ? '' : String(v).replace(/\r?\n/g, ' ');
    // Evita que una planilla ejecute contenido como fórmula.
    if (/^[=+@\t]|^-(?!\d)/.test(s)) s = "'" + s;
    return /[",;]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s;
  }
  const csv = (cols, filas) => [cols.join(','), ...filas.map((f) => cols.map((c) => celda(f[c])).join(','))].join('\n') + '\n';

  const COLS_SALIDA = ['derivacion_id', 'especialidad', 'urgencia', 'explicacion', 'confianza'];
  const salidaCSV = (res) => csv(COLS_SALIDA, res.map((r) => ({ derivacion_id: r.id, especialidad: r.especialidad, urgencia: r.urgencia, explicacion: r.explicacion, confianza: r.confianza.toFixed(2) })));

  const COLS_AUDITORIA = ['derivacion_id', 'edad_rango', 'especialidad', 'urgencia', 'confianza', 'metodo', 'alarmas', 'motivos_revision', 'intervenciones_guardrails', 'datos_ocultados'];
  const auditoriaCSV = (res) => csv(COLS_AUDITORIA, res.map((r) => ({
    derivacion_id: r.id, edad_rango: r.edad, especialidad: r.especialidad, urgencia: r.urgencia, confianza: r.confianza.toFixed(2), metodo: r.metodo,
    alarmas: r.alarmas.join(' | '), motivos_revision: r.motivos.join(' | '), intervenciones_guardrails: r.intervenciones.join(' | '),
    datos_ocultados: Object.values(r.conteos).reduce((a, b) => a + b, 0),
  })));

  /** Tabla larga métrica/modelo, apta para planilla. */
  function metricasCSV(modelos) {
    const filas = [];
    const pon = (metrica, f) => filas.push({ metrica, ...Object.fromEntries(Object.entries(modelos).map(([k, e]) => [k, f(e)])) });
    pon('especialidad_accuracy', (e) => e.especialidad.accuracy); pon('especialidad_macro_precision', (e) => e.especialidad.macro.precision);
    pon('especialidad_macro_recall', (e) => e.especialidad.macro.recall); pon('especialidad_macro_f1', (e) => e.especialidad.macro.f1);
    pon('urgencia_accuracy_estricta', (e) => e.urgencia.accuracy); pon('urgencia_accuracy_sin_abstencion', (e) => e.urgencia.accuracyCubiertos);
    pon('urgencia_macro_precision', (e) => e.urgencia.macro.precision); pon('urgencia_macro_recall', (e) => e.urgencia.macro.recall); pon('urgencia_macro_f1', (e) => e.urgencia.macro.f1);
    for (const c of ['Urgente', 'Preferente', 'Regular']) for (const k of ['precision', 'recall', 'f1']) pon(`urgencia_${c.toLowerCase()}_${k}`, (e) => e.urgencia.clases[c][k]);
    pon('errores_criticos_urgente_a_regular', (e) => e.seguridad.erroresCriticos); pon('tasa_errores_criticos', (e) => e.seguridad.tasaErroresCriticos);
    pon('urgentes_como_preferente', (e) => e.seguridad.subpriorizadas); pon('urgentes_en_revision_humana', (e) => e.seguridad.enRevision);
    pon('tasa_seguridad', (e) => e.seguridad.tasaSeguridad); pon('tasa_revision_humana', (e) => e.revision.tasa); pon('cobertura_automatica', (e) => e.revision.cobertura);
    return csv(['metrica', ...Object.keys(modelos)], filas);
  }
  const erroresCSV = (errs) => csv(['derivacion_id', 'texto_anonimizado', 'referencia', 'baseline', 'hibrido', 'falla', 'tipo', 'causa', 'impacto', 'mejora'],
    errs.map((e) => ({ ...e, derivacion_id: e.id, texto_anonimizado: e.texto })));
  const decisionesCSV = (ds) => csv(['derivacion_id', 'fecha', 'propuesta_especialidad', 'propuesta_urgencia', 'decision', 'final_especialidad', 'final_urgencia', 'observacion_anonimizada'], ds);

  function descargar(nombre, contenido, tipo) {
    // BOM solo en reportes para planilla; salida.csv va sin BOM para la evaluación automática.
    const bom = /\.csv$/.test(nombre) && nombre !== 'salida.csv' ? '﻿' : '';
    const url = URL.createObjectURL(new Blob([bom + contenido], { type: (tipo || 'text/csv') + ';charset=utf-8' }));
    const a = document.createElement('a');
    a.href = url; a.download = nombre; document.body.appendChild(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 2000);
  }

  UCD.exportar = { csv, salidaCSV, auditoriaCSV, metricasCSV, erroresCSV, decisionesCSV, descargar, COLS_SALIDA };
  if (typeof module !== 'undefined' && module.exports) module.exports = UCD.exportar;
})(typeof globalThis !== 'undefined' ? globalThis : this);
