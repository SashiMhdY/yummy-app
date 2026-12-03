import { test } from 'node:test';
import assert from 'node:assert/strict';
import { parPart, listeCourses, rayon, besoins } from '../js/nutrition.js';

const aliments = {
  'Farine de blé tendre ou froment T55': { sous_groupe: 'farines', kcal: 350, proteines: 10, glucides: 72, lipides: 1, fibres: 3, sucres: 1, sel: 0 },
  'Oeuf, cru': { sous_groupe: 'oeufs', kcal: 140, proteines: 12.5, glucides: 0.5, lipides: 10, fibres: 0, sucres: 0, sel: 0.3 },
  'Poivron rouge, cru': { sous_groupe: 'légumes', kcal: 30, proteines: 1, glucides: 5, lipides: 0.3, fibres: 2, sucres: 4, sel: 0 },
  'Eau du robinet': { sous_groupe: 'eaux', kcal: 0, proteines: 0, glucides: 0, lipides: 0, fibres: 0, sucres: 0, sel: 0 },
};
const crepes = {
  nom: 'Crêpes',
  portions: 4,
  ingredients: [
    { nom: 'Farine', quantite: 200, unite: 'g', poids: 200, aliment: 'Farine de blé tendre ou froment T55' },
    { nom: 'Œufs', quantite: 2, unite: 'pièce', poids: 110, aliment: 'Oeuf, cru' },
    { nom: 'Eau', quantite: 100, unite: 'ml', poids: 100, aliment: 'Eau du robinet' },
    { nom: 'Pincée de magie', quantite: 1, unite: 'pièce', poids: null, aliment: null },
  ],
};

test('macros par part, sans l’eau, avec les ingrédients sans valeur signalés', () => {
  const pp = parPart(crepes, aliments);
  assert.equal(Math.round(pp.kcal), Math.round((350 * 2 + 140 * 1.1) / 4));
  assert.deepEqual(pp.manquants, ['Pincée de magie']);
});

test('le calcul gardé en mémoire est refait si la table change', () => {
  const a = parPart(crepes, aliments);
  assert.equal(parPart(crepes, aliments), a);
  const autre = { ...aliments, 'Oeuf, cru': { ...aliments['Oeuf, cru'], kcal: 0 } };
  assert.notEqual(parPart(crepes, autre).kcal, a.kcal);
});

test('liste de courses : quantités additionnées, pièces arrondies au-dessus, œufs en pièces', () => {
  const poivrons = { nom: 'Poivrons farcis', portions: 2, ingredients: [{ nom: 'Poivron rouge', quantite: 1.4, unite: 'pièce', poids: 200, aliment: 'Poivron rouge, cru' }] };
  const l = listeCourses([{ recette: crepes, parts: 8 }, { recette: poivrons, parts: 2 }], aliments);
  const art = Object.fromEntries(l.map((a) => [a.nom, a]));
  assert.deepEqual(art.Farine.qte, { unite: 'g', val: 400 });
  assert.deepEqual(art['Œufs'].qte, { unite: 'pièce', val: 4 });
  assert.deepEqual(art['Poivron rouge'].qte, { unite: 'pièce', val: 2 });
  assert.equal(art.Eau, undefined);
});

test('rayons : œufs à la crèmerie, poivron aux fruits et légumes', () => {
  assert.equal(rayon('Oeuf, cru', aliments), 'cremerie');
  assert.equal(rayon('Poivron rouge, cru', aliments), 'fruits-legumes');
  assert.equal(rayon('', aliments), 'autres');
});

test('besoins : il manque la taille pour un adulte', () => {
  assert.deepEqual(besoins({ age: 40, poids: 70 }).manque, ['la taille']);
  assert.ok(besoins({ age: 40, poids: 70, taille: 175, sexe: 'homme', activite: 1.6 }).kcal > 2000);
});
