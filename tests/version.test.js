// Le service worker sert l'app depuis son cache : il faut changer CACHE à chaque version
// et y lister tous les fichiers de l'app, sinon les téléphones gardent l'ancienne version
// ou n'ont pas tout hors ligne.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync, existsSync, statSync } from 'node:fs';
import { join } from 'node:path';

const racine = new URL('..', import.meta.url).pathname;
const sw = readFileSync(join(racine, 'sw.js'), 'utf8');
const fichiers = [...sw.matchAll(/^\s*'\.\/([^']*)',$/gm)].map((m) => m[1]);
const tous = (dossier) =>
  readdirSync(join(racine, dossier)).flatMap((f) => {
    const p = `${dossier}/${f}`;
    return statSync(join(racine, p)).isDirectory() ? tous(p) : [p];
  });

test('le numéro du cache est celui de la version affichée dans les réglages', () => {
  const version = readFileSync(join(racine, 'js/views/reglages.js'), 'utf8').match(/VERSION = '([^']+)'/)[1];
  const cache = sw.match(/const CACHE = '([^']+)'/)[1];
  assert.equal(cache, `yummy-app-${version}`);
});

test('tous les fichiers de l’app sont mis en cache pour le hors-ligne', () => {
  const attendus = [...tous('js'), ...tous('css'), ...tous('fonts').filter((f) => f.endsWith('.woff2')), 'data/aliments.json', 'index.html', 'manifest.webmanifest'];
  for (const f of attendus) assert.ok(fichiers.includes(f), `${f} manque dans FICHIERS (sw.js)`);
});

test('chaque fichier listé dans sw.js existe', () => {
  for (const f of fichiers.filter(Boolean)) assert.ok(existsSync(join(racine, f)), `${f} est listé dans sw.js mais n’existe pas`);
});

test('les polices préchargées existent, sont utilisées et mises en cache', () => {
  const index = readFileSync(join(racine, 'index.html'), 'utf8');
  const css = readFileSync(join(racine, 'css/app.css'), 'utf8');
  for (const [, f] of index.matchAll(/rel="preload" href="([^"]+)"/g)) {
    assert.ok(existsSync(join(racine, f)), `${f} n’existe pas`);
    assert.ok(fichiers.includes(f), `${f} préchargée mais absente de sw.js`);
    assert.ok(css.includes(f), `${f} préchargée mais absente du CSS`);
  }
});
