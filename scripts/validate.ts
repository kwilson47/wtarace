import { readFileSync } from 'node:fs';
import { ARCHIVED_SEASONS, CURRENT_SEASON } from '../src/data/seasons';
import { validateSeason } from '../src/data/validateSeason';
import { validateDrawFiles } from '../src/draws/validateDraws';
import { validateMatchFiles } from '../src/season/validateMatches';
import { validateHistory } from '../src/history/validateHistory';
import { parseScenarioNotes } from '../src/data/scenarioNotes';
import { readData, readDrawFiles, readHistory, readMatchFiles } from '../src/update/writeData';

const dataDir = new URL('../data/', import.meta.url).pathname;
const errors: string[] = [];

/** Checks one season's files; archived seasons are held to the same standard as the current one. */
function check(dir: string, year: number): void {
  const label = year === CURRENT_SEASON ? '' : `[${year}] `;
  const raw = readData(dir);
  const playerIds = raw.players.map((p) => p.id);
  const history = readHistory(dir);
  const found = [
    ...validateSeason(raw),
    ...validateMatchFiles(readMatchFiles(dir), playerIds),
    ...validateDrawFiles(readDrawFiles(dir), raw.tournaments.map((t) => t.id)),
    ...(history ? validateHistory(history, playerIds) : []),
    ...(raw.rules.season === year ? [] : [`rules.json is for ${raw.rules.season}, not ${year}`]),
  ];
  errors.push(...found.map((e) => label + e));
}

check(dataDir, CURRENT_SEASON);
for (const year of ARCHIVED_SEASONS) check(`${dataDir}archive/${year}/`, year);
try {
  parseScenarioNotes(JSON.parse(readFileSync(`${dataDir}scenarios.json`, 'utf8')));
} catch (e) {
  errors.push(`scenarios.json: ${e instanceof Error ? e.message : String(e)}`);
}
// The homepage's title and link preview are written by hand, so make sure they moved on with the season.
if (!readFileSync(new URL('../index.html', import.meta.url), 'utf8').includes(`<title>Race to the WTA Finals ${CURRENT_SEASON}`)) {
  errors.push(`index.html: the title doesn't say ${CURRENT_SEASON}`);
}

if (errors.length > 0) {
  console.error(`Data validation failed (${errors.length} problem${errors.length === 1 ? '' : 's'}):`);
  for (const error of errors) console.error(`  - ${error}`);
  process.exit(1);
}
console.log('Data OK: schema valid, every official race total reproduced, match, draw and history files valid.');
