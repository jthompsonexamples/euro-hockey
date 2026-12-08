/**
 * Leaflet tile-provider registry and layer factory.
 * Import this module in another browser project to switch tile sources without
 * coupling application logic to provider URLs or Leaflet's global namespace.
 */

export const TILE_PROVIDERS = Object.freeze({
  'openstreetmap.mapnik': Object.freeze({
    label: 'OpenStreetMap',
    url: 'https://tile.openstreetmap.org/{z}/{x}/{y}.png',
    maxZoom: 19,
    attribution: '&copy; <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener noreferrer">OpenStreetMap contributors</a>',
  }),
  'stadia.stamentoner': Object.freeze({
    label: 'Stadia Stamen Toner',
    url: 'https://tiles.stadiamaps.com/tiles/stamen_toner/{z}/{x}/{y}{r}.png',
    maxZoom: 20,
    attribution: '&copy; <a href="https://stadiamaps.com/" target="_blank" rel="noopener noreferrer">Stadia Maps</a> &copy; <a href="https://stamen.com/" target="_blank" rel="noopener noreferrer">Stamen Design</a> &copy; <a href="https://openmaptiles.org/" target="_blank" rel="noopener noreferrer">OpenMapTiles</a> &copy; <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener noreferrer">OpenStreetMap contributors</a>',
  }),
  opentopomap: Object.freeze({
    label: 'OpenTopoMap',
    url: 'https://{s}.tile.opentopomap.org/{z}/{x}/{y}.png',
    subdomains: 'abc',
    maxZoom: 17,
    attribution: 'Map data: &copy; <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener noreferrer">OpenStreetMap contributors</a>, SRTM | Map style: &copy; <a href="https://opentopomap.org/" target="_blank" rel="noopener noreferrer">OpenTopoMap</a> (CC-BY-SA)',
  }),
});

/**
 * Return the available tile-provider definitions.
 * @returns {Array<{key: string, label: string}>} Provider keys and display labels.
 */
export function listTileProviders() {
  return Object.entries(TILE_PROVIDERS).map(([key, provider]) => ({
    key,
    label: provider.label,
  }));
}

/**
 * Build the URL template for a provider, optionally adding a Stadia API key.
 * @param {string} key Provider registry key.
 * @param {{stadiaApiKey?: string}} [options] Optional Stadia API key.
 * @returns {string} Tile URL template.
 * @throws {Error} If the provider key is unknown.
 */
export function buildTileUrl(key, { stadiaApiKey = '' } = {}) {
  const provider = TILE_PROVIDERS[key];
  if (!provider) throw new Error(`Unknown tile provider: ${key}`);
  if (key === 'stadia.stamentoner' && stadiaApiKey) {
    return `${provider.url}?api_key=${encodeURIComponent(stadiaApiKey)}`;
  }
  return provider.url;
}

/**
 * Create a Leaflet tile layer for the selected provider.
 * @param {object} L Leaflet namespace (injected for testability).
 * @param {string} key Provider registry key.
 * @param {{stadiaApiKey?: string, [option: string]: unknown}} [options] Tile options.
 * @returns {object} Leaflet tile layer.
 * @throws {Error} If the provider key is unknown.
 */
export function createTileLayer(L, key, options = {}) {
  const provider = TILE_PROVIDERS[key];
  if (!provider) throw new Error(`Unknown tile provider: ${key}`);
  const url = buildTileUrl(key, options);
  const { stadiaApiKey, ...layerOptions } = options;
  return L.tileLayer(url, {
    attribution: provider.attribution,
    maxZoom: provider.maxZoom,
    ...(provider.subdomains ? { subdomains: provider.subdomains } : {}),
    ...layerOptions,
  });
}
