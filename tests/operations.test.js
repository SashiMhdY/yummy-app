// Les opérations sont rejouées sur la dernière version des fichiers : elles doivent donner
// le même résultat quel que soit le nombre de fois où elles sont appliquées.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { _interne } from '../js/store.js';

const { appliquer, VIDES } = _interne;

test('ajouter un plat au menu, deux fois, ne le met qu’une fois', () => {
  const op = { type: 'repas.ajouter', date: '2026-12-03', moment: 'soir', entree: { id: 'a', r: 'quiche', p: 4 } };
  const d = appliquer('planning', VIDES.planning(), [op, op]);
  assert.deepEqual(d.repas['2026-12-03'].soir, [{ id: 'a', r: 'quiche', p: 4 }]);
});

test('retirer le dernier plat d’un jour efface le jour', () => {
  const d0 = appliquer('planning', VIDES.planning(), [{ type: 'repas.ajouter', date: '2026-12-03', moment: 'midi', entree: { id: 'a', r: 'x', p: 2 } }]);
  const d = appliquer('planning', d0, [{ type: 'repas.retirer', date: '2026-12-03', moment: 'midi', id: 'a' }]);
  assert.deepEqual(d.repas, {});
});

test('appliquer ne modifie pas la version de départ', () => {
  const base = VIDES.planning();
  appliquer('planning', base, [{ type: 'repas.ajouter', date: '2026-12-03', moment: 'midi', entree: { id: 'a', r: 'x', p: 2 } }]);
  assert.deepEqual(base, VIDES.planning());
});

test('retirer un ajout manuel des courses retire aussi sa coche', () => {
  const ops = [
    { type: 'extra.ajouter', semaine: '2026-S49', item: { id: 'x1', nom: 'Café' } },
    { type: 'coche', semaine: '2026-S49', cle: 'x:x1', val: true },
    { type: 'extra.retirer', semaine: '2026-S49', id: 'x1' },
  ];
  const d = appliquer('courses', VIDES.courses(), ops);
  assert.deepEqual(d, VIDES.courses());
});

test('enregistrer une recette garde le favori et la photo déjà enregistrés', () => {
  const photo = { grande: 'photos/q.jpg', mini: 'photos/q-mini.jpg' };
  const base = { version: 1, recettes: [{ id: 'q', nom: 'Quiche', favori: true, photo, ingredients: [] }] };
  // le formulaire a été ouvert avant l'ajout de la photo et ne connaît pas le favori
  const d = appliquer('recettes', base, [{ type: 'recette.enregistrer', recette: { id: 'q', nom: 'Quiche lorraine', ingredients: [] } }]);
  assert.equal(d.recettes[0].nom, 'Quiche lorraine');
  assert.equal(d.recettes[0].favori, true);
  assert.deepEqual(d.recettes[0].photo, photo);
});

test('les recettes restent rangées par nom', () => {
  const base = { version: 1, recettes: [{ id: 'b', nom: 'Blinis', ingredients: [] }] };
  const d = appliquer('recettes', base, [{ type: 'recette.enregistrer', recette: { id: 'a', nom: 'Éclairs', ingredients: [] } }, { type: 'recette.enregistrer', recette: { id: 'c', nom: 'Aïoli', ingredients: [] } }]);
  assert.deepEqual(d.recettes.map((r) => r.id), ['c', 'b', 'a']);
});

test('supprimer un profil efface ses portions', () => {
  let d = appliquer('profils', VIDES.profils(), [
    { type: 'profil.enregistrer', profil: { id: 'p1', nom: 'Alex' } },
    { type: 'conso.regler', date: '2026-12-03', profil: 'p1', entree: 'a', portion: 0.5 },
  ]);
  assert.equal(d.consommations['2026-12-03'].p1.a, 0.5);
  d = appliquer('profils', d, [{ type: 'profil.supprimer', id: 'p1' }]);
  assert.deepEqual(d.profils, []);
  assert.deepEqual(d.consommations['2026-12-03'], {});
});
