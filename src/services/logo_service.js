/**
 * Team-logo manifest lookup and accessible Leaflet marker-icon construction.
 * Reuse this module in other mapping projects to provide branded logo markers
 * with deterministic inline-crest fallbacks when remote images cannot load.
 */

import { escapeHtml } from './html_utils.js';

const FALLBACK_COLORS = [
  '#778d91', '#a17f77', '#778b78', '#8c8195', '#a08b6d', '#738998',
  '#9b7884', '#7c8d9d', '#9b846e', '#718b82', '#887e72', '#748b94',
];

/**
 * Normalize a logo manifest to a predictable teams mapping.
 * @param {unknown} json Parsed manifest JSON.
 * @returns {{_meta: object, teams: object}} Normalized manifest.
 */
export function normalizeLogoManifest(json) {
  if (!json || typeof json !== 'object' || !json.teams || typeof json.teams !== 'object') {
    return { _meta: {}, teams: {} };
  }
  return {
    _meta: json._meta && typeof json._meta === 'object' ? json._meta : {},
    teams: json.teams,
  };
}

/**
 * Resolve official logo metadata with a stable visual fallback.
 * @param {{teams?: object}|object} manifest Normalized or source manifest.
 * @param {{name: string}} team Team record.
 * @returns {{logoUrl: string|null, monogram: string, crestColor: string}} Logo metadata.
 */
export function resolveTeamLogo(manifest, team) {
  const teams = manifest?.teams && typeof manifest.teams === 'object' ? manifest.teams : manifest;
  const entry = teams?.[team.name] && typeof teams[team.name] === 'object' ? teams[team.name] : {};
  const monogram = String(entry.monogram || fallbackMonogram(team.name)).slice(0, 4);
  const crestColor = safeColor(entry.crestColor) || FALLBACK_COLORS[stableHash(team.name) % FALLBACK_COLORS.length];
  return {
    logoUrl: safeImageUrl(entry.logoUrl),
    monogram,
    crestColor,
  };
}

/**
 * Build a shield-shaped SVG crest using an escaped monogram and validated color.
 * @param {{monogram: string, crestColor: string}} options Crest metadata.
 * @returns {string} Self-contained inline SVG markup.
 */
export function buildFallbackCrestSvg({ monogram, crestColor }) {
  const color = safeColor(crestColor) || FALLBACK_COLORS[0];
  const text = escapeHtml(String(monogram ?? '').slice(0, 4));
  const fontSize = text.length > 3 ? 8 : text.length > 2 ? 9 : 11;
  return `<svg class="team-crest" viewBox="0 0 36 42" role="img" aria-label="${text} crest" xmlns="http://www.w3.org/2000/svg"><path d="M3 3h30v21c0 7-6 12-15 16C9 36 3 31 3 24V3Z" fill="${color}" stroke="#d8e0df" stroke-width="1.5"/><path d="M7 7h22v16c0 5-4 9-11 12-7-3-11-7-11-12V7Z" fill="none" stroke="#cad5d4" stroke-width="1"/><text x="18" y="23" text-anchor="middle" fill="#e9eeee" font-family="system-ui,sans-serif" font-size="${fontSize}" font-weight="700">${text}</text></svg>`;
}

/**
 * Create a compact Leaflet div icon with a league-colored ring and crest fallback.
 * @param {object} L Leaflet namespace (injected for testability).
 * @param {{name: string}} team Team record.
 * @param {{logoUrl?: string|null, monogram: string, crestColor: string}} logo Resolved logo.
 * @param {{leagueColor: string}} options League marker color.
 * @returns {object} Leaflet div icon.
 */
export function createTeamIcon(L, team, logo, { leagueColor }) {
  const ringColor = safeColor(leagueColor) || FALLBACK_COLORS[0];
  const image = logo.logoUrl
    ? `<img class="team-logo" src="${escapeHtml(logo.logoUrl)}" alt="" loading="lazy" decoding="async" referrerpolicy="no-referrer">`
    : '';
  const html = `<span class="team-marker-ring" style="--league-color:${ringColor}"><span class="team-marker-art">${buildFallbackCrestSvg(logo)}${image}</span></span>`;
  return L.divIcon({
    className: 'team-marker',
    html,
    iconSize: [44, 48],
    iconAnchor: [22, 26],
    popupAnchor: [0, -24],
  });
}

/**
 * Install a capture-phase handler that removes failed remote logo images.
 * @param {Document|Element} rootEl Root receiving marker image error events.
 * @returns {() => void} Function that removes the listener.
 */
export function installLogoFallbackHandler(rootEl) {
  const handleError = (event) => {
    const image = event.target;
    if (image instanceof Element && image.matches('img.team-logo')) image.remove();
  };
  rootEl.addEventListener('error', handleError, true);
  return () => rootEl.removeEventListener('error', handleError, true);
}

/**
 * Derive up to four initials from a team name.
 * @param {string} name Team display name.
 * @returns {string} Uppercase fallback monogram.
 */
function fallbackMonogram(name) {
  const words = String(name ?? '').trim().split(/\s+/).filter(Boolean);
  return (words.length > 1
    ? words.map((word) => word[0]).join('')
    : (words[0] ?? '').slice(0, 4)).toLocaleUpperCase().slice(0, 4) || 'HK';
}

/**
 * Accept only simple hexadecimal CSS colors from data files.
 * @param {unknown} color Candidate color.
 * @returns {string|null} Safe color or null.
 */
function safeColor(color) {
  return typeof color === 'string' && /^#[\da-f]{3}(?:[\da-f]{3}|[\da-f]{5})?$/i.test(color)
    ? color
    : null;
}

/**
 * Restrict logo sources to external HTTP(S) URLs.
 * @param {unknown} value Candidate URL.
 * @returns {string|null} Safe URL or null.
 */
function safeImageUrl(value) {
  if (typeof value !== 'string' || !value.trim()) return null;
  try {
    const url = new URL(value);
    return ['http:', 'https:'].includes(url.protocol) ? url.href : null;
  } catch {
    return null;
  }
}

/**
 * Stable hash for selecting a deterministic fallback color.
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
