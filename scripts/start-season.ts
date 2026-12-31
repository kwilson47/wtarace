// Starts a new season in data/: its calendar, its rules (copied from the season before) and last season's players, with
// whatever they've already earned. Run it once, after moving the finished season's files to data/archive/<year>/ and
// updating src/data/seasons.ts. Then check the rules by hand, and run backfill-race-history.ts and the updater, which
// adds everyone else on the race list. Refuses to overwrite a season.
// Usage: npx tsx scripts/start-season.ts --from 2026-11-02 --to 2027-10-31
//   from: the Monday after the last race's final event; to: the Sunday before the next race year's first week.
import { existsSync, writeFileSync } from 'node:fs';
import { ARCHIVED_SEASONS, CURRENT_SEASON } from '../src/data/seasons';
import { fetchPlayerMatches, fetchRaceList, getJson } from '../src/update/feeds';
import type { CalendarEvent } from '../src/update/feedTypes';
import { buildResults, slug, titleCase } from '../src/update/newPlayers';
import type { Ctx, RawPlayer, RawSeason, RawTournament } from '../src/update/shared';
import { readData, writeHistory } from '../src/update/writeData';
import { emptyHistory } from '../src/update/history';

const arg = (name: string) => process.argv[process.argv.indexOf(name) + 1];
const [from, to] = [arg('--from')!, arg('--to')!];
if (![from, to].every((d) => /^\d{4}-\d{2}-\d{2}$/.test(d))) throw new Error('Give --from and --to as YYYY-MM-DD.');
const dir = new URL('../data/', import.meta.url).pathname;
if (existsSync(`${dir}players.json`)) throw new Error('data/players.json exists: move the finished season to data/archive/ first.');
const previous = readData(`${dir}archive/${ARCHIVED_SEASONS[0]}/`);

/** A tournament's points table and category, from its level and draw size; last season's category tells combined 1000s apart. */
function kind(e: CalendarEvent, before?: RawTournament): { category: string; drawType: string } {
  const [level, size] = [e.level, e.singlesDrawSize];
  if (before?.drawType === 'united-cup') return { category: 'WTA500', drawType: 'united-cup' };
  if (level === 'Grand Slam') return { category: 'GS', drawType: 'gs-128' };
  if (level === 'WTA 1000' && before?.category.startsWith('WTA1000') && (size === 96 || size === 56)) return { category: before.category, drawType: `wta1000-${size}` };
  if (level === 'WTA 500' && [28, 30, 48].includes(size)) return { category: 'WTA500', drawType: size === 48 ? 'wta500-48' : 'wta500-28' };
  if (level === 'WTA 250' && [0, 28, 30, 32].includes(size)) return { category: 'WTA250', drawType: 'wta250-32' };
  throw new Error(`${e.title}: no points table for a ${level} with a draw of ${size}`);
}

const calendar: CalendarEvent[] = [];
for (let page = 0; ; page++) {
  const body = (await getJson(`https://api.wtatennis.com/tennis/tournaments/?page=${page}&pageSize=100&excludeLevels=ITF&from=${from}&to=${to}`)) as { content: CalendarEvent[] };
  calendar.push(...body.content);
  if (body.content.length < 100) break;
}
const events = calendar
  .filter((e) => e.startDate >= from && e.endDate <= to && !['WTA 125', 'Finals', 'ITF'].includes(e.level))
  .sort((a, b) => a.startDate.localeCompare(b.startDate) || a.city.localeCompare(b.city));
const tournaments: RawTournament[] = events.map((e) => {
  const id = e.tournamentGroup.id;
  const before = previous.tournaments.find((t) => t.wtaId === id);
  const canada = id === 806; // alternates between Toronto and Montreal
  return {
    id: before && !canada ? before.id.replace(/-\d{4}$/, `-${e.year}`) : `${slug(e.city)}-${e.year}`,
    wtaId: id,
    name: before && !canada ? before.name : titleCase(e.city),
    ...kind(e, before),
    startDate: e.startDate,
    endDate: e.endDate,
    status: e.status === 'past' ? 'completed' : 'upcoming',
    byes: [],
  };
});
for (const t of previous.tournaments) if (t.wtaId && !tournaments.some((x) => x.wtaId === t.wtaId)) console.log(`Not on the calendar this season: ${t.name}`);

const raw: RawSeason = {
  rules: { ...previous.rules, season: CURRENT_SEASON },
  tournaments,
  players: [],
  meta: { lastUpdated: `${new Date().toISOString().slice(0, 16)}:00Z` },
};
const race = await fetchRaceList();
const ctx: Ctx = { raw, snap: { race, calendar, eventPlayers: {}, eventMatches: {}, playerMatches: {} }, changes: [], notes: [], problems: [] };
const seed = async (p: RawPlayer): Promise<RawPlayer> => {
  const row = race.find((r) => r.player.id === p.wtaId);
  const built = row ? buildResults(ctx, p.wtaId!, await fetchPlayerMatches(p.wtaId!, from)) : { results: [], problems: [] };
  for (const problem of built.problems) console.log(`${p.name}: ${problem}`);
  const injury = p.longTermInjury && !p.longTermInjury.to ? { longTermInjury: p.longTermInjury } : {};
  return { id: p.id, wtaId: p.wtaId, name: p.name, country: p.country, officialRaceTotal: row?.points ?? 0, ...injury, results: built.results, live: [] };
};
raw.players = await Promise.all(previous.players.map(seed)); // only the few already on the race list are fetched
raw.rules.trackedPlayerCount = raw.players.length;

writeFileSync(`${dir}players.json`, JSON.stringify(raw.players, null, 2));
writeFileSync(`${dir}tournaments.json`, JSON.stringify(raw.tournaments, null, 2));
writeFileSync(`${dir}rules.json`, JSON.stringify(raw.rules, null, 2));
writeFileSync(`${dir}meta.json`, `{ "lastUpdated": "${raw.meta.lastUpdated}" }\n`);
writeHistory(dir, emptyHistory());
console.log(`Started ${CURRENT_SEASON}: ${tournaments.length} tournaments, ${raw.players.length} players (${raw.players.filter((p) => p.results.length).length} with results).`);
