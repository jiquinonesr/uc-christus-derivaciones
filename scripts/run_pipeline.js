/* Procesa las 120 derivaciones y escribe salida.csv y la auditoría. Uso: node scripts/run_pipeline.js */
'use strict';
const fs = require('fs'), path = require('path');
const { UCD, RAIZ, leerJSON } = require('./motor');
require('../js/export.js');

const { derivaciones } = leerJSON('data/derivaciones_anonimizadas.json');
const res = derivaciones.map((d) => UCD.pipeline.procesar(d, { conteos: d.conteos }));
const out = path.join(RAIZ, 'outputs');
fs.mkdirSync(out, { recursive: true });
fs.writeFileSync(path.join(out, 'salida.csv'), UCD.exportar.salidaCSV(res));
fs.writeFileSync(path.join(out, 'auditoria.csv'), UCD.exportar.auditoriaCSV(res));
fs.writeFileSync(path.join(out, 'baseline_resultados.csv'), UCD.exportar.salidaCSV(derivaciones.map((d) => ({ id: d.id, ...UCD.baseline.clasificar(d.texto) }))));
const cuenta = (k) => res.reduce((a, r) => ((a[r[k]] = (a[r[k]] || 0) + 1), a), {});
console.log(`salida.csv: ${res.length} filas`, cuenta('urgencia'), cuenta('especialidad'));
