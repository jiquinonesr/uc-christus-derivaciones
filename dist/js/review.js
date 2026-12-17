/* Revisión humana: separa la propuesta de la IA de la decisión de la persona. */
(function () {
  'use strict';
  const UCD = globalThis.UCD, U = UCD.ui, { esc, num, icono, etUrg, barraConf, REVISION } = U;
  let filtro = 'pendientes', actual = null;
  const ORDEN = { Urgente: 0, [REVISION]: 1, Preferente: 2, Regular: 3 };

  function lista() {
    const base = filtro === 'pendientes' ? U.pendientes() : U.E.resultados.filter((r) => U.E.decisiones[r.id]);
    return base.sort((a, b) => ORDEN[a.urgencia] - ORDEN[b.urgencia] || a.confianza - b.confianza || a.id.localeCompare(b.id));
  }

  U.vistas.revision = (el, params) => {
    const pid = params && params.get('id');
    if (pid && U.porId(pid)) { actual = pid; filtro = U.E.decisiones[pid] ? 'decididas' : 'pendientes'; history.replaceState(null, '', '#/revision'); }
    const L = lista();
    if (!actual || !U.porId(actual)) actual = L[0] ? L[0].id : null;
    const nP = U.pendientes().length, nD = Object.keys(U.E.decisiones).filter((id) => U.porId(id)).length;
    el.innerHTML = U.titulo('Revisión humana', 'Llegan aquí los casos con señal de alarma, sin prioridad clara o con confianza baja.', `<button class="btn" id="r-exp"${nD ? '' : ' disabled'}>${icono('reportes')}Exportar decisiones</button>`) + `
      <div class="revision">
        <section class="panel" style="padding:12px"><div class="pestanas" role="group" aria-label="Filtro" style="display:flex"><button style="flex:1" data-f="pendientes" aria-pressed="${filtro === 'pendientes'}">Pendientes (${nP})</button><button style="flex:1" data-f="decididas" aria-pressed="${filtro === 'decididas'}">Decididas (${nD})</button></div>
          <div class="cola" id="r-cola">${L.length ? L.map((r) => `<button data-id="${esc(r.id)}"${r.id === actual ? ' aria-current="true"' : ''}><span class="fila1">${esc(r.id)} ${etUrg(r.urgencia)}</span><span class="fila2">${esc(r.especialidad)} · ${esc(U.motivoRevision(r) || 'Revisada por decisión propia')}</span></button>`).join('') : `<p class="vacio">${filtro === 'pendientes' ? 'No quedan casos pendientes.' : 'Aún no hay decisiones registradas.'}</p>`}</div></section>
        <section class="panel" id="r-panel">${actual ? panel(U.porId(actual)) : '<p class="vacio">Elige un caso de la lista para revisarlo.</p>'}</section>
      </div>
      <p class="sub chico mt">Las decisiones se guardan solo en este navegador. La versión autónoma no las sincroniza con otras personas ni equipos: para compartirlas, expórtalas.${U.persiste() ? '' : ' <b>Este navegador bloquea el almacenamiento local: las decisiones se perderán al cerrar.</b>'}</p>`;
    el.querySelectorAll('[data-f]').forEach((b) => b.addEventListener('click', () => { filtro = b.dataset.f; actual = null; U.vistas.revision(el); }));
    el.querySelectorAll('[data-id]').forEach((b) => b.addEventListener('click', () => { actual = b.dataset.id; const y = el.querySelector('#r-cola').scrollTop; U.vistas.revision(el); el.querySelector('#r-cola').scrollTop = y; if (innerWidth <= 1180) el.querySelector('#r-panel').scrollIntoView({ block: 'start' }); }));
    el.querySelector('#r-exp').addEventListener('click', () => U.bajarDecisiones());
    if (actual) conectar(el, U.porId(actual));
  };

  function panel(r) {
    const d = U.E.decisiones[r.id];
    const ops = (l, s) => l.map((o) => `<option${o === s ? ' selected' : ''}>${o}</option>`).join('');
    const sinPrioridad = r.urgencia === REVISION;
    const urgSel = d ? d.final_urgencia : sinPrioridad ? '' : r.urgencia;
    return `<div class="titulo" style="margin-bottom:12px"><div><h2>${esc(r.id)}</h2><p class="chico">${esc(r.edad || 'Edad no informada')}</p></div>${d ? '<span class="chip ok">Decidida</span>' : `<span class="chip alerta">${esc(U.motivoRevision(r) || 'Revisión voluntaria')}</span>`}</div>
      <div class="texto">${U.textoResaltado(r)}</div>${U.leyenda}
      <div class="comparar mt">
        <div class="lado ia"><h3>${icono('lupa')}Propuesta de la IA</h3>
          <dl class="datos"><dt>Especialidad</dt><dd><b>${esc(r.especialidad)}</b></dd><dt>Urgencia</dt><dd>${etUrg(r.urgencia)}</dd><dt>Confianza</dt><dd>${barraConf(r.confianza)}</dd></dl>
          <p style="margin-top:12px">${esc(r.explicacion)}</p>
          ${r.motivos.length ? `<ul class="lista chico" style="margin-top:8px">${[...new Set(r.motivos)].map((m) => `<li>${esc(m)}</li>`).join('')}</ul>` : ''}
          ${d ? '' : `<button class="btn" id="r-ok" style="margin-top:14px"${sinPrioridad ? ' disabled title="La IA no propuso una prioridad: debes elegirla"' : ''}>Confirmar propuesta</button>`}</div>
        <form class="lado hum" id="r-form"><h3>${icono('persona')}Decisión humana</h3>
          <label class="campo">Especialidad final<select id="r-esp">${ops(UCD.lexicon.ESPECIALIDADES, d ? d.final_especialidad : r.especialidad)}</select></label>
          <label class="campo" style="margin-top:10px">Urgencia final<select id="r-urg"><option value="">Elige una prioridad</option>${ops(['Urgente', 'Preferente', 'Regular'], urgSel)}</select></label>
          <label class="campo" style="margin-top:10px">Observación<textarea class="corto" id="r-obs" maxlength="600" placeholder="Opcional. Se anonimiza al guardar.">${esc(d ? d.observacion_anonimizada : '')}</textarea></label>
          <p class="error-campo oculto" id="r-err" role="alert"></p>
          <div class="acciones" style="margin-top:14px"><button class="btn pri" type="submit">${d ? 'Guardar cambios' : 'Guardar decisión'}</button>${d ? '<button class="btn" type="button" id="r-re">Volver a pendiente</button>' : ''}</div>
          ${d ? `<p class="sub chico" style="margin-top:8px">${esc(d.decision)} · ${U.fecha(d.fecha)}</p>` : ''}</form>
      </div>`;
  }

  function conectar(el, r) {
    const $ = (s) => el.querySelector(s);
    const guardar = (esp, urg) => {
      const obs = UCD.anonymizer.anonimizar($('#r-obs').value.trim());
      const igual = esp === r.especialidad && urg === r.urgencia;
      U.E.sigue = true;
      U.decidir(r.id, {
        derivacion_id: r.id, fecha: new Date().toISOString(), propuesta_especialidad: r.especialidad, propuesta_urgencia: r.urgencia,
        decision: igual ? 'Confirmada' : 'Modificada', final_especialidad: esp, final_urgencia: urg, observacion_anonimizada: obs.texto,
      });
      U.avisar(`${r.id}: decisión guardada${obs.total ? `. Se ocultaron ${obs.total} datos personales en la observación` : ''}`);
      const sig = lista()[0]; actual = filtro === 'pendientes' ? (sig ? sig.id : null) : r.id;
      U.vistas.revision(el);
    };
    if ($('#r-ok')) $('#r-ok').addEventListener('click', () => guardar(r.especialidad, r.urgencia));
    if ($('#r-re')) $('#r-re').addEventListener('click', () => { U.reabrir(r.id); filtro = 'pendientes'; actual = r.id; U.vistas.revision(el); });
    $('#r-form').addEventListener('submit', (e) => {
      e.preventDefault();
      if (!$('#r-urg').value) { $('#r-err').textContent = 'Elige la urgencia final para guardar.'; $('#r-err').classList.remove('oculto'); $('#r-urg').focus(); return; }
      guardar($('#r-esp').value, $('#r-urg').value);
    });
  }

  U.bajarDecisiones = () => {
    const ds = Object.values(U.E.decisiones);
    if (!ds.length) return U.avisar('Aún no hay decisiones registradas');
    UCD.exportar.descargar('decisiones_humanas.csv', UCD.exportar.decisionesCSV(ds)); U.avisar(`Se exportaron ${ds.length} decisiones`);
  };
})();
