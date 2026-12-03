// Le texte des recettes est affiché en HTML : il doit être échappé avant toute mise en forme.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { md } from '../js/md.js';

test('le HTML du texte est échappé', () => {
  assert.equal(md('<img src=x onerror=alert(1)>'), '<p>&lt;img src=x onerror=alert(1)&gt;</p>');
});

test('seuls les liens http et https deviennent des liens', () => {
  assert.match(md('[site](https://exemple.fr)'), /<a href="https:\/\/exemple.fr" target="_blank" rel="noopener">site<\/a>/);
  assert.doesNotMatch(md('[piège](javascript:alert(1))'), /<a /);
});

test('listes numérotées, gras et encadrés', () => {
  assert.equal(md('1. Mélanger\n2. **Cuire**'), '<ol>\n<li>Mélanger</li>\n<li><strong>Cuire</strong></li>\n</ol>');
  assert.match(md('> [!tip] 💡\n> Astuce'), /<aside class="callout">/);
});
