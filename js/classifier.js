/*
 * Modelo 2: clasificador híbrido (conceptos + negación/contexto + reglas de la guía + incertidumbre).
 * Recibe SOLO texto anonimizado. No usa ID, edad ni etiquetas.
 */
(function (root) {
  'use strict';
  const UCD = (root.UCD = root.UCD || {});
  const { ESPECIALIDADES, REVISION, conceptos, rasgos, derivaciones } = UCD.lexicon;

  const PESO_ESTADO = { afirmado: 1, incierto: 0.8, historico: 0.5, hipotetico: 0.3, negado: 0.5 };
  const contar = (s) => s.trim().split(/\s+/).filter(Boolean).length;

  // --- 1. Detección de conceptos con su estado --------------------------------
  function detectar(doc) {
    const hallazgos = [];
    for (const or of doc.clinicas) {
      const estados = UCD.negation.etiquetar(or);
      const buscar = (def, clase) => {
        for (const re of def.re) {
          re.lastIndex = 0;
          let m;
          while ((m = re.exec(or.canon))) {
            const a = m.index, b = m.index + m[0].length;
            const toks = or.tokens.filter((t) => t.cFin > a && t.cIni < b);
            if (!toks.length) { re.lastIndex = b; continue; }
            hallazgos.push({
              id: def.id, def, clase, estado: UCD.negation.estadoDe(or, estados, a, b),
              ini: toks[0].ini, fin: toks[toks.length - 1].fin, or,
            });
            if (m[0].length === 0) re.lastIndex++;
          }
        }
      };
      conceptos.forEach((c) => buscar(c, 'concepto'));
      rasgos.forEach((r) => buscar(r, 'rasgo'));
    }
    return hallazgos;
  }

  function resumir(hallazgos) {
    const mapa = new Map();
    for (const h of hallazgos) {
      if (!mapa.has(h.id)) mapa.set(h.id, { id: h.id, def: h.def, clase: h.clase, estados: new Set(), items: [] });
      const r = mapa.get(h.id); r.estados.add(h.estado); r.items.push(h);
    }
    const tiene = (id, estado = 'afirmado') => mapa.has(id) && mapa.get(id).estados.has(estado);
    return { mapa, tiene };
  }

  // --- 2. Especialidad ----------------------------------------------------------
  function puntuarEspecialidad(doc, mapa) {
    const puntos = Object.fromEntries(ESPECIALIDADES.map((e) => [e, 0]));
    for (const r of mapa.values()) {
      if (!r.def.esp) continue;
      const peso = Math.max(...[...r.estados].map((e) => PESO_ESTADO[e]));
      for (const [e, w] of Object.entries(r.def.esp)) puntos[e] += w * peso;
    }
    let explicita = null;
    for (const or of doc.clinicas) {
      for (const d of derivaciones) {
        d.re.lastIndex = 0;
        if (d.re.test(or.canon)) { puntos[d.esp] += 5; explicita = explicita || d.esp; }
      }
    }
    const orden = ESPECIALIDADES.slice().sort((a, b) => puntos[b] - puntos[a]);
    const top = puntos[orden[0]], seg = puntos[orden[1]];
    if (top <= 0) return { especialidad: 'Otra', sinEvidencia: true, margen: 0, puntos, explicita };
    return { especialidad: orden[0], sinEvidencia: false, margen: (top - seg) / top, empate: top === seg, puntos, explicita };
  }

  // --- 3. Alarmas según la guía ---------------------------------------------------
  // claras  -> Urgente;  parciales -> Revisión humana (falta una parte del criterio).
  function evaluarAlarmas(tiene) {
    const claras = [], parciales = [];
    const A = (id) => tiene(id), I = (id) => tiene(id, 'incierto');
    const alguno = (ids) => ids.filter(A);

    const acomp = alguno(['sudoracion', 'nauseas', 'disnea', 'irradia_brazo', 'en_reposo', 'desmayo', 'palpitaciones']);
    if (A('dolor_toracico')) {
      if (A('opresivo')) claras.push({ regla: 'Dolor de pecho opresivo con síntomas', ids: ['dolor_toracico', 'opresivo', ...acomp] });
      else if (acomp.length >= 2 || A('irradia_brazo')) claras.push({ regla: 'Dolor de pecho con síntomas asociados', ids: ['dolor_toracico', ...acomp] });
      else parciales.push({ regla: 'dolor de pecho sin características suficientes', ids: ['dolor_toracico', ...acomp] });
    }
    if (A('desmayo')) {
      if (A('palpitaciones')) claras.push({ regla: 'Desmayo con palpitaciones', ids: ['desmayo', 'palpitaciones'] });
      else if (!claras.length) parciales.push({ regla: 'desmayo sin causa descrita', ids: ['desmayo'] });
    }
    if (A('sangrado_digestivo')) claras.push({ regla: 'Sangrado digestivo', ids: ['sangrado_digestivo', 'hemoglobina_baja'] });
    if (A('perdida_fuerza') && A('esfinteres')) claras.push({ regla: 'Pérdida de fuerza con compromiso de esfínteres', ids: ['perdida_fuerza', 'esfinteres'] });
    else if (A('perdida_fuerza')) parciales.push({ regla: 'pérdida de fuerza sin dato de esfínteres', ids: ['perdida_fuerza'] });
    else if (A('esfinteres')) parciales.push({ regla: 'posible compromiso de esfínteres', ids: ['esfinteres'] });
    if (A('expuesta')) claras.push({ regla: 'Fractura expuesta', ids: ['expuesta', 'fractura'] });
    else if (A('fractura')) parciales.push({ regla: 'fractura sin indicar si es expuesta', ids: ['fractura'] });
    if (A('ideas_suicidas')) {
      if (A('plan_suicida')) claras.push({ regla: 'Ideas de suicidio con plan', ids: ['ideas_suicidas', 'plan_suicida'] });
      else parciales.push({ regla: 'ideas de hacerse daño sin información clara sobre un plan', ids: ['ideas_suicidas'] });
    }
    if (A('erupcion') || A('ampollas')) {
      const n = alguno(['fiebre', 'ampollas', 'mucosas', 'extensa']);
      if (A('fiebre') && A('ampollas') && (A('mucosas') || A('extensa'))) claras.push({ regla: 'Erupción con fiebre y ampollas en mucosas', ids: ['erupcion', 'fiebre', 'ampollas', 'mucosas', 'extensa'] });
      else if (A('fiebre') || (A('ampollas') && n.length >= 2)) parciales.push({ regla: 'erupción con signos parciales de gravedad', ids: ['erupcion', ...n] });
    }
    if (A('riesgo_vital')) parciales.push({ regla: 'posible riesgo vital no detallado en la guía', ids: ['riesgo_vital'] });
    if (A('disnea') && !A('dolor_toracico')) parciales.push({ regla: 'falta de aire activa', ids: ['disnea'] });
    if (A('hemoglobina_baja') && !A('sangrado_digestivo')) parciales.push({ regla: 'hemoglobina baja sin causa descrita', ids: ['hemoglobina_baja'] });
    if (A('sangrado') && !claras.length && !A('lunar')) parciales.push({ regla: 'sangrado activo sin origen claro', ids: ['sangrado'] });

    // Señal mayor mencionada con duda ("no se descarta", "posible").
    const MAYORES = ['dolor_toracico', 'desmayo', 'sangrado_digestivo', 'perdida_fuerza', 'esfinteres', 'expuesta', 'ideas_suicidas', 'riesgo_vital'];
    for (const id of MAYORES) if (I(id) && !A(id)) parciales.push({ regla: 'señal de alarma mencionada con duda', ids: [id] });
    // La misma señal mayor afirmada y negada en el texto.
    const contradicciones = MAYORES.filter((id) => A(id) && tiene(id, 'negado'));
    return { claras, parciales, contradicciones };
  }

  // --- 4. Citas textuales -----------------------------------------------------------
  const SUELTAS = /^(?:de|del|la|el|los|las|un|una|y|o|ni|con|en|a|al|por|para|que|se|su|sus|tras|desde|hace|mas|muy|ambas|ambos|dos|tres|cuatro|cinco|seis|siete|ocho|nueve|diez|este|esta)$/;

  // Cita la idea completa (entre comas o punto y coma) que contiene el hallazgo.
  function citar(doc, item, max = 8) {
    const toks = item.or.tokens;
    let i = toks.findIndex((t) => t.ini === item.ini);
    let j = toks.findIndex((t) => t.fin === item.fin);
    if (i < 0 || j < 0) return null;
    // Incluye el negador para no citar el síntoma fuera de contexto.
    if (item.estado === 'negado') {
      for (let k = i - 1; k >= Math.max(0, i - 6); k--) if (/^(sin|niega|no|ni|descarta|ausencia)$/.test(toks[k].w)) { i = k; if (toks[k].w !== 'ni') break; }
    }
    const corte = (k) => /[,;:]/.test(doc.texto.slice(toks[k - 1].fin, toks[k].ini));
    const ocultado = (k) => toks[k].w[0] === '[';
    let a = i, b = j;
    while (a > 0 && !corte(a) && !ocultado(a - 1) && j - a + 1 < max) a--;
    if (a > 0 && !corte(a)) {
      // No cabe desde el inicio de la idea: parte en el hallazgo, salvo que esté al final.
      let finIdea = j; while (finIdea < toks.length - 1 && !corte(finIdea + 1)) finIdea++;
      if (finIdea - i >= 3) a = i; else while (a < i && SUELTAS.test(toks[a].w)) a++;
    }
    while (b < toks.length - 1 && !corte(b + 1) && !ocultado(b + 1) && b - a + 1 < max) b++;
    const terminaIdea = b === toks.length - 1 || corte(b + 1);
    if (!terminaIdea) while (b > j && (SUELTAS.test(toks[b].w) || /^\d+$/.test(toks[b].w))) b--;
    i = a; j = Math.min(b, a + max - 1);
    return { ini: toks[i].ini, fin: toks[j].fin, texto: doc.texto.slice(toks[i].ini, toks[j].fin).replace(/\s+/g, ' ').trim() };
  }

  function citasDe(doc, mapa, ids, estado, n = 2) {
    const usados = [], out = [];
    for (const id of ids) {
      const r = mapa.get(id); if (!r) continue;
      // La coincidencia más larga es la más informativa.
      const it = r.items.filter((x) => !estado || x.estado === estado).sort((a, b) => (b.fin - b.ini) - (a.fin - a.ini))[0];
      if (!it || usados.some((u) => it.ini < u.fin && it.fin > u.ini)) continue;
      const q = citar(doc, it); if (!q) continue;
      if (usados.some((u) => q.ini < u.fin && q.fin > u.ini)) continue;
      usados.push(q); out.push(q.texto);
      if (out.length >= n) break;
    }
    return out;
  }

  const unir = (q) => q.filter((x, i) => q.indexOf(x) === i).map((x) => `«${x}»`).join(' y ');
  function limitar(frase, citas, max = 30) {
    let q = citas.slice();
    while (contar(frase(unir(q))) > max && q.length > 1) q.pop();
    while (contar(frase(unir(q))) > max && q[0] && contar(q[0]) > 3) q[0] = q[0].split(' ').slice(0, -1).join(' ');
    return frase(unir(q)).split(/\s+/).slice(0, max).join(' ');
  }

  // --- 5. Clasificación ----------------------------------------------------------------
  function clasificar(textoAnonimizado) {
    const doc = UCD.preprocessing.procesar(textoAnonimizado);
    if (doc.palabrasClinicas < 3) {
      return {
        especialidad: 'Otra', urgencia: REVISION, confianza: 0.1, insuficiente: true,
        explicacion: 'No existe información clínica suficiente en el texto para proponer una prioridad. Se deriva a revisión humana.',
        alarmas: [], motivos: ['Información insuficiente'], negados: [], contradicciones: [], evidencia: [],
      };
    }
    const hallazgos = detectar(doc);
    const { mapa, tiene } = resumir(hallazgos);
    const esp = puntuarEspecialidad(doc, mapa);
    const al = evaluarAlarmas(tiene);

    const sintomas = [...mapa.values()].filter((r) => r.clase === 'concepto' && r.estados.has('afirmado'));
    const prefConcepto = sintomas.filter((r) => r.def.pref).map((r) => r.id);
    const rasgosDe = (tipo) => [...mapa.values()].filter((r) => r.clase === 'rasgo' && r.def.tipo === tipo && r.estados.has('afirmado')).map((r) => r.id);
    const prefRasgo = rasgosDe('pref'), reg = rasgosDe('reg'), intenso = rasgosDe('intenso');
    const pref = [...prefConcepto, ...(sintomas.length ? prefRasgo : [])];
    const negados = [...mapa.values()].filter((r) => r.clase === 'concepto' && r.estados.has('negado') && !r.estados.has('afirmado')).map((r) => r.id);

    const E = esp.especialidad;
    const nombreDe = (id) => mapa.get(id).def.nombre;
    let urgencia, confU, explicacion, ids;
    const motivos = [];

    if (al.claras.length) {
      ids = al.claras.flatMap((a) => a.ids);
      const q = citasDe(doc, mapa, ids, 'afirmado');
      if (al.contradicciones.length) {
        urgencia = REVISION; confU = 0.4;
        motivos.push('Contradicción: una señal de alarma aparece afirmada y negada');
        explicacion = limitar((c) => `${c}: la señal de alarma aparece afirmada y negada en el texto. Requiere revisión humana inmediata.`, q);
      } else {
        urgencia = 'Urgente'; confU = 0.92;
        explicacion = limitar((c) => `${c}: señal de alarma según la guía. Se propone ${E} con prioridad Urgente.`, q);
      }
    } else if (al.parciales.length) {
      const p = al.parciales[0];
      ids = p.ids; urgencia = REVISION; confU = 0.4;
      motivos.push(...al.parciales.map((x) => x.regla[0].toUpperCase() + x.regla.slice(1)));
      const q = citasDe(doc, mapa, ids, 'afirmado'); const q2 = q.length ? q : citasDe(doc, mapa, ids, 'incierto');
      explicacion = limitar((c) => `${c}: ${p.regla}. Una persona debe definir la prioridad.`, q2);
    } else if (pref.length) {
      ids = pref; urgencia = 'Preferente';
      confU = Math.min(0.9, 0.76 + 0.05 * (pref.length - 1)) - (reg.length ? 0.08 : 0);
      const q = citasDe(doc, mapa, [...prefConcepto, ...sintomas.map((s) => s.id).filter((i) => !prefConcepto.includes(i)).slice(0, 1), ...prefRasgo], 'afirmado');
      const razon = nombreDe(prefRasgo[0] || prefConcepto[0]);
      explicacion = limitar((c) => `${c}: ${razon}, sin señal de alarma activa. Se propone ${E}, Preferente.`, q);
    } else if (intenso.length && sintomas.length) {
      ids = [sintomas[0].id, ...intenso]; urgencia = REVISION; confU = 0.4;
      motivos.push('Síntoma intenso o súbito que la guía no describe');
      explicacion = limitar((c) => `${c}: síntoma intenso no descrito en la guía. Una persona debe definir la prioridad.`, citasDe(doc, mapa, ids, 'afirmado'));
    } else if (reg.length) {
      ids = reg; urgencia = 'Regular'; confU = Math.min(0.9, 0.8 + 0.04 * (reg.length - 1));
      explicacion = limitar((c) => `${c}: ${nombreDe(reg[0])}, sin señal de alarma activa. Se propone ${E}, Regular.`, citasDe(doc, mapa, reg, 'afirmado'));
    } else if (negados.length && sintomas.length) {
      // Negar alarmas no prueba estabilidad: Regular exige evidencia positiva.
      urgencia = REVISION; confU = 0.4;
      motivos.push('Alarmas negadas, pero sin evidencia de una condición estable');
      const q = [...citasDe(doc, mapa, [sintomas[0].id], 'afirmado', 1), ...citasDe(doc, mapa, negados, 'negado', 1)];
      explicacion = limitar((c) => `${c}: alarmas negadas, pero sin datos de estabilidad. Una persona debe definir la prioridad.`, q);
    } else {
      ids = sintomas.map((s) => s.id); urgencia = REVISION; confU = 0.3;
      motivos.push('Sin evidencia suficiente para definir la prioridad');
      const q = citasDe(doc, mapa, ids, 'afirmado', 1);
      const primera = doc.clinicas[0];
      const q2 = q.length ? q : [primera.tokens.slice(0, 7).map((t) => doc.texto.slice(t.ini, t.fin)).join(' ')];
      explicacion = limitar((c) => `${c}: el texto no permite definir la prioridad con seguridad. Requiere revisión humana.`, q2);
    }

    // Confianza heurística (NO es una probabilidad clínica calibrada).
    const confE = esp.sinEvidencia ? 0.15 : 0.68 + 0.28 * esp.margen;
    let confianza = 0.6 * confU + 0.4 * confE;
    confianza -= Math.min(0.09, 0.03 * doc.correcciones);
    if (esp.sinEvidencia) { confianza = Math.min(confianza, 0.45); motivos.push('Especialidad sin evidencia directa en el texto'); }
    if (esp.empate) { confianza = Math.min(confianza, 0.5); motivos.push('Dos especialidades con igual evidencia'); }
    if (urgencia === REVISION) confianza = Math.min(confianza, 0.45);
    confianza = Math.round(Math.max(0.05, Math.min(0.95, confianza)) * 100) / 100;

    return {
      especialidad: E, urgencia, confianza, explicacion,
      alarmas: al.claras.map((a) => a.regla),
      alarmasParciales: al.parciales.map((a) => a.regla),
      contradicciones: al.contradicciones.map(nombreDe),
      motivos, negados: negados.map(nombreDe),
      evidencia: hallazgos.filter((h) => h.estado !== 'hipotetico').map((h) => ({ concepto: h.def.nombre, estado: h.estado, ini: h.ini, fin: h.fin })),
      puntos: esp.puntos, correcciones: doc.correcciones, insuficiente: false,
    };
  }

  UCD.classifier = { clasificar, contarPalabras: contar, limitar };
  if (typeof module !== 'undefined' && module.exports) module.exports = UCD.classifier;
})(typeof globalThis !== 'undefined' ? globalThis : this);
