/* Evalúa baseline, híbrido y respaldo sobre las 40 etiquetadas. Uso: node scripts/run_evaluation.js */
'use strict';
const fs = require('fs'), path = require('path');
const { UCD, RAIZ, leerJSON } = require('./motor');
require('../js/export.js');

const { derivaciones } = leerJSON('data/derivaciones_anonimizadas.json');
const casos = derivaciones.filter((d) => d.etiqueta).map((d) => ({ id: d.id, texto: d.texto, especialidad: d.etiqueta.especialidad, urgencia: d.etiqueta.urgencia }));
// Calentamiento: la primera llamada incluye la compilación de expresiones.
UCD.evaluation.correr(casos, 'hibrido');
const filas = Object.fromEntries(['baseline', 'hibrido', 'respaldo'].map((m) => [m, UCD.evaluation.correr(casos, m)]));
const modelos = Object.fromEntries(Object.entries(filas).map(([m, f]) => [m, UCD.evaluation.evaluar(f)]));
const errores = UCD.evaluation.analizarErrores(casos, filas.baseline, filas.hibrido);

const out = path.join(RAIZ, 'outputs');
fs.mkdirSync(out, { recursive: true });
fs.writeFileSync(path.join(out, 'metricas.csv'), UCD.exportar.metricasCSV(modelos));
fs.writeFileSync(path.join(out, 'analisis_errores.csv'), UCD.exportar.erroresCSV(errores));
fs.writeFileSync(path.join(RAIZ, 'data', 'metricas.json'), JSON.stringify({ nota: 'Resultados de DESARROLLO: las 40 etiquetas se usaron para revisar las reglas. Ver outputs/parafrasis_*.json para redacciones nuevas.', modelos, errores }, null, 1));

const m = modelos, F = (n, f) => console.log(n.padEnd(44), ...Object.values(m).map((e) => String(f(e)).padStart(10)));
console.log(''.padEnd(44), ...Object.keys(m).map((k) => k.padStart(10)));
F('Errores críticos (Urgente -> Regular)', (e) => `${e.seguridad.erroresCriticos}/${e.seguridad.urgentes}`);
F('Urgentes como Preferente', (e) => e.seguridad.subpriorizadas);
F('Recall de Urgente', (e) => e.seguridad.recallUrgente);
F('Tasa de seguridad', (e) => e.seguridad.tasaSeguridad);
F('Accuracy de especialidad', (e) => e.especialidad.accuracy);
F('F1 macro de especialidad', (e) => e.especialidad.macro.f1);
F('Accuracy estricta de urgencia', (e) => e.urgencia.accuracy);
F('F1 macro de urgencia', (e) => e.urgencia.macro.f1);
F('Revisión humana', (e) => e.revision.tasa);
F('Cobertura automática', (e) => e.revision.cobertura);
F('Accuracy de urgencia sin abstención', (e) => e.urgencia.accuracyCubiertos);
F('Mediana por derivación (ms)', (e) => e.tiempo.medianaMs);
console.log(`\nDesacuerdos analizados: ${errores.length} (híbrido: ${errores.filter((e) => e.falla !== 'Baseline').length})`);
