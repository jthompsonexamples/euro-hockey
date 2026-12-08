import assert from 'node:assert/strict';
import test from 'node:test';
import {
  buildTileUrl,
  createTileLayer,
  listTileProviders,
  TILE_PROVIDERS,
} from '../src/services/tile_provider_service.js';

test('registers the three required provider keys and exact URLs', () => {
  assert.deepEqual(Object.keys(TILE_PROVIDERS), [
    'openstreetmap.mapnik',
    'stadia.stamentoner',
    'opentopomap',
  ]);
  assert.equal(TILE_PROVIDERS['openstreetmap.mapnik'].url, 'https://tile.openstreetmap.org/{z}/{x}/{y}.png');
  assert.equal(TILE_PROVIDERS['stadia.stamentoner'].url, 'https://tiles.stadiamaps.com/tiles/stamen_toner/{z}/{x}/{y}{r}.png');
  assert.equal(TILE_PROVIDERS.opentopomap.url, 'https://{s}.tile.opentopomap.org/{z}/{x}/{y}.png');
  assert.equal(listTileProviders().length, 3);
});

test('adds Stadia key only when non-empty and URL-encodes the value', () => {
  const stadiaUrl = TILE_PROVIDERS['stadia.stamentoner'].url;
  assert.equal(buildTileUrl('stadia.stamentoner'), stadiaUrl);
  assert.equal(buildTileUrl('stadia.stamentoner', { stadiaApiKey: 'a b&c' }), `${stadiaUrl}?api_key=a%20b%26c`);
  assert.equal(buildTileUrl('openstreetmap.mapnik', { stadiaApiKey: 'ignored' }), TILE_PROVIDERS['openstreetmap.mapnik'].url);
});

test('unknown providers throw and createTileLayer passes URL and options to Leaflet', () => {
  assert.throws(() => buildTileUrl('not-a-provider'), /Unknown tile provider/);
  assert.throws(() => createTileLayer({}, 'not-a-provider'), /Unknown tile provider/);
  let received;
  const fakeLeaflet = {
    tileLayer(url, options) {
      received = { url, options };
      return { fakeLayer: true };
    },
  };
  const layer = createTileLayer(fakeLeaflet, 'opentopomap', { opacity: 0.8 });
  assert.deepEqual(layer, { fakeLayer: true });
  assert.equal(received.url, TILE_PROVIDERS.opentopomap.url);
  assert.equal(received.options.maxZoom, 17);
  assert.equal(received.options.subdomains, 'abc');
  assert.equal(received.options.opacity, 0.8);
  assert.match(received.options.attribution, /OpenTopoMap/);
  assert.match(received.options.attribution, /SRTM.*CC-BY-SA/);
});
