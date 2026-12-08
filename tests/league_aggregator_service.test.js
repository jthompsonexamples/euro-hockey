import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import test from 'node:test';
import { parseTeams } from '../src/services/csv_parser_service.js';
import { aggregateLeagues, groupByCountry } from '../src/services/league_aggregator_service.js';

const ROOT = new URL('../', import.meta.url);

async function loadLeagues() {
  const csv = await readFile(new URL('src/data/hockey_data_sweden.csv', ROOT), 'utf8');
  return aggregateLeagues(parseTeams(csv).teams);
}

test('aggregates six leagues in country and level order with expected counts', async () => {
  const leagues = await loadLeagues();
  assert.equal(leagues.length, 6);
  assert.deepEqual(leagues.map(({ name, teamCount }) => [name, teamCount]), [
    ['Swedish Hockey League (SHL)', 14],
    ['HockeyAllsvenskan', 14],
    ['Hockeyettan', 39],
    ['National League (NL)', 14],
    ['Swiss League (SL)', 10],
    ['MyHockey League', 12],
  ]);
  assert.deepEqual(leagues.map((league) => league.shortName), [
    'SHL', 'HockeyAllsvenskan', 'Hockeyettan', 'NL', 'SL', 'MyHockey League',
  ]);
  assert.deepEqual(leagues.map((league) => league.levelRank), [1, 2, 3, 1, 2, 3]);
});

test('league bounds contain every team and each league has a distinct color', async () => {
  const leagues = await loadLeagues();
  assert.equal(new Set(leagues.map((league) => league.color)).size, 6);
  for (const league of leagues) {
    const [[minLat, minLng], [maxLat, maxLng]] = league.bounds;
    for (const team of league.teams) {
      assert.ok(team.lat >= minLat && team.lat <= maxLat);
      assert.ok(team.lng >= minLng && team.lng <= maxLng);
    }
    assert.deepEqual(
      league.teams.map((team) => team.name),
      [...league.teams].map((team) => team.name).sort((left, right) => left.localeCompare(right)),
    );
  }
});

test('groupByCountry preserves sorted league groups', async () => {
  const grouped = groupByCountry(await loadLeagues());
  assert.deepEqual([...grouped.keys()], ['Sweden', 'Switzerland']);
  assert.equal(grouped.get('Sweden').length, 3);
  assert.equal(grouped.get('Switzerland').length, 3);
});
