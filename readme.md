# euro-hockey

A unified web platform bringing together external data sources to present a clear, cohesive view of top-tier European ice hockey leagues—featuring interactive league maps, live schedules, results, and standings.

---

## Overview

Following European ice hockey across borders often means jumping between fragmented federation websites, regional sports portals, and inconsistent data formats. **euro-hockey** aggregates these sources into a single, modern web interface designed for fans, analysts, and casual followers alike.

### Key Features
* **Interactive League Maps:** Geographic visualizations of teams, arenas, and league footprints across Europe.
* **Unified Schedules & Results:** Up-to-date match fixtures, scores, and cross-league calendars in one place.
* **Multi-Source Data Aggregation:** Automated pipelines normalizing data from external hockey feeds and league APIs.
* **Clean, Responsive UI:** Built for fast scanning on both desktop and mobile devices.

---

## Covered Leagues

*(Update this list as data integrations come online)*

* **SHL** — Swedish Hockey League (Sweden)
* **Liiga** — Finnish Elite League (Finland)
* **NL** — National League (Switzerland)
* **DEL** — Deutsche Eishockey Liga (Germany)
* **Extraliga** — Czech Extraliga (Czechia)
* **Tipos Extraliga** — Slovak Extraliga (Slovakia)
* **ICEHL** — ICE Hockey League (Austria & neighboring regions)
* **CHL** — Champions Hockey League (Pan-European)

---

## Tech Stack

* **Frontend:** Vanilla JavaScript browser-native ES modules and semantic HTML.
* **Maps & Visualization:** Leaflet 1.9.4, vendored locally under `src/vendor/leaflet/`.
* **Styling:** Modular CSS with custom properties; no CSS framework.
* **Local development:** Python standard-library static server.
* **Tests:** Node.js built-in `node:test` and `node:assert/strict`.
* **Runtime dependencies:** None; the site is static and has no build step.

---

## Stage 1 status

Stage 1 maps 103 teams in six Swedish and Swiss leagues. Visitors can change
basemaps, toggle league layers, inspect team and arena details, and browse
league summaries with team lists. Team logos use the supplied manifest, with
generated crest fallbacks for unavailable images.

## Run locally

From the repository root, run:

```sh
python3 src/server.py 8000
```

Then visit <http://localhost:8000/>. The site can also be served with the
standard library server:

```sh
python3 -m http.server 8000 --directory src
```

The page must be served over HTTP so its data files and ES modules can load.

## Deploy to a static host

Publish the contents of `src/` as the static site root. All app, service,
stylesheet, data, and vendored Leaflet URLs are relative to that root. The
OpenStreetMap and OpenTopoMap providers need no app key. Stadia Stamen Toner
may require an API key on public non-localhost hosts unless the domain is
registered with Stadia; configure it in `src/config.js`.

## Project structure

```text
src/
  app.js                 Browser presentation bridge
  config.js              Runtime defaults and data URLs
  data/                  Canonical Stage 1 CSV and logo manifest
  index.html             Accessible page structure
  server.py              Python standard-library development server
  services/              CSV, league, logo, tile, and map modules
  styles/                Design tokens and component stylesheets
  vendor/leaflet/        Leaflet 1.9.4 distribution and license
tests/                   Dependency-free Node.js unit tests
```

## Data sources

Stage 1 reads only `src/data/hockey_data_sweden.csv` and
`src/data/team_logos.json`. These files are the served source data and are kept
unchanged by the site. The CSV supplies team, arena, league, and coordinate
records; the JSON manifest maps exact team names to logo metadata.

## Testing

Use Node.js (the LTS release is suitable) and run:

```sh
npm test
```

The suite exercises CSV parsing and validation, league aggregation, logo
fallbacks, tile-provider configuration, and shared HTML helpers.

---
