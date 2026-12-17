/*
 * Negación, incertidumbre y temporalidad (inspirado en NegEx / ConText, en español).
 * Asigna a cada token un estado:
 *   afirmado | negado | incierto | historico | hipotetico
 */
(function (root) {
  'use strict';
  const UCD = (root.UCD = root.UCD || {});

  // "no mejora", "sin respuesta": contienen no/sin, pero NO niegan el síntoma.
  const PSEUDO = [
    /^no (?:se |le |les |me )?(?:responden?|respondio|ha respondido|mejoran?|mejoro|ha mejorado|ceden?|cedio|baja|calma|pasa|para|puede|pudo|logra|consigue|solo|controla|controlad[oa]|sale|tolera|duerme|deja|disminuye|aguanta|quiere|alcanza|esta controlad[oa]|quiere vivir|quiere seguir)\b/,
    /^sin (?:mejoria|mejorar|mejora|respuesta|responder|control|causa|alivio|tratamiento|explicacion|motivo|diagnostico|embargo|poder|lograr|ganas|ceder|fuerza|energia)\b/,
  ];
  // Doble negación o duda explícita -> incierto.
  const DOBLE = [
    /^no (?:se )?(?:niega|descarta|ha descartado|puede descartar|podemos descartar|es posible descartar|excluye)\b/,
    /^(?:niega|sin) (?:no|negar|descartar)\b/,
    /^sin (?:poder )?(?:descartar|excluir)\b/,
  ];
  const NEGADORES = [
    { re: /^niega(?:n)?\b/, lista: true, alcance: 14 },
    { re: /^(?:descarta(?:n|ron)?|se descarto|se descarta)\b/, lista: true, alcance: 8 },
    { re: /^no (?:ha |han )?(?:presenta|presentado|refiere|referido|tiene|tenido|hay|se observan?|se aprecian?|se evidencia|describe|reporta|relata|siente|muestra|existen?|manifiesta|acusa|padece|sufre)\b/, lista: true, alcance: 12 },
    { re: /^(?:ausencia de|libre de|negativo para|exento de)\b/, lista: true, alcance: 8 },
    { re: /^(?:tampoco|nunca|jamas)\b/, lista: false, alcance: 8 },
    { re: /^sin\b/, lista: false, alcance: 8 },
    { re: /^ni\b/, lista: false, alcance: 7 },
    { re: /^no\b/, lista: false, alcance: 3 },
  ];
  const INCIERTOS = /^(?:posible|posibles|probable|probables|sospecha(?:n)?|dudos[oa]|impresiona|aparente|podria|pudiera|quizas?|tal vez|a descartar|descartar|por descartar|se plantea|no esta claro|no queda claro|no recuerda)\b/;
  const HIPOTETICOS = /^(?:si (?:presenta|aparece|tiene|nota|siente|hay|llega)|en caso de|consultar (?:si|ante|por)|acudir (?:si|ante)|signos de alarma|se educa|educacion sobre|vigilar|por temor a|miedo a(?: tener| sufrir)?|le preocupa(?: tener)?)\b/;
  const HISTORICOS = /^(?:antecedentes? (?:familiar(?:es)? )?(?:de|por)|historia (?:previa |familiar )?de|(?:su |la |el )?(?:madre|padre|hermano|hermana|abuelo|abuela|tio|tia|familiar|hijo|hija) (?:con|tuvo|fallecio|presento|sufrio)|(?:tuvo|sufrio|curso con|operad[oa] de|en la infancia))\b/;
  const CORTAN = /^(?:pero|aunque|sin embargo|salvo|excepto|con(?! (?:sangre|esfuerzos?|fiebre)\b)|presenta|presentando|refiere|desde|actualmente|hoy|ahora|consulta|solicita|persiste|persistente|por lo que|que (?:empeora|aumenta|limita|persiste)|y (?:con|ahora|hoy|presenta|refiere|desde|actualmente|persiste)|solo|unicamente|ademas|evoluciona|mejora|camina)\b/;

  const NUM = '(?:\\d+|un|una|dos|tres|cuatro|cinco|seis|siete|ocho|nueve|diez|varios|muchos)';
  const RE_HACE_ANOS = new RegExp(`(?<!desde )\\bhace (?:mas de )?${NUM} anos?\\b|\\ben (?:19|20)\\d\\d\\b`);
  const RE_ACTUAL = /\b(?:hoy|ahora|actual(?:mente)?|esta (?:manana|noche|tarde|semana)|ayer|anoche|desde|reaparec\w+|reinici\w+|nuevamente|de nuevo|otra vez|recient\w+)\b/;
  const RE_RASGO_ACTIVO = /\b(?:desde|hace|intens\w+|sever\w+|opresiv\w+|subit\w+|hoy|ayer|anoche|esta manana)\b/;
  const RE_POST_NEG = /^\s*(?::|=|\()?\s*(?:no\b(?! (?:cede|mejora|responde|baja|calma|pasa))|ausentes?\b|negativ[oa]s?\b|descartad[oa]s?\b|(?:fue|fueron|ha sido|quedo) descartad[oa]s?\b|niega\b)/;

  function etiquetar(oracion) {
    const { tokens, canon } = oracion;
    const estados = new Array(tokens.length).fill('afirmado');
    let alc = null; // { tipo, resta, lista }

    for (let i = 0; i < tokens.length; i++) {
      const resto = canon.slice(tokens[i].cIni);
      const previo = i ? canon.slice(tokens[i - 1].cFin, tokens[i].cIni) : '';

      if (alc) {
        if (/[;:]|\.\s/.test(previo)) alc = null;
        else if (/,/.test(previo)) {
          // "niega A, B y C" continúa; "sin A, B ni C" también (hay un "ni" más adelante).
          const hastaCorte = resto.split(/[;.]/)[0];
          const sigueLista = alc.lista || /^(?:[a-z0-9]+[\s,]+){1,5}ni\b/.test(hastaCorte);
          if (!sigueLista || CORTAN.test(resto)) alc = null;
          else {
            alc.resta = Math.max(alc.resta, 6);
            // "niega fiebre, dolor opresivo desde ayer": el segundo tiene rasgos de sintoma activo.
            if (alc.tipo === 'negado' && RE_RASGO_ACTIVO.test(resto.split(/[,;.]/)[0])) alc.tipo = 'incierto';
          }
        }
      }
      if (alc && CORTAN.test(resto)) alc = null;
      // "sin fiebre y dolor intenso": no se sabe si el segundo está negado.
      if (alc && alc.tipo === 'negado' && !alc.lista && tokens[i].w === 'y') alc = { tipo: 'incierto', resta: 5, lista: false };

      estados[i] = alc && alc.resta > 0 ? alc.tipo : 'afirmado';
      if (alc && --alc.resta <= 0) alc = null;

      if (PSEUDO.some((r) => r.test(resto))) {
        // Los dos tokens de la expresión no abren alcance; el que estaba activo se cierra.
        estados[i] = 'afirmado'; if (tokens[i + 1]) { estados[i + 1] = 'afirmado'; i++; }
        alc = null;
        continue;
      }
      if (DOBLE.some((r) => r.test(resto))) { alc = { tipo: 'incierto', resta: 10, lista: true }; i++; if (tokens[i]) estados[i] = 'incierto'; continue; }
      const neg = NEGADORES.find((n) => n.re.test(resto));
      if (neg) {
        const anidada = alc && alc.tipo === 'negado' && !/^ni\b/.test(resto) && !/,/.test(previo);
        alc = { tipo: anidada ? 'incierto' : 'negado', resta: neg.alcance, lista: neg.lista };
        // Salta los demás tokens del propio negador ("no presenta").
        const extra = (resto.match(neg.re)[0].match(/\s+/g) || []).length;
        for (let k = 0; k < extra && i + 1 < tokens.length; k++) { i++; estados[i] = 'afirmado'; }
        continue;
      }
      for (const [re, tipo, resta, lista] of [[INCIERTOS, 'incierto', 6, false], [HIPOTETICOS, 'hipotetico', 14, true], [HISTORICOS, 'historico', 8, false]]) {
        const m = resto.match(re);
        if (!m) continue;
        alc = { tipo, resta, lista };
        for (let k = (m[0].match(/\s+/g) || []).length; k > 0 && i + 1 < tokens.length; k--) { i++; estados[i] = tipo; }
        break;
      }
    }
    return estados;
  }

  /** Estado de una coincidencia [cIni, cFin) del texto canónico de la oración. */
  function estadoDe(oracion, estados, cIni, cFin) {
    const iTok = oracion.tokens.findIndex((t) => t.cFin > cIni);
    let e = estados[iTok] || 'afirmado';
    if (e !== 'afirmado') return e;
    const c = oracion.canon;
    if (RE_POST_NEG.test(c.slice(cFin, cFin + 30))) return 'negado';
    if (/^\s*\?/.test(c.slice(cFin)) || /¿[^?]*$/.test(c.slice(0, cIni))) return 'incierto';
    // Cláusula = entre comas o punto y coma dentro de la oración.
    const a = Math.max(c.lastIndexOf(';', cIni), c.lastIndexOf(',', cIni)) + 1;
    const fines = [c.indexOf(';', cFin), c.indexOf(',', cFin)].filter((x) => x >= 0);
    const b = fines.length ? Math.min(...fines) : c.length;
    const clausula = c.slice(a, b);
    if (RE_HACE_ANOS.test(clausula) && !RE_ACTUAL.test(clausula)) return 'historico';
    return e;
  }

  UCD.negation = { etiquetar, estadoDe };
  if (typeof module !== 'undefined' && module.exports) module.exports = UCD.negation;
})(typeof globalThis !== 'undefined' ? globalThis : this);
