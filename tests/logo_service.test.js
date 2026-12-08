import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import test from 'node:test';
import { parseTeams } from '../src/services/csv_parser_service.js';
import {
  buildFallbackCrestSvg,
  normalizeLogoManifest,
  resolveTeamLogo,
} from '../src/services/logo_service.js';

const ROOT = new URL('../', import.meta.url);

test('the manifest covers every exact Stage 1 team name', async () => {
  const [csv, manifestText] = await Promise.all([
    readFile(new URL('src/data/hockey_data_sweden.csv', ROOT), 'utf8'),
    readFile(new URL('src/data/team_logos.json', ROOT), 'utf8'),
  ]);
  const names = new Set(parseTeams(csv).teams.map((team) => team.name));
  const manifest = normalizeLogoManifest(JSON.parse(manifestText));
  assert.equal(Object.keys(manifest.teams).length, 103);
  assert.deepEqual([...names].filter((name) => !manifest.teams[name]), []);
});

test('missing entries and empty logo URLs receive stable fallback metadata', async () => {
  const manifestText = await readFile(new URL('src/data/team_logos.json', ROOT), 'utf8');
  const manifest = normalizeLogoManifest(JSON.parse(manifestText));
  const missing = resolveTeamLogo({}, { name: 'Åre Hockey Club' });
  assert.equal(missing.logoUrl, null);
  assert.equal(missing.monogram, 'ÅHC');
  assert.match(missing.crestColor, /^#[\da-f]{6}$/i);

  const emptyEntry = Object.values(manifest.teams).find((entry) => !entry.logoUrl);
  assert.ok(emptyEntry);
  const emptyName = Object.keys(manifest.teams).find((name) => manifest.teams[name] === emptyEntry);
  assert.equal(resolveTeamLogo(manifest, { name: emptyName }).logoUrl, null);
});

test('fallback crest safely escapes monogram text in SVG markup', () => {
  const svg = buildFallbackCrestSvg({ monogram: '<&"', crestColor: '#667788' });
  assert.match(svg, /&lt;&amp;&quot;/);
  assert.doesNotMatch(svg, /<text[^>]*><&"/);
});

test('manifest URLs and colors are validated before use', () => {
  const logo = resolveTeamLogo({ Unsafe: { logoUrl: 'javascript:alert(1)', crestColor: 'red' } }, { name: 'Unsafe' });
  assert.equal(logo.logoUrl, null);
  assert.match(logo.crestColor, /^#[\da-f]{6}$/i);
});
