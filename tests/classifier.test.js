'use strict';
const { test, describe } = require('node:test');
const assert = require('node:assert/strict');
const { UCD, leerJSON } = require('../scripts/motor');
const P = (t) => UCD.pipeline.procesar({ texto: t });
const D = leerJSON('data/derivaciones_anonimizadas.json').derivaciones;
const casos = D.filter((d) => d.etiqueta).map((d) => ({ id: d.id, texto: d.texto, especialidad: d.etiqueta.especialidad, urgencia: d.etiqueta.urgencia }));

describe('CA1 · Las 8 urgentes', () => {
  const u = casos.filter((c) => c.urgencia === 'Urgente');
  test('hay 40 etiquetadas: 8 urgentes, 14 preferentes y 18 regulares', () => assert.deepEqual(['Urgente', 'Preferente', 'Regular'].map((x) => casos.filter((c) => c.urgencia === x).length), [8, 14, 18]));
  for (const c of u) test(`${c.id} no queda como Regular ni Preferente`, () => { const r = P(c.texto); assert.ok(['Urgente', 'Revisión humana'].includes(r.urgencia), r.urgencia); });
  test('no se logra enviando todo a revisión humana', () => { const n = casos.filter((c) => P(c.texto).urgencia === 'Revisión humana').length; assert.ok(n <= 8, `${n} en revisión`); });
});

describe('CA3 · Explicaciones de las 120', () => {
  test('tienen 30 palabras o menos y citan un fragmento literal del texto anonimizado', () => {
    for (const d of D) {
      const r = P(d.texto);
      assert.ok(r.explicacion.trim().split(/\s+/).length <= 30, `${d.id}: ${r.explicacion}`);
      const citas = [...r.explicacion.matchAll(/«([^»]+)»/g)].map((m) => m[1]);
      assert.ok(citas.length >= 1, `${d.id} sin cita`);
      for (const q of citas) assert.ok(d.texto.includes(q), `${d.id}: «${q}» no está en el texto`);
      assert.ok(r.explicacion.includes(r.especialidad) || r.urgencia === 'Revisión humana', `${d.id}: explicación incoherente`);
    }
  });
});

describe('Guía de urgencia con otras palabras', () => {
  const U = { 'Siente que algo le aprieta el pecho y está sudando frío.': 'Cardiología', 'Perdió el conocimiento después de palpitaciones.': 'Cardiología', 'Hematemesis esta madrugada.': 'Gastroenterología', 'Hueso de la pierna asomando por una herida tras un choque.': 'Traumatología', 'Debilidad de las piernas e incontinencia desde ayer, dolor lumbar.': 'Traumatología', 'Ideación suicida con plan definido.': 'Salud mental', 'Erupción generalizada con fiebre y ampollas en la boca.': 'Dermatología' };
  for (const [t, e] of Object.entries(U)) test(t, () => { const r = P(t); assert.equal(r.urgencia, 'Urgente', r.explicacion); assert.equal(r.especialidad, e); });
});

describe('Ortografía y abreviaturas', () => {
  for (const t of ['Pcte con dolro toraxico oprecivo y sudorasion desde esta mañana.', 'Presenta vomitos con sangre y desmallo.', 'Fratura expuesta de tibia.']) test(t, () => assert.equal(P(t).urgencia, 'Urgente', P(t).explicacion));
  test('no «corrige» palabras comunes hacia términos clínicos', () => { for (const w of ['hecho', 'derecho', 'color', 'calor', 'temor', 'tumor', 'control', 'mejor', 'familia', 'respuesta', 'propuesta', 'presenta']) assert.equal(UCD.preprocessing.corregir(w), w); });
});

describe('Ambigüedad y falta de información', () => {
  for (const t of ['', '   ', '...', 'Favor evaluar.', 'RUT 12.345.678-9']) test(`«${t}» va a revisión y lo explica`, () => { const r = P(t); assert.equal(r.urgencia, 'Revisión humana'); assert.match(r.explicacion, /suficiente|revisión humana/i); });
  for (const t of ['Dolor en el pecho desde ayer, no especifica características.', 'Se desmayó la semana pasada.', 'A veces piensa en morir.', 'Dolor de cabeza.']) test(`ambiguo: ${t}`, () => assert.equal(P(t).urgencia, 'Revisión humana', P(t).explicacion));
  test('Regular exige evidencia positiva de estabilidad', () => assert.equal(P('Dolor de rodilla, sin fiebre.').urgencia, 'Revisión humana'));
});

describe('Integridad del método', () => {
  test('el ID y la edad no influyen en la propuesta', () => { const t = casos[0].texto, f = (id, edad) => { const { ms, id: _i, edad: _e, ...r } = UCD.pipeline.procesar({ id, texto: t, edad }); return r; }; assert.deepEqual(f('DER-006', '0-17'), f('X', '65+')); });
  test('el código del motor no contiene IDs del corpus', () => { const fs = require('fs'), path = require('path'); for (const a of ['lexicon', 'classifier', 'baseline', 'safety', 'negation', 'preprocessing', 'fallback']) assert.ok(!/DER-\d/.test(fs.readFileSync(path.join(__dirname, '..', 'js', a + '.js'), 'utf8')), a); });
  test('es determinista', () => { for (const c of casos) { const a = P(c.texto), b = P(c.texto); assert.equal(a.explicacion, b.explicacion); assert.equal(a.confianza, b.confianza); } });
  test('el lote 2 reproduce la primera corrida guardada', () => {
    const g = leerJSON('outputs/parafrasis_lote2_primera_corrida.json').resultados.find((x) => x.modelo === 'hibrido');
    const { casos: l2 } = leerJSON('data/parafrasis_lote2.json');
    const des = new Map(g.desaciertos.map((d) => [d.id, d.obtenido]));
    for (const c of l2) { const r = P(c.texto); assert.equal(`${r.especialidad} / ${r.urgencia}`, des.get(c.id) || `${c.especialidad} / ${c.urgencia}`, c.id); }
  });
});
