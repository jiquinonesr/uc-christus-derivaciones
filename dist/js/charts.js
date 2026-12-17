/* Gráficos SVG propios (sin dependencias): se redibujan al cambiar el ancho. */
(function () {
  'use strict';
  const UCD = globalThis.UCD;
  const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const observados = new WeakMap();
  const ro = typeof ResizeObserver !== 'undefined' ? new ResizeObserver((es) => es.forEach((e) => {
    const o = observados.get(e.target); const w = Math.round(e.contentRect.width);
    if (o && w > 0 && Math.abs(w - o.w) > 4) { o.w = w; o.f(w); }
  })) : null;

  function montar(el, dibujar) {
    const f = (w) => { el.innerHTML = dibujar(Math.max(240, w)); conectar(el); };
    el.classList.add('grafico');
    const w = Math.round(el.clientWidth) || 480;
    observados.set(el, { w, f }); f(w);
    if (ro) ro.observe(el);
  }

  const globo = () => document.getElementById('globo');
  function mostrar(html, x, y) {
    const g = globo(); g.innerHTML = html; g.hidden = false;
    const r = g.getBoundingClientRect();
    g.style.left = Math.max(8, Math.min(innerWidth - r.width - 8, x + 12)) + 'px';
    g.style.top = (y - r.height - 12 < 8 ? y + 16 : y - r.height - 12) + 'px';
  }
  const ocultar = () => { const g = globo(); if (g) g.hidden = true; };
  function conectar(el) {
    el.querySelectorAll('.zona').forEach((z) => {
      const html = esc(z.dataset.tip);
      z.addEventListener('pointermove', (e) => mostrar(html, e.clientX, e.clientY));
      z.addEventListener('pointerleave', ocultar);
      z.addEventListener('focus', () => { const r = z.getBoundingClientRect(); mostrar(html, r.left + r.width / 2, r.top); });
      z.addEventListener('blur', ocultar);
      if (z.dataset.ir) {
        const ir = () => { ocultar(); location.hash = z.dataset.ir; };
        z.addEventListener('click', ir);
        z.addEventListener('keydown', (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); ir(); } });
      }
    });
  }
  const zona = (tip, ir, extra) => `class="zona${ir ? ' clic' : ''}" tabindex="0" role="${ir ? 'link' : 'img'}" aria-label="${esc(tip)}" data-tip="${esc(tip)}"${ir ? ` data-ir="${esc(ir)}"` : ''}${extra || ''}`;
  // Barra con la punta redondeada y la base recta.
  const barraH = (x, y, w, h, c) => { const r = Math.min(4, w); return w <= 0 ? '' : `<path class="barra" fill="${c}" d="M${x} ${y}h${w - r}a${r} ${r} 0 0 1 ${r} ${r}v${h - 2 * r}a${r} ${r} 0 0 1 ${-r} ${r}h${-(w - r)}z"/>`; };
  const barraV = (x, y, w, h, c) => { const r = Math.min(4, h); return h <= 0 ? '' : `<path class="barra" fill="${c}" d="M${x} ${y + h}v${-(h - r)}a${r} ${r} 0 0 1 ${r} ${-r}h${w - 2 * r}a${r} ${r} 0 0 1 ${r} ${r}v${h - r}z"/>`; };

  function tablaAlt(cols, filas) {
    return `<details class="tabla-alt"><summary>Ver como tabla</summary><div class="tabla-caja"><table><thead><tr>${cols.map((c, i) => `<th class="${i ? 'n' : ''}">${esc(c)}</th>`).join('')}</tr></thead><tbody>${filas.map((f) => `<tr>${f.map((v, i) => `<td class="${i ? 'n' : ''}">${esc(v)}</td>`).join('')}</tr>`).join('')}</tbody></table></div></details>`;
  }

  /** datos: [{nombre, valor, color, tip, ir}] */
  function barras(el, datos, op = {}) {
    const total = datos.reduce((s, d) => s + d.valor, 0), max = Math.max(1, ...datos.map((d) => d.valor));
    montar(el, (W) => {
      const izq = op.izq || 132, alto = 34, H = datos.length * alto;
      return `<svg viewBox="0 0 ${W} ${H}" height="${H}" role="group" aria-label="${esc(op.titulo || '')}">` + datos.map((d, i) => {
        const y = i * alto, w = (W - izq - 92) * d.valor / max;
        const pct = total ? Math.round(100 * d.valor / total) : 0;
        return `<g ${zona(d.tip || `${d.nombre}: ${d.valor} (${pct} %)`, d.ir)}><rect class="foco" x="0" y="${y}" width="${W}" height="${alto}" rx="6" fill="transparent"/>
          <text x="${izq - 10}" y="${y + alto / 2 + 4.5}" text-anchor="end">${esc(d.nombre)}</text>${barraH(izq, y + 8, w, 18, d.color)}
          <text x="${izq + w + 8}" y="${y + alto / 2 + 4.5}"><tspan font-weight="650">${d.valor}</tspan><tspan dx="6" class="eje" fill="#55637A">${pct} %</tspan></text></g>`;
      }).join('') + `<line x1="${izq}" x2="${izq}" y1="0" y2="${H}" stroke="#C5CFDB"/></svg>`;
    });
    el.insertAdjacentHTML('afterend', tablaAlt([op.col || 'Categoría', 'Cantidad'], datos.map((d) => [d.nombre, d.valor])));
  }

  /** Dos series en 0–100 %. datos: [{nombre, a, b}] series: [{nombre,color}] */
  function comparar(el, datos, series) {
    const P = (v) => (v == null ? '—' : (Math.round(v * 1000) / 10).toLocaleString('es-CL') + ' %');
    montar(el, (W) => {
      const est = W < 460, izq = est ? 0 : 190, alto = est ? 66 : 50, H = datos.length * alto + 22, ancho = W - izq - 62;
      let s = `<svg viewBox="0 0 ${W} ${H}" height="${H}" role="group" aria-label="Comparación entre modelos">`;
      [0, 0.5, 1].forEach((t) => { const x = izq + ancho * t; s += `<line x1="${x}" x2="${x}" y1="0" y2="${H - 20}" stroke="#EBEFF4"/><text class="eje" x="${x}" y="${H - 4}" text-anchor="${t ? 'middle' : est ? 'start' : 'middle'}">${t * 100} %</text>`; });
      datos.forEach((d, i) => {
        const y = i * alto + (est ? 18 : 6);
        s += `<text x="${est ? 0 : izq - 10}" y="${est ? y - 5 : y + 22}" text-anchor="${est ? 'start' : 'end'}">${esc(d.nombre)}</text>`;
        [d.a, d.b].forEach((v, k) => {
          const w = ancho * (v || 0), yy = y + k * 18;
          s += `<g ${zona(`${series[k].nombre} · ${d.nombre}: ${P(v)}`)}><rect class="foco" x="${izq}" y="${yy - 1}" width="${W - izq}" height="18" fill="transparent"/>${barraH(izq, yy, w, 16, series[k].color)}<text x="${izq + w + 7}" y="${yy + 12.5}" class="eje">${P(v)}</text></g>`;
        });
      });
      return s + '</svg>';
    });
    el.insertAdjacentHTML('beforebegin', `<div class="leyenda" style="margin:0 0 12px">${series.map((x) => `<span><i style="background:${x.color}"></i>${esc(x.nombre)}</span>`).join('')}</div>`);
    el.insertAdjacentHTML('afterend', tablaAlt(['Métrica', ...series.map((x) => x.nombre)], datos.map((d) => [d.nombre, P(d.a), P(d.b)])));
  }

  function histograma(el, valores, color) {
    const N = 10, cont = Array(N).fill(0);
    valores.forEach((v) => cont[Math.min(N - 1, Math.floor(v * N + 1e-9))]++);
    const max = Math.max(1, ...cont), r = (i) => `${(i / N).toFixed(1).replace('.', ',')}–${((i + 1) / N).toFixed(1).replace('.', ',')}`;
    montar(el, (W) => {
      const H = 190, base = H - 24, g = 2, w = (W - 8) / N;
      return `<svg viewBox="0 0 ${W} ${H}" height="${H}" role="group" aria-label="Distribución de confianza">` + cont.map((c, i) => {
        const h = (base - 22) * c / max, x = 4 + i * w;
        return `<g ${zona(`Confianza ${r(i)}: ${c} ${c === 1 ? 'derivación' : 'derivaciones'}`)}><rect class="foco" x="${x}" y="0" width="${w}" height="${base}" fill="transparent"/>${barraV(x + g / 2, base - h, w - g, h, color)}${c ? `<text x="${x + w / 2}" y="${base - h - 6}" text-anchor="middle">${c}</text>` : ''}</g>`;
      }).join('') + [0, 2, 4, 6, 8, 10].map((i) => `<text class="eje" x="${4 + i * w}" y="${H - 6}" text-anchor="${i === 0 ? 'start' : i === 10 ? 'end' : 'middle'}">${(i / 10).toLocaleString('es-CL', { minimumFractionDigits: 1 })}</text>`).join('') + `<line x1="4" x2="${W - 4}" y1="${base}" y2="${base}" stroke="#C5CFDB"/></svg>`;
    });
    el.insertAdjacentHTML('afterend', tablaAlt(['Rango de confianza', 'Derivaciones'], cont.map((c, i) => [r(i), c])));
  }

  /** Matriz de confusión como tabla accesible. */
  function matriz(m, filas, cols, critica) {
    return `<table class="matriz"><thead><tr><th><span class="sub">Real ↓ / Propuesta →</span></th>${cols.map((c) => `<th scope="col">${esc(c)}</th>`).join('')}</tr></thead><tbody>${m.map((f, i) => `<tr><th scope="row">${esc(filas[i])}</th>${f.map((v, j) => {
      const t = v / Math.max(1, f.reduce((a, b) => a + b, 0)), crit = critica && critica(filas[i], cols[j]);
      return `<td class="${crit ? 'critica' : ''}" title="${esc(`Real ${filas[i]}, propuesta ${cols[j]}: ${v}`)}" style="background:rgba(48,126,213,${v ? (0.12 + 0.78 * t).toFixed(2) : 0.04});color:${t > 0.55 ? '#fff' : v ? '#243247' : '#8A96A8'}">${v}</td>`;
    }).join('')}</tr>`).join('')}</tbody></table>`;
  }

  UCD.charts = { barras, comparar, histograma, matriz, ocultar };
})();
