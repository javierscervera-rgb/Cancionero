// Arranque: si este dispositivo ya tiene una copia del cancionero compartido (Google Drive),
// se usa en lugar de las canciones incluidas en la web. cloud.js la actualiza después.
//
// Versión segura (?seguro=1 o /seguro/): no se conecta a Drive y todo se guarda solo en este
// dispositivo, aparte de la versión normal (claves «cms:» en vez de «cm:»), para que nada de lo
// que se cambie aquí llegue nunca a Drive, ni siquiera al abrir después la versión normal.
(function () {
  'use strict';
  const SAFE = window.SAFE_MODE = new URLSearchParams(location.search).has('seguro');
  if (SAFE) {
    document.documentElement.classList.add('safe-mode');
    const S = Storage.prototype, get = S.getItem, set = S.setItem, del = S.removeItem;
    const map = (st, k) => (st === window.localStorage && typeof k === 'string' && k.indexOf('cm:') === 0 ? 'cms:' + k.slice(3) : k);
    S.getItem = function (k) { return get.call(this, map(this, k)); };
    S.setItem = function (k, v) { return set.call(this, map(this, k), v); };
    S.removeItem = function (k) { return del.call(this, map(this, k)); };
    // canciones de partida: el cancionero importado en la versión segura (panel 📂) o, si no hay,
    // la última copia de Drive que tenga este dispositivo (solo se lee)
    const read = (k) => { try { return JSON.parse(get.call(window.localStorage, k)); } catch (e) { return null; } };
    const ok = (d) => d && Array.isArray(d.songs) && d.songs.length && Array.isArray(d.lists) && d.lists.length;
    window.SAFE_BASE = ok(read('cms:safeBase')) ? read('cms:safeBase') : read('cm:cloud');
  }
  // Versión segura: un solo cancionero con todas las canciones y las colecciones fusionadas
  // (las que se llaman igual, sin contar mayúsculas, acentos ni símbolos, son una sola).
  function mergeLists(d) {
    const key = (c) => String(c).normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/[^a-z0-9ñ]+/g, '');
    const nice = (c) => (c === c.toUpperCase() && c !== c.toLowerCase() ? c.charAt(0) + c.slice(1).toLowerCase() : c);
    const canon = {}; // clave -> nombre que se muestra
    const add = (c) => {
      if (typeof c !== 'string' || !c.trim()) return null;
      const k = key(c) || c;
      // se prefiere el nombre que no está todo en mayúsculas
      if (!canon[k] || (canon[k] === canon[k].toUpperCase() && c !== c.toUpperCase())) canon[k] = c;
      return k;
    };
    const order = [];
    (d.lists || []).forEach((l) => (l.cats || []).forEach((c) => { const k = add(c); if (k && !order.includes(k)) order.push(k); }));
    (d.customCats || []).forEach(add);
    (d.songs || []).forEach((s) => (s.categories || []).forEach(add));
    const name = (c) => { const k = typeof c === 'string' ? key(c) || c : null; return k && canon[k] ? nice(canon[k]) : c; };
    const uniq = (a) => a.filter((c, i) => c && a.indexOf(c) === i);
    const sel = [];
    Object.values(d.selections || {}).forEach((codes) => (Array.isArray(codes) ? codes : []).forEach((c) => { if (!sel.includes(c)) sel.push(c); }));
    // colecciones propias de este dispositivo (versión segura): mismos nombres
    try {
      const own = JSON.parse(localStorage.getItem('cm:collections'));
      if (own && own.songs && typeof own.songs === 'object') {
        Object.keys(own.songs).forEach((code) => { if (Array.isArray(own.songs[code])) own.songs[code] = uniq(own.songs[code].map(name)); });
        localStorage.setItem('cm:collections', JSON.stringify(own));
      }
    } catch (e) { /* nada */ }
    return Object.assign({}, d, {
      lists: [{ id: 'todo', name: 'Cancionero', cats: order.map((k) => nice(canon[k])) }],
      customCats: uniq((d.customCats || []).map(name)),
      selections: { todo: sel },
      songs: (d.songs || []).map((s) => {
        const o = Object.assign({}, s, { list: 'todo', categories: uniq((s.categories || []).map(name)) });
        delete o.lists;
        return o;
      })
    });
  }
  window.CLOUD_URL = SAFE ? '' : 'https://script.google.com/macros/s/AKfycbyqMIX5rAA4rqAb_TrbIkUfMqlX8zwH5KMLIw3pSF12DIj329Md5vkbMCjzA35iP_MsCQ/exec';
  // canciones incluidas en la web: las que aún no estén en Drive se suben (cloud.js)
  // las de songs.js no llevan «list»: son del Cancionero Meribá (si no, Drive las pondría en el primer cancionero)
  try { window.BUNDLE_SONGS = JSON.parse(JSON.stringify(window.SONGS || [])).map((x) => { if (x && !x.list) x.list = 'meriba'; return x; }); } catch (e) { window.BUNDLE_SONGS = []; }
  try { window.BUNDLE_LISTS = JSON.parse(JSON.stringify(window.LISTS || [])); } catch (e) { window.BUNDLE_LISTS = []; }
  let doc = null;
  if (SAFE) {
    doc = window.SAFE_BASE;
    if (!(doc && Array.isArray(doc.songs) && doc.songs.length && Array.isArray(doc.lists) && doc.lists.length)) {
      doc = { lists: JSON.parse(JSON.stringify(window.BUNDLE_LISTS)), songs: JSON.parse(JSON.stringify(window.BUNDLE_SONGS)) };
      window.SAFE_FROM_BUNDLE = true;
    }
    doc = mergeLists(doc);
    // copia intacta del cancionero de partida (safe.js la vuelve a cargar para incluir las canciones nuevas propias)
    try { window.SAFE_PRISTINE = doc ? JSON.parse(JSON.stringify(doc)) : null; } catch (e) { window.SAFE_PRISTINE = null; }
  }
  else try { doc = JSON.parse(localStorage.getItem('cm:cloud')); } catch (e) { doc = null; }
  if (doc && Array.isArray(doc.songs) && doc.songs.length && Array.isArray(doc.lists) && doc.lists.length) {
    window.SONGS = doc.songs;
    window.LISTS = doc.lists;
    window.CLOUD_CATS = Array.isArray(doc.customCats) ? doc.customCats : [];
    window.CLOUD_SETTINGS = doc.settings && typeof doc.settings === 'object' ? doc.settings : {};
    window.CLOUD_SEL = doc.selections && typeof doc.selections === 'object' ? doc.selections : {};
    window.CLOUD_MEDIA = Array.isArray(doc.media) ? doc.media : [];
    window.CLOUD_SEL_OLD = Array.isArray(doc.selection) ? doc.selection : null; // formato antiguo (una sola)
  } else doc = null;
  window.CLOUD_BOOT = doc;

  // Mismo cambio que hace el script en Drive, aplicado a una copia local del cancionero
  // (lo usan cloud.js y, en la versión segura, safe.js para exportar)
  window.applyCloudOp = function applyOp(doc, r) {
    const find = (code) => doc.songs.find((x) => x.code === code);
    let s;
    switch (r.op) {
      case 'song': s = find(r.code); if (s) { s.title = r.title; s.lines = r.lines.slice(); } break;
      case 'note': s = find(r.code); if (s) { if (r.text) s.comment = r.text; else delete s.comment; } break;
      case 'cats': s = find(r.code); if (s) s.categories = r.categories.slice(); break;
      case 'songLists': s = find(r.code); if (s) s.lists = r.lists.slice(); break;
      case 'marks': (r.items || []).forEach((it) => { const x = find(it.code); if (x) { if (it.mark && it.mark !== x.code) x.mark = it.mark; else delete x.mark; } }); break;
      case 'seed':
        doc.seeds = doc.seeds || {}; doc.seeds[r.id] = true;
        (r.authors || []).forEach((it) => { const x = find(it.code); if (x && !x.author && it.author) x.author = it.author; });
        break;
      case 'author': s = find(r.code); if (s) { if (r.author) s.author = r.author; else delete s.author; } break;
      case 'mark': s = find(r.code); if (s) { if (r.mark) s.mark = r.mark; else delete s.mark; } break;
      case 'addSong': {
        if (find(r.song.code)) break;
        let at = -1;
        doc.songs.forEach((x, k) => { if (x.list === r.song.list) at = k; });
        const ns = { code: r.song.code, title: r.song.title, lines: r.song.lines.slice(), variants: [], categories: r.song.categories.slice(), list: r.song.list };
        if (r.song.author) ns.author = r.song.author;
        if (at < 0) doc.songs.push(ns); else doc.songs.splice(at + 1, 0, ns);
        break;
      }
      case 'delSong':
        if (!find(r.code)) break;
        doc.songs = doc.songs.filter((x) => x.code !== r.code);
        doc.deleted = doc.deleted || []; if (!doc.deleted.includes(r.code)) doc.deleted.push(r.code);
        if (doc.selections) Object.keys(doc.selections).forEach((l) => { doc.selections[l] = (doc.selections[l] || []).filter((c) => c !== r.code); });
        break;
      case 'settings': doc.settings = doc.settings || {}; doc.settings.maxChars = r.maxChars; break;
      case 'listCats': (doc.lists || []).forEach((l) => { if (l.id === r.list) l.cats = r.cats.slice(); }); break;
      case 'sel': doc.selections = doc.selections || {}; delete doc.selection; doc.selections[r.list] = r.codes.slice(); break;
      case 'addCat': doc.customCats = doc.customCats || []; if (!doc.customCats.includes(r.name)) doc.customCats.push(r.name); break;
      case 'catLists':
        (doc.lists || []).forEach((l) => { l.cats = l.cats || []; const has = l.cats.includes(r.name), want = r.lists.includes(l.id); if (want && !has) l.cats.push(r.name); if (!want && has) l.cats = l.cats.filter((c) => c !== r.name); });
        doc.customCats = (doc.customCats || []).filter((c) => c !== r.name);
        break;
      case 'delCat':
        (doc.lists || []).forEach((l) => { l.cats = (l.cats || []).filter((c) => c !== r.name); });
        doc.customCats = (doc.customCats || []).filter((c) => c !== r.name);
        doc.songs.forEach((x) => { x.categories = (x.categories || []).filter((c) => c !== r.name); });
        break;
    }
  };
})();
