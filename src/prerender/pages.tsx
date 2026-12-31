import { renderToString } from 'react-dom/server';
import type { Season } from '../data/schema';
import { seasonBase } from '../data/seasons';
import { ArchiveHome } from '../ui/ArchiveHome';
import type { MatchRecord } from '../season/matchSchema';
import { seasonSummary, type SeasonSummary } from '../season/seasonSummary';
import { App } from '../ui/App';
import { buildBracket, finalists } from '../draws/bracket';
import type { DrawFile } from '../draws/drawSchema';
import { categoryLabel } from '../ui/format';
import { PlayerPage } from '../ui/PlayerPage';
import { TournamentPage } from '../ui/TournamentPage';
import type { TournamentFact } from '../draws/facts';
import { PlayersIndex } from '../ui/PlayersIndex';
import type { RaceHistory } from '../history/historySchema';
import { RaceHistoryPage } from '../ui/RaceHistoryPage';
import type { PlayerHistory } from '../ui/PlayerPage';
import { TournamentsIndex } from '../ui/TournamentsIndex';

export const SITE = 'https://finalsrace.win';
const START = '<!--app-start-->';
const END = '<!--app-end-->';

const escapeHtml = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&#39;');

/** Puts the rendered app between the template's markers and flags the root for hydration. */
function fillRoot(template: string, app: string): string {
  const start = template.indexOf(START);
  const end = template.indexOf(END);
  if (start < 0 || end < start) throw new Error('The page template is missing the <!--app-start--> / <!--app-end--> markers.');
  return (template.slice(0, start) + app + template.slice(end + END.length)).replace('<div id="root">', '<div id="root" data-ssr="">');
}

/** What an archived season's page embeds so the browser loads that season's data; nothing for the current one. */
const archived = (season: Season) => (seasonBase(season.rules.season) ? { archived: season.rules.season } : {});

/** A finished season's standings, at /<year>/. */
export function archiveHomeHtml(template: string, season: Season): string {
  const year = season.rules.season;
  const title = `Race to the WTA Finals ${year}: final standings`;
  const description = `The final standings of the ${year} Race to the WTA Finals, with every player's results.`;
  return fillPage(template, renderToString(<ArchiveHome season={season} />), headTags(title, description, `${SITE}/${year}/`, 'website'), { page: 'archive', ...archived(season) });
}

/** The homepage, with the simulated chances rendered and embedded (null leaves them out). */
export function homeHtml(template: string, season: Season, chances: Readonly<Record<string, number>> | null = null): string {
  const json = JSON.stringify({ chances }).replace(/</g, '\\u003c');
  return fillRoot(template, renderToString(<App season={season} chances={chances} />)).replace(
    '<!--data-->',
    () => `<script id="page-data" type="application/json">${json}</script>`,
  );
}

/** "Iga Swiatek's 2026 season: 48–15, 2 titles (Toronto, Doha), 3 finals. Every match, round by round." */
export function seasonDescription(name: string, year: number, summary: SeasonSummary | null): string {
  if (!summary) return `${name}'s ${year} season, match by match.`;
  const parts = [`${summary.wins}–${summary.losses}`];
  if (summary.titles.length) parts.push(`${summary.titles.length} title${summary.titles.length === 1 ? '' : 's'} (${summary.titles.join(', ')})`);
  if (summary.finals) parts.push(`${summary.finals} final${summary.finals === 1 ? '' : 's'}`);
  return `${name}'s ${year} season: ${parts.join(', ')}. Every match, round by round.`;
}

/** Head tags shared by player and tournament pages. */
function headTags(title: string, description: string, url: string, type: string): string {
  return [
    `<title>${escapeHtml(title)}</title>`,
    `<meta name="description" content="${escapeHtml(description)}" />`,
    `<link rel="canonical" href="${url}" />`,
    `<meta property="og:type" content="${type}" />`,
    '<meta property="og:site_name" content="Finals Race" />',
    `<meta property="og:url" content="${url}" />`,
    `<meta property="og:title" content="${escapeHtml(title)}" />`,
    `<meta property="og:description" content="${escapeHtml(description)}" />`,
    `<meta property="og:image" content="${SITE}/og.png" />`,
    '<meta property="og:image:width" content="1200" />',
    '<meta property="og:image:height" content="630" />',
    `<meta property="og:image:alt" content="${escapeHtml(title)}" />`,
    '<meta name="twitter:card" content="summary_large_image" />',
  ].join('\n    ');
}

/** Fills a page template: the rendered app, the head tags and the embedded page data. */
function fillPage(template: string, app: string, head: string, data: unknown): string {
  const json = JSON.stringify(data).replace(/</g, '\\u003c');
  // Function replacements, so a "$" in the data can't be read as a replacement pattern.
  return fillRoot(template, app)
    .replace('<!--head-->', () => head)
    .replace('<!--data-->', () => `<script id="page-data" type="application/json">${json}</script>`);
}

/** One player's slice of the race history, for her page. */
export function playerHistory(history: RaceHistory | null, playerId: string): PlayerHistory | null {
  const weeks = history?.players[playerId];
  return history && weeks ? { dates: history.dates, weeks, eighth: history.eighth } : null;
}

export function playerHtml(template: string, season: Season, playerId: string, matches: MatchRecord[] | null, history: PlayerHistory | null = null, seasons: readonly number[] = []): string {
  const player = season.players.find((p) => p.id === playerId)!;
  const title = `${player.name}: ${season.rules.season} season results`;
  const summary = matches ? seasonSummary(matches, season.meta.lastUpdated.slice(0, 10)) : null;
  const description = seasonDescription(player.name, season.rules.season, summary);
  return fillPage(
    template,
    renderToString(<PlayerPage season={season} playerId={playerId} matches={matches} history={history} seasons={seasons} />),
    headTags(title, description, `${SITE}${seasonBase(season.rules.season)}/players/${playerId}/`, 'profile'),
    { playerId, matches, history, ...(seasons.length ? { seasons } : {}), ...archived(season) },
  );
}

const day = new Intl.DateTimeFormat('en-US', { month: 'short', day: 'numeric', timeZone: 'UTC' });

/** "Iga Swiatek won Toronto 2026 (WTA 1000), beating Elena Rybakina 6-2 6-3 in the final. Full draw and results." */
export function tournamentDescription(season: Season, tournamentId: string, draw: DrawFile | null): string {
  const t = season.tournaments.find((x) => x.id === tournamentId)!;
  const name = `${t.name} ${t.startDate.slice(0, 4)}`;
  const level = categoryLabel(t.category);
  const bracket = draw ? buildBracket(draw) : null;
  const final = bracket ? finalists(bracket) : null;
  const who = (id: number | null) => draw?.players.find((p) => p.wtaId === id)?.name;
  if (t.status === 'completed' && final?.champion != null && who(final.champion)) {
    return `${who(final.champion)} won ${name} (${level}), beating ${who(final.runnerUp) ?? 'her opponent'}${final.score ? ` ${final.score}` : ''} in the final. Full draw and results.`;
  }
  if (t.status === 'completed') return `${name} (${level}): results and our players.`;
  if (t.status === 'in-progress') return `${name} (${level}) is under way. The draw, results and where our players stand.`;
  return `${name} (${level}) starts ${day.format(new Date(`${t.startDate}T00:00:00Z`))}. Draw and entry list.`;
}

export function tournamentHtml(template: string, season: Season, tournamentId: string, draw: DrawFile | null): string {
  const t = season.tournaments.find((x) => x.id === tournamentId)!;
  return fillPage(
    template,
    renderToString(<TournamentPage season={season} tournamentId={tournamentId} draw={draw} />),
    headTags(`${t.name} ${t.startDate.slice(0, 4)}: draw and results`, tournamentDescription(season, tournamentId, draw), `${SITE}/tournaments/${tournamentId}/`, 'website'),
    { tournamentId, draw, ...archived(season) },
  );
}

export function tournamentsIndexHtml(template: string, season: Season, facts: Record<string, TournamentFact>): string {
  const title = `Tournaments: ${season.rules.season} Race to the WTA Finals`;
  const description = `Every event in the ${season.rules.season} Race to the WTA Finals: live, upcoming and completed, with draws, results and champions.`;
  return fillPage(template, renderToString(<TournamentsIndex season={season} facts={facts} />), headTags(title, description, `${SITE}${seasonBase(season.rules.season)}/tournaments/`, 'website'), { page: 'tournaments', facts, ...archived(season) });
}

export function playersIndexHtml(template: string, season: Season): string {
  const title = `Players: ${season.rules.season} Race to the WTA Finals`;
  const description = `Every player we track in the ${season.rules.season} Race to the WTA Finals, in race order, with her season match by match.`;
  return fillPage(template, renderToString(<PlayersIndex season={season} />), headTags(title, description, `${SITE}${seasonBase(season.rules.season)}/players/`, 'website'), { page: 'players', ...archived(season) });
}

export function raceHistoryHtml(template: string, season: Season, history: RaceHistory | null): string {
  const year = season.rules.season;
  const title = `Race over time: ${year} Race to the WTA Finals`;
  const description = `How the ${year} Race to the WTA Finals unfolded week by week: race points and positions from the WTA's published lists.`;
  return fillPage(template, renderToString(<RaceHistoryPage season={season} history={history} />), headTags(title, description, `${SITE}${seasonBase(year)}/race-history/`, 'website'), { page: 'history', history, ...archived(season) });
}

/** Every page of every season (the current one first), each dated from its own season's data. */
export function sitemapXml(...seasons: Season[]): string {
  const url = (path: string, lastmod: string, changefreq: string) =>
    `  <url>\n    <loc>${SITE}${path}</loc>\n    <lastmod>${lastmod}</lastmod>\n    <changefreq>${changefreq}</changefreq>\n  </url>`;
  const urls = seasons.flatMap((season) => {
    const base = seasonBase(season.rules.season);
    const lastmod = season.meta.lastUpdated.slice(0, 10);
    return [
      ...['/', '/tournaments/', '/players/', '/race-history/', ...season.players.map((p) => `/players/${p.id}/`)].map((p) => base + p),
      ...season.tournaments.filter((t) => !t.id.startsWith('zp-')).map((t) => `/tournaments/${t.id}/`),
    ].map((p) => url(p, lastmod, base ? 'yearly' : 'daily'));
  });
  return `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${urls.join('\n')}
</urlset>
`;
}
