'use strict';
const { test, describe } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs'), path = require('path');
const { UCD, RAIZ, leerCSV, leerJSON } = require('../scripts/motor');
require('../js/export.js');
const ruta = path.join(RAIZ, 'outputs', 'salida.csv');

describe('salida.csv', () => {
  const bruto = fs.readFileSync(ruta), filas = leerCSV(ruta);
  test('encabezado exacto, UTF-8 sin BOM', () => { const t = bruto.toString('utf8'); assert.equal(t.split('\n')[0], 'derivacion_id,especialidad,urgencia,explicacion,confianza'); assert.ok(!t.includes('�')); assert.ok(t.includes('Cardiología')); });
  test('120 registros con los ID originales, sin duplicados', () => { assert.equal(filas.length, 120); assert.deepEqual(filas.map((f) => f.derivacion_id), Array.from({ length: 120 }, (_, i) => 'DER-' + String(i + 1).padStart(3, '0'))); });
  test('valores dentro de las listas cerradas', () => { for (const f of filas) { assert.ok(UCD.lexicon.ESPECIALIDADES.includes(f.especialidad), f.especialidad); assert.ok(UCD.lexicon.URGENCIAS.includes(f.urgencia), f.urgencia); } });
  test('explicación de hasta 30 palabras y confianza entre 0 y 1', () => { for (const f of filas) { assert.ok(f.explicacion && f.explicacion.split(/\s+/).length <= 30); const c = Number(f.confianza); assert.ok(c >= 0 && c <= 1 && /^\d\.\d\d$/.test(f.confianza)); } });
  test('sin datos personales', () => { for (const f of filas) assert.ok(!UCD.anonymizer.contieneIdentificadores(f.explicacion), f.derivacion_id); });
  test('coincide con lo que produce el motor ahora', () => { const r = leerJSON('data/derivaciones_anonimizadas.json').derivaciones.map((d) => UCD.pipeline.procesar(d)); assert.equal(UCD.exportar.salidaCSV(r), bruto.toString('utf8')); });
});

describe('Exportación', () => {
  test('escapa comillas, comas y saltos de línea', () => assert.equal(UCD.exportar.csv(['a', 'b'], [{ a: 'x "y", z', b: 'l1\nl2' }]), 'a,b\n"x ""y"", z",l1 l2\n'));
  test('neutraliza fórmulas de planilla', () => assert.ok(UCD.exportar.csv(['a'], [{ a: '=HYPERLINK("http://x")' }]).includes("'=HYPERLINK")));
});

describe('CA5 · README', () => {
  const t = fs.existsSync(path.join(RAIZ, 'README.md')) ? fs.readFileSync(path.join(RAIZ, 'README.md'), 'utf8') : '';
  const m = leerJSON('data/metricas.json').modelos, P = (x) => (x * 100).toLocaleString('es-CL', { maximumFractionDigits: 1 }) + ' %';
  test('muestra las métricas vigentes de ambos modelos', () => { for (const k of ['baseline', 'hibrido']) { assert.ok(t.includes(P(m[k].especialidad.accuracy)), k); assert.ok(t.includes(P(m[k].urgencia.accuracy)), k); assert.ok(t.includes(`${m[k].seguridad.erroresCriticos} de 8`), k); } });
  test('explica al menos tres errores reales', () => { const ids = leerJSON('data/metricas.json').errores.map((e) => e.id); const en = new Set([...t.matchAll(/^### .*?(DER-\d{3})/gm)].map((x) => x[1])); assert.ok(en.size >= 3); for (const id of en) assert.ok(ids.includes(id), id); });
});
