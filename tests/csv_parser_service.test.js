import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import test from 'node:test';
import { parseCsv, parseTeams } from '../src/services/csv_parser_service.js';

const HEADER = 'Country Name,Tier Category,League Name,League Level,League Scope,Official Website,Team Name,Home Arena,Latitude,Longitude';
const ROOT = new URL('../', import.meta.url);

test('parseCsv handles commas, multiline fields, escaped quotes, CRLF, BOM, and empty lines', () => {
  const csv = `\uFEFFname,notes\r\n"Team, One","first line\r\nsecond ""quoted"" line"\r\n\r\nPlain,Value\r\n`;
  assert.deepEqual(parseCsv(csv), [
    ['name', 'notes'],
    ['Team, One', 'first line\r\nsecond "quoted" line'],
    ['Plain', 'Value'],
  ]);
});

test('parseCsv supports LF and does not add a record for a trailing newline', () => {
  assert.deepEqual(parseCsv('a,b\n1,2\n'), [['a', 'b'], ['1', '2']]);
});

test('parseTeams maps schema by header name and reports invalid records', () => {
  const reorderedHeader = 'Team Name,Longitude,Latitude,Home Arena,Official Website,League Scope,League Level,League Name,Tier Category,Country Name';
  const csv = `${reorderedHeader}\r\nValid Team,12,56,Arena,https://example.test,Domestic,Top Tier,League,Tier 1,Sweden\r\n,12,56,Arena,url,Domestic,Top Tier,League,Tier 1,Sweden\r\nBad Latitude,181,91,Arena,url,Domestic,Top Tier,League,Tier 1,Sweden\r\nMissing Latitude,12,,Arena,url,Domestic,Top Tier,League,Tier 1,Sweden\r\nMissing Longitude,,56,Arena,url,Domestic,Top Tier,League,Tier 1,Sweden\r\n`;
  const result = parseTeams(csv);
  assert.equal(result.teams.length, 1);
  assert.equal(result.teams[0].id, 'league-valid-team');
  assert.equal(result.teams[0].country, 'Sweden');
  assert.equal(result.teams[0].lat, 56);
  assert.deepEqual(result.errors, [
    { line: 3, message: 'Team Name is required.' },
    { line: 4, message: 'Invalid latitude for Bad Latitude.' },
    { line: 5, message: 'Invalid latitude for Missing Latitude.' },
    { line: 6, message: 'Invalid longitude for Missing Longitude.' },
  ]);
});

test('parseTeams rejects missing required headers by name', () => {
  assert.throws(
    () => parseTeams('Country Name,Team Name\nSweden,Example\n'),
    /Missing required column: Tier Category/,
  );
});

test('the Stage 1 CSV parses to 103 valid teams without errors', async () => {
  const csv = await readFile(new URL('src/data/hockey_data_sweden.csv', ROOT), 'utf8');
  const { teams, errors } = parseTeams(csv);
  assert.equal(teams.length, 103);
  assert.deepEqual(errors, []);
});

test('fully empty data rows are ignored during team normalization', () => {
  const csv = `${HEADER}\n\nSweden,Tier 1,League,Top Tier,Domestic,https://example.test,Team,Arena,56,12\n\n`;
  const result = parseTeams(csv);
  assert.equal(result.teams.length, 1);
  assert.deepEqual(result.errors, []);
});
