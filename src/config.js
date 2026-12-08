/**
 * Central runtime configuration for data URLs, map defaults, and tile credentials.
 * Copy this module into another static ES-module app to keep deploy-specific
 * settings separate from its presentation and domain services.
 */

export const APP_CONFIG = {
  title: 'European Hockey Leagues',
  dataUrls: {
    teams: 'data/hockey_data_sweden.csv',
    logos: 'data/team_logos.json',
  },
  defaultTileProvider: 'openstreetmap.mapnik',
  // A Stadia key is needed on public non-localhost hosts unless the domain is registered with Stadia.
  stadiaApiKey: '',
  initialView: {
    center: [54.5, 13.5],
    zoom: 4,
  },
};
