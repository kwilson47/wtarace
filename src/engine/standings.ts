import type { Player, Rules, Tournament } from '../data/schema';
import { applyScenario } from './applyScenario';
import { countRace, officialRace, type CountedRace } from './countRace';
import { findTournament } from './lookup';
import { eventsShort, isChampion, minimumWeeksLeft, selectQualifiers, type QualifierKind } from './qualification';
import type { Scenario } from './types';
import { expectedZeroPointers } from './expected';

export interface RankEntry {
  id: string;
  race: CountedRace;
}

export interface StandingRow {
  playerId: string;
  name: string;
  country: string;
  currentRank: number;
  currentTotal: number;
  projectedTotal: number;
  delta: number;
  projectedRank: number;
  /** Positive = moved up. */
  rankChange: number;
  qualified: boolean;
  /** Meets the event minimum, or (when `allowTime` was asked for) has plenty of time to. */
  eligible: boolean;
  /** Events still needed to meet the event minimum; 0 when eligible. */
  eventsShort: number;
  projectedQualifier: QualifierKind | null;
}

/** Negative when `a` ranks ahead of `b`. Player id is the final fallback so ranking is deterministic. */
export function compareEntries(a: RankEntry, b: RankEntry, tournaments: Tournament[], rules: Rules): number {
  if (a.race.total !== b.race.total) return b.race.total - a.race.total;
  const pointsIn = (e: RankEntry, categories: string[]) =>
    e.race.counted
      .filter((r) => categories.includes(findTournament(tournaments, r.tournamentId).category))
      .map((r) => r.points);

  for (const tiebreaker of rules.tiebreakers) {
    const pa = pointsIn(a, tiebreaker.categories);
    const pb = pointsIn(b, tiebreaker.categories);
    const diff =
      tiebreaker.kind === 'pointsIn'
        ? pb.reduce((s, p) => s + p, 0) - pa.reduce((s, p) => s + p, 0)
        : Math.max(0, ...pb) - Math.max(0, ...pa);
    if (diff !== 0) return diff;
  }
  return a.id < b.id ? -1 : a.id > b.id ? 1 : 0;
}

function ranks(entries: RankEntry[], tournaments: Tournament[], rules: Rules): Map<string, number> {
  const sorted = [...entries].sort((a, b) => compareEntries(a, b, tournaments, rules));
  return new Map(sorted.map((e, i) => [e.id, i + 1]));
}

/**
 * `allowTime`: treat a player short of the event minimum as eligible while at least twice as many weeks as she needs
 * are still to come. Early in a season nobody has played enough events, and without this nobody would be projected
 * to qualify. Simulations and certainty checks leave it off: there, the season is played out.
 */
export function projectStandings(
  players: Player[],
  scenario: Scenario,
  tournaments: Tournament[],
  rules: Rules,
  { allowTime = false }: { allowTime?: boolean } = {},
): StandingRow[] {
  const current = players.map((p) => ({ id: p.id, race: officialRace(p.results, tournaments, rules) }));
  // Projections include zero-pointers committed players are about to get; the current (official) totals don't.
  const projectedResults = players.map((p) => [...applyScenario(p, scenario, tournaments, rules), ...expectedZeroPointers(p, tournaments)]);
  const projected = players.map((p, i) => ({
    id: p.id,
    race: countRace(projectedResults[i]!, tournaments, rules),
  }));
  const currentRanks = ranks(current, tournaments, rules);
  const projectedRanks = ranks(projected, tournaments, rules);
  const short = players.map((p, i) => eventsShort(projectedResults[i]!, p.eventMinimumWaived, tournaments, rules));
  const eligible = short.map((n, i) => n === 0 || (allowTime && minimumWeeksLeft(projectedResults[i]!, tournaments, rules) >= 2 * n));
  const qualifiers = selectQualifiers(
    players.map((p, i) => ({
      playerId: p.id,
      rank: projectedRanks.get(p.id)!,
      eligible: eligible[i]!,
      champion: isChampion(projectedResults[i]!, tournaments, rules),
    })),
    rules,
  );

  return players
    .map((p, i): StandingRow => {
      const currentRank = currentRanks.get(p.id)!;
      const projectedRank = projectedRanks.get(p.id)!;
      const currentTotal = current[i]!.race.total;
      const projectedTotal = projected[i]!.race.total;
      return {
        playerId: p.id,
        name: p.name,
        country: p.country,
        currentRank,
        currentTotal,
        projectedTotal,
        delta: projectedTotal - currentTotal,
        projectedRank,
        rankChange: currentRank - projectedRank,
        qualified: p.qualified,
        eligible: eligible[i]!,
        eventsShort: short[i]!,
        projectedQualifier: qualifiers.get(p.id) ?? null,
      };
    })
    .sort((a, b) => a.projectedRank - b.projectedRank);
}
