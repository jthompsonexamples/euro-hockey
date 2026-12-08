/**
 * Browser presentation bridge for loading hockey data and connecting accessible
 * controls to the independently reusable parsing, logo, and map services.
 */

import { APP_CONFIG } from './config.js';
import { parseTeams } from './services/csv_parser_service.js';
import { escapeHtml } from './services/html_utils.js';
import { aggregateLeagues, groupByCountry } from './services/league_aggregator_service.js';
import { createTeamIcon, installLogoFallbackHandler, normalizeLogoManifest, resolveTeamLogo } from './services/logo_service.js';
import { MapController } from './services/map_controller_service.js';
import { listTileProviders, TILE_PROVIDERS } from './services/tile_provider_service.js';

const statusRegion = document.querySelector('#app-status');
const mapPanel = document.querySelector('#map-panel');
const controlsRoot = document.querySelector('#league-groups');
const cardsRoot = document.querySelector('#league-cards');
let mapController;
let leagues = [];

installLogoFallbackHandler(document);
startApp();

/**
 * Load source files, initialize the map, and render its controls and summaries.
 * @returns {Promise<void>}
 */
async function startApp() {
  try {
    const csvRequest = fetch(APP_CONFIG.dataUrls.teams);
    const logoRequest = fetch(APP_CONFIG.dataUrls.logos).catch(() => null);
    const [csvResponse, logoResponse] = await Promise.all([csvRequest, logoRequest]);
    if (!csvResponse.ok) throw new Error(`Team data returned HTTP ${csvResponse.status}.`);

    const csvText = await csvResponse.text();
    const logoManifestJson = logoResponse?.ok ? await logoResponse.json().catch(() => null) : null;
    const { teams, errors } = parseTeams(csvText);
    const logoManifest = normalizeLogoManifest(logoManifestJson);
    const teamsWithLogos = teams.map((team) => ({
      ...team,
      logo: resolveTeamLogo(logoManifest, team),
    }));
    leagues = aggregateLeagues(teamsWithLogos);

    initializeMap();
    renderTileProviders();
    renderLeagueControls();
    renderLeagueCards();
    mapController.fitToVisible();

    const logoNote = logoManifestJson ? '' : ' Logo manifest unavailable; fallback crests are shown.';
    const rowNote = errors.length ? ` ${errors.length} invalid row${errors.length === 1 ? '' : 's'} skipped.` : '';
    setStatus(`Loaded ${teams.length} teams across ${leagues.length} leagues.${rowNote}${logoNote}`);
    bindPageEvents();
  } catch {
    setStatus('Team data could not be loaded. Open this site through a local server with `python3 src/server.py 8000`, not as a file.');
  }
}

/**
 * Create the Leaflet map controller with the injected browser Leaflet global.
 * @returns {void}
 */
function initializeMap() {
  mapController = new MapController({
    L: window.L,
    container: document.querySelector('#map'),
    tileProviderOptions: { stadiaApiKey: APP_CONFIG.stadiaApiKey },
  });
  mapController.init(APP_CONFIG.initialView);
  mapController.setTileProvider(readSavedTileProvider());

  for (const league of leagues) {
    mapController.addLeagueLayer(league, {
      iconFactory: (team, currentLeague) => createTeamIcon(window.L, team, team.logo, {
        leagueColor: currentLeague.color,
      }),
    });
  }

  mapController.on('leaguevisibilitychange', ({ id, visible }) => {
    const checkbox = controlsRoot.querySelector(`[data-league-toggle="${CSS.escape(id)}"]`);
    if (checkbox) checkbox.checked = visible;
    const card = cardsRoot.querySelector(`[data-league-card="${CSS.escape(id)}"]`);
    if (card) card.classList.toggle('is-hidden', !visible);
  });
}

/**
 * Render the provider radio group from the tile service registry.
 * @returns {void}
 */
function renderTileProviders() {
  const selectedKey = mapController.tileProviderKey;
  document.querySelector('#tile-providers').innerHTML = listTileProviders().map(({ key, label }) =>
    `<label class="choice-row"><input type="radio" name="tile-provider" value="${escapeHtml(key)}" ${key === selectedKey ? 'checked' : ''}><span>${escapeHtml(label)}</span></label>`).join('');
}

/**
 * Render grouped country fieldsets and their league visibility checkboxes.
 * @returns {void}
 */
function renderLeagueControls() {
  controlsRoot.innerHTML = [...groupByCountry(leagues).entries()].map(([country, countryLeagues]) =>
    `<fieldset class="country-group"><legend>${escapeHtml(country)}</legend>${countryLeagues.map((league) =>
      `<label class="league-toggle"><input type="checkbox" data-league-toggle="${escapeHtml(league.id)}" checked><span class="league-swatch" style="--league-color:${league.color}" aria-hidden="true"></span><span class="league-toggle__details"><span class="league-toggle__name">${escapeHtml(league.shortName)}</span><span class="league-toggle__meta">${escapeHtml(league.level)} · ${league.teamCount} teams</span></span></label>`).join('')}</fieldset>`).join('');
}

/**
 * Render league cards with bounds, official links, and team focus controls.
 * @returns {void}
 */
function renderLeagueCards() {
  cardsRoot.innerHTML = leagues.map((league) => {
    const website = safeExternalUrl(league.website);
    const websiteLink = website
      ? `<a href="${escapeHtml(website)}" target="_blank" rel="noopener noreferrer">Official website <span aria-hidden="true">↗</span></a>`
      : '<span class="muted-copy">Official website unavailable</span>';
    const northern = league.bounds[1][0].toFixed(2);
    const southern = league.bounds[0][0].toFixed(2);
    const teamButtons = league.teams.map((team) =>
      `<li><button class="team-focus-button" type="button" data-team-id="${escapeHtml(team.id)}">${escapeHtml(team.name)}<span aria-hidden="true">↗</span></button></li>`).join('');
    return `<article class="league-card" data-league-card="${escapeHtml(league.id)}" style="--league-color:${league.color}"><div class="league-card__colorbar" aria-hidden="true"></div><div class="league-card__content"><div class="league-card__heading"><div><p class="eyebrow">${escapeHtml(league.country)} · ${escapeHtml(league.level)}</p><h3>${escapeHtml(league.name)}</h3></div><span class="team-count">${league.teamCount} teams</span></div><p class="league-card__scope">${escapeHtml(league.scope)} · ${escapeHtml(league.tierCategory)} hockey nation</p><div class="league-card__actions">${websiteLink}<button type="button" class="button button--quiet" data-fit-league="${escapeHtml(league.id)}">Show on map</button></div><p class="geographic-extent">Northernmost: ${northern}° · Southernmost: ${southern}°</p><details class="team-list"><summary>Teams (${league.teamCount})</summary><ul>${teamButtons}</ul></details></div></article>`;
  }).join('');
}

/**
 * Wire page-level controls to map visibility, focusing, and tile selection.
 * @returns {void}
 */
function bindPageEvents() {
  document.querySelector('#tile-providers').addEventListener('change', (event) => {
    const input = event.target.closest('input[name="tile-provider"]');
    if (!input) return;
    mapController.setTileProvider(input.value);
    saveTileProvider(input.value);
  });

  controlsRoot.addEventListener('change', (event) => {
    const checkbox = event.target.closest('[data-league-toggle]');
    if (checkbox) mapController.setLeagueVisible(checkbox.dataset.leagueToggle, checkbox.checked);
  });

  document.querySelector('#show-all').addEventListener('click', () => setAllLeagueVisibility(true));
  document.querySelector('#hide-all').addEventListener('click', () => setAllLeagueVisibility(false));
  document.querySelector('#fit-visible').addEventListener('click', () => mapController.fitToVisible());

  cardsRoot.addEventListener('click', (event) => {
    const fitButton = event.target.closest('[data-fit-league]');
    if (fitButton) {
      mapController.fitToLeague(fitButton.dataset.fitLeague);
      mapController.setLeagueVisible(fitButton.dataset.fitLeague, true);
      return;
    }
    const focusButton = event.target.closest('[data-team-id]');
    if (focusButton) {
      mapController.focusTeam(focusButton.dataset.teamId);
      mapPanel.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  });
}

/**
 * Toggle all league layers at once.
 * @param {boolean} visible Desired visibility.
 * @returns {void}
 */
function setAllLeagueVisibility(visible) {
  for (const league of leagues) mapController.setLeagueVisible(league.id, visible);
}

/**
 * Read a valid saved provider key, falling back to the configured default.
 * @returns {string} Provider key.
 */
function readSavedTileProvider() {
  try {
    const stored = window.localStorage.getItem('euro-hockey.tile-provider');
    return stored && TILE_PROVIDERS[stored] ? stored : APP_CONFIG.defaultTileProvider;
  } catch {
    return APP_CONFIG.defaultTileProvider;
  }
}

/**
 * Persist a tile choice without failing in storage-restricted browser contexts.
 * @param {string} key Provider key.
 * @returns {void}
 */
function saveTileProvider(key) {
  try {
    window.localStorage.setItem('euro-hockey.tile-provider', key);
  } catch {
    // Storage is optional; map interaction remains available without persistence.
  }
}

/**
 * Restrict official-site links to HTTP(S) destinations.
 * @param {unknown} value Candidate website URL.
 * @returns {string|null} Safe external URL or null.
 */
function safeExternalUrl(value) {
  if (typeof value !== 'string' || !value.trim()) return null;
  try {
    const url = new URL(value);
    return ['http:', 'https:'].includes(url.protocol) ? url.href : null;
  } catch {
    return null;
  }
}

/**
 * Update the accessible status region.
 * @param {string} message Status message.
 * @returns {void}
 */
function setStatus(message) {
  statusRegion.textContent = message;
}
