// Editor de canciones: título, letra, acordes y saltos de párrafo.
// Solo para editores: los cambios se guardan en el cancionero compartido (Drive).
(function () {
  'use strict';
  const A = window.App, C = window.Chords;
  if (!A || !C) return;
  const $ = (id) => document.getElementById(id);
  const esc = (t) => t.replace(/[&<>]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' }[c]));

  const el = document.createElement('div');
  el.id = 'editor'; el.className = 'editor'; el.hidden = true;
  el.setAttribute('role', 'dialog'); el.setAttribute('aria-modal', 'true'); el.setAttribute('aria-labelledby', 'edHead');
  el.innerHTML = `
    <div class="ed-card">
      <div class="ed-top">
        <h2 id="edHead">Editar canción <span class="code" id="edCode"></span></h2>
        <button class="icon-btn" id="edClose" aria-label="Cerrar sin guardar">✕</button>
      </div>
      <label class="field">Título <input id="edTitle" maxlength="200" autocomplete="off"></label>
      <div class="ed-tabs" role="tablist">
        <button class="ed-tab on" id="edTabVis" role="tab" aria-selected="true">Acordes por sílaba</button>
        <button class="ed-tab" id="edTabTxt" role="tab" aria-selected="false">Texto</button>
        <span class="ed-spacer"></span>
        <button class="pill" id="edUndo" title="Deshacer el último cambio (Ctrl+Z)" disabled>↶ Deshacer</button>
      </div>
      <p class="ed-help" id="edHelpVis">Pulsa una <b>sílaba</b> para ponerle, cambiarle o quitarle el acorde. Pulsa <b>¶</b> a la izquierda de una línea para empezar ahí un párrafo nuevo y <b>⇣ Unir</b> para juntar dos párrafos.
        Los acordes están en <b class="edKeyName"></b>, tal como estás viendo la canción. Para cambiar la letra, usa la pestaña Texto.</p>
      <p class="ed-help" id="edHelpTxt" hidden>Escribe los acordes en la línea de encima de la letra, alineados con la sílaba. Una <b>línea en blanco</b> separa párrafos.
        Los acordes están en <b class="edKeyName"></b>, tal como estás viendo la canción.</p>
      <div class="ed-tools" id="edTxtTools" hidden>
        <button class="pill" id="edSplit" title="Inserta un salto de párrafo antes de la línea donde está el cursor">¶ Separar párrafo aquí</button>
        <button class="pill" id="edJoin" title="Quita los saltos de párrafo de la selección, o une el párrafo del cursor con el siguiente">⇣ Unir con el siguiente</button>
      </div>
      <div class="ed-vis" id="edVis"></div>
      <div class="ed-main" id="edMain" hidden>
        <textarea id="edText" spellcheck="false" autocapitalize="off" autocomplete="off" wrap="off" aria-label="Letra y acordes"></textarea>
        <div class="ed-prev-wrap"><div class="ed-prev-label">Vista previa</div><div class="sheet ed-prev" id="edPrev"></div></div>
      </div>
      <div class="ed-foot">
        <button class="pill danger" id="edDelete" title="Eliminar esta canción del cancionero">🗑 Eliminar canción</button>
        <button class="link-btn" id="edReset" hidden>Descartar los cambios sin guardar en Drive</button>
        <span class="ed-spacer"></span>
        <button class="pill" id="edCancel">Cancelar</button>
        <button class="pill primary" id="edSave">Guardar</button>
      </div>
      <div class="ed-foot small">
        <span class="muted" id="edNote">Se guarda en Drive para todos.</span>
      </div>
      <div class="ed-confirm" id="edConfirm" hidden role="alertdialog" aria-modal="true" aria-labelledby="edConfirmHead" aria-describedby="edConfirmText">
        <div class="ed-confirm-box">
          <h3 id="edConfirmHead">¿Eliminar la canción?</h3>
          <p id="edConfirmText"></p>
          <p class="muted small-note">Se borrará del cancionero compartido para todos, también de las selecciones. Si fue un error, se puede recuperar de la copia de seguridad diaria de Drive.</p>
          <div class="ed-foot">
            <span class="ed-spacer"></span>
            <button class="pill" id="edConfirmNo">Cancelar</button>
            <button class="pill danger solid" id="edConfirmYes">Eliminar</button>
          </div>
        </div>
      </div>
    </div>`;
  document.body.appendChild(el);

  let code = null, initial = '', initialTitle = '', armedCancel = false, prevTimer = null;
  let notation = 'latin', history = [], tab = 'vis';
  const store = {
    get(k, d) { try { const v = localStorage.getItem('cm:' + k); return v === null ? d : JSON.parse(v); } catch (e) { return d; } },
    set(k, v) { try { localStorage.setItem('cm:' + k, JSON.stringify(v)); } catch (e) { /* nada */ } }
  };
  const ta = $('edText');

  function preview() {
    const lines = ta.value.replace(/\t/g, '    ').split('\n');
    const paras = []; let cur = [];
    lines.forEach((l) => {
      if (!l.trim()) { if (cur.length) { paras.push(cur); cur = []; } return; }
      cur.push(C.isChordLine(l) ? '<span class="cl"><b class="ch">' + esc(l) + '</b></span>' : esc(l));
    });
    if (cur.length) paras.push(cur);
    $('edPrev').innerHTML = paras.map((p, i) => `<pre class="para"><span class="ed-n">${i + 1}</span>${p.join('\n')}</pre>`).join('') ||
      '<p class="muted">La canción está vacía.</p>';
  }
  const schedulePreview = () => { clearTimeout(prevTimer); prevTimer = setTimeout(preview, 120); };

  function open() {
    const d = A.editData();
    if (!d) return;
    code = d.code;
    $('edCode').textContent = d.code;
    $('edTitle').value = initialTitle = d.title;
    ta.value = initial = d.text;
    document.querySelectorAll('.edKeyName').forEach((k) => { k.textContent = d.keyName + (d.shift ? ' (tono transpuesto: al guardar se pasan al tono original)' : ''); });
    notation = d.notation || 'latin';
    history = [];
    $('edUndo').disabled = true;
    setTab(store.get('edTab', 'vis'));
    $('edReset').hidden = !d.edited;
    if (window.Cloud && window.Cloud.label) $('edNote').textContent = window.Cloud.label();
    armedCancel = false; $('edCancel').textContent = 'Cancelar';
    el.hidden = false;
    document.body.classList.add('editing');
    preview();
    setTimeout(() => ta.focus(), 30);
  }
  const dirty = () => ta.value !== initial || $('edTitle').value !== initialTitle;
  function close(force) {
    if (!force && dirty() && !armedCancel) {
      armedCancel = true; $('edCancel').textContent = 'Pulsa otra vez para descartar';
      return;
    }
    if (window.ChordEditor) window.ChordEditor.close();
    hideConfirm();
    el.hidden = true; code = null;
    document.body.classList.remove('editing');
  }
  function save() {
    if (!code) return;
    A.saveEdit(code, $('edTitle').value, ta.value);
    close(true);
  }

  // Herramientas de párrafo
  function lineStart(pos) { return ta.value.lastIndexOf('\n', pos - 1) + 1; }
  function replaceRange(start, end, text, caret) {
    ta.focus();
    ta.setSelectionRange(start, end);
    // execCommand mantiene el deshacer (Ctrl+Z) del navegador cuando está disponible
    let ok = false;
    try { ok = document.execCommand('insertText', false, text); } catch (e) { ok = false; }
    if (!ok) ta.setRangeText(text, start, end, 'end');
    if (caret !== undefined) ta.setSelectionRange(caret, caret);
    schedulePreview();
  }
  $('edSplit').onclick = () => {
    const ls = lineStart(ta.selectionStart);
    const before = ta.value.slice(0, ls);
    if (ls === 0 || /\n\s*\n$/.test(before) || /^\s*$/.test(before)) return; // ya hay salto
    replaceRange(ls, ls, '\n', ls + 1);
  };
  $('edJoin').onclick = () => {
    const v = ta.value;
    let a = ta.selectionStart, b = ta.selectionEnd;
    if (a !== b) {
      const seg = v.slice(a, b).replace(/\n[ \t]*(?=\n)/g, '');
      replaceRange(a, b, seg);
      return;
    }
    // sin selección: quitar el primer salto de párrafo después del cursor
    const re = /\n([ \t]*\n)+/g;
    re.lastIndex = a;
    const m = re.exec(v);
    if (m) replaceRange(m.index, m.index + m[0].length, '\n', m.index + 1);
  };

  ta.addEventListener('input', () => { armedCancel = false; $('edCancel').textContent = 'Cancelar'; schedulePreview(); });
  $('edTitle').addEventListener('input', () => { armedCancel = false; $('edCancel').textContent = 'Cancelar'; });
  ta.addEventListener('keydown', (e) => {
    if (e.key === 'Tab') { e.preventDefault(); replaceRange(ta.selectionStart, ta.selectionEnd, '    '); }
  });
  // ---------- Eliminar la canción (con confirmación) ----------
  function showConfirm() {
    if (!code) return;
    const t = $('edTitle').value.trim() || initialTitle;
    $('edConfirmText').innerHTML = 'Vas a eliminar <b>' + esc(code + ' · ' + t) + '</b>.';
    $('edConfirm').hidden = false;
    setTimeout(() => $('edConfirmNo').focus(), 30);
  }
  function hideConfirm() { $('edConfirm').hidden = true; }
  $('edDelete').onclick = showConfirm;
  $('edConfirmNo').onclick = () => { hideConfirm(); $('edDelete').focus(); };
  $('edConfirm').addEventListener('click', (e) => { if (e.target === $('edConfirm')) hideConfirm(); });
  $('edConfirmYes').onclick = () => {
    const c = code;
    hideConfirm();
    close(true);
    if (c) A.deleteSong(c);
  };

  el.addEventListener('keydown', (e) => {
    if (!$('edConfirm').hidden) {
      if (e.key === 'Escape') { e.preventDefault(); hideConfirm(); $('edDelete').focus(); }
      e.stopPropagation();
      return;
    }
    if ((e.ctrlKey || e.metaKey) && e.key === 's') { e.preventDefault(); save(); }
    else if (e.key === 'Escape') { e.preventDefault(); close(false); }
    e.stopPropagation();
  });
  $('edSave').onclick = save;
  $('edCancel').onclick = () => close(false);
  $('edClose').onclick = () => close(false);
  $('edReset').onclick = () => {
    if ($('edReset').dataset.armed !== '1') {
      $('edReset').dataset.armed = '1'; $('edReset').textContent = 'Pulsa otra vez para descartarlos';
      setTimeout(() => { $('edReset').dataset.armed = ''; $('edReset').textContent = 'Descartar los cambios sin guardar en Drive'; }, 4000);
      return;
    }
    $('edReset').dataset.armed = '';
    A.resetEdit(code);
    close(true);
  };
  // ---------- Pestañas Visual / Texto ----------
  function setTab(t) {
    tab = t === 'txt' ? 'txt' : 'vis';
    store.set('edTab', tab);
    $('edTabVis').classList.toggle('on', tab === 'vis'); $('edTabVis').setAttribute('aria-selected', String(tab === 'vis'));
    $('edTabTxt').classList.toggle('on', tab === 'txt'); $('edTabTxt').setAttribute('aria-selected', String(tab === 'txt'));
    $('edVis').hidden = tab !== 'vis'; $('edHelpVis').hidden = tab !== 'vis';
    $('edMain').hidden = tab !== 'txt'; $('edHelpTxt').hidden = tab !== 'txt'; $('edTxtTools').hidden = tab !== 'txt';
    if (tab === 'vis' && window.ChordEditor) window.ChordEditor.render();
    else preview();
  }
  $('edTabVis').onclick = () => setTab('vis');
  $('edTabTxt').onclick = () => setTab('txt');
  // Cambios desde el editor visual: se guarda historial para deshacer
  function setText(v) {
    if (v === ta.value) return;
    history.push(ta.value);
    if (history.length > 200) history.shift();
    $('edUndo').disabled = false;
    ta.value = v;
    armedCancel = false; $('edCancel').textContent = 'Cancelar';
    schedulePreview();
  }
  $('edUndo').onclick = () => {
    if (!history.length) return;
    ta.value = history.pop();
    $('edUndo').disabled = !history.length;
    if (tab === 'vis' && window.ChordEditor) window.ChordEditor.render(); else preview();
  };
  el.addEventListener('keydown', (e) => {
    if (tab === 'vis' && (e.ctrlKey || e.metaKey) && e.key === 'z' && !e.target.matches('input, textarea')) { e.preventDefault(); $('edUndo').click(); }
  }, true);
  window.EditorHost = { getText: () => ta.value, setText, notation: () => notation, container: () => $('edVis') };

  $('editBtn').onclick = open;
})();
