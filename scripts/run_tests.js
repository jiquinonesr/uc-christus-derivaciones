/* Corre todas las pruebas y deja un reporte real en outputs/. Uso: node scripts/run_tests.js */
'use strict';
const fs = require('fs'), path = require('path');
const { run } = require('node:test');
const RAIZ = path.resolve(__dirname, '..');
const files = fs.readdirSync(path.join(RAIZ, 'tests')).filter((f) => f.endsWith('.test.js')).map((f) => path.join(RAIZ, 'tests', f));
const pruebas = [], grupos = {};
const reg = (estado) => (d) => {
  if (d.details && d.details.type === 'suite') return;
  if (d.name.endsWith('.test.js')) return;
  const omitida = d.skip !== undefined;
  const archivo = path.basename(d.file || '');
  pruebas.push({ archivo, prueba: d.name, resultado: omitida ? 'omitida' : estado, ...(estado === 'fallida' ? { error: String(d.details.error?.cause?.message || d.details.error?.message).split('\n').slice(0, 6).join(' ').slice(0, 400) } : {}) });
  const g = (grupos[archivo] ||= { aprobada: 0, fallida: 0, omitida: 0 }); g[omitida ? 'omitida' : estado]++;
  if (estado === 'fallida') console.log(`FALLA  ${archivo} · ${d.name}\n       ${pruebas.at(-1).error}`);
};
run({ files, concurrency: 1 }).on('test:pass', reg('aprobada')).on('test:fail', reg('fallida')).on('end', () => {
  const c = (r) => pruebas.filter((p) => p.resultado === r).length;
  const rep = { fecha: new Date().toISOString(), entorno: `Node ${process.version}, ${process.platform}`, total: c('aprobada') + c('fallida'), aprobadas: c('aprobada'), fallidas: c('fallida'), omitidas: c('omitida'), por_archivo: grupos, pruebas };
  fs.writeFileSync(path.join(RAIZ, 'outputs', 'reporte_pruebas.json'), JSON.stringify(rep, null, 1));
  console.table(grupos);
  console.log(`${rep.aprobadas} de ${rep.total} aprobadas, ${rep.fallidas} fallidas, ${rep.omitidas} omitidas`);
  process.exitCode = rep.fallidas ? 1 : 0;
}).resume();
