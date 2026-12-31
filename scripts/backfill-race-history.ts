// Fills data/race-history.json from the WTA's published race lists, week by week, from a season's first list (the
// Monday after the WTA Finals week: 2026-11-23 for 2027) to today. Safe to rerun: it rebuilds the file from the feeds.
// Usage: npx tsx scripts/backfill-race-history.ts <first list's date>
import { readData, writeHistory } from '../src/update/writeData';
import { fetchRaceList } from '../src/update/feeds';
import { appendWeek, emptyHistory } from '../src/update/history';

const START = process.argv[2];
if (!/^\d{4}-\d{2}-\d{2}$/.test(START ?? '')) throw new Error("Give the date of the season's first race list, e.g. 2026-11-23");
const raw = readData('data');
let history = emptyHistory();
const today = new Date().toISOString().slice(0, 10);
for (let d = new Date(`${START}T00:00:00Z`); d.toISOString().slice(0, 10) <= today; d.setUTCDate(d.getUTCDate() + 7)) {
  const at = d.toISOString().slice(0, 10);
  const rows = await fetchRaceList(at);
  history = appendWeek(history, rows, raw.players) ?? history; // two-week events repeat the previous list
  process.stdout.write(`\r${at}: ${history.dates.length} weeks`);
  await new Promise((r) => setTimeout(r, 150));
}
writeHistory('data', history);
console.log(`\nWrote data/race-history.json: ${history.dates.length} weeks, ${Object.keys(history.players).length} players.`);
