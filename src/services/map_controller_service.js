/**
 * Leaflet map lifecycle, league layers, marker popups, and visibility events.
 * Reuse this controller in another Leaflet app by injecting its Leaflet namespace
 * and map container, then supplying league data and an icon factory.
 */

import { escapeHtml } from './html_utils.js';
import { buildFallbackCrestSvg, resolveTeamLogo } from './logo_service.js';
import { createTileLayer } from './tile_provider_service.js';

/**
 * Zoom thresholds used to keep country-scale team markers compact.
 * @type {{smallMaxZoom: number, mediumMaxZoom: number}}
 */
export const MARKER_SCALE_BREAKPOINTS = Object.freeze({
  smallMaxZoom: 5,
  mediumMaxZoom: 7,
});

/**
 * Return the marker scale category for a map zoom level.
 * @param {number} zoom Current Leaflet zoom level.
 * @returns {'sm'|'md'|'lg'} Scale category.
 */
export function markerScaleForZoom(zoom) {
  if (zoom <= MARKER_SCALE_BREAKPOINTS.smallMaxZoom) return 'sm';
  if (zoom <= MARKER_SCALE_BREAKPOINTS.mediumMaxZoom) return 'md';
  return 'lg';
}

/**
 * Encapsulate map initialization and interactive league-layer management.
 */
export class MapController {
  /**
   * Create a map controller with injected Leaflet and a DOM container.
   * @param {{L: object, container: Element, tileProviderOptions?: object}} options Dependencies.
   */
  constructor({ L, container, tileProviderOptions = {} }) {
    this.L = L;
    this.container = container;
    this.tileProviderOptions = tileProviderOptions;
    this.map = null;
    this.tileLayer = null;
    this.tileProviderKey = null;
    this.leagues = new Map();
    this.teamMarkers = new Map();
    this.listeners = new Map();
  }

  /**
   * Initialize Leaflet controls, center, and default tile provider.
   * @param {{center: [number, number], zoom: number}} options Initial map view.
   * @returns {object} Leaflet map instance.
   */
  init({ center, zoom }) {
    const { L } = this;
    this.map = L.map(this.container, { zoomControl: false, scrollWheelZoom: false });
    L.control.zoom({ position: 'topright' }).addTo(this.map);
    L.control.scale({ imperial: false, position: 'bottomleft' }).addTo(this.map);
    this.map.setView(center, zoom);
    this.map.on('zoomend', () => {
      this.container.dataset.markerScale = markerScaleForZoom(this.map.getZoom());
    });
    this.container.dataset.markerScale = markerScaleForZoom(this.map.getZoom());

    const enableScrollZoom = () => this.map.scrollWheelZoom.enable();
    const disableScrollZoom = () => this.map.scrollWheelZoom.disable();
    this.container.addEventListener('click', enableScrollZoom, true);
    this.container.addEventListener('focus', enableScrollZoom);
    this.container.addEventListener('blur', disableScrollZoom);
    this.container.addEventListener('mouseleave', disableScrollZoom);
    return this.map;
  }

  /**
   * Replace the current basemap with the selected provider.
   * @param {string} key Tile provider registry key.
   * @returns {object} Active Leaflet tile layer.
   */
  setTileProvider(key) {
    if (!this.map) throw new Error('Initialize the map before setting its tile provider.');
    if (this.tileLayer) this.map.removeLayer(this.tileLayer);
    this.tileLayer = createTileLayer(this.L, key, this.tileProviderOptions).addTo(this.map);
    this.tileProviderKey = key;
    return this.tileLayer;
  }

  /**
   * Add a toggleable layer group and one accessible marker per team.
   * @param {object} league Aggregated league metadata and teams.
   * @param {{iconFactory: (team: object, league: object) => object}} options Marker factory.
   * @returns {object} Leaflet layer group.
   */
  addLeagueLayer(league, { iconFactory }) {
    if (!this.map) throw new Error('Initialize the map before adding league layers.');
    const layer = this.L.layerGroup();
    const markers = new Map();
    for (const team of league.teams) {
      const marker = this.L.marker([team.lat, team.lng], {
        title: team.name,
        alt: team.name,
        keyboard: true,
        icon: iconFactory(team, league),
      });
      marker.bindPopup(createPopupHtml(league, team));
      marker.addTo(layer);
      markers.set(team.id, marker);
      this.teamMarkers.set(team.id, { marker, leagueId: league.id });
    }
    layer.addTo(this.map);
    this.leagues.set(league.id, { layer, league, markers, visible: true });
    return layer;
  }

  /**
   * Show or hide a league and emit a change only when visibility changes.
   * @param {string} id League identifier.
   * @param {boolean} visible Desired visibility.
   * @returns {void}
   */
  setLeagueVisible(id, visible) {
    const record = this.leagues.get(id);
    if (!record || record.visible === Boolean(visible)) return;
    record.visible = Boolean(visible);
    if (record.visible) record.layer.addTo(this.map);
    else this.map.removeLayer(record.layer);
    this.emit('leaguevisibilitychange', { id, visible: record.visible });
  }

  /**
   * Check whether a registered league layer is currently visible.
   * @param {string} id League identifier.
   * @returns {boolean} Whether its layer is visible.
   */
  isLeagueVisible(id) {
    return this.leagues.get(id)?.visible ?? false;
  }

  /**
   * Fit the map to all teams in visible league layers.
   * @param {number|[number, number]} [padding=24] Leaflet pixel padding.
   * @returns {void}
   */
  fitToVisible(padding = 24) {
    const points = [];
    for (const record of this.leagues.values()) {
      if (!record.visible) continue;
      for (const team of record.league.teams) points.push([team.lat, team.lng]);
    }
    if (points.length) this.map.fitBounds(points, { padding: normalizePadding(padding), maxZoom: 8 });
  }

  /**
   * Fit the map to one league's geographic extent.
   * @param {string} id League identifier.
   * @returns {void}
   */
  fitToLeague(id) {
    const record = this.leagues.get(id);
    if (record) this.map.fitBounds(record.league.bounds, { padding: [28, 28], maxZoom: 9 });
  }

  /**
   * Reveal and focus a team marker, opening its popup.
   * @param {string} teamId Team identifier.
   * @returns {void}
   */
  focusTeam(teamId) {
    const record = this.teamMarkers.get(teamId);
    if (!record) return;
    this.setLeagueVisible(record.leagueId, true);
    const { marker } = record;
    this.map.flyTo(marker.getLatLng(), Math.max(this.map.getZoom(), 8), { duration: 0.7 });
    marker.openPopup();
  }

  /**
   * Subscribe to controller events.
   * @param {string} event Event name.
   * @param {(payload: object) => void} handler Event callback.
   * @returns {() => void} Unsubscribe function.
   */
  on(event, handler) {
    if (!this.listeners.has(event)) this.listeners.set(event, new Set());
    this.listeners.get(event).add(handler);
    return () => this.listeners.get(event)?.delete(handler);
  }

  /**
   * Notify all subscribers to a controller event.
   * @param {string} event Event name.
   * @param {object} payload Event detail.
   * @returns {void}
   */
  emit(event, payload) {
    for (const handler of this.listeners.get(event) ?? []) handler(payload);
  }
}

/**
 * Render escaped popup markup with a logo/crest and league details.
 * @param {object} league League summary.
 * @param {object} team Team record.
 * @returns {string} Safe popup HTML.
 */
function createPopupHtml(league, team) {
  const logo = team.logo ?? resolveTeamLogo({}, team);
  const image = logo.logoUrl
    ? `<img class="team-logo popup-team-logo" src="${escapeHtml(logo.logoUrl)}" alt="" loading="lazy" decoding="async" referrerpolicy="no-referrer">`
    : '';
  const crest = buildFallbackCrestSvg(logo);
  const website = safeExternalUrl(league.website);
  const websiteLink = website
    ? `<a href="${escapeHtml(website)}" target="_blank" rel="noopener noreferrer">League website</a>`
    : '';
  return `<article class="team-popup"><div class="team-popup__crest">${crest}${image}</div><div><h3>${escapeHtml(team.name)}</h3><p>${escapeHtml(team.arena || 'Arena not listed')}</p><p>${escapeHtml(league.name)} · ${escapeHtml(league.country)}</p><p>${Number(team.lat).toFixed(4)}, ${Number(team.lng).toFixed(4)}</p>${websiteLink}</div></article>`;
}

/**
 * Allow only external HTTP(S) links from imported data.
 * @param {unknown} value Candidate website URL.
 * @returns {string|null} Valid external URL or null.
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
 * Normalize Leaflet fit padding to a two-axis tuple.
 * @param {number|[number, number]} padding Caller-supplied padding.
 * @returns {[number, number]} Leaflet padding tuple.
 */
function normalizePadding(padding) {
  return Array.isArray(padding) ? padding : [padding, padding];
}
