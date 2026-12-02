#!/usr/bin/env node
// Crea cancionero-completo.json: las canciones de los tres cancioneros (Meribá, Parroquia y Adoración)
// fusionadas en un solo archivo. Es lo que importa «Importar última versión» en la versión segura.
//
// Uso: node tools/completo.js [drive.json]
//   - Con drive.json (respuesta de la URL del script de Drive, «?rev=»): se usa esa versión, la más reciente.
//   - Sin él: se usan los archivos songs*.js del repositorio (con los autores de authors-seed.js).
'use strict';
const fs = require('fs');
const path = require('path');
const vm = require('vm');

const root = path.join(__dirname, '..');
const out = path.join(root, 'cancionero-completo.json');
let doc = null, source = 'repositorio';

const arg = process.argv[2];
if (arg && fs.existsSync(arg)) {
  try {
    const d = JSON.parse(fs.readFileSync(arg, 'utf8'));
    const x = d && d.doc ? d.doc : d;
    if (x && Array.isArray(x.songs) && x.songs.length && Array.isArray(x.lists) && x.lists.length) { doc = x; source = 'drive'; if (!doc.rev && d.rev) doc.rev = d.rev; }
  } catch (e) { /* no válido */ }
  if (!doc) { console.error(arg + ' no contiene el cancionero de Drive: no se cambia nada.'); process.exit(1); }
} else if (arg) { console.error('No existe ' + arg + ': no se cambia nada.'); process.exit(1); }

if (!doc) {
  const ctx = { window: {} };
  vm.createContext(ctx);
  ['songs.js', 'songs-parroquia.js', 'songs-adoracion.js', 'authors-seed.js'].forEach((f) =>
    vm.runInContext(fs.readFileSync(path.join(root, f), 'utf8'), ctx, { filename: f }));
  const w = ctx.window;
  const seed = (w.SEED_AUTHORS && w.SEED_AUTHORS.items) || {};
  doc = {
    lists: w.LISTS,
    songs: w.SONGS.map((s) => {
      const o = Object.assign({}, s);
      if (!o.list) o.list = w.LISTS[0].id;
      if (!o.author && seed[o.code]) o.author = seed[o.code];
      return o;
    })
  };
}

// Solo lo que hace falta para el cancionero (sin registro de cambios ni multimedia de Drive)
const clean = {
  formato: 'cancionero-completo',
  version: 1,
  fecha: new Date().toISOString(),
  origen: source,
  rev: doc.rev || 0,
  lists: doc.lists,
  customCats: Array.isArray(doc.customCats) ? doc.customCats : [],
  selections: doc.selections && typeof doc.selections === 'object' ? doc.selections : {},
  settings: doc.settings && typeof doc.settings === 'object' ? doc.settings : {},
  deleted: Array.isArray(doc.deleted) ? doc.deleted : [],
  songs: doc.songs
};
const json = JSON.stringify(clean);
// no reescribir el archivo si las canciones no han cambiado (solo cambiaría la fecha)
try {
  const prev = JSON.parse(fs.readFileSync(out, 'utf8'));
  const strip = (d) => JSON.stringify(Object.assign({}, d, { fecha: '' }));
  if (strip(prev) === strip(clean)) { console.log('Sin cambios (' + source + ').'); process.exit(0); }
} catch (e) { /* no existe todavía */ }
fs.writeFileSync(out, json + '\n');
console.log('cancionero-completo.json: ' + clean.songs.length + ' canciones de ' + clean.lists.length + ' cancioneros (' + source + ').');
