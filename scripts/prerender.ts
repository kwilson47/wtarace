// Prerenders the built site: the homepage, every season's index, player and tournament pages (with their data
// embedded), and the sitemap. The current season is at the root, archived ones under /<year>/ (tournament pages are
// always at /tournaments/<id>/, because their ids have the year). Runs after `vite build`; reads the built HTML
// templates from dist/.
import { mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { parseOrThrow, type Season } from '../src/data/schema';
import { ARCHIVED_SEASONS, seasonBase } from '../src/data/seasons';
import { tournamentFacts } from '../src/draws/facts';
import { archiveHomeHtml, homeHtml, playerHistory, playerHtml, playersIndexHtml, raceHistoryHtml, sitemapXml, tournamentHtml, tournamentsIndexHtml } from '../src/prerender/pages';
import { FULL_RUNS, SEED, simulateChances } from '../src/sim/chances';
import { readData, readDrawFiles, readHistory, readMatchFiles } from '../src/update/writeData';

const dist = new URL('../dist/', import.meta.url).pathname;
const dataDir = new URL('../data/', import.meta.url).pathname;
const started = Date.now();
const template = (name: string) => readFileSync(`${dist}${name}.html`, 'utf8');
const [homeTemplate, playerTemplate, tournamentTemplate, listTemplate] = [template('index'), template('player'), template('tournament'), template('list')];

/** Writes a page at `path` ("/players/x/"), and refuses to write the same one twice. */
const written = new Set<string>();
function write(path: string, html: string): void {
  if (written.has(path)) throw new Error(`Two pages want the address ${path}`);
  written.add(path);
  mkdirSync(`${dist}${path.slice(1)}`, { recursive: true });
  writeFileSync(`${dist}${path.slice(1)}index.html`, html);
}

const load = (dir: string) => ({ season: parseOrThrow(readData(dir)), matches: readMatchFiles(dir), draws: readDrawFiles(dir), history: readHistory(dir) });
const current = load(dataDir);
const archives = ARCHIVED_SEASONS.map((year) => load(`${dataDir}archive/${year}/`));
const all = [current, ...archives];

/** The seasons a player has a page in, newest first. */
const seasonsOf = (playerId: string) => all.filter((s) => s.season.players.some((p) => p.id === playerId)).map((s) => s.season.rules.season);

let chances: Record<string, number> | null = null;
if (current.season.rules.display.chances) {
  const simStarted = Date.now();
  try {
    chances = simulateChances(current.season, current.matches, current.draws, { runs: FULL_RUNS, seed: SEED });
    console.log(`Simulated ${FULL_RUNS.toLocaleString('en-US')} season finishes in ${((Date.now() - simStarted) / 1000).toFixed(1)}s.`);
  } catch (error) {
    console.warn(`Chances left out: the simulation failed (${error instanceof Error ? error.message : String(error)}).`);
  }
}
write('/', homeHtml(homeTemplate, current.season, chances));
for (const a of archives) write(`${seasonBase(a.season.rules.season)}/`, archiveHomeHtml(listTemplate, a.season));

/** Zero-pointer placeholders aren't events. */
const eventsOf = (season: Season) => season.tournaments.filter((t) => !t.id.startsWith('zp-'));
for (const { season, matches, draws, history } of all) {
  const base = seasonBase(season.rules.season);
  for (const p of season.players) {
    write(`${base}/players/${p.id}/`, playerHtml(playerTemplate, season, p.id, matches[p.id] ?? null, playerHistory(history, p.id), seasonsOf(p.id)));
  }
  for (const t of eventsOf(season)) write(`/tournaments/${t.id}/`, tournamentHtml(tournamentTemplate, season, t.id, draws[t.id] ?? null));
  write(`${base}/tournaments/`, tournamentsIndexHtml(listTemplate, season, tournamentFacts(season, draws)));
  write(`${base}/players/`, playersIndexHtml(listTemplate, season));
  write(`${base}/race-history/`, raceHistoryHtml(listTemplate, season, history));
}
for (const name of ['list', 'player', 'tournament']) rmSync(`${dist}${name}.html`); // the templates themselves are not pages
writeFileSync(`${dist}sitemap.xml`, sitemapXml(...all.map((s) => s.season)));
console.log(`Prerendered ${written.size} pages for ${all.length} seasons in ${((Date.now() - started) / 1000).toFixed(1)}s.`);
