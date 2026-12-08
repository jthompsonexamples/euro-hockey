# AGENTS.md — Agentic workflow for euro-hockey

This file replaces the "8-Agent Multi-Agent Team" referenced in `specs/ORIGIN_BRIEF.md`.
It defines how AI agents (and humans) plan, build, verify and land changes in this repo.

## Roles

| Role | Owns | Does not |
| --- | --- | --- |
| **Lead** | Reading the spec, design decisions (interfaces, data shapes, file layout), writing implementation briefs, reviewing every diff, rendered-UI verification, PRs and communication with the project owner. | Hand off unsettled designs. |
| **Implementer** | Executing a brief exactly: code, unit tests, local checks, commit + push to a feature branch. Escalates instead of guessing when the brief is ambiguous or wrong. | Change scope, edit data files, or open PRs. |
| **Verifier** | Driving the running site in a real browser (markers, layers, tiles, popups, responsive layout) and recording evidence. | Rely on DOM checks alone for visual correctness. |

One agent may hold several roles, but every change passes through a Lead review before it lands.

## Loop

1. **Spec** — Requirements come from `specs/` (stage briefs) plus the owner's latest instructions, which take precedence.
2. **Design** — The Lead settles module boundaries and interfaces before any code is written.
3. **Build** — The Implementer works on a branch `devin/<unix-ts>-<slug>` created from `dev`.
4. **Check** — `npm test` (unit tests), serve with `python3 src/server.py 8000`, and verify in a browser.
5. **Review** — The Lead reads the full diff and the screenshots, then sends all feedback in one batch.
6. **Land** — Open a PR into `dev`. `main` only receives merges from `dev`.

## Project rules

- **Data:** `src/data/` is the only data source. Never modify `hockey_data_sweden.csv` or `team_logos.json` in a code change. `initial_setup/` is ignored for now.
- **Static only:** no build step and no runtime npm dependencies. Everything the browser needs lives under `src/`, uses relative URLs, and runs on any static host.
- **Services are pluggable:** each module in `src/services/` has one responsibility. The Leaflet namespace is injected as a parameter (`L`), never read from a global, so the logic stays testable in Node and reusable in other projects. `src/app.js` is the only DOM/presentation bridge.
- **Safety:** escape every data string inserted as HTML (`escapeHtml`) and allow only http(s) external URLs.
- **Logos:** remote logos are optional. A failed or missing logo must fall back to the generated crest, and a broken-image icon must never show.
- **Style:** JSDoc on every exported symbol, plus a header comment on each module saying how to reuse it. Design tokens live in `src/styles/tokens.css`. Body text must meet WCAG AA contrast.
- **Tests:** new pure logic gets a `node:test` case in `tests/`.

## Commands

```bash
python3 src/server.py 8000        # local dev server -> http://127.0.0.1:8000/
npm test                          # unit tests (Node >= 18, no install needed)
```
