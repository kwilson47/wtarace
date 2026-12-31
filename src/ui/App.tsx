import { useCallback, useEffect, useMemo, useState } from 'react';
import type { Season } from '../data/schema';
import { playerBreakdown } from '../engine/breakdown';
import { checkScenario } from '../engine/checkScenario';
import { eliminatedPlayers, raceBounds } from '../engine/elimination';
import { projectStandings } from '../engine/standings';
import { useScenario } from '../scenario/useScenario';
import type { IgnoredPick } from '../scenario/reconcile';
import scenarioNotesFile from '../../data/scenarios.json';
import { parseScenarioNotes } from '../data/scenarioNotes';
import { Header } from './Header';
import { ScenarioEditor } from './ScenarioEditor';
import { ScenarioNotes } from './ScenarioNotes';
import { SiteNav } from './SiteNav';
import { StandingsTable } from './StandingsTable';
import { useClinched } from './useClinched';

const NOBODY: ReadonlySet<string> = new Set();

const scenarioNotes = parseScenarioNotes(scenarioNotesFile);

function IgnoredNotice({ ignored, onDismiss }: { ignored: IgnoredPick[]; onDismiss: () => void }) {
  return (
    <div className="notice" role="status">
      <p>Some picks in this link were ignored:</p>
      <ul>
        {ignored.map((i, n) => <li key={n}>{`${i.pick} — ${i.reason}`}</li>)}
      </ul>
      <button type="button" onClick={onDismiss}>Dismiss</button>
    </div>
  );
}

export function App({ season, chances = null }: { season: Season; chances?: Readonly<Record<string, number>> | null }) {
  const { scenario, setPick, reset, load, ignored, dismissIgnored } = useScenario(season);
  const { players, tournaments, rules } = season;
  const rows = useMemo(() => projectStandings(players, scenario, tournaments, rules, { allowTime: true }), [players, scenario, tournaments, rules]);
  const warnings = useMemo(() => checkScenario(scenario, players, tournaments, rules), [players, scenario, tournaments, rules]);
  const { certainty } = rules.display;
  // From actual results only, so it doesn't change with picks.
  const eliminated = useMemo(() => (certainty ? eliminatedPlayers(players, tournaments, rules) : NOBODY), [certainty, players, tournaments, rules]);
  const maxPoints = useMemo(
    () => (certainty ? new Map(players.map((p) => [p.id, raceBounds(p, tournaments, rules).ceiling])) : undefined),
    [certainty, players, tournaments, rules],
  );
  const clinched = useClinched(season, certainty);
  // ?player=<id> opens the scenario builder on her (read after the first render, like the other URL state).
  const [focusPlayer, setFocusPlayer] = useState<string | undefined>();
  useEffect(() => {
    const id = new URLSearchParams(window.location.search).get('player');
    if (id && players.some((p) => p.id === id)) setFocusPlayer(id);
  }, [players]);
  const breakdownOf = useCallback(
    (id: string) => playerBreakdown(players.find((p) => p.id === id)!, scenario, tournaments, rules),
    [players, scenario, tournaments, rules],
  );
  const byCurrentRank = useMemo(() => {
    const rank = new Map(rows.map((r) => [r.playerId, r.currentRank]));
    return [...players].sort((a, b) => rank.get(a.id)! - rank.get(b.id)!);
  }, [rows, players]);

  return (
    <div className="app">
      <SiteNav current="standings" />
      <Header season={rules.season} lastUpdated={season.meta.lastUpdated} onReset={reset} certainty={certainty} />
      {ignored.length > 0 && <IgnoredNotice ignored={ignored} onDismiss={dismissIgnored} />}
      <main>
        <p className="history-link"><a href="/race-history/">Race over time →</a></p>
        <ScenarioNotes notes={scenarioNotes} />
        <StandingsTable rows={rows} eliminated={eliminated} clinched={clinched} maxPoints={maxPoints} breakdownOf={breakdownOf} chances={chances ?? undefined} certainty={certainty} />
        <ScenarioEditor season={season} players={byCurrentRank} scenario={scenario} warnings={warnings} onPick={setPick} onLoad={load} focusPlayer={focusPlayer} />
      </main>
    </div>
  );
}
