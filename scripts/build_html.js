/*
 * Genera, desde el mismo código fuente:
 *   data/datos.js                                datos anonimizados para index.html
 *   UC_CHRISTUS_Derivaciones_Inteligentes.html   un solo archivo, sin dependencias
 *   dist/                                        versión lista para publicar
 * Uso: node scripts/build_html.js
 */
'use strict';
const fs = require('fs'), path = require('path');
const RAIZ = path.resolve(__dirname, '..');
const lee = (f) => fs.readFileSync(path.join(RAIZ, f), 'utf8');
const leeSi = (f) => (fs.existsSync(path.join(RAIZ, f)) ? JSON.parse(lee(f)) : null);
const SALIDA = 'UC_CHRISTUS_Derivaciones_Inteligentes.html';

// --- 1. Datos ------------------------------------------------------------------
const { derivaciones } = JSON.parse(lee('data/derivaciones_anonimizadas.json'));
const lote = (archivo, nombre) => { const j = leeSi(archivo); if (!j) return null; const q = (m) => { const { desaciertos, ...r } = j.resultados.find((x) => x.modelo === m); return r; }; return { nombre, huella_motor: j.huella_motor, baseline: q('baseline'), hibrido: q('hibrido') }; };
const pr = leeSi('outputs/reporte_pruebas.json'), pv = leeSi('outputs/reporte_privacidad.json');
const datos = {
  derivaciones,
  parafrasis: [lote('outputs/parafrasis_v1_primera_corrida.json', 'Lote 1'), lote('outputs/parafrasis_lote2_primera_corrida.json', 'Lote 2')].filter(Boolean),
  pruebas: pr && { fecha: pr.fecha, total: pr.total, aprobadas: pr.aprobadas, fallidas: pr.fallidas },
  privacidad: pv && { resultado: pv.resultado, buscados: pv.identificadores_originales_buscados, archivos: pv.archivos_publicos_revisados, apariciones: pv.apariciones_en_archivos_publicos },
};
const js = `/* Generado por scripts/build_html.js. Datos ficticios ya anonimizados. */\nglobalThis.UCD = globalThis.UCD || {};\nglobalThis.UCD.datos = ${JSON.stringify(datos)};\n`;
fs.writeFileSync(path.join(RAIZ, 'data', 'datos.js'), js);

// --- 2. HTML autónomo --------------------------------------------------------------
const uri = (f) => 'data:image/svg+xml;base64,' + fs.readFileSync(path.join(RAIZ, f)).toString('base64');
let h = lee('index.html');
const reemplazar = (re, f) => { if (!re.test(h)) throw new Error('No calza: ' + re); re.lastIndex = 0; h = h.replace(re, f); };
reemplazar(/<link rel="stylesheet" href="([^"]+)">/g, (m, f) => `<style>\n${lee(f)}</style>`);
// "</script" dentro del código cerraría la etiqueta antes de tiempo.
reemplazar(/<script src="([^"]+)"><\/script>/g, (m, f) => `<script>\n${lee(f).replace(/<\/(script)/gi, '<\\/$1')}</script>`);
reemplazar(/(href|src)="(assets\/[^"]+\.svg)"/g, (m, a, f) => `${a}="${uri(f)}"`);
reemplazar(/content="connect-src 'none'; form-action 'none'; frame-src 'none'; object-src 'none'"/, `content="default-src 'none'; script-src 'unsafe-inline'; style-src 'unsafe-inline'; img-src data:; connect-src 'none'; form-action 'none'; base-uri 'none'"`);
const externos = h.match(/(?:src|href)="(?!data:|#|\$\{)[^"]*"/g);
if (externos) throw new Error('Quedan recursos externos: ' + externos.slice(0, 3).join(' '));
fs.writeFileSync(path.join(RAIZ, SALIDA), h);

// --- 3. dist/ para publicar -----------------------------------------------------------
const dist = path.join(RAIZ, 'dist');
fs.rmSync(dist, { recursive: true, force: true });
for (const c of ['css', 'js', 'assets']) fs.cpSync(path.join(RAIZ, c), path.join(dist, c), { recursive: true });
fs.mkdirSync(path.join(dist, 'data'));
for (const f of ['index.html', 'data/datos.js', SALIDA]) fs.copyFileSync(path.join(RAIZ, f), path.join(dist, f));
fs.writeFileSync(path.join(dist, '.nojekyll'), '');
fs.writeFileSync(path.join(dist, 'robots.txt'), 'User-agent: *\nDisallow: /\n');
console.log(`${SALIDA}: ${(fs.statSync(path.join(RAIZ, SALIDA)).size / 1024).toFixed(0)} KB · dist/ lista para publicar`);
