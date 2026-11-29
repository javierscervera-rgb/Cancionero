// Modo OBS: abrir la web con ?obs=1&sala=CODIGO (p. ej. como fuente «Navegador» de OBS).
// Entra sola en la sala como «Recibir» y muestra solo la letra, a pantalla completa, sin botones.
// Opciones: &fondo=transparente (letra encima de la cámara) · &nombre=OBS (nombre en la sala).
(function () {
  'use strict';
  const q = new URLSearchParams(location.search);
  if (!q.has('obs')) return;
  const root = document.documentElement;
  root.classList.add('obs-mode');
  if (/^transp/i.test(q.get('fondo') || '')) root.classList.add('obs-transparent');
  const name = (q.get('nombre') || 'OBS').slice(0, 40);
  let tries = 0;
  (function start() {
    if (!window.Live || !window.Live.join || !window.ScreenMode || !document.getElementById('liveBtn')) { if (tries++ < 100) setTimeout(start, 100); return; }
    const lp = document.getElementById('livePanel'); if (lp) lp.hidden = true;
    window.Live.join('receptor', name);
    window.ScreenMode.openClean();
  })();
  // si se desconecta o se cierra la pantalla por error, se vuelve a poner sola
  setInterval(() => {
    if (!window.Live || !window.ScreenMode || !document.getElementById('liveBtn')) return;
    if (!window.Live.receiving()) window.Live.join('receptor', name);
    if (!window.ScreenMode.isClean()) window.ScreenMode.openClean();
  }, 5000);
})();
