// Versión segura (?seguro=1 o /seguro/): nada se guarda en Drive; los cambios se quedan solo en este dispositivo.
// cloudboot.js ya ha separado el almacenamiento y quitado la conexión con Drive; aquí solo se adapta la interfaz.
(function () {
  'use strict';
  if (!window.SAFE_MODE) return;

  const A = window.App;
  const $ = (id) => document.getElementById(id);
  const esc = (t) => String(t).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const store = {
    get(k, d) { try { const v = localStorage.getItem('cm:' + k); return v === null ? d : JSON.parse(v); } catch (e) { return d; } },
    set(k, v) { localStorage.setItem('cm:' + k, JSON.stringify(v)); }
  };

  // Botón fijo en la cabecera: abre el panel del cancionero seguro
  const actions = document.querySelector('.top-actions');
  if (actions) {
    const b = document.createElement('button');
    b.className = 'pill safe-badge'; b.id = 'safeBtn';
    b.innerHTML = '🔒<span class="sb-t">&nbsp;Seguro</span>';
    b.title = 'Versión segura: no se guarda nada en Drive. Importar o exportar el cancionero.';
    actions.insertBefore(b, actions.firstChild);
  }
  document.title = 'Cancionero (seguro)';

  // Sin Drive nadie llama a loadDoc: se hace aquí una vez para que entren las canciones nuevas creadas
  // en este dispositivo (y se mantengan las borradas) sobre el cancionero de partida.
  if (A && A.loadDoc) {
    const P = window.SAFE_PRISTINE;
    const ok = P && Array.isArray(P.songs) && P.songs.length && Array.isArray(P.lists) && P.lists.length;
    const base = ok ? P : { lists: window.BUNDLE_LISTS || [], songs: window.BUNDLE_SONGS || [] };
    try { A.loadDoc(JSON.parse(JSON.stringify(base))); } catch (e) { /* se queda como está */ }
  }

  // ---------- Panel: importar / exportar ----------
  const dlg = document.createElement('div');
  dlg.id = 'safeDlg'; dlg.className = 'coll-dlg'; dlg.hidden = true;
  dlg.setAttribute('role', 'dialog'); dlg.setAttribute('aria-modal', 'true'); dlg.setAttribute('aria-labelledby', 'safeHead');
  dlg.innerHTML = `
    <div class="coll-card safe-card">
      <div class="ed-top">
        <h2 id="safeHead">🔒 Cancionero seguro</h2>
        <button class="icon-btn" id="safeClose" aria-label="Cerrar">✕</button>
      </div>
      <p class="muted small-note">Esta versión no se conecta a Drive: todo se guarda solo en este dispositivo.</p>
      <p class="safe-info" id="safeInfo"></p>
      <div class="safe-actions">
        <button class="pill primary" id="safeLatest">⬇ Importar última versión</button>
        <button class="pill" id="safeFile">📄 Importar archivo externo</button>
        <button class="pill" id="safeExport">⬆ Exportar cancionero</button>
        <input type="file" id="safeInput" accept=".json,application/json" hidden>
      </div>
      <p class="coll-msg" id="safeMsg"></p>
      <p class="muted small-note">Importar sustituye el cancionero de este dispositivo (y los cambios hechos aquí) por el importado.
        Exportar guarda un archivo con todas las canciones tal como están aquí, para guardarlo o abrirlo en otro dispositivo.</p>
      <div class="ed-foot"><span class="ed-spacer"></span><button class="pill primary" id="safeDone">Listo</button></div>
    </div>`;
  document.body.appendChild(dlg);

  const msg = (t, bad) => { $('safeMsg').textContent = t || ''; $('safeMsg').classList.toggle('bad', !!bad); };
  const fmtDate = (t) => { try { return new Date(t).toLocaleString('es-ES', { day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' }); } catch (e) { return ''; } };
  const changes = () => {
    if (!A || !A.pending) return 0;
    const p = A.pending();
    return p.addCats.length + p.delCats.length + p.songs.length + p.notes.length + p.cats.length + (p.sel ? Object.keys(p.sel).length : 0) +
      p.newSongs.length + p.delSongs.length + (p.settings ? 1 : 0) + p.lists.length + p.marks.length + p.authors.length;
  };
  function info() {
    const meta = store.get('safeMeta', null);
    const n = (window.SONGS || []).length, c = changes();
    let from = 'de la última copia de Drive guardada en este dispositivo';
    if (meta) from = (meta.src === 'latest' ? 'de la última versión' : 'del archivo «' + esc(meta.name || '') + '»') + ' (importado el ' + esc(fmtDate(meta.t)) + ')';
    else if (window.SAFE_FROM_BUNDLE) from = 'de las canciones incluidas en la web';
    $('safeInfo').innerHTML = '<b>' + n + '</b> canciones, ' + from + '.<br>' +
      (c ? '<b>' + c + '</b> cambio' + (c > 1 ? 's' : '') + ' hecho' + (c > 1 ? 's' : '') + ' en este dispositivo.' : 'Sin cambios en este dispositivo.');
  }
  function open() { msg(''); armed = null; resetLabels(); info(); dlg.hidden = false; }
  function close() { dlg.hidden = true; }
  if ($('safeBtn')) $('safeBtn').onclick = open;
  // Acceso bien visible encima de la lista de canciones (donde estaba el selector de cancioneros)
  const head = $('listHead');
  if (head) {
    const ob = document.createElement('button');
    ob.type = 'button'; ob.className = 'safe-open'; ob.id = 'safeOpen';
    ob.textContent = '📂 Importar / exportar cancionero';
    ob.onclick = open;
    head.parentNode.insertBefore(ob, head);
  }
  $('safeClose').onclick = close; $('safeDone').onclick = close;
  dlg.addEventListener('click', (e) => { if (e.target === dlg) close(); });
  dlg.addEventListener('keydown', (e) => { if (e.key === 'Escape') close(); e.stopPropagation(); });

  // Comprueba que es un cancionero completo (como el de Drive, el de «última versión» o uno exportado)
  function asDoc(d) {
    if (d && d.doc && Array.isArray(d.doc.songs)) d = d.doc;
    if (!d || !Array.isArray(d.lists) || !d.lists.length || !Array.isArray(d.songs) || !d.songs.length) return null;
    const songs = d.songs.filter((s) => s && typeof s.code === 'string' && typeof s.title === 'string' && Array.isArray(s.lines));
    if (!songs.length) return null;
    return {
      formato: 'cancionero-completo', version: 1, rev: d.rev || 0,
      lists: d.lists.filter((l) => l && typeof l.id === 'string'),
      customCats: Array.isArray(d.customCats) ? d.customCats : [],
      selections: d.selections && typeof d.selections === 'object' ? d.selections : {},
      settings: d.settings && typeof d.settings === 'object' ? d.settings : {},
      deleted: Array.isArray(d.deleted) ? d.deleted : [],
      songs
    };
  }
  // Cambios propios que se pierden al importar (las preferencias, tonos y ajustes de pantalla se mantienen)
  const OWN = ['edits', 'notes', 'collections', 'newSongs', 'delSongs', 'songLists', 'marks', 'authors', 'selPending', 'selPending2', 'settingsPending'];
  function install(doc, meta) {
    try {
      store.set('safeBase', doc);
      store.set('safeMeta', meta);
    } catch (e) { msg('No cabe en el almacenamiento del navegador.', true); return; }
    OWN.forEach((k) => { try { localStorage.removeItem('cm:' + k); } catch (e) { /* nada */ } });
    msg('Importado: ' + doc.songs.length + ' canciones. Recargando…');
    setTimeout(() => location.reload(), 600);
  }
  // Si hay cambios propios, el primer toque avisa y el segundo importa
  let armed = null;
  const LABELS = { safeLatest: '⬇ Importar última versión', safeFile: '📄 Importar archivo externo' };
  function resetLabels() { Object.entries(LABELS).forEach(([id, t]) => { $(id).textContent = t; $(id).classList.remove('armed'); }); }
  function confirmFirst(id) {
    const c = changes();
    if (!c || armed === id) { armed = null; resetLabels(); return true; }
    armed = id; resetLabels();
    $(id).textContent = '¿Seguro? Se perderán ' + c + ' cambio' + (c > 1 ? 's' : '') + ' · Pulsa otra vez';
    $(id).classList.add('armed');
    setTimeout(() => { if (armed === id) { armed = null; resetLabels(); } }, 5000);
    return false;
  }

  $('safeLatest').onclick = async () => {
    if (!confirmFirst('safeLatest')) return;
    msg('Descargando la última versión…');
    try {
      const r = await fetch('cancionero-completo.json?t=' + Date.now(), { cache: 'no-store' });
      if (!r.ok) throw new Error('HTTP ' + r.status);
      const doc = asDoc(await r.json());
      if (!doc) { msg('El archivo de la última versión no es válido.', true); return; }
      install(doc, { src: 'latest', t: Date.now() });
    } catch (e) { msg('No se pudo descargar la última versión (¿sin conexión?).', true); }
  };

  $('safeFile').onclick = () => { if (confirmFirst('safeFile')) { $('safeInput').value = ''; $('safeInput').click(); } };
  $('safeInput').onchange = () => {
    const f = $('safeInput').files && $('safeInput').files[0];
    if (!f) return;
    const rd = new FileReader();
    rd.onload = () => {
      let d = null;
      try { d = JSON.parse(rd.result); } catch (e) { msg('«' + f.name + '» no es un archivo de cancionero (.json).', true); return; }
      const doc = asDoc(d);
      if (doc) { install(doc, { src: 'file', name: f.name, t: Date.now() }); return; }
      // archivo antiguo de «Exportar» del editor (solo cambios): se añaden a este cancionero
      if (d && d.formato === 'cancionero-meriba' && A && A.importEdits) {
        const n = A.importEdits(d);
        msg(n ? 'Añadidos ' + n + ' cambios de «' + f.name + '».' : 'No había cambios aplicables en «' + f.name + '».', !n);
        info();
        return;
      }
      msg('«' + f.name + '» no contiene un cancionero.', true);
    };
    rd.onerror = () => msg('No se pudo leer el archivo.', true);
    rd.readAsText(f);
  };

  // Exportar: el cancionero completo tal como se ve en este dispositivo (con los cambios hechos aquí)
  function exportDoc() {
    const doc = A.baseDoc();
    const boot = window.CLOUD_BOOT || {};
    doc.settings = JSON.parse(JSON.stringify(boot.settings || {}));
    doc.deleted = (boot.deleted || []).slice();
    const p = A.pending(), ops = [];
    p.newSongs.forEach((x) => ops.push({ op: 'addSong', code: x.code, song: x }));
    p.addCats.forEach((name) => ops.push({ op: 'addCat', name }));
    p.songs.forEach((x) => ops.push({ op: 'song', code: x.code, title: x.title, lines: x.lines }));
    p.notes.forEach((x) => ops.push({ op: 'note', code: x.code, text: x.text }));
    p.cats.forEach((x) => ops.push({ op: 'cats', code: x.code, categories: x.categories }));
    p.lists.forEach((x) => ops.push({ op: 'songLists', code: x.code, lists: x.lists }));
    p.marks.forEach((x) => ops.push({ op: 'mark', code: x.code, mark: x.mark }));
    p.authors.forEach((x) => ops.push({ op: 'author', code: x.code, author: x.author }));
    p.delCats.forEach((name) => ops.push({ op: 'delCat', name }));
    if (p.settings && typeof p.settings.maxChars === 'number') ops.push({ op: 'settings', maxChars: p.settings.maxChars });
    p.delSongs.forEach((code) => { ops.push({ op: 'delSong', code }); if (!doc.deleted.includes(code)) doc.deleted.push(code); });
    if (p.sel) Object.entries(p.sel).forEach(([list, codes]) => ops.push({ op: 'sel', list, codes }));
    ops.forEach((op) => { try { window.applyCloudOp(doc, op); } catch (e) { /* se ignora ese cambio */ } });
    return Object.assign({ formato: 'cancionero-completo', version: 1, fecha: new Date().toISOString(), origen: 'exportado' }, doc);
  }
  $('safeExport').onclick = async () => {
    if (!A || !A.baseDoc || !window.applyCloudOp) { msg('No se puede exportar.', true); return; }
    const doc = exportDoc();
    const d = new Date(), pad = (n) => String(n).padStart(2, '0');
    const name = 'cancionero-' + d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate()) + '.json';
    const blob = new Blob([JSON.stringify(doc)], { type: 'application/json' });
    // en el móvil, si se puede, se abre el menú de compartir (Guardar en Archivos, enviar…)
    try {
      const file = new File([blob], name, { type: 'application/json' });
      if (navigator.canShare && navigator.canShare({ files: [file] }) && /Android|iPhone|iPad|iPod/i.test(navigator.userAgent)) {
        await navigator.share({ files: [file], title: 'Cancionero' });
        msg('Exportadas ' + doc.songs.length + ' canciones.');
        return;
      }
    } catch (e) { if (e && e.name === 'AbortError') return; }
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob); a.download = name;
    document.body.appendChild(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(a.href), 10000);
    msg('Exportadas ' + doc.songs.length + ' canciones en «' + name + '».');
  };

  // Textos que hablan de Drive
  const RULES = [
    [/Se borrará del cancionero compartido para todos, también de las selecciones\. Si fue un error, se puede recuperar de la copia de seguridad diaria de Drive\./, 'Se borrará solo en este dispositivo (versión segura), también de las selecciones.'],
    [/Se está guardando en Drive; si no hay conexión, se subirá en cuanto vuelva/, 'Cambiada solo en este dispositivo (versión segura)'],
    [/⏳ Guardando en Drive…/, '✎ Editada'],
    [/Descartar los cambios sin guardar en Drive/, 'Descartar mis cambios de esta canción'],
    [/Se guarda en Drive y lo siguen todos\./, 'Se guarda solo en este dispositivo.'],
    [/se guardará en Drive para todos/, 'se guardará solo en este dispositivo'],
    [/Se guarda en Drive para todos/, 'Se guarda solo en este dispositivo']
  ];
  const fix = (t) => {
    if (!t || t.indexOf('Drive') < 0) return t;
    RULES.forEach(([re, rep]) => { t = t.replace(re, rep); });
    return t;
  };
  function fixNode(n) {
    if (n.nodeType === 3) { const v = fix(n.nodeValue); if (v !== n.nodeValue) n.nodeValue = v; return; }
    if (n.nodeType !== 1) return;
    if (n.title) { const v = fix(n.title); if (v !== n.title) n.title = v; }
    const w = document.createTreeWalker(n, NodeFilter.SHOW_TEXT | NodeFilter.SHOW_ELEMENT);
    let x;
    while ((x = w.nextNode())) {
      if (x.nodeType === 3) { const v = fix(x.nodeValue); if (v !== x.nodeValue) x.nodeValue = v; }
      else if (x.title) { const v = fix(x.title); if (v !== x.title) x.title = v; }
    }
  }
  fixNode(document.body);
  new MutationObserver((list) => {
    list.forEach((m) => {
      if (m.type === 'childList') m.addedNodes.forEach(fixNode);
      else fixNode(m.target);
    });
  }).observe(document.body, { childList: true, subtree: true, characterData: true, attributes: true, attributeFilter: ['title'] });
})();
