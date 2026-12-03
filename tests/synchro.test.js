// Synchronisation avec GitHub : on simule le dépôt de données en mémoire.
import { test, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import { store } from '../js/store.js';
import { Depot, ErreurGitHub, shaBlob } from '../js/github.js';

// Faux dépôt : garde le texte des fichiers et note chaque appel.
function fauxDepot(fichiers = {}) {
  const appels = [];
  const d = {
    appels,
    fichiers,
    echecs: {}, // chemin -> erreur à lever à l'écriture
    lenteur: {}, // chemin -> promesse à attendre avant de répondre à une lecture
    async lire(chemin, shaConnu) {
      appels.push(`lire ${chemin}${shaConnu ? ' (si changé)' : ''}`);
      const texte = fichiers[chemin] ?? null;
      const sha = texte == null ? null : await shaBlob(texte);
      if (d.lenteur[chemin]) await d.lenteur[chemin];
      if (shaConnu && sha === shaConnu) return { inchange: true };
      return { texte, sha };
    },
    async ecrire(chemin, texte, sha, msg) {
      appels.push(`écrire ${chemin}`);
      if (d.echecs[chemin]) throw d.echecs[chemin];
      const actuel = fichiers[chemin] == null ? null : await shaBlob(fichiers[chemin]);
      if (actuel !== (sha || null)) throw new ErreurGitHub('Conflit', { statut: 409, conflit: true });
      fichiers[chemin] = texte;
      return shaBlob(texte);
    },
  };
  return d;
}

const json = (o) => `${JSON.stringify(o, null, 1)}\n`;
const repas = (id) => ({ type: 'repas.ajouter', date: '2026-12-03', moment: 'soir', entree: { id, r: 'quiche', p: 4 } });

let depot;
beforeEach(async () => {
  depot = fauxDepot({ 'data/planning.json': json({ version: 1, repas: {} }), 'data/courses.json': json({ version: 1, coches: {}, extras: {} }) });
  store.config = { owner: 'o', repo: 'r', token: 'github_pat_test' };
  store.depot = () => depot;
  store.serveur = {};
  store.file = [];
  store.ecritures = {};
  store.envoiEnCours = false;
  await store.rafraichir(['planning', 'courses']);
  depot.appels.length = 0;
});

test('une relecture sans changement ne retélécharge rien', async () => {
  await store.rafraichir(['planning']);
  assert.deepEqual(depot.appels, ['lire data/planning.json (si changé)']);
});

test('un changement est écrit directement, sans relire le fichier', async () => {
  store.file.push({ doc: 'planning', ...repas('a') });
  await store.envoyer();
  assert.deepEqual(depot.appels, ['écrire data/planning.json']);
  assert.equal(store.file.length, 0);
  assert.ok(JSON.parse(depot.fichiers['data/planning.json']).repas['2026-12-03'].soir.length === 1);
});

test('en cas de conflit, le fichier est relu et le changement rejoué sur la dernière version', async () => {
  // un autre téléphone a ajouté un plat entre-temps
  depot.fichiers['data/planning.json'] = json({ version: 1, repas: { '2026-12-04': { midi: [{ id: 'z', r: 'soupe', p: 2 }] } } });
  store.file.push({ doc: 'planning', ...repas('a') });
  await store.envoyer();
  assert.deepEqual(depot.appels, ['écrire data/planning.json', 'lire data/planning.json', 'écrire data/planning.json']);
  const r = JSON.parse(depot.fichiers['data/planning.json']).repas;
  assert.ok(r['2026-12-04'] && r['2026-12-03'], 'les deux plats sont gardés');
});

test('un fichier en échec ne bloque pas l’envoi des autres', async () => {
  depot.echecs['data/planning.json'] = new ErreurGitHub('GitHub a répondu avec une erreur (500).', { statut: 500 });
  store.file.push({ doc: 'planning', ...repas('a') }, { doc: 'courses', type: 'coche', semaine: '2026-S49', cle: 'a:Oeuf, cru', val: true });
  await store.envoyer();
  assert.equal(store.sync.etat, 'erreur');
  assert.deepEqual(store.file.map((o) => o.doc), ['planning'], 'seul le changement du menu reste en attente');
  assert.ok(JSON.parse(depot.fichiers['data/courses.json']).coches['2026-S49']);
});

test('une lecture commencée avant un envoi ne remet pas l’ancienne version à l’écran', async () => {
  depot.fichiers['data/planning.json'] = json({ version: 1, repas: { '2026-12-01': { midi: [{ id: 'y', r: 'x', p: 1 }] } } });
  let liberer;
  depot.lenteur['data/planning.json'] = new Promise((r) => (liberer = r));
  const lecture = store.rafraichir(['planning']); // lecture lente, en route
  await new Promise((r) => setTimeout(r, 10));
  delete depot.lenteur['data/planning.json'];
  store.file.push({ doc: 'planning', ...repas('a') });
  await store.envoyer();
  liberer();
  await lecture;
  assert.ok(store.local.planning.repas['2026-12-03'], 'le plat ajouté est toujours affiché');
});

test('SHA git d’un texte (identique à git hash-object)', async () => {
  assert.equal(await shaBlob('hello\n'), 'ce013625030ba8dba906f756967f9e9ca394464a');
});

test('Depot.lire demande « seulement s’il a changé » et comprend la réponse 304', async () => {
  const vu = [];
  globalThis.fetch = async (url, opts) => {
    vu.push(opts.headers['If-None-Match']);
    return new Response(null, { status: 304 });
  };
  const d = new Depot({ owner: 'o', repo: 'r', token: 't' });
  assert.deepEqual(await d.lire('data/planning.json', 'abc'), { inchange: true });
  assert.deepEqual(vu, ['"abc"']);
});
