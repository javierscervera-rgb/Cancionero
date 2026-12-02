// Versión segura (?seguro=1 o /seguro/): nada se guarda en Drive; los cambios se quedan solo en este dispositivo.
// cloudboot.js ya ha separado el almacenamiento y quitado la conexión con Drive; aquí solo se adapta la interfaz.
(function () {
  'use strict';
  if (!window.SAFE_MODE) return;

  // Aviso fijo en la cabecera
  const actions = document.querySelector('.top-actions');
  if (actions) {
    const b = document.createElement('span');
    b.className = 'pill safe-badge';
    b.innerHTML = '🔒<span class="sb-t">&nbsp;Seguro</span>';
    b.title = 'Versión segura: no se guarda nada en Drive. Todos los cambios se quedan solo en este dispositivo.';
    actions.insertBefore(b, actions.firstChild);
  }
  document.title = 'Cancionero (seguro)';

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
