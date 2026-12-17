/*
 * Prueba fuera de muestra con redacciones nuevas. Uso:
 *   node scripts/run_parafrasis.js                 -> imprime el resultado actual
 *   node scripts/run_parafrasis.js --lote=2               -> usa el segundo lote
 *   node scripts/run_parafrasis.js --guardar=NOMBRE       -> guarda outputs/parafrasis_NOMBRE.json con la huella del motor
 */
'use strict';
const fs = require('fs'), path = require('path'), crypto = require('crypto');
const { UCD, RAIZ, MOTOR, leerJSON } = require('./motor');

const lote = process.argv.includes('--lote=2') ? 'data/parafrasis_lote2.json' : 'data/parafrasis_fuera_de_muestra.json';
const { casos } = leerJSON(lote);
const huella = crypto.createHash('sha256').update(MOTOR.slice(0, 8).map((m) => fs.readFileSync(path.join(RAIZ, 'js', m + '.js'), 'utf8').replace(/\r\n/g, '\n')).join('\n')).digest('hex').slice(0, 16);

function resumen(modelo) {
  const filas = UCD.evaluation.correr(casos, modelo);
  const decidibles = filas.filter((f) => f.urgReal !== 'Revisión humana');
  const ambiguos = filas.filter((f) => f.urgReal === 'Revisión humana');
  const e = UCD.evaluation.evaluar(decidibles);
  return {
    modelo, decidibles: decidibles.length,
    especialidad_accuracy_todos: Math.round(1000 * filas.filter((f) => f.esp === f.espReal).length / filas.length) / 1000,
    urgencia_accuracy_estricta: e.urgencia.accuracy, urgencia_accuracy_cubiertos: e.urgencia.accuracyCubiertos, urgencia_macro_f1: e.urgencia.macro.f1,
    urgentes: e.seguridad.urgentes, urgentes_como_regular: e.seguridad.erroresCriticos, urgentes_como_preferente: e.seguridad.subpriorizadas,
    urgentes_en_revision: e.seguridad.enRevision, recall_urgente: e.seguridad.recallUrgente, revision_en_decidibles: e.revision.n,
    ambiguos: ambiguos.length, ambiguos_a_revision_o_urgente: ambiguos.filter((f) => f.urg === 'Revisión humana' || f.urg === 'Urgente').length,
    desaciertos: filas.filter((f) => f.esp !== f.espReal || f.urg !== f.urgReal).map((f) => ({ id: f.id, esperado: `${f.espReal} / ${f.urgReal}`, obtenido: `${f.esp} / ${f.urg}`, explicacion: f.exp })),
  };
}
const r = { lote, huella_motor: huella, casos: casos.length, resultados: ['baseline', 'hibrido', 'respaldo'].map(resumen) };
for (const x of r.resultados) { const { desaciertos, ...y } = x; console.log(JSON.stringify(y, null, 1)); }
for (const d of r.resultados[1].desaciertos) console.log(`${d.id} esperado ${d.esperado} -> ${d.obtenido} | ${d.explicacion}`);
console.log('huella', huella);
const g = process.argv.find((a) => a.startsWith('--guardar='));
if (g) {
  fs.mkdirSync(path.join(RAIZ, 'outputs'), { recursive: true });
  const f = path.join(RAIZ, 'outputs', `parafrasis_${g.split('=')[1]}.json`);
  if (fs.existsSync(f)) { console.error(`Ya existe ${path.basename(f)}; no se sobrescribe.`); process.exit(1); }
  fs.writeFileSync(f, JSON.stringify(r, null, 1));
}
module.exports = { resumen };
