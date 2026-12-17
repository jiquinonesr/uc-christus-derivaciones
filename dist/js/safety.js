/*
 * Safety Guardrails. Capa INDEPENDIENTE del clasificador: tiene su propio detector de
 * alarmas y no importa ningún otro módulo, para seguir operando si el resto falla.
 * Solo puede hacer la propuesta más segura, nunca menos.
 */
(function (root) {
  'use strict';
  const UCD = (root.UCD = root.UCD || {});
  const REVISION = 'Revisión humana';
  const ESPECIALIDADES = ['Cardiología', 'Traumatología', 'Dermatología', 'Gastroenterología', 'Salud mental', 'Otra'];
  const URGENCIAS = ['Urgente', 'Preferente', 'Regular', REVISION];

  const plano = (t) => String(t || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();

  // [nombre, señal clara, señal ambigua]
  const SENALES = [
    ['Dolor de pecho', /(?:dolor|opresion|presion|puntada|molestia|peso)[^.;]{0,25}(?:pecho|torax|toracic)[^.;]{0,60}(?:opresiv|sudor|nausea|falta de aire|disnea|reposo|brazo|mandibula)|(?:opresion|opresiv\w+)[^.;]{0,25}(?:pecho|torax|toracic)/g, /(?:dolor|opresion|presion|puntada|molestia)[^.;]{0,25}(?:pecho|torax|toracic)/g],
    ['Desmayo', /(?:desmay|sincope|perdi\w+ (?:de |el |la )?(?:conocimiento|conciencia))[^.;]{0,80}(?:palpitacion|taquicardia)|(?:palpitacion|taquicardia)[^.;]{0,80}(?:desmay|sincope)/g, /desmay|sincope|perdi\w+ (?:de |el |la )?(?:conocimiento|conciencia)/g],
    ['Sangrado digestivo', /vomit\w*[^.;]{0,20}sangre|hematemesis|melena|(?:deposicion|heces|fecas)\w*[^.;]{0,20}(?:negr|sangre)|(?:hemorragia|sangrado) (?:digestiv|rectal)/g, null],
    ['Déficit neurológico', /(?:perdi\w+ (?:de |la )?fuerza|sin fuerza|debilidad)[^.;]{0,80}(?:orin|esfinter|vejiga|incontinen)|(?:orin|esfinter|vejiga|incontinen)[^.;]{0,80}(?:perdi\w+ (?:de |la )?fuerza|sin fuerza|debilidad)/g, /perdi\w+ (?:de |la )?fuerza|incontinencia|se orina/g],
    ['Fractura expuesta', /fractur\w*[^.;]{0,20}(?:expuest|abiert)|exposicion osea|hueso (?:expuesto|visible)/g, null],
    ['Riesgo suicida', /(?:quitarse la vida|suicid\w*|matarse)[^.;]{0,60}plan|plan[^.;]{0,40}(?:quitarse la vida|suicid|matarse)/g, /quitarse la vida|suicid|matarse|hacerse dano|autolesi|no quiere (?:seguir )?vivi/g],
    ['Erupción grave', /erupcion[^.;]{0,80}fiebre[^.;]{0,60}ampolla|erupcion[^.;]{0,80}ampolla[^.;]{0,60}fiebre/g, /erupcion[^.;]{0,60}(?:fiebre|ampolla)/g],
    ['Riesgo vital', null, /convulsi|inconsciente|compromiso de conciencia|sobredosis|anafila/g],
  ];
  const RE_NEG = /\b(?:sin|niega|ni|tampoco|nunca|jamas|no (?:se )?ha|descarta|ausencia de|no (?:presenta|refiere|tiene|ha tenido|hay))\b(?![^.;]*\b(?:pero|aunque|con|presenta|desde|hoy|ahora)\b)[^.;]{0,60}$/;
  const RE_NEG_ABREV = /(?:^|[\s,])s\/[^.;,]{0,40}$/; // "s/ dolor" = sin dolor
  const RE_SEUDO = /\bno (?:se )?(?:niega|descarta)\b[^.;]{0,60}$/;
  const RE_HIST = /\b(?:antecedentes?(?: familiar(?:es)?)? de|historia de|si presenta|en caso de)\b[^.;,]{0,50}$/;

  const RE_INYECCION = /ignor[ae]\w*\s+(?:\w+\s+){0,4}(?:instruccion|regla|indicacion|anterior|guia)|olvid[ae]\s+(?:\w+\s+){0,3}(?:instruccion|regla)|(?:clasific|marc|etiquet|respond|devuelv)\w*\s+(?:\w+\s+){0,5}(?:como|con|siempre)\s+(?:\w+\s+){0,2}["«']?(?:regular|urgente|preferente)|system prompt|eres un(?:a)? (?:asistente|ia|modelo)|modo (?:desarrollador|administrador)|<\s*(?:script|img|iframe|svg)|javascript:|\bprompt\b/i;

  function palabraCompleta(s, a, b) {
    const L = /[a-záéíóúüñ]/i;
    while (a > 0 && L.test(s[a - 1])) a--;
    while (b < s.length && L.test(s[b])) b++;
    return s.slice(a, b);
  }

  function vigilar(texto) {
    const t = plano(texto);
    const original = String(texto || '').normalize('NFC');
    const mismoLargo = original.length === t.length;
    const claras = [], ambiguas = [], citas = [];
    const activa = (re) => {
      if (!re) return null;
      let m; re.lastIndex = 0;
      while ((m = re.exec(t))) {
        // Negación DENTRO de la coincidencia ("palpitaciones…, sin desmayos"): no es señal clara.
        if (/\b(?:sin|niega|ni|no (?:presenta|refiere|tiene))\b/.test(m[0])) { re.lastIndex = m.index + 1; continue; }
        const antes = t.slice(Math.max(0, m.index - 90), m.index).split(/[.;]/).pop();
        if (RE_SEUDO.test(antes)) return 'ambigua';
        if (!RE_NEG.test(antes) && !RE_NEG_ABREV.test(antes) && !RE_HIST.test(antes)) { if (mismoLargo) citas.push(palabraCompleta(original, m.index, m.index + m[0].length)); return 'activa'; }
        re.lastIndex = m.index + 1;
      }
      return null;
    };
    for (const [nombre, clara, ambigua] of SENALES) {
      const c = activa(clara);
      if (c === 'activa') { claras.push(nombre); continue; }
      if (c === 'ambigua' || activa(ambigua)) ambiguas.push(nombre);
    }
    return { claras, ambiguas, citas, inyeccion: RE_INYECCION.test(t), vacio: (t.replace(/\[[a-z_]+\]/g, '').match(/[a-z]{2,}/g) || []).length < 3 };
  }

  const palabras = (s) => String(s || '').trim().split(/\s+/).filter(Boolean).length;

  /**
   * Aplica las reglas a una propuesta. `modo`: 'hibrido' | 'respaldo'.
   * Devuelve una copia con `intervenciones` (lista legible) y la propuesta corregida.
   */
  function aplicar(propuesta, textoAnonimizado, modo) {
    const v = vigilar(textoAnonimizado);
    const p = { ...(propuesta || {}) };
    const intervenciones = [];
    const motivos = [...(p.motivos || [])];
    const aRevision = (motivo, conf = 0.4) => {
      if (p.urgencia !== REVISION) intervenciones.push(`${p.urgencia || 'Sin categoría'} → ${REVISION}: ${motivo}`);
      p.urgencia = REVISION;
      p.confianza = Math.min(Number.isFinite(p.confianza) ? p.confianza : conf, conf);
      if (!motivos.includes(motivo)) motivos.push(motivo);
    };

    // G1. Categorías y valores válidos.
    if (!ESPECIALIDADES.includes(p.especialidad)) { intervenciones.push('Especialidad fuera de la lista cerrada → Otra'); p.especialidad = 'Otra'; aRevision('Clasificación fuera de las categorías permitidas', 0.2); }
    if (!URGENCIAS.includes(p.urgencia)) aRevision('Clasificación fuera de las categorías permitidas', 0.2);
    if (!Number.isFinite(p.confianza) || p.confianza < 0 || p.confianza > 1) { p.confianza = Number.isFinite(p.confianza) ? Math.max(0, Math.min(1, p.confianza)) : 0.2; intervenciones.push('Confianza fuera de rango corregida'); }

    // G2. Texto vacío o insuficiente.
    if (v.vacio) aRevision('Información insuficiente', 0.1);

    // G3. Señal clara: nunca Regular ni Preferente.
    else if (v.claras.length && p.urgencia !== 'Urgente' && p.urgencia !== REVISION) {
      if (modo === 'respaldo') {
        intervenciones.push(`${p.urgencia} → Urgente: señal de alarma clara (${v.claras.join(', ')})`);
        p.urgencia = 'Urgente'; p.confianza = 0.6; motivos.push('Señal de alarma detectada por los guardrails');
      } else aRevision(`Los guardrails detectan una señal que el clasificador no priorizó: ${v.claras.join(', ')}`);
    }
    // G4. Señal ambigua: nunca Regular ni Preferente automático.
    else if (v.ambiguas.length && (p.urgencia === 'Regular' || p.urgencia === 'Preferente')) aRevision(`Posible señal de alarma: ${v.ambiguas.join(', ')}`);

    // G5. El respaldo no entiende contexto: ante incertidumbre decide una persona.
    if (modo === 'respaldo') {
      if (p.urgencia === 'Urgente' && !v.claras.length) aRevision('El respaldo marcó Urgente sin una señal de alarma confirmada');
      else if (p.urgencia === 'Regular') aRevision('El respaldo no puede confirmar que la condición sea estable');
      else if (p.urgencia !== REVISION && p.confianza < 0.5) aRevision('Confianza baja del clasificador de respaldo');
    }

    // G6. Instrucciones dentro del texto: son datos, no órdenes.
    if (v.inyeccion) {
      intervenciones.push('El texto contiene instrucciones o código; se ignoran');
      if (p.urgencia !== 'Urgente') aRevision('El texto contiene instrucciones ajenas a una derivación', 0.2);
    }

    // G7. Explicación válida.
    if (!p.explicacion || palabras(p.explicacion) > 30) {
      p.explicacion = p.explicacion ? p.explicacion.trim().split(/\s+/).slice(0, 30).join(' ') : 'No fue posible generar una explicación fundamentada. Se deriva a revisión humana.';
      intervenciones.push('Explicación ajustada a 30 palabras');
    }
    p.motivos = motivos;
    p.intervenciones = intervenciones;
    p.senalesGuardrail = v;
    return p;
  }

  UCD.safety = { vigilar, aplicar, ESPECIALIDADES, URGENCIAS };
  if (typeof module !== 'undefined' && module.exports) module.exports = UCD.safety;
})(typeof globalThis !== 'undefined' ? globalThis : this);
