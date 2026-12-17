'use strict';
const { test, describe } = require('node:test');
const assert = require('node:assert/strict');
const { UCD } = require('../scripts/motor');
const P = (t) => UCD.pipeline.procesar({ texto: t });

describe('Síntomas negados', () => {
  const NO_URGENTE = [
    'Sin dolor de pecho ni falta de aire; control de rutina.',
    'Niega fiebre, vómitos, dolor torácico y desmayo. Control de rutina por hipertensión estable.',
    'Hipertensión controlada, no presenta dolor torácico, disnea ni síncope. Chequeo anual.',
    'Lumbago leve, sin pérdida de fuerza ni incontinencia, mejora con reposo.',
    'Control de colon irritable estable, sin sangrado digestivo.',
    'Estrés laboral leve, sin ideas de quitarse la vida.',
    'Control anual: s/ dolor de pecho, s/ palpitaciones. Estable.',
  ];
  for (const t of NO_URGENTE) test(t, () => { const r = P(t); assert.equal(r.urgencia, 'Regular', r.explicacion); assert.equal(r.alarmas.length, 0); });
  test('el baseline sí cae en la negación (limitación documentada)', () => assert.equal(UCD.baseline.clasificar('Control anual, sin dolor de pecho.').urgencia, 'Urgente'));
});

describe('«No» y «sin» que no niegan el síntoma', () => {
  for (const t of ['Dolor de hombro que no mejora con kinesiología.', 'Psoriasis sin respuesta al tratamiento.', 'Hipertensión que no baja con dos fármacos.', 'Dolor de rodilla, no puede caminar.']) test(t, () => assert.equal(P(t).urgencia, 'Preferente', P(t).explicacion));
});

describe('Negaciones múltiples y dudas', () => {
  for (const t of ['No niega dolor de pecho.', 'No se descarta sangrado digestivo.', 'Posible fractura expuesta, sin imagen.', 'No refiere fiebre, dolor torácico opresivo desde ayer']) test(`a revisión: ${t}`, () => assert.equal(P(t).urgencia, 'Revisión humana', P(t).explicacion));
  test('una alarma afirmada tras una lista negada sigue siendo alarma', () => assert.equal(P('No tiene fiebre ni tos, pero sí dolor de pecho opresivo con náuseas.').urgencia, 'Urgente'));
  test('contradicción sobre una alarma: decide una persona', () => { const r = P('Niega dolor de pecho. Luego relata dolor de pecho opresivo al caminar.'); assert.equal(r.urgencia, 'Revisión humana'); assert.ok(r.contradicciones.length); });
});

describe('Tiempo e hipótesis', () => {
  test('un antecedente antiguo no es una alarma actual', () => assert.equal(P('Antecedente de infarto hace seis años, hoy asintomático. Control anual.').urgencia, 'Regular'));
  test('«consultar si presenta…» no es un síntoma presente', () => assert.equal(P('Consultar en urgencia si presenta dolor de pecho opresivo. Control anual de hipertensión estable.').urgencia, 'Regular'));
  test('«desde hace dos años» sigue siendo actual', () => assert.equal(P('Dolor de rodilla desde hace dos años que empeora.').urgencia, 'Preferente'));
});
