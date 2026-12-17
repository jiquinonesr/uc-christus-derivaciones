/*
 * Pruebas en un navegador real (Edge o Chrome sin ventana), sin dependencias: Node habla
 * directamente el protocolo de depuración. Si no hay navegador instalado, se omiten.
 * Se prueban las DOS versiones: el HTML autónomo y index.html, abiertas desde el disco y sin red.
 */
'use strict';
const { test, describe, before, after } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs'), os = require('os'), path = require('path');
const { spawn } = require('child_process');
const { pathToFileURL } = require('url');
const RAIZ = path.resolve(__dirname, '..');

const CAND = [process.env.NAVEGADOR, 'C:/Program Files/Google/Chrome/Application/chrome.exe', 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe', 'C:/Program Files/Microsoft/Edge/Application/msedge.exe', '/usr/bin/google-chrome', '/usr/bin/chromium', '/usr/bin/microsoft-edge', '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', '/Applications/Microsoft Edge.app/Contents/MacOS/Microsoft Edge'].filter(Boolean);
const EXE = CAND.find((p) => fs.existsSync(p));
const espera = (ms) => new Promise((r) => setTimeout(r, ms));

class Pagina {
  static async abrir() {
    const p = new Pagina();
    p.perfil = fs.mkdtempSync(path.join(os.tmpdir(), 'ucd-'));
    p.descargas = path.join(p.perfil, 'descargas'); fs.mkdirSync(p.descargas);
    p.proc = spawn(EXE, ['--headless=new', '--disable-gpu', '--no-first-run', '--no-default-browser-check', '--remote-debugging-port=0', `--user-data-dir=${p.perfil}`, 'about:blank'], { stdio: 'ignore' });
    const f = path.join(p.perfil, 'DevToolsActivePort');
    for (let i = 0; i < 150 && !(fs.existsSync(f) && fs.readFileSync(f, 'utf8').includes('\n')); i++) await espera(100);
    const puerto = fs.readFileSync(f, 'utf8').split('\n')[0];
    const t = (await (await fetch(`http://127.0.0.1:${puerto}/json`)).json()).find((x) => x.type === 'page');
    p.ws = new WebSocket(t.webSocketDebuggerUrl); p.n = 0; p.pend = new Map(); p.errores = []; p.red = [];
    await new Promise((r) => { p.ws.onopen = r; });
    p.ws.onmessage = (m) => {
      const d = JSON.parse(m.data);
      if (d.id) { const x = p.pend.get(d.id); p.pend.delete(d.id); d.error ? x[1](new Error(d.error.message)) : x[0](d.result); return; }
      if (d.method === 'Runtime.exceptionThrown') p.errores.push(d.params.exceptionDetails.exception?.description || d.params.exceptionDetails.text);
      if (d.method === 'Runtime.consoleAPICalled' && d.params.type === 'error') p.errores.push(d.params.args.map((a) => a.value).join(' '));
      if (d.method === 'Log.entryAdded' && d.params.entry.level === 'error') p.errores.push(d.params.entry.text);
      if (d.method === 'Network.requestWillBeSent' && !/^(file|data|blob):/.test(d.params.request.url)) p.red.push(d.params.request.url);
      if (d.method === 'Page.javascriptDialogOpening') p.cmd('Page.handleJavaScriptDialog', { accept: true });
    };
    for (const c of ['Page.enable', 'Runtime.enable', 'Network.enable', 'Log.enable']) await p.cmd(c);
    await p.cmd('Network.emulateNetworkConditions', { offline: true, latency: 0, downloadThroughput: 0, uploadThroughput: 0 });
    await p.cmd('Browser.setDownloadBehavior', { behavior: 'allow', downloadPath: p.descargas });
    return p;
  }
  cmd(method, params = {}) { const id = ++this.n; return new Promise((a, b) => { this.pend.set(id, [a, b]); this.ws.send(JSON.stringify({ id, method, params })); }); }
  async js(expr) { const r = await this.cmd('Runtime.evaluate', { expression: `(async()=>{${expr}})()`, awaitPromise: true, returnByValue: true }); if (r.exceptionDetails) throw new Error(r.exceptionDetails.exception?.description || r.exceptionDetails.text); return r.result.value; }
  async ir(url) { await this.cmd('Page.navigate', { url }); for (let i = 0; i < 100; i++) { await espera(60); try { if (await this.js('return document.documentElement.dataset.listo')) return; } catch { /* cargando */ } } throw new Error('La página no terminó de cargar'); }
  async ruta(r) { await this.js(`location.hash='#/${r}'`); await espera(120); }
  async tamano(w, h, movil) { await this.cmd('Emulation.setDeviceMetricsOverride', { width: w, height: h, deviceScaleFactor: 1, mobile: !!movil }); await espera(120); }
  async descarga(nombre) { const f = path.join(this.descargas, nombre); for (let i = 0; i < 50; i++) { if (fs.existsSync(f) && fs.statSync(f).size) { await espera(60); return fs.readFileSync(f, 'utf8'); } await espera(100); } throw new Error('No se descargó ' + nombre); }
  async cerrar() { try { await this.cmd('Browser.close'); } catch { /* ya cerrado */ } await espera(600); try { this.proc.kill(); } catch { /* nada */ } try { fs.rmSync(this.perfil, { recursive: true, force: true, maxRetries: 8, retryDelay: 250 }); } catch { /* el sistema lo limpia */ } }
}

const RUTAS = ['inicio', 'dashboard', 'bandeja', 'nueva', 'revision', 'evaluacion', 'privacidad', 'reportes', 'documentacion'];
for (const archivo of ['UC_CHRISTUS_Derivaciones_Inteligentes.html', 'index.html']) {
  describe(`Navegador sin red · ${archivo}`, { skip: !EXE && 'no se encontró Edge ni Chrome' }, () => {
    let p; const url = pathToFileURL(path.join(RAIZ, archivo)).href;
    before(async () => { p = await Pagina.abrir(); await p.tamano(1366, 820); await p.ir(url + '#/inicio'); });
    after(async () => { if (p) await p.cerrar(); });

    test('navega por las 9 secciones con logo y leyenda visibles', async () => {
      for (const r of RUTAS) {
        await p.ruta(r);
        const x = await p.js(`const l=document.querySelector('.cabecera .logo');return {h:document.querySelector('#contenido h1')?.textContent,act:document.querySelector('#menu [aria-current]')?.getAttribute('href'),logo:l.complete&&l.naturalWidth>0,top:document.querySelector('#contenido h1').getBoundingClientRect().top,izq:document.querySelector('#contenido h1').getBoundingClientRect().left,pie:document.querySelector('.pie').textContent}`);
        assert.ok(x.h && !/No se pudo/.test(x.h), `${r}: ${x.h}`); assert.ok(x.top > 60 && x.top < 300 && x.izq > 240, `${r}: título fuera de vista (${x.top}, ${x.izq})`); assert.equal(x.act, '#/' + r); assert.ok(x.logo); assert.match(x.pie, /Datos 100 % ficticios/);
      }
    });
    test('el dashboard coincide con el motor en Node', async () => {
      await p.ruta('dashboard');
      const k = await p.js(`return [...document.querySelectorAll('.kpi')].map(e=>[e.querySelector('.et').textContent.trim(),e.querySelector('.val').textContent.trim()])`);
      const m = JSON.parse(fs.readFileSync(path.join(RAIZ, 'data/metricas.json'), 'utf8')).modelos.hibrido, v = Object.fromEntries(k);
      assert.equal(k.length, 10); assert.equal(v.Procesadas, '120'); assert.equal(Number(v.Urgentes) + Number(v.Preferentes) + Number(v.Regulares), 120);
      assert.equal(v['Errores críticos'], `${m.seguridad.erroresCriticos} de 8`); assert.equal(v['Recall de urgencias'], '100 %');
      assert.equal(await p.js(`return document.querySelectorAll('.grafico svg').length`), 5);
    });
    test('la bandeja filtra, busca, ordena y pagina', async () => {
      await p.ruta('bandeja');
      const ids = () => p.js(`return [...document.querySelectorAll('#tabla [data-ver]')].map(e=>e.dataset.ver)`);
      const pon = (s, v) => p.js(`const e=document.querySelector('${s}');e.value='${v}';e.dispatchEvent(new Event('input',{bubbles:true}))`);
      assert.equal((await ids()).length, 15); const p1 = await ids();
      await p.js(`document.querySelector('[data-p="1"]').click()`); assert.notDeepEqual(await ids(), p1);
      await pon('#f-urgencia', 'Urgente'); await pon('#f-especialidad', 'Salud mental'); assert.deepEqual(await ids(), ['DER-010', 'DER-050', 'DER-095']);
      await p.js(`document.querySelector('#b-limpiar').click()`); await pon('#f-q', 'der-040'); assert.deepEqual(await ids(), ['DER-040']);
      await p.js(`document.querySelector('#b-limpiar').click();document.querySelector('[data-o="confianza"]').click()`);
      const c = await p.js(`return [...document.querySelectorAll('#tabla td[data-t=Confianza]')].map(e=>parseFloat(e.textContent.replace(',','.')))`); assert.deepEqual(c, [...c].sort((a, b) => b - a));
    });
    test('analiza un texto nuevo, oculta los datos y no guarda el original', async () => {
      await p.ruta('nueva');
      await p.js(`document.querySelector('#form').requestSubmit()`); assert.match(await p.js(`return document.querySelector('#n-error').textContent`), /Escribe/);
      await p.js(`const t=document.querySelector('#n-texto');t.value='Paciente Rosa Fuentes Lagos, RUT 9.876.543-2, fono 955504471. Opresión en el pecho con náuseas.<img src=x onerror="window.XSS=1">';document.querySelector('#form').requestSubmit();document.querySelector('#n-guardar').click()`);
      await espera(200);
      const r = await p.js(`return {t:document.querySelector('#n-res').innerText,ls:JSON.stringify(localStorage),x:window.XSS||0,n:document.querySelector('#n-res img')?1:0}`);
      assert.match(r.t, /Cardiología · Urgente/); for (const s of ['Rosa', '9.876.543', '955504471']) { assert.ok(!r.t.includes(s), s); assert.ok(!r.ls.includes(s), s); }
      assert.match(r.ls, /NOMBRE_OCULTO/); assert.equal(r.x + r.n, 0, 'el HTML pegado no se ejecuta');
    });
    test('registra una decisión humana anonimizada y la conserva al recargar', async () => {
      await p.ruta('revision?id=DER-040');
      await p.js(`document.querySelector('#r-urg').value='Preferente';document.querySelector('#r-obs').value='Conversado con Juan Pérez Soto, 955501111';document.querySelector('#r-form').requestSubmit()`);
      await p.ir('about:blank').catch(() => {}); await p.ir(url + '#/revision');
      const d = await p.js(`return JSON.parse(localStorage.getItem('ucd.decisiones.v1'))['DER-040']`);
      assert.equal(d.decision, 'Modificada'); assert.equal(d.propuesta_urgencia, 'Urgente'); assert.equal(d.final_urgencia, 'Preferente'); assert.ok(!/Juan|5550/.test(d.observacion_anonimizada));
    });
    test('la simulación de falla activa el respaldo y se puede revertir', async () => {
      await p.ruta('privacidad'); await p.js(`document.querySelector('#p-falla').click()`); await espera(700);
      assert.equal(await p.js(`return document.querySelector('#estado-texto').textContent`), 'Respaldo activo');
      assert.match(await p.js(`return document.querySelector('#contenido').innerText`), /Se activó el respaldo/);
      await p.ruta('dashboard'); assert.match(await p.js(`return document.querySelector('#contenido').innerText`), /mecanismo de respaldo/);
      await p.ruta('privacidad'); await p.js(`document.querySelector('#p-falla').click()`); await espera(500);
      assert.equal(await p.js(`return document.querySelector('#estado-texto').textContent`), 'IA operativa');
    });
    test('descarga los reportes; salida.csv es idéntica a la oficial', async () => {
      await p.ruta('reportes'); await p.js(`document.querySelector('[data-r="0"]').click()`);
      assert.equal(await p.descarga('salida.csv'), fs.readFileSync(path.join(RAIZ, 'outputs/salida.csv'), 'utf8'));
      for (const [i, f] of [[1, 'auditoria.csv'], [2, 'metricas.csv'], [3, 'evaluacion.json'], [4, 'analisis_errores.csv'], [5, 'reporte_privacidad.json'], [6, 'decisiones_humanas.csv']]) { await p.js(`document.querySelector('[data-r="${i}"]').click()`); const t = await p.descarga(f); assert.ok(t.length > 100, f); if (f.endsWith('json')) JSON.parse(t); }
    });
    test('el reporte ejecutivo se imprime a PDF', async () => { const r = await p.cmd('Page.printToPDF', {}); assert.equal(Buffer.from(r.data, 'base64').subarray(0, 5).toString(), '%PDF-'); assert.match(await p.js(`return document.querySelector('#reporte').textContent`), /reporte ejecutivo/); });
    for (const [n, w, h] of [['teléfono', 375, 812], ['tablet', 768, 1024], ['notebook', 1280, 720]]) test(`sin desborde horizontal en ${n} (${w}px)`, async () => {
      await p.tamano(w, h, w < 800);
      for (const r of RUTAS) { await p.ruta(r); const x = await p.js(`return document.documentElement.scrollWidth-innerWidth`); assert.ok(x <= 0, `${r}: sobran ${x}px`); }
      if (w < 800) { await p.js(`document.querySelector('#btn-menu').click()`); await espera(300); assert.ok(await p.js(`const b=document.querySelector('#menu a').getBoundingClientRect();return b.left>=0&&b.height>=40`)); }
      await p.tamano(1366, 820);
    });
    test('borra los datos locales', async () => { await p.ruta('privacidad'); await p.js(`document.querySelector('#p-borrar').click()`); await espera(300); assert.equal(await p.js(`return Object.keys(localStorage).filter(k=>k.startsWith('ucd.')).length`), 0); });
    test('no intentó ninguna conexión ni produjo errores', () => { assert.deepEqual(p.red, []); assert.deepEqual(p.errores, []); });
  });
}
