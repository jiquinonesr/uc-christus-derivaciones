/* Carga en Node los MISMOS archivos del motor que usa el navegador, en el mismo orden. */
'use strict';
const path = require('path');
const fs = require('fs');
const RAIZ = path.resolve(__dirname, '..');
const MOTOR = ['anonymizer', 'preprocessing', 'negation', 'lexicon', 'classifier', 'baseline', 'safety', 'fallback', 'evaluation'];
MOTOR.forEach((m) => require(path.join(RAIZ, 'js', m + '.js')));

function leerCSV(ruta) {
  const t = fs.readFileSync(ruta, 'utf8').replace(/^﻿/, '');
  const filas = []; let fila = [], campo = '', q = false;
  for (let i = 0; i < t.length; i++) {
    const c = t[i];
    if (q) { if (c === '"') { if (t[i + 1] === '"') { campo += '"'; i++; } else q = false; } else campo += c; }
    else if (c === '"') q = true;
    else if (c === ',') { fila.push(campo); campo = ''; }
    else if (c === '\n') { fila.push(campo.replace(/\r$/, '')); filas.push(fila); fila = []; campo = ''; }
    else campo += c;
  }
  if (campo || fila.length) { fila.push(campo); filas.push(fila); }
  const h = filas.shift();
  return filas.filter((f) => f.length === h.length).map((f) => Object.fromEntries(h.map((k, i) => [k, f[i]])));
}

module.exports = { UCD: globalThis.UCD, RAIZ, MOTOR, leerCSV, leerJSON: (r) => JSON.parse(fs.readFileSync(path.join(RAIZ, r), 'utf8')) };
