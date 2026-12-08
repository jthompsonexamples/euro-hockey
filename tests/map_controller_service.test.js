import assert from 'node:assert/strict';
import test from 'node:test';
import {
  MARKER_SCALE_BREAKPOINTS,
  markerScaleForZoom,
} from '../src/services/map_controller_service.js';

test('marker scale breakpoints are stable at zoom levels 5, 6, 7, and 8', () => {
  assert.deepEqual(MARKER_SCALE_BREAKPOINTS, { smallMaxZoom: 5, mediumMaxZoom: 7 });
  assert.equal(markerScaleForZoom(5), 'sm');
  assert.equal(markerScaleForZoom(6), 'md');
  assert.equal(markerScaleForZoom(7), 'md');
  assert.equal(markerScaleForZoom(8), 'lg');
});
