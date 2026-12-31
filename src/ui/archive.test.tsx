import { fireEvent, render, screen, within } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { archiveHomeHtml, playerHtml, sitemapXml, tournamentHtml } from '../prerender/pages';
import { rawSeason, season } from '../test/fixtures';
import { parseOrThrow } from '../data/schema';
import { ArchiveHome } from './ArchiveHome';
import { hydrationErrors } from '../test/hydrate';
import { PlayerPage } from './PlayerPage';
import { PlayersIndex } from './PlayersIndex';

// The fixture's 2026 season as an archived one.
vi.mock('../data/seasons', () => ({ CURRENT_SEASON: 2027, ARCHIVED_SEASONS: [2026], seasonBase: (y: number) => (y === 2026 ? '/2026' : '') }));

const TEMPLATE = '<html><head><!--head--></head><body><div id="root"><!--app-start--><!--app-end--></div><!--data--></body></html>';

describe('an archived season', () => {
  it('shows the final standings, with results a tap away and links inside its own season', () => {
    render(<ArchiveHome season={season} />);
    expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent('Race to the WTA Finals 2026: final standings');
    expect(within(screen.getByTestId('row-ana')).getByText('1,160')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Ana Alpha' }));
    expect(screen.getByRole('link', { name: 'Player Profile' })).toHaveAttribute('href', '/2026/players/ana/');
    const nav = screen.getByRole('navigation', { name: 'Site' });
    expect(within(nav).getByRole('link', { name: 'Tournaments' })).toHaveAttribute('href', '/2026/tournaments/');
  });

  it('switches to the same page in the other season', () => {
    render(<PlayersIndex season={season} />);
    const picker = screen.getByRole('navigation', { name: 'Season' });
    expect(within(picker).getByRole('link', { name: '2027' })).toHaveAttribute('href', '/players/');
    expect(within(picker).getByRole('link', { name: '2026' })).toHaveAttribute('aria-current', 'page');
  });

  it("offers only the seasons a player has a page in, and no scenarios for a finished race", () => {
    const { rerender } = render(<PlayerPage season={season} playerId="ana" matches={[]} seasons={[2027, 2026]} />);
    expect(screen.getByRole('link', { name: '2027' })).toHaveAttribute('href', '/players/ana/');
    expect(screen.queryByRole('link', { name: /Explore scenarios/ })).toBeNull();
    rerender(<PlayerPage season={season} playerId="ana" matches={[]} seasons={[2026]} />);
    expect(screen.queryByRole('navigation', { name: 'Season' })).toBeNull();
  });

  it('writes its pages under /2026/, tagged so the browser loads that season; tournament addresses stay put', () => {
    const home = archiveHomeHtml(TEMPLATE, season);
    expect(home).toContain('<link rel="canonical" href="https://finalsrace.win/2026/" />');
    expect(home).toContain('{"page":"archive","archived":2026}');
    const player = playerHtml(TEMPLATE, season, 'ana', []);
    expect(player).toContain('<link rel="canonical" href="https://finalsrace.win/2026/players/ana/" />');
    expect(player).toContain('"archived":2026');
    const event = tournamentHtml(TEMPLATE, season, 'slam', null);
    expect(event).toContain('<link rel="canonical" href="https://finalsrace.win/tournaments/slam/" />');
    expect(event).toContain('"archived":2026');
  });

  it('lists every season in the sitemap', () => {
    const raw = rawSeason();
    raw.rules.season = 2027;
    const xml = sitemapXml(parseOrThrow(raw), season);
    for (const path of ['/', '/players/ana/', '/2026/', '/2026/players/ana/']) expect(xml).toContain(`<loc>https://finalsrace.win${path}</loc>`);
  });

  it('hydrates cleanly', async () => {
    expect(await hydrationErrors(<ArchiveHome season={season} />)).toEqual([]);
  });
});
