'use strict';
const { test, describe } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs'), path = require('path');
const { UCD, RAIZ, leerJSON, leerCSV } = require('../scripts/motor');
const anon = (t) => UCD.anonymizer.anonimizar(t);

describe('CA2 · Anonimización', () => {
  const RUT = ['12.345.678-9', '12345678-9', '9.876.543-K', '9876543-k', '11.111.111–0', '12 345 678-5'];
  for (const r of RUT) test(`oculta RUT ${r} aunque el dígito sea inválido`, () => { const a = anon(`Control de rodilla. RUT ${r}.`); assert.equal(a.conteos.rut, 1); assert.ok(!a.texto.includes(r)); assert.match(a.texto, /\[RUT_OCULTO\]/); });
  test('oculta RUT sin guion cuando el texto lo anuncia', () => assert.equal(anon('RUT: 12345678K, consulta por lunar').conteos.rut, 1));

  const TEL = ['+56 9 5550 7788', '+56955507788', '56 9 5550 7788', '9 5550 7788', '955507788', '+56-9-5550-7788', '(+56) 9 5550 7788', '2 2345 6789', '(2) 2345 6789', '22 345 6789', '32 234 5678', '+56 2 2345 6789'];
  for (const t of TEL) test(`oculta teléfono ${t}`, () => { const a = anon(`Dolor leve de codo, llamar al ${t} en la tarde.`); assert.equal(a.conteos.telefono, 1, a.texto); assert.ok(!/\d{3}/.test(a.texto), a.texto); });

  for (const c of ['ana.perez@correo-ficticio.cl', 'A_B+1@sub.dominio.com', 'jperez @ correo.cl', 'ana.perez (arroba) gmail punto com']) test(`oculta correo ${c}`, () => { const a = anon(`Escribir a ${c}.`); assert.equal(a.conteos.correo, 1, a.texto); assert.ok(!/ana|jperez|A_B|gmail/.test(a.texto), a.texto); });

  const NOM = [['Paciente Daniela Rojas Vera, refiere tos', 'Daniela'], ['Sra. María de los Ángeles Rojas consulta', 'Rojas'], ['nombre: Pedro Pablo Vera', 'Vera'], ['paciente daniela rojas con dolor', 'daniela'], ['Contactar a Juan Pérez Soto', 'Pérez'], ['Dr. Soto indica control', 'Soto'], ['PACIENTE JOSÉ GONZÁLEZ DÍAZ', 'GONZÁLEZ']];
  for (const [t, n] of NOM) test(`oculta el nombre en «${t}»`, () => { const a = anon(t); assert.equal(a.conteos.nombre, 1, a.texto); assert.ok(!a.texto.includes(n), a.texto); });

  test('oculta dirección, ficha y fecha de nacimiento', () => { const a = anon('Vive en Av. Las Condes 1234 depto 5, ficha N° 45821, fecha de nacimiento: 03/04/1960.'); assert.equal(a.conteos.otro, 3, a.texto); });
  test('no confunde datos clínicos con identificadores', () => {
    for (const t of ['Cifras de 170/100 en los últimos controles.', 'Baja de 4 kg en tres meses.', 'Control el 18-03-2025, saturación 98-99.', 'Fiebre de 39,2 °C.', 'Paciente Diabético Tipo 2 en Control.', 'Pesa 70.500 gramos.']) assert.equal(anon(t).total, 0, t);
  });
  test('es idempotente: volver a anonimizar no cambia nada', () => { const a = anon('Paciente Rosa Fuentes, RUT 9.876.543-2, fono 955507788, r@x.cl'); assert.equal(anon(a.texto).texto, a.texto); });
});

describe('CA2 · Las 10 derivaciones con identificadores', () => {
  const D = leerJSON('data/derivaciones_anonimizadas.json').derivaciones;
  test('son exactamente 10 y suman 2 RUT, 5 teléfonos, 3 correos y 2 nombres', () => {
    const c = D.filter((d) => Object.values(d.conteos).some(Boolean));
    assert.equal(c.length, 10);
    const t = c.reduce((a, d) => { for (const k in d.conteos) a[k] = (a[k] || 0) + d.conteos[k]; return a; }, {});
    assert.deepEqual(t, { rut: 2, telefono: 5, correo: 3, nombre: 2, otro: 0 });
  });
  test('ni el texto guardado ni la explicación contienen identificadores', () => {
    for (const d of D) { const r = UCD.pipeline.procesar(d); assert.ok(!UCD.anonymizer.contieneIdentificadores(d.texto), d.id); assert.ok(!UCD.anonymizer.contieneIdentificadores(r.explicacion), d.id); }
  });
});

describe('Archivos públicos', () => {
  const PUB = ['data/derivaciones_anonimizadas.json', 'data/datos.js', 'data/metricas.json', 'UC_CHRISTUS_Derivaciones_Inteligentes.html', 'outputs/salida.csv', 'outputs/auditoria.csv', 'outputs/baseline_resultados.csv', 'outputs/analisis_errores.csv'];
  // Los originales usan +56 9 5550 XXXX, @correo-ficticio.cl y RUT con puntos.
  for (const f of PUB) test(`${f} no trae los patrones de los datos originales`, () => {
    const t = fs.readFileSync(path.join(RAIZ, f), 'utf8').replace(/data:image[^"]*/g, '');
    assert.ok(!/@correo-ficticio/.test(t)); assert.ok(!/RUT \d/.test(t.replace(/RUT 9\.876\.543-2/g, ''))); assert.ok(!/(?:Contacto del paciente|tel[ée]fono):? \+?\d[\d ]{6}/.test(t));
  });
  const priv = path.join(RAIZ, 'privado', 'derivaciones.csv');
  test('regenerar desde los originales da los mismos datos publicados', { skip: !fs.existsSync(priv) && 'requiere la carpeta privado/ (no se distribuye)' }, () => {
    const D = new Map(leerJSON('data/derivaciones_anonimizadas.json').derivaciones.map((d) => [d.id, d.texto]));
    for (const d of leerCSV(priv)) assert.equal(anon(d.texto).texto, D.get(d.derivacion_id));
  });
});
