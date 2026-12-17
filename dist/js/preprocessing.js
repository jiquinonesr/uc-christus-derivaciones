/*
 * Preprocesamiento: normalización, tokens con posición, abreviaturas clínicas,
 * corrección ortográfica acotada al vocabulario y descarte de frases administrativas.
 *
 * El texto "canónico" se usa para buscar; las posiciones permiten citar siempre el
 * fragmento ORIGINAL anonimizado en la explicación.
 */
(function (root) {
  'use strict';
  const UCD = (root.UCD = root.UCD || {});

  /** Minúsculas sin tildes, conservando el largo (1 carácter -> 1 carácter). */
  function normalizar(texto) {
    let out = '';
    for (const c of String(texto || '').normalize('NFC')) {
      if (c.length > 1) { out += c; continue; }
      const b = c.normalize('NFD')[0].toLowerCase();
      out += b.length === 1 ? b : c;
    }
    return out;
  }

  const ABREV = {
    's/': 'sin', 'c/': 'con', hta: 'hipertension', iam: 'infarto', pcte: 'paciente', pte: 'paciente',
    ecg: 'electrocardiograma', hda: 'hemorragia digestiva', tto: 'tratamiento', rx: 'radiografia', dg: 'diagnostico',
  };

  // Palabras frecuentes a UNA letra de un término clínico: nunca se "corrigen".
  const PROTEGIDAS = new Set(('color calor valor olor sabor temor tumor hecho lecho techo derecho pacho fecho pesca pecha perdido pedido ' +
    'caida salida vida media medio medico medica medicos minimo maximo control controles contar cantar tiempo siempre ' +
    'puede puedo pueda poder quiere tiene viene vive toma lugar lunes segura seguro llevar llegar sentir mentir ' +
    'manana semana semanas persona personas familia familiar trabajo trabaja jornada reposo repuso esposo esposa ' +
    'cuando cuanto tanto mucho mucha menos menor mayor mejor peor parte parto porta corta corto sangria brote brotes ' +
    'fuera fuerte fuente frente ciento cierto abierto activa activo actual actuar estado estada estable establo ' +
    'pasado pesado pesada pelada picada piedra pierde puerta pintura planta plantas plata plato palma').split(' '));

  let vocab = null; // se completa desde lexicon.js
  let cache = new Map();
  function definirVocabulario(palabras) {
    vocab = [...new Set(palabras.map(normalizar))].filter((p) => p.length >= 5);
    vocab.set = new Set(vocab);
    cache = new Map();
  }

  // Distancia Damerau-Levenshtein con corte temprano.
  function distancia(a, b, max) {
    if (Math.abs(a.length - b.length) > max) return max + 1;
    let pp = [], p = Array.from({ length: b.length + 1 }, (_, i) => i);
    for (let i = 1; i <= a.length; i++) {
      const c = [i];
      let min = i;
      for (let j = 1; j <= b.length; j++) {
        const k = a[i - 1] === b[j - 1] ? 0 : 1;
        c[j] = Math.min(p[j] + 1, c[j - 1] + 1, p[j - 1] + k);
        if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) c[j] = Math.min(c[j], pp[j - 2] + 1);
        if (c[j] < min) min = c[j];
      }
      if (min > max) return max + 1;
      pp = p; p = c;
    }
    return p[b.length];
  }

  const letras = (w) => [...w].sort().join('');
  function corregir(palabra) {
    if (!vocab || palabra.length < 5 || /\d/.test(palabra) || PROTEGIDAS.has(palabra) || vocab.set.has(palabra)) return palabra;
    if (cache.has(palabra)) return cache.get(palabra);
    const max = palabra.length >= 11 ? 2 : 1;
    let mejor = palabra, dMin = max + 1, empate = false;
    for (const v of vocab) {
      // Un error de tipeo rara vez cambia la primera letra: evita "respuesta" -> "expuesta".
      if (v[0] !== palabra[0]) continue;
      // Una diferencia solo al final es flexión (plural, género), no un error.
      // Excepción: letras traspuestas ("dolro"), que sí son un error.
      if ((v.slice(0, -2) === palabra.slice(0, -2) && letras(v) !== letras(palabra)) || palabra.startsWith(v) || v.startsWith(palabra)) continue;
      const d = distancia(palabra, v, max);
      if (d < dMin) { dMin = d; mejor = v; empate = false; } else if (d === dMin && d <= max) empate = true;
    }
    const r = dMin <= max && !(empate && dMin > 1) ? mejor : palabra;
    cache.set(palabra, r);
    return r;
  }

  const RE_TOKEN = /\[[A-Z_]+\]|(?<![a-z0-9])[sc]\/|[a-z0-9]+(?:[.,/]\d+)*/gi;

  /** Frases administrativas: solo se descartan si la frase COMPLETA calza. */
  const ADMINISTRATIVAS = [
    /^derivacion desde (la )?atencion primaria$/,
    /^derivacion (emitida|generada|realizada) por [a-z ]*$/,
    /^vive con su familia( y trabaja en jornada (completa|parcial))?$/,
    /^toma sus medicamentos habituales( segun indicacion)?( y asiste a sus controles)?$/,
    /^se adjuntan? (los )?examenes( de laboratorio)?( recientes)?(, sin otros hallazgos relevantes para esta consulta)?$/,
    /^no (tiene|refiere|presenta) alergias( conocidas)?( a medicamentos)?$/,
    /^paciente en control en (el|su) centro de salud[a-z ]*$/,
    /^se solicita evaluacion por (el )?especialista[a-z ]*$/,
    /^se entregaron indicaciones generales[a-z ]*$/,
    /^se registran peso y talla[a-z ]*$/,
    /^se converso con la persona y acepta la derivacion$/,
    /^la persona prefiere ser contactada[a-z ]*$/,
    /^cuenta con red de apoyo[a-z ]*$/,
    /^(paciente|contacto( del paciente)?|escribir a|rut|correo|telefono|fono|llamar al?)?[\s:,]*(\[[a-z_]+\][\s:,]*(telefono|fono|rut|correo|y|contacto)?[\s:,]*)+$/,
  ];

  function segmentar(texto) {
    // Punto seguido de espacio o fin; no corta decimales ni 170/100.
    const out = [];
    const re = /[^.!?\n]+(?:[.](?=\d)[^.!?\n]*)*[.!?\n]*/g;
    let m;
    while ((m = re.exec(texto))) if (m[0].trim()) out.push({ ini: m.index, fin: m.index + m[0].length });
    return out;
  }

  function procesar(texto) {
    const norm = normalizar(texto);
    const oraciones = segmentar(texto).map(({ ini, fin }) => {
      const bruto = norm.slice(ini, fin);
      const limpio = bruto.replace(/[.!?\n\s]+$/g, '').trim();
      const admin = ADMINISTRATIVAS.some((r) => r.test(limpio));
      const tokens = [];
      let canon = '', ult = 0, m, correcciones = 0;
      RE_TOKEN.lastIndex = 0;
      while ((m = RE_TOKEN.exec(bruto))) {
        let w = ABREV[m[0]] || m[0];
        if (w === m[0] && !admin && w[0] !== '[') { const c = corregir(w); if (c !== w) { correcciones++; w = c; } }
        canon += bruto.slice(ult, m.index);
        const cIni = canon.length;
        canon += w;
        // "s/dolor": separa la abreviatura de la palabra siguiente.
        if (/^[sc]\/$/.test(m[0]) && bruto[m.index + 2] !== ' ') canon += ' ';
        tokens.push({ w, ini: ini + m.index, fin: ini + m.index + m[0].length, cIni, cFin: cIni + w.length });
        ult = m.index + m[0].length;
      }
      canon += bruto.slice(ult);
      return { ini, fin, admin, tokens, canon, correcciones };
    });
    const clinicas = oraciones.filter((o) => !o.admin);
    return {
      texto, norm, oraciones, clinicas,
      palabrasClinicas: clinicas.reduce((n, o) => n + o.tokens.filter((t) => t.w[0] !== '[').length, 0),
      correcciones: clinicas.reduce((n, o) => n + o.correcciones, 0),
    };
  }

  UCD.preprocessing = { normalizar, procesar, definirVocabulario, corregir, distancia };
  if (typeof module !== 'undefined' && module.exports) module.exports = UCD.preprocessing;
})(typeof globalThis !== 'undefined' ? globalThis : this);
