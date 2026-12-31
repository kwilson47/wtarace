import { afterEach, describe, expect, it, vi } from 'vitest';
import { season } from '../test/fixtures';
import { hydrationErrors } from '../test/hydrate';
import { App } from './App';
import { PlayerPage } from './PlayerPage';
import { TournamentPage } from './TournamentPage';
import { PlayersIndex } from './PlayersIndex';
import { TournamentsIndex } from './TournamentsIndex';
import { RaceHistoryPage } from './RaceHistoryPage';

describe('hydration', () => {
  afterEach(() => {
    window.history.replaceState(null, '', '/');
    window.localStorage.clear();
  });

  it('the homepage hydrates cleanly with shared picks in the URL and a stored preference', async () => {
    const errors = await hydrationErrors(<App season={season} />, () => {
      window.history.replaceState(null, '', '/?s=ana.live.W');
      window.localStorage.setItem('hideEliminated', 'false');
    });
    expect(errors).toEqual([]);
  });

  it('a player page hydrates cleanly', async () => {
    expect(await hydrationErrors(<PlayerPage season={season} playerId="ana" matches={[]} />)).toEqual([]);
  });

  it('hydrates cleanly when the visitor opens it in a later year than the build', async () => {
    // Built in 2026 from 2026 data, opened in 2027: the first render must not depend on today's date.
    vi.useFakeTimers({ toFake: ['Date'] });
    vi.setSystemTime(new Date('2026-11-08T12:00:00Z'));
    try {
      const errors = await hydrationErrors(<PlayerPage season={season} playerId="ana" matches={[]} />, () => {
        vi.setSystemTime(new Date('2027-01-05T12:00:00Z'));
      });
      expect(errors).toEqual([]);
    } finally {
      vi.useRealTimers();
    }
  });

  it('a tournament page hydrates cleanly', async () => {
    expect(await hydrationErrors(<TournamentPage season={season} tournamentId="next" draw={null} />)).toEqual([]);
  });
  it('a tournament page hydrates cleanly with shared bracket picks in the URL', async () => {
    const errors = await hydrationErrors(<TournamentPage season={season} tournamentId="live" draw={null} />, () => {
      window.history.replaceState(null, '', '/tournaments/live/?s=w5.live.SF');
    });
    expect(errors).toEqual([]);
  });
  it('the homepage hydrates cleanly with chances embedded', async () => {
    expect(await hydrationErrors(<App season={season} chances={{ ana: 1, bea: 0.42, cat: 0 }} />)).toEqual([]);
  });

  it('the tournaments and players index pages hydrate cleanly', async () => {
    expect(await hydrationErrors(<TournamentsIndex season={season} facts={{}} />)).toEqual([]);
    expect(await hydrationErrors(<PlayersIndex season={season} />)).toEqual([]);
  });

  it('the race history page hydrates cleanly, including with a shared choice in the URL', async () => {
    const history = { dates: ['2026-03-02', '2026-03-16'], eighth: [100, 200], players: { ana: [[1, 900], [1, 1160]] as [number, number][], bea: [[2, 500], [2, 765]] as [number, number][] } };
    expect(await hydrationErrors(<RaceHistoryPage season={season} history={history} />)).toEqual([]);
    const errors = await hydrationErrors(<RaceHistoryPage season={season} history={history} />, () => {
      window.history.replaceState(null, '', '/race-history/?p=bea&view=rank');
    });
    expect(errors).toEqual([]);
  });
});
