/*
 * Auditoría de privacidad contra los datos ORIGINALES (que no se publican).
 * Extrae cada identificador real comparando original y anonimizado, y lo busca en
 * todos los archivos publicables, también sin puntos ni espacios.
 * Uso: node scripts/audit_privacy.js <carpeta con derivaciones.csv>
 */
'use strict';
const fs = require('fs'), path = require('path');
const { UCD, RAIZ, leerCSV, leerJSON } = require('./motor');

const origen = path.resolve(process.argv[2] || path.join(RAIZ, 'privado'));
const D = leerCSV(path.join(origen, 'derivaciones.csv'));
const pub = new Map(leerJSON('data/derivaciones_anonimizadas.json').derivaciones.map((d) => [d.id, d]));

// Cada marcador del texto público corresponde a un fragmento del original.
const secretos = [];
for (const d of D) {
  const p = pub.get(d.derivacion_id);
  if (!/\[[A-Z]+_OCULTO\]/.test(p.texto)) { if (p.texto !== d.texto.normalize('NFC')) throw new Error(`${d.derivacion_id}: texto alterado sin marcador`); continue; }
  const esc = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const re = new RegExp('^' + p.texto.split(/\[[A-Z]+_OCULTO\]/).map(esc).join('(.+?)') + '$', 's');
  const m = d.texto.normalize('NFC').match(re);
  if (!m) throw new Error(`${d.derivacion_id}: no se pudo alinear`);
  m.slice(1).forEach((v) => secretos.push({ id: d.derivacion_id, v }));
}
const variantes = (v) => [...new Set([v, v.replace(/[\s.\-()+]/g, ''), ...(/@/.test(v) ? [v.split('@')[0]] : []), ...(/^[^\d@]+$/.test(v) ? v.split(/\s+/).slice(0, 2).length === 2 ? [v.split(/\s+/).slice(0, 2).join(' ')] : [] : [])])].filter((x) => x.length >= 5);

const EXCLUIR = new Set(['node_modules', 'privado', '.git']);
const archivos = [];
(function rec(dir) { for (const f of fs.readdirSync(dir, { withFileTypes: true })) { if (EXCLUIR.has(f.name)) continue; const p = path.join(dir, f.name); if (f.isDirectory()) rec(p); else archivos.push(p); } })(RAIZ);

const hallazgos = [];
for (const a of archivos) {
  const t = fs.readFileSync(a, 'utf8'), plano = t.replace(/[\s.\-()+]/g, '');
  for (const s of secretos) for (const v of variantes(s.v)) if (t.includes(v) || (/\d{7}/.test(v) && plano.includes(v))) hallazgos.push({ archivo: path.relative(RAIZ, a), derivacion_id: s.id });
}
const tot = { rut: 0, telefono: 0, correo: 0, nombre: 0, otro: 0 };
for (const d of pub.values()) for (const k of Object.keys(tot)) tot[k] += d.conteos[k];
const reporte = {
  generado: new Date().toISOString(), derivaciones: pub.size,
  derivaciones_con_identificadores: [...pub.values()].filter((d) => Object.values(d.conteos).some(Boolean)).length,
  identificadores_ocultados: tot, identificadores_originales_buscados: secretos.length,
  archivos_publicos_revisados: archivos.length, apariciones_en_archivos_publicos: hallazgos.length, detalle: hallazgos,
  resultado: hallazgos.length ? 'FALLA' : 'APROBADO',
  nota: 'Este reporte contiene solo conteos. Los valores originales no se guardan.',
};
fs.mkdirSync(path.join(RAIZ, 'outputs'), { recursive: true });
fs.writeFileSync(path.join(RAIZ, 'outputs', 'reporte_privacidad.json'), JSON.stringify(reporte, null, 1));
console.log(`${reporte.resultado}: ${secretos.length} identificadores originales buscados en ${archivos.length} archivos, ${hallazgos.length} apariciones`);
process.exit(hallazgos.length ? 1 : 0);
