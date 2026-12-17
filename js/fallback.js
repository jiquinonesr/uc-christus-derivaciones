/*
 * Orquestador con mecanismo de respaldo. Único punto de entrada:
 *   anonimizar -> clasificador híbrido -> (si falla: baseline) -> guardrails -> resultado
 */
(function (root) {
  'use strict';
  const UCD = (root.UCD = root.UCD || {});
  const METODO = { hibrido: 'Híbrido', respaldo: 'Respaldo (baseline + guardrails)', guardrails: 'Solo guardrails' };
  const eventos = [];
  let alRegistrar = null;

  // El evento guarda tipo, ID y clase de error. Nunca el texto ni el mensaje del error.
  function registrar(tipo, id, detalle) {
    const e = { fecha: new Date().toISOString(), tipo, derivacion_id: id || null, detalle };
    eventos.push(e);
    if (eventos.length > 500) eventos.shift();
    if (alRegistrar) { try { alRegistrar(e); } catch (_) { /* el registro nunca detiene el flujo */ } }
  }

  function ahora() { return typeof performance !== 'undefined' ? performance.now() : Date.now(); }

  /**
   * @param {{id?:string, texto:string, edad?:string}} entrada
   * @param {{simularFalla?:boolean, yaAnonimizado?:boolean, conteos?:object}} [op]
   */
  function procesar(entrada, op) {
    const o = op || {};
    const t0 = ahora();
    let anon;
    try { anon = UCD.anonymizer.anonimizar(entrada.texto); } catch (e) {
      // Sin anonimización no se procesa ni se muestra nada.
      registrar('error_anonimizacion', entrada.id, e.name);
      return {
        id: entrada.id || null, edad: entrada.edad || '', texto: '', conteos: {}, anonimizado: false, metodo: METODO.guardrails, respaldo: true,
        especialidad: 'Otra', urgencia: 'Revisión humana', confianza: 0, explicacion: 'No fue posible anonimizar el texto, por lo que no se procesó. Se deriva a revisión humana.',
        alarmas: [], motivos: ['Falla de anonimización'], negados: [], intervenciones: [], ms: ahora() - t0,
      };
    }
    const conteos = o.conteos || anon.conteos;
    let base, modo = 'hibrido', metodo = METODO.hibrido;
    try {
      if (o.simularFalla) { const e = new Error('Falla simulada'); e.name = 'FallaSimulada'; throw e; }
      base = UCD.classifier.clasificar(anon.texto);
      if (!base || typeof base !== 'object') { const e = new Error('Sin resultado'); e.name = 'SinResultado'; throw e; }
    } catch (e) {
      registrar('respaldo_activado', entrada.id, e.name);
      modo = 'respaldo'; metodo = METODO.respaldo;
      try { base = UCD.baseline.clasificar(anon.texto); } catch (e2) {
        registrar('baseline_fallido', entrada.id, e2.name);
        metodo = METODO.guardrails;
        base = { especialidad: 'Otra', urgencia: 'Revisión humana', confianza: 0.1, explicacion: 'Los clasificadores no están disponibles. Se deriva a revisión humana.', motivos: ['Clasificadores no disponibles'] };
      }
    }
    const urgenciaModelo = base.urgencia;
    const r = UCD.safety.aplicar(base, anon.texto, modo);
    // Si los guardrails cambiaron la urgencia, la explicación debe seguir siendo coherente.
    if (r.urgencia !== urgenciaModelo) r.explicacion = explicacionGuardrail(r, anon.texto);
    if (UCD.anonymizer.contieneIdentificadores(r.explicacion)) r.explicacion = 'Explicación retenida por posible dato personal. Requiere revisión humana.';

    return {
      id: entrada.id || null, edad: entrada.edad || '', texto: anon.texto,
      conteos, anonimizado: Object.values(conteos).some((n) => n > 0),
      especialidad: r.especialidad, urgencia: r.urgencia, confianza: Math.round(r.confianza * 100) / 100,
      explicacion: r.explicacion, alarmas: r.alarmas || [], alarmasGuardrail: r.senalesGuardrail.claras,
      alarmasParciales: r.alarmasParciales || r.senalesGuardrail.ambiguas, contradicciones: r.contradicciones || [],
      motivos: r.motivos, negados: r.negados || [], evidencia: r.evidencia || [], intervenciones: r.intervenciones,
      urgenciaModelo, metodo, respaldo: modo === 'respaldo', ms: ahora() - t0,
    };
  }

  function explicacionGuardrail(r, texto) {
    const limpio = texto.replace(/\s+/g, ' ').trim();
    if (!/[a-záéíóúñ]{2,}/i.test(limpio.replace(/\[[A-Z_]+\]/g, ''))) return 'No existe información suficiente en el texto para proponer una prioridad. Se deriva a revisión humana.';
    const cita = r.senalesGuardrail.citas[0] || (r.explicacion.match(/«([^»]+)»/) || [])[1] || limpio.split(' ').slice(0, 6).join(' ');
    const corta = cita.split(/\s+/).slice(0, 8).join(' ').replace(/[.,;:]+$/, '');
    const ultimo = (r.motivos[r.motivos.length - 1] || 'resultado incierto').replace(/:.*$/, '').toLowerCase();
    const motivo = ultimo.split(' ').slice(0, 11).join(' ');
    return r.urgencia === 'Urgente'
      ? `«${corta}»: señal de alarma detectada por los guardrails. Se propone ${r.especialidad}, Urgente.`
      : `«${corta}»: ${motivo}. Requiere revisión humana.`;
  }

  UCD.pipeline = { procesar, eventos, METODO, alRegistrar: (f) => { alRegistrar = f; } };
  if (typeof module !== 'undefined' && module.exports) module.exports = UCD.pipeline;
})(typeof globalThis !== 'undefined' ? globalThis : this);
