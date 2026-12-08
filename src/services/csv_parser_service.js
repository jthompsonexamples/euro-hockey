/**
 * RFC-4180 CSV parsing and hockey-team schema normalization.
 * Reuse this module directly in any ES-module project that needs the same
 * source data parsed without a dependency on the browser or Leaflet.
 */

import { slugify } from './html_utils.js';

const REQUIRED_HEADERS = [
  'Country Name',
  'Tier Category',
  'League Name',
  'League Level',
  'League Scope',
  'Official Website',
  'Team Name',
  'Home Arena',
  'Latitude',
  'Longitude',
];

/**
 * Parse RFC-4180 CSV text, preserving quoted commas and embedded newlines.
 * @param {string} text CSV source text.
 * @returns {string[][]} Parsed rows with fully empty lines omitted.
 */
export function parseCsv(text) {
  return parseCsvWithLines(text).rows;
}

/**
 * Parse CSV while keeping the source line of each logical record for diagnostics.
 * @param {string} source CSV source text.
 * @returns {{rows: string[][], lineNumbers: number[]}} Parsed rows and line numbers.
 */
function parseCsvWithLines(source) {
  const text = String(source ?? '').replace(/^\uFEFF/, '');
  const rows = [];
  const lineNumbers = [];
  let row = [];
  let field = '';
  let inQuotes = false;
  let line = 1;
  let rowStartLine = 1;

  const finishField = () => {
    row.push(field);
    field = '';
  };
  const finishRow = () => {
    finishField();
    if (row.some((value) => value.trim() !== '')) {
      rows.push(row);
      lineNumbers.push(rowStartLine);
    }
    row = [];
    rowStartLine = line + 1;
  };

  for (let index = 0; index < text.length; index += 1) {
    const character = text[index];
    if (inQuotes) {
      if (character === '"') {
        if (text[index + 1] === '"') {
          field += '"';
          index += 1;
        } else {
          inQuotes = false;
        }
      } else {
        field += character;
        if (character === '\n') line += 1;
        if (character === '\r' && text[index + 1] !== '\n') line += 1;
      }
      continue;
    }

    if (character === '"' && field === '') {
      inQuotes = true;
    } else if (character === ',') {
      finishField();
    } else if (character === '\r' || character === '\n') {
      finishRow();
      if (character === '\r' && text[index + 1] === '\n') index += 1;
      line += 1;
      rowStartLine = line;
    } else {
      field += character;
    }
  }

  if (row.length > 0 || field !== '') finishRow();
  return { rows, lineNumbers };
}

/**
 * Normalize CSV records to the application's team shape, reporting invalid rows.
 * @param {string} text CSV source text.
 * @returns {{teams: Array<object>, errors: Array<{line: number, message: string}>}}
 * Parsed teams and row-level validation errors.
 * @throws {Error} If any required schema header is absent.
 */
export function parseTeams(text) {
  const { rows, lineNumbers } = parseCsvWithLines(text);
  if (rows.length === 0) {
    throw new Error(`Missing required column: ${REQUIRED_HEADERS[0]}`);
  }

  const headerPositions = new Map(rows[0].map((name, index) => [name.trim(), index]));
  for (const header of REQUIRED_HEADERS) {
    if (!headerPositions.has(header)) {
      throw new Error(`Missing required column: ${header}`);
    }
  }

  const teams = [];
  const errors = [];
  for (let rowIndex = 1; rowIndex < rows.length; rowIndex += 1) {
    const row = rows[rowIndex];
    const line = lineNumbers[rowIndex] ?? rowIndex + 1;
    const value = (header) => (row[headerPositions.get(header)] ?? '').trim();
    const name = value('Team Name');
    const latText = value('Latitude');
    const lngText = value('Longitude');
    const lat = Number(latText);
    const lng = Number(lngText);

    if (!name) {
      errors.push({ line, message: 'Team Name is required.' });
      continue;
    }
    if (!latText || !Number.isFinite(lat) || lat < -90 || lat > 90) {
      errors.push({ line, message: `Invalid latitude for ${name}.` });
      continue;
    }
    if (!lngText || !Number.isFinite(lng) || lng < -180 || lng > 180) {
      errors.push({ line, message: `Invalid longitude for ${name}.` });
      continue;
    }

    const league = value('League Name');
    teams.push({
      id: slugify(`${league}-${name}`),
      name,
      arena: value('Home Arena'),
      country: value('Country Name'),
      tierCategory: value('Tier Category'),
      league,
      leagueLevel: value('League Level'),
      leagueScope: value('League Scope'),
      leagueWebsite: value('Official Website'),
      lat,
      lng,
    });
  }
  return { teams, errors };
}
