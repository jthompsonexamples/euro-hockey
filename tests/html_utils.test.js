import assert from 'node:assert/strict';
import test from 'node:test';
import { escapeHtml, slugify } from '../src/services/html_utils.js';

test('escapeHtml encodes all HTML-sensitive characters', () => {
  assert.equal(escapeHtml(`<a title="x">&'`), '&lt;a title=&quot;x&quot;&gt;&amp;&#39;');
  assert.equal(escapeHtml(null), '');
});

test('slugify strips diacritics and normalizes punctuation and whitespace', () => {
  assert.equal(slugify('Färjestad BK / Växjö'), 'farjestad-bk-vaxjo');
  assert.equal(slugify('  Équipe—No. 1  '), 'equipe-no-1');
});
