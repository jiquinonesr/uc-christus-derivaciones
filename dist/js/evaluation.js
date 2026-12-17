/*
 * Métricas. El mismo código calcula los números en el navegador y en Node.
 */
(function (root) {
  'use strict';
  const UCD = (root.UCD = root.UCD || {});
  const REVISION = 'Revisión humana';
  const NIVELES = ['Urgente', 'Preferente', 'Regular'];
  const r3 = (x) => (x == null ? null : Math.round(x * 1000) / 1000);
  const div = (a, b) => (b ? a / b : null);

  function porClase(pares, clases) {
    const out = {};
    for (const c of clases) {
      const tp = pares.filter((p) => p.real === c && p.pred === c).length;
      const fp = pares.filter((p) => p.real !== c && p.pred === c).length;
      const fn = pares.filter((p) => p.real === c && p.pred !== c).length;
      const precision = div(tp, tp + fp), recall = div(tp, tp + fn);
      const f1 = tp ? (2 * tp) / (2 * tp + fp + fn) : 0;
      out[c] = { precision: r3(precision), recall: r3(recall), f1: r3(f1), soporte: tp + fn, tp, fp, fn };
    }
    // Macro: promedio simple de las clases con soporte; precisión indefinida cuenta como 0.
    const cs = clases.filter((c) => out[c].soporte > 0);
    const prom = (k) => r3(cs.reduce((s, c) => s + (out[c][k] || 0), 0) / (cs.length || 1));
    return { clases: out, macro: { precision: prom('precision'), recall: prom('recall'), f1: prom('f1') } };
  }

  function matriz(pares, filas, cols) {
    return filas.map((f) => cols.map((c) => pares.filter((p) => p.real === f && p.pred === c).length));
  }

  /**
   * @param filas [{id, esp, urg, espReal, urgReal, ms}]
   * La revisión humana es un resultado SEGURO pero no exacto: cuenta como error en la
   * accuracy estricta y en los macro, y se informa aparte.
   */
  function evaluar(filas) {
    const n = filas.length;
    const pe = filas.map((f) => ({ real: f.espReal, pred: f.esp }));
    const pu = filas.map((f) => ({ real: f.urgReal, pred: f.urg }));
    const urg = filas.filter((f) => f.urgReal === 'Urgente');
    const cubiertos = filas.filter((f) => f.urg !== REVISION);
    const ESP = UCD.safety.ESPECIALIDADES;
    const criticos = urg.filter((f) => f.urg === 'Regular');
    const ms = filas.map((f) => f.ms).filter(Number.isFinite).sort((a, b) => a - b);
    return {
      n,
      especialidad: { accuracy: r3(div(pe.filter((p) => p.real === p.pred).length, n)), aciertos: pe.filter((p) => p.real === p.pred).length, ...porClase(pe, ESP), matriz: matriz(pe, ESP, ESP), etiquetas: ESP },
      urgencia: {
        accuracy: r3(div(pu.filter((p) => p.real === p.pred).length, n)), aciertos: pu.filter((p) => p.real === p.pred).length,
        accuracyCubiertos: r3(div(cubiertos.filter((f) => f.urg === f.urgReal).length, cubiertos.length)),
        ...porClase(pu, NIVELES), matriz: matriz(pu, NIVELES, [...NIVELES, REVISION]), filas: NIVELES, columnas: [...NIVELES, REVISION],
      },
      seguridad: {
        urgentes: urg.length,
        erroresCriticos: criticos.length, tasaErroresCriticos: r3(div(criticos.length, urg.length)), idsCriticos: criticos.map((f) => f.id),
        subpriorizadas: urg.filter((f) => f.urg === 'Preferente').length,
        enRevision: urg.filter((f) => f.urg === REVISION).length,
        recallUrgente: r3(div(urg.filter((f) => f.urg === 'Urgente').length, urg.length)),
        tasaSeguridad: r3(div(urg.filter((f) => f.urg === 'Urgente' || f.urg === REVISION).length, urg.length)),
        sobrepriorizadas: filas.filter((f) => f.urgReal !== 'Urgente' && f.urg === 'Urgente').length,
      },
      revision: { n: n - cubiertos.length, tasa: r3(div(n - cubiertos.length, n)), cobertura: r3(div(cubiertos.length, n)) },
      tiempo: { medianaMs: ms.length ? r3(ms[Math.floor(ms.length / 2)]) : null, p95Ms: ms.length ? r3(ms[Math.min(ms.length - 1, Math.floor(ms.length * 0.95))]) : null },
    };
  }

  /** Corre un modelo sobre casos [{id,texto,especialidad,urgencia}]. modelo: baseline | hibrido | respaldo */
  function correr(casos, modelo) {
    return casos.map((c) => {
      if (modelo === 'baseline') {
        const a = UCD.anonymizer.anonimizar(c.texto);
        const t = typeof performance !== 'undefined' ? performance.now() : Date.now();
        const b = UCD.baseline.clasificar(a.texto);
        const ms = (typeof performance !== 'undefined' ? performance.now() : Date.now()) - t;
        return { id: c.id, esp: b.especialidad, urg: b.urgencia, conf: b.confianza, exp: b.explicacion, espReal: c.especialidad, urgReal: c.urgencia, ms };
      }
      const r = UCD.pipeline.procesar({ id: c.id, texto: c.texto }, { simularFalla: modelo === 'respaldo' });
      return { id: c.id, esp: r.especialidad, urg: r.urgencia, conf: r.confianza, exp: r.explicacion, espReal: c.especialidad, urgReal: c.urgencia, ms: r.ms };
    });
  }

  /** Clasifica cada desacuerdo por su causa. Se calcula a partir de las predicciones reales. */
  function analizarErrores(casos, filasBase, filasHib) {
    const out = [];
    casos.forEach((c, i) => {
      const b = filasBase[i], h = filasHib[i];
      const bMal = b.esp !== c.especialidad || b.urg !== c.urgencia, hMal = h.esp !== c.especialidad || h.urg !== c.urgencia;
      if (!bMal && !hMal) return;
      const norm = UCD.preprocessing.normalizar(c.texto);
      const clave = UCD.preprocessing.normalizar((b.exp.match(/Palabra clave «([^»]+)»/) || [])[1] || '');
      const negada = clave && new RegExp('\\b(?:sin|ni|niega)\\b[^.;]{0,45}\\b' + clave).test(norm);
      let tipo, causa, impacto, mejora;
      if (c.urgencia === 'Urgente' && b.urg !== 'Urgente') {
        tipo = 'Señal de alarma'; causa = 'La urgencia está descrita sin la palabra típica del diccionario.';
        impacto = b.urg === 'Regular' ? 'Crítico: una Urgente queda como Regular.' : 'Alto: una Urgente queda subpriorizada.';
        mejora = 'Detectar el concepto clínico y sus variantes, no una palabra exacta.';
      } else if (negada) {
        tipo = 'Negación'; causa = 'El síntoma «' + clave + '» aparece negado y el baseline lo cuenta como presente.';
        impacto = 'Sobrepriorización: ocupa un cupo que otra persona necesita.'; mejora = 'Interpretar el alcance de «sin», «ni» y «niega».';
      } else if (b.urg === 'Preferente' && c.urgencia === 'Regular') {
        tipo = 'Contexto'; causa = 'La duración («' + clave + '») se confunde con gravedad.';
        impacto = 'Sobrepriorización de un control estable.'; mejora = 'Exigir persistencia, progresión o limitación, no solo una duración.';
      } else if (b.urg === 'Regular' && c.urgencia === 'Preferente') {
        tipo = 'Urgencia'; causa = 'El síntoma relevante no está en el diccionario y el baseline responde Regular por defecto.';
        impacto = 'Subpriorización: espera más de lo que corresponde.'; mejora = 'No asumir Regular por ausencia de palabras; exigir evidencia de estabilidad.';
      } else {
        tipo = 'Especialidad'; causa = /derivar a /.test(norm) ? 'Se ignora la derivación explícita a un área no listada.' : 'El texto no nombra el área ni un síntoma que la identifique.';
        impacto = 'La derivación llega a una agenda equivocada.'; mejora = /derivar a /.test(norm) ? 'Dar prioridad a «derivar a …».' : 'Acordar con la red a qué especialidad va cada trámite (por ejemplo, la aptitud deportiva).';
      }
      out.push({
        id: c.id, texto: c.texto, referencia: c.especialidad + ' / ' + c.urgencia, baseline: b.esp + ' / ' + b.urg, hibrido: h.esp + ' / ' + h.urg,
        falla: hMal && bMal ? 'Ambos' : hMal ? 'Híbrido' : 'Baseline', tipo, causa, impacto, mejora,
      });
    });
    const peso = (x) => (x.falla === 'Baseline' ? 2 : 0) + (x.impacto.startsWith('Crítico') ? -1 : 0);
    return out.sort((a, b) => peso(a) - peso(b) || a.id.localeCompare(b.id));
  }

  UCD.evaluation = { analizarErrores, evaluar, correr, NIVELES, REVISION };
  if (typeof module !== 'undefined' && module.exports) module.exports = UCD.evaluation;
})(typeof globalThis !== 'undefined' ? globalThis : this);
