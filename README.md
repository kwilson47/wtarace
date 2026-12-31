# Race to the WTA Finals — projector

A static site showing the current Race to the WTA Finals (singles). Fans can project the final top 8 by picking results for the remaining tournaments. Scenarios are shared by URL.

Design: `docs/superpowers/specs/2026-10-07-wta-finals-race-design.md`

## Develop

```bash
nvm use            # Node 24
npm install
npm run dev
npm test           # unit + component tests
npm run test:e2e   # Playwright, against the built site: run `npm run build` first
```

`npm run dev` serves the homepage, the index pages `/tournaments/` (every event: live, upcoming, completed with champions) and `/players/` (every tracked player in race order, with a name filter), each player's season page at `/players/<player id>/` and each tournament page at `/tournaments/<tournament id>/`, the same addresses as the built site. Every page has the site nav: Standings · Tournaments · Players. `/race-history/` (linked as "Race over time →" from the standings) charts chosen players' race points or positions week by week, and each player page has her own chart against the 8th-place total. Both read `data/race-history.json`: the WTA's published weekly race lists, filled once by `scripts/backfill-race-history.ts` and extended by the hourly updater whenever a new list is published. `npm run preview` serves the last `npm run build` exactly as it deploys. `npm run build` prerenders the real pages into `dist/` via `scripts/prerender.ts`: the homepage, and `players/<id>/index.html` for every tracked player. Each player page shows her season from `data/matches/<id>.json`: record, splits, and every tournament round by round.

On tournament pages for live events, and upcoming ones whose draw is out, visitors pick match winners in the bracket and the earlier-round lists. A "Race impact" panel shows the race top 10 under those picks. The picks join the homepage's scenario in `?s=`. Picks for players outside the tracked 40 are stored as `w<WTA id>` keys, e.g. `w328120.beijing-2026.F`; the race ignores them, and reconciliation drops them once the event is completed.

The standings' **Chance** column is each player's chance of qualifying. It comes from simulating the rest of the season 10,000 times at build time (1,000 times on the dev server), with seed `20261009`, so the same data gives the same numbers.
- **Ratings:** each match is decided by Elo ratings, replayed from `data/matches/` with starting values from WTA rankings.
- **Who plays:** a player plays the upcoming events whose published entry list includes her, so a withdrawal moves the numbers once the list changes.
- **Draws:** events with a draw use the real one; others get a seeded random draw filled out with field players.
- **Scoring:** the existing engine scores each run, tiebreakers and the Grand Slam champion place included.

The code is in `src/sim/`. Its tests include a calibration check: on this season's matches, the ratings beat a coin flip, with a Brier score of about 0.20 against 0.25.

## Seasons

`data/` is the current season, at the site's root. Finished seasons are in `data/archive/<year>/`, each with its own rules, and are published under `/<year>/`: final standings, players, tournaments index and race chart. Tournament pages stay at `/tournaments/<id>/` in every season, because the ids have the year. `src/data/seasons.ts` lists the seasons.

`rules.json` → `display` turns off what a season can't show yet: `certainty` (Q, Out, Max and each player's outlook) and `chances`. See `data/SOURCES.md` for when to turn them on.

To start a season once the last one is over:
1. Move everything in `data/` except `archive/` and `scenarios.json` to `data/archive/<year>/`.
2. Update `src/data/seasons.ts`, and the year in `index.html` and `scripts/og-image.html` (then `node scripts/og-image.mjs`).
3. Run `npx tsx scripts/start-season.ts --from <first day> --to <last day>`, then `npm run update`, then `npx tsx scripts/backfill-race-history.ts <first race list's date>`.
4. Check `rules.json` against the new rulebook and record it in a new `data/SOURCES.md`.

## Updating the data

The `Update data` workflow runs every hour. A small Cloudflare Worker (`trigger/`, setup in `trigger/README.md`) starts it at :07, because GitHub's own scheduler is best-effort; GitHub's schedule at :37 is the backup.

**Automatic (normal case).** The `Update data` workflow (`.github/workflows/update.yml`) runs every hour. It reads the official WTA feeds and refreshes:
- race totals;
- every tracked player's match results (`data/matches/`) and every tracked event's draw (`data/draws/`); see `data/SOURCES.md`;
- live rounds, draw sizes, draw positions and byes at events under way;
- entry lists;
- crediting finished events once the WTA posts their points;
- (Q and Out allow for zero-pointers a player could still pick up — withdrawing from a WTA 1000 or Grand Slam she hasn't played a match at, or missing the remaining WTA 500s she needs — because a zero-pointer can push a real result out and lower a total; projections don't assume them)
- who was committed to each WTA 1000 and Grand Slam (ranking at its entry deadline): a committed player who isn't in the draw has an expected zero-pointer in projections, added to her results automatically once the WTA credits the event and her official event count confirms it;
- new players entering the live race top 40 (race points plus points from events under way). Someone in only the live top 40 whose season doesn't reproduce yet is noted, not a block; anyone in the official top 40 must reproduce. Early in a season, tracked players with no points yet let in everyone on the list, down to 100th;
- the United Cup: it has no draw or match feed, so its results are added from the players' own match feeds once it's over and its points are posted.

If every official total still reproduces and all checks pass, it commits (as `github-actions[bot]`, with one line per change) and deploys.

- Run it now: GitHub → Actions → Update data → Run workflow (or `gh workflow run update.yml`).
- Try it locally without writing anything: `npm run update -- --dry-run`.
- If it can't reconcile something, it publishes nothing and opens a `data-update` issue explaining why. A typical case is a new player with an unexplained zero-pointer. Fix the data by hand as below, with sources in `data/SOURCES.md`, and push. The issue closes itself after the next successful run.
- It never changes stored results at completed events, zero-pointers, `qualified` flags or rules (other than `trackedPlayerCount`, which only grows).

**By hand (judgement calls, or when the updater is blocked):**

1. Edit `data/*.json`: results, `live` status, `officialRaceTotal`, `qualified`, and `meta.json` → `lastUpdated` (UTC).
   - In-progress event: keep a `results` entry with the points the official race currently credits (which may be 0 until the WTA posts them; projections automatically credit the live round's points until then), and a `live` entry (`alive` + current round, or `eliminated` + round lost). Refresh the points once the WTA posts them; the projection keeps whichever is higher.
   - When an event finishes: set its `status` to `completed` and remove the `live` entries for it.
   - When a draw comes out: fill that tournament's `byes` with tracked player ids.
   - When an upcoming event's entry list is published or changes: set its `entries` to the tracked player ids on it (main draw or qualifying), from `https://api.wtatennis.com/tennis/tournaments/{id}/{year}/players`. An empty list means none of them entered; leave the field out until a list is published. It only affects how the scenario editor orders and tags players.
   - While an event is in progress: set its `drawSize` and give each alive tracked player's `live` entry a `drawPosition`, both from the draw order in `https://api.wtatennis.com/tennis/tournaments/{id}/{year}/players` (1-based). The qualification check uses them to know who can meet whom; without them it is more cautious and may show Q later.
2. `npm run validate`. It must print `Data OK`. It also checks the match and draw files. Never change an `officialRaceTotal` to make it pass. A mismatch means a data or rules error.
3. Commit and push. CI runs every check and deploys only if they all pass. A failing push leaves the live site unchanged.

Data rules to keep in mind:
- Tournament `name`s are short, the way the WTA lists events: the city for most events (`Wuhan`, `Toronto`), and the usual short names for the Slams (`Australian Open`, `French Open`, `Wimbledon`, `US Open`).
- Tournament categories are `GS`, `WTA1000C` (combined), `WTA1000` (WTA-only), `WTA500`, `WTA250`, `WTA125` and `ITF`. The counting groups, tiebreakers and qualification rules live in `data/rules.json`.
- Zero-pointers: store only those the WTA counts. Where the official event count shows a zero-pointer whose event isn't published, use a labelled placeholder tournament (`zp-<category>-<n>`) and document it per player in `data/SOURCES.md`.
- `results` must list every WTA 1000 and 500 event a player played, because the 8-event Finals minimum is computed from them. Set `eventMinimumWaived` only on a WTA-announced long-term-injury exemption.

Rule values and their sources are recorded in `data/SOURCES.md`.

## Search and link previews

`index.html` holds the page title, description, canonical URL and link-preview tags. At build time its static intro is replaced by the prerendered homepage. Each player page gets its own title ("<Name>: 2026 season results"), description (her record and titles), canonical URL and link-preview tags. `public/` holds `robots.txt`, the favicon and `og.png`, the link-preview image. Regenerate the image with `node scripts/og-image.mjs` after editing `scripts/og-image.html`. `scripts/prerender.ts` writes `sitemap.xml` (the homepage and every player page, dated from `data/meta.json`), and gives each player page its own title, description (her standing and what she needs), canonical URL and link-preview tags. `public/_headers` keeps the `pages.dev` copies out of search results.

## Deployment setup (one-time)

1. In Cloudflare, create a Pages project named `wta-race` (Direct Upload).
2. Create an API token with the "Cloudflare Pages: Edit" permission.
3. In the GitHub repo settings → Secrets → Actions, add `CLOUDFLARE_API_TOKEN` and `CLOUDFLARE_ACCOUNT_ID`.
