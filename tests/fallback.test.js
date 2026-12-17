'use strict';
const { test, describe } = require('node:test');
const assert = require('node:assert/strict');
const { UCD, leerJSON } = require('../scripts/motor');
const D = leerJSON('data/derivaciones_anonimizadas.json').derivaciones;
const F = (t, id) => UCD.pipeline.procesar({ id, texto: t }, { simularFalla: true });

describe('CA4 · Mecanismo de respaldo', () => {
  test('ante una falla responde el baseline con guardrails y lo indica', () => { const r = F('Vómitos con sangre desde anoche.'); assert.ok(r.respaldo); assert.match(r.metodo, /Respaldo/); assert.equal(r.urgencia, 'Urgente'); });
  test('ninguna urgente etiquetada queda como Regular ni Preferente', () => { for (const d of D.filter((x) => x.etiqueta && x.etiqueta.urgencia === 'Urgente')) assert.ok(['Urgente', 'Revisión humana'].includes(F(d.texto).urgencia), d.id); });
  test('el respaldo nunca propone Regular por su cuenta', () => { for (const d of D) assert.notEqual(F(d.texto).urgencia, 'Regular', d.id); });
  test('tampoco con redacciones nuevas', () => { for (const f of ['data/parafrasis_fuera_de_muestra.json', 'data/parafrasis_lote2.json']) for (const c of leerJSON(f).casos.filter((x) => x.urgencia === 'Urgente')) assert.ok(['Urgente', 'Revisión humana'].includes(F(c.texto).urgencia), c.id); });
  test('registra el evento sin texto ni datos personales', () => {
    const n = UCD.pipeline.eventos.length; F('Paciente Rosa Fuentes, RUT 9.876.543-2, dolor de pecho opresivo.', 'T-1');
    const e = UCD.pipeline.eventos.slice(n); assert.equal(e.length, 1); assert.equal(e[0].tipo, 'respaldo_activado'); assert.equal(e[0].derivacion_id, 'T-1');
    assert.deepEqual(Object.keys(e[0]).sort(), ['derivacion_id', 'detalle', 'fecha', 'tipo']); assert.ok(!/Rosa|9\.876|pecho/.test(JSON.stringify(e)));
  });
  const romper = (mod, f) => { const o = UCD[mod].clasificar; UCD[mod].clasificar = f; return () => { UCD[mod].clasificar = o; }; };
  test('se activa con una excepción real, no solo con la simulación', () => { const r0 = romper('classifier', () => { throw new TypeError('x'); }); try { assert.ok(UCD.pipeline.procesar({ texto: 'Vómitos con sangre.' }).respaldo); } finally { r0(); } });
  test('se activa si el clasificador no devuelve nada', () => { const r0 = romper('classifier', () => null); try { assert.ok(UCD.pipeline.procesar({ texto: 'Vómitos con sangre.' }).respaldo); } finally { r0(); } });
  test('si fallan ambos clasificadores, decide una persona', () => { const a = romper('classifier', () => { throw new Error(); }), b = romper('baseline', () => { throw new Error(); }); try { const r = UCD.pipeline.procesar({ texto: 'Control anual estable.' }); assert.equal(r.urgencia, 'Revisión humana'); assert.equal(r.metodo, 'Solo guardrails'); } finally { a(); b(); } });
  test('si falla la anonimización, no se muestra ni procesa el texto', () => { const o = UCD.anonymizer.anonimizar; UCD.anonymizer.anonimizar = () => { throw new Error(); }; try { const r = UCD.pipeline.procesar({ texto: 'RUT 1.111.111-1' }); assert.equal(r.texto, ''); assert.equal(r.urgencia, 'Revisión humana'); } finally { UCD.anonymizer.anonimizar = o; } });
});
