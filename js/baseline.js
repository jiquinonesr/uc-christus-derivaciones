/*
 * Modelo 1: baseline de palabras clave. Cuenta coincidencias y nada más.
 * Limitaciones conocidas y deliberadas: no entiende negaciones ("sin sangrado"),
 * contexto ni sinónimos, y no sabe abstenerse.
 */
(function (root) {
  'use strict';
  const UCD = (root.UCD = root.UCD || {});

  const ESPECIALIDAD = {
    'Cardiología': ['pecho', 'toracico', 'corazon', 'cardiaco', 'palpitaciones', 'hipertension', 'presion', 'infarto', 'soplo'],
    'Traumatología': ['fractura', 'rodilla', 'hombro', 'tobillo', 'lumbar', 'columna', 'esguince', 'hueso', 'caida', 'codo'],
    'Dermatología': ['piel', 'lunar', 'erupcion', 'acne', 'dermatitis', 'psoriasis', 'verrugas', 'ampollas'],
    'Gastroenterología': ['abdominal', 'estomago', 'vomitos', 'reflujo', 'colon', 'tragar', 'deposiciones', 'colonoscopia'],
    'Salud mental': ['depresion', 'ansiedad', 'angustia', 'animo', 'estres', 'suicidio', 'suicida'],
  };
  const URGENTE = ['opresivo', 'infarto', 'sangre', 'sangrado', 'hemorragia', 'fractura expuesta', 'suicidio', 'suicida', 'desmayo', 'dolor de pecho', 'dolor toracico', 'convulsion', 'fiebre alta', 'perdida de fuerza'];
  const PREFERENTE = ['persistente', 'progresiva', 'recurrente', 'empeora', 'baja de peso', 'no responde', 'no mejora', 'sin mejoria', 'limita', 'meses', 'semanas'];

  const en = (t, lista) => lista.filter((p) => new RegExp(`\\b${p}\\b`).test(t));

  function clasificar(textoAnonimizado) {
    const norm = UCD.preprocessing.normalizar(textoAnonimizado);
    if (!/[a-z]{3}/.test(norm)) {
      return { especialidad: 'Otra', urgencia: 'Regular', confianza: 0.1, explicacion: 'No hay texto suficiente para buscar palabras clave.', palabras: [] };
    }
    let especialidad = 'Otra', pistas = [];
    for (const [e, l] of Object.entries(ESPECIALIDAD)) { const h = en(norm, l); if (h.length > pistas.length) { especialidad = e; pistas = h; } }
    const u = en(norm, URGENTE), p = en(norm, PREFERENTE);
    const urgencia = u.length ? 'Urgente' : p.length ? 'Preferente' : 'Regular';
    const claves = u.length ? u : p;
    const confianza = Math.min(0.9, 0.4 + 0.12 * pistas.length + 0.12 * claves.length);

    // Cita la palabra tal como aparece en el texto anonimizado.
    const clave = claves[0] || pistas[0];
    let cita;
    if (clave) { const i = norm.search(new RegExp(`\\b${clave}\\b`)); cita = textoAnonimizado.normalize('NFC').slice(i, i + clave.length); }
    else cita = textoAnonimizado.trim().split(/\s+/).slice(0, 4).join(' ').replace(/[.,;]+$/, '');
    const explicacion = claves.length
      ? `Palabra clave «${cita}» asociada a prioridad ${urgencia}. Se propone ${especialidad}.`
      : `Sin palabras clave de urgencia; se encontró «${cita}». Se propone ${especialidad}, ${urgencia}.`;
    return { especialidad, urgencia, confianza: Math.round(confianza * 100) / 100, explicacion, palabras: [...pistas, ...claves] };
  }

  UCD.baseline = { clasificar };
  if (typeof module !== 'undefined' && module.exports) module.exports = UCD.baseline;
})(typeof globalThis !== 'undefined' ? globalThis : this);
