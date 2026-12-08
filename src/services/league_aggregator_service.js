/**
 * League grouping, metadata aggregation, palette assignment, and map bounds.
 * Reuse this pure module in other projects to summarize teams without Leaflet.
 */

import { slugify } from './html_utils.js';

const DEFAULT_PALETTE = {
  Sweden: ['#6f91a0', '#668796', '#7d9daa'],
  Switzerland: ['#ad7779', '#987779', '#a88778'],
};
const FALLBACK_COLORS = [
  '#77929a', '#aa8275', '#7f8d78', '#8a8197', '#a18b67', '#6c8e89',
  '#9d7486', '#7c879d', '#a08068', '#738b74', '#8b7f70', '#6e889b',
];

/**
 * Aggregate teams into deterministic, sorted league summaries.
 * @param {Array<object>} teams Team records returned by parseTeams.
 * @param {{palette?: object}} [options] Optional country-to-colors palette.
 * @returns {Array<object>} Sorted league summaries with bounds and colors.
 */
export function aggregateLeagues(teams, { palette = DEFAULT_PALETTE } = {}) {
  const grouped = new Map();
  for (const team of teams) {
    if (!grouped.has(team.league)) grouped.set(team.league, []);
    grouped.get(team.league).push(team);
  }

  const leagues = [...grouped.entries()].map(([name, leagueTeams]) => {
    const first = leagueTeams[0];
    const levelRank = rankLevel(first.leagueLevel);
    const sortedTeams = [...leagueTeams].sort((left, right) => left.name.localeCompare(right.name));
    const latitudes = sortedTeams.map((team) => team.lat);
    const longitudes = sortedTeams.map((team) => team.lng);
    const countryPalette = palette[first.country];
    const color = Array.isArray(countryPalette) && countryPalette.length
      ? countryPalette[Math.min(Math.max(levelRank - 1, 0), countryPalette.length - 1)]
      : FALLBACK_COLORS[stableHash(first.country || name) % FALLBACK_COLORS.length];
    const abbreviation = name.match(/\(([^)]+)\)/)?.[1]?.trim();

    return {
      id: slugify(name),
      name,
      shortName: abbreviation || name,
      country: first.country,
      tierCategory: first.tierCategory,
      level: first.leagueLevel,
      levelRank,
      scope: first.leagueScope,
      website: first.leagueWebsite,
      teamCount: sortedTeams.length,
      teams: sortedTeams,
      bounds: [
        [Math.min(...latitudes), Math.min(...longitudes)],
        [Math.max(...latitudes), Math.max(...longitudes)],
      ],
      color,
    };
  });

  return leagues.sort((left, right) =>
    left.country.localeCompare(right.country)
    || left.levelRank - right.levelRank
    || left.name.localeCompare(right.name));
}

/**
 * Group already aggregated leagues by country in insertion order.
 * @param {Array<object>} leagues League summaries.
 * @returns {Map<string, Array<object>>} Country names mapped to their leagues.
 */
export function groupByCountry(leagues) {
  const countries = new Map();
  for (const league of leagues) {
    if (!countries.has(league.country)) countries.set(league.country, []);
    countries.get(league.country).push(league);
  }
  return countries;
}

/**
 * Convert a supported league level label to its canonical sort rank.
 * @param {string} level League level label.
 * @returns {number} Rank from 1 to 3, or 99 for unknown labels.
 */
function rankLevel(level) {
  const normalized = String(level ?? '').trim().toLowerCase();
  if (normalized === 'top tier') return 1;
  if (normalized === '2nd tier') return 2;
  if (normalized === '3rd tier') return 3;
  return 99;
}

/**
 * Small stable string hash used for deterministic fallback palette selection.
 * @param {string} value Input string.
 * @returns {number} Unsigned 32-bit hash.
 */
function stableHash(value) {
  let hash = 2166136261;
  for (const character of String(value)) {
    hash ^= character.codePointAt(0);
    hash = Math.imul(hash, 16777619);
  }
  return hash >>> 0;
}
