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
    // canciones de partida: la última copia de Drive que tenga este dispositivo (solo se lee)
    try { window.SAFE_BASE = JSON.parse(get.call(window.localStorage, 'cm:cloud')); } catch (e) { window.SAFE_BASE = null; }
  }
  window.CLOUD_URL = SAFE ? '' : 'https://script.google.com/macros/s/AKfycbyqMIX5rAA4rqAb_TrbIkUfMqlX8zwH5KMLIw3pSF12DIj329Md5vkbMCjzA35iP_MsCQ/exec';
  // canciones incluidas en la web: las que aún no estén en Drive se suben (cloud.js)
  try { window.BUNDLE_SONGS = JSON.parse(JSON.stringify(window.SONGS || [])); } catch (e) { window.BUNDLE_SONGS = []; }
  try { window.BUNDLE_LISTS = JSON.parse(JSON.stringify(window.LISTS || [])); } catch (e) { window.BUNDLE_LISTS = []; }
  let doc = null;
  if (SAFE) doc = window.SAFE_BASE;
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
})();
