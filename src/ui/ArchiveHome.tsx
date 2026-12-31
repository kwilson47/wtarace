import { Fragment, useMemo, useState } from 'react';
import type { Season } from '../data/schema';
import { seasonBase } from '../data/seasons';
import { playerBreakdown } from '../engine/breakdown';
import { projectStandings } from '../engine/standings';
import { flagEmoji, formatPoints } from './format';
import { ResultsBreakdown } from './ResultsBreakdown';
import { SeasonPicker } from './SeasonPicker';
import { SiteNav } from './SiteNav';

/** A finished season's standings: the final race, with each player's results a tap away. Nothing is left to project. */
export function ArchiveHome({ season }: { season: Season }) {
  const { players, tournaments, rules } = season;
  const base = seasonBase(rules.season);
  const rows = useMemo(() => projectStandings(players, {}, tournaments, rules), [players, tournaments, rules]);
  const [open, setOpen] = useState<string | null>(null);
  return (
    <div className="app list-page">
      <SiteNav current="standings" base={base} />
      <header className="header">
        <h1>{`Race to the WTA Finals ${rules.season}: final standings`}</h1>
        <p className="intro">{`How the ${rules.season} race finished. Highlighted players finished in the qualifying places. Select a name to see where her points came from.`}</p>
        <SeasonPicker season={rules.season} path="/" />
      </header>
      <main>
        <p className="history-link"><a href={`${base}/race-history/`}>Race over time →</a></p>
        <table className="standings">
          <thead>
            <tr>
              <th scope="col">#</th>
              <th scope="col">Player</th>
              <th scope="col" className="num">Points</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((r) => (
              <Fragment key={r.playerId}>
                <tr data-testid={`row-${r.playerId}`} className={r.projectedQualifier ? 'qualifier' : undefined}>
                  <td>{r.currentRank}</td>
                  <td className="player">
                    <span aria-hidden="true">{flagEmoji(r.country)}</span>{' '}
                    <button type="button" className="name" aria-expanded={open === r.playerId} onClick={() => setOpen(open === r.playerId ? null : r.playerId)}>
                      {r.name}
                    </button>
                  </td>
                  <td className="num">{formatPoints(r.currentTotal)}</td>
                </tr>
                {open === r.playerId && (
                  <tr className="breakdown-row">
                    <td colSpan={3}>
                      <ResultsBreakdown
                        name={r.name}
                        breakdown={playerBreakdown(players.find((p) => p.id === r.playerId)!, {}, tournaments, rules)}
                        profileHref={`${base}/players/${r.playerId}/`}
                      />
                    </td>
                  </tr>
                )}
              </Fragment>
            ))}
          </tbody>
        </table>
      </main>
    </div>
  );
}
