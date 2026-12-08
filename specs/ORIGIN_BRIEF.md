# Origin Brief — European Hockey Leagues

**Project Name**: `european_hockey_leagues`  
**Initiated**: 2026-12-02  
**Workflow**: 8-Agent Multi-Agent Team (`AGENTS.md`)

---

## 1. Verbatim User Prompt

> We are making a website. It will build in complexity as the project develops so all functionality must be clean, well commented, and easy to expand or export into another project.
> The only data source for this stage is the file "hockey_data_sweden.csv" in the "initial_setup/data" directory. 
> I want a website which can be locally hosted or hosted on a simple webhost which shows on a map the location of every team in the ice hockey leagues. the map should leverage Leaflet. The team location displayed is the home arena where they play.  
> make the icon for each team their official logo. 
> create each league as a toggleable layer.
> give the user an option of maptiles [openstreetmap.mapnik, stadia.stamentoner, opentopomap]. 
> title the website "European Hockey Leagues"
> add a section with information on each of the leagues.
> low-contrast soothing color scheme.

---

## 2. Source Data Inventory (`initial_setup/data/hockey_data_sweden.csv`)

* **Total Records**: 103 teams across 6 domestic leagues in 2 countries (all categorized as `Tier Category: Tier 1` hockey nations).
* **Schema**: `Country Name, Tier Category, League Name, League Level, League Scope, Official Website, Team Name, Home Arena, Latitude, Longitude`
* **Leagues Present**:
  1. **Swedish Hockey League (SHL)** — Sweden, Top Tier, Domestic, 14 teams (`https://www.shl.se/`)
  2. **HockeyAllsvenskan** — Sweden, 2nd Tier, Domestic, 14 teams (`https://hockeyallsvenskan.se/`)
  3. **Hockeyettan** — Sweden, 3rd Tier, Domestic, 39 teams (`https://www.hockeyettan.se/`)
  4. **National League (NL)** — Switzerland, Top Tier, Domestic, 14 teams (`https://www.nationalleague.ch/`)
  5. **Swiss League (SL)** — Switzerland, 2nd Tier, Domestic, 10 teams (`https://www.sihf.ch/`)
  6. **MyHockey League** — Switzerland, 3rd Tier, Domestic, 12 teams (`https://www.sihf.ch/de/ligen/myhockey-league/`)
* **Important Data Gap**: The CSV does not include an image/logo URL column. Official team logos must be mapped via a decoupled `LogoService` / asset manifest (`src/data/team_logos.json` + local SVG/PNG assets in `src/assets/logos/` or verified official sources with deterministic SVG crest fallbacks) without altering the canonical CSV source.

---

## 3. Program Manager Architectural Guidance

### Hosting & Deployment Model
* Must run cleanly as a pure static site on any simple webhost (GitHub Pages, Netlify, Apache/Nginx, S3) **and** locally via `python3 src/server.py 8000` or `python3 -m http.server 8000 --directory src`.
* Copy/bundle `hockey_data_sweden.csv` into `src/data/hockey_data_sweden.csv` (keeping the original `initial_setup/data/hockey_data_sweden.csv` untouched as single source of truth) so `fetch()` works on any static webhost without parent-directory traversal.

### Pluckable Microservices Architecture (`src/services/`)
Every domain responsibility must live in a standalone, well-commented, zero/minimal-coupling ES module (with UMD/global or ESM compatibility so tests and external projects can import them directly):
1. `src/services/csv_parser_service.js` — RFC-4180 compliant CSV parser and schema normalizer turning raw CSV text into structured team and league objects.
2. `src/services/league_aggregator_service.js` — Groups teams by league, computes team counts, country/tier metadata, bounding boxes, and league summaries.
3. `src/services/tile_provider_service.js` — Registry and Leaflet `L.tileLayer` factory for `[openstreetmap.mapnik, stadia.stamentoner, opentopomap]` with attribution, zoom limits, and optional Stadia API key hook for remote hosts.
4. `src/services/logo_service.js` — Resolves each team's official logo asset/URL and constructs Leaflet `L.divIcon` / `L.icon` markers with clean error-fallback crests so missing/blocked remote images never break markers.
5. `src/services/map_controller_service.js` — Encapsulates Leaflet map initialization, per-league `L.layerGroup` management, layer toggling, tile switching, popup rendering, and fit-bounds helpers.
6. `src/app.js` — Thin presentation bridge connecting DOM controls (league toggles, tile switcher, league info cards, interactive focus) to the services above.

### Design & Aesthetic Direction
* **Title**: `"European Hockey Leagues"`
* **Color Scheme**: Low-contrast, soothing Nordic/Alpine slate & mist palette (soft cool off-whites/mist or muted slate-sage surfaces, gentle contrast text, desaturated icy blues and warm muted accents for tiers — zero harsh neon or pure `#000000`/`#FFFFFF` glare).
* **Modularity**: Design tokens in `src/styles/tokens.css`, layout & component styles split into clean modular stylesheets (`src/styles/base.css`, `src/styles/map.css`, `src/styles/leagues.css`, `src/styles/controls.css`).

### Non-Goals for Stage 1
* Do not ingest `hockey_data.csv` or `european_hockey_countries_by_tier.csv` yet (only `hockey_data_sweden.csv` is permitted for this stage).
* No backend database, build step (Webpack/Vite), or authentication required — pure browser-ready ES modules + Leaflet CDN (or vendored fallback) so any simple webhost works immediately.
