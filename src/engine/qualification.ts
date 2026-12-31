import { ZERO_POINTER_ROUND, type Result, type Rules, type Tournament } from '../data/schema';
import { findTournament, pointsTable } from './lookup';

export type QualifierKind = 'direct' | 'champion';

export interface QualifierCandidate {
  playerId: string;
  rank: number;
  eligible: boolean;
  champion: boolean;
}

/** Events played that count toward the event minimum (zero-pointers are not events played). */
export function eventsPlayed(results: Result[], tournaments: Tournament[], rules: Rules): number {
  const min = rules.qualification.minEvents;
  if (!min) return 0;
  return results.filter(
    (r) => r.round !== ZERO_POINTER_ROUND && min.categories.includes(findTournament(tournaments, r.tournamentId).category),
  ).length;
}

/** How many more qualifying events the player needs to meet the event minimum (0 when eligible or waived). */
export function eventsShort(results: Result[], waived: boolean, tournaments: Tournament[], rules: Rules): number {
  const min = rules.qualification.minEvents;
  if (!min || waived) return 0;
  return Math.max(0, min.count - eventsPlayed(results, tournaments, rules));
}

/**
 * Weeks still to start in which she could play another event that counts toward the minimum. Counted by start
 * week, so two-week events can make it generous: it's for display only, never for Q or Out.
 */
export function minimumWeeksLeft(results: Result[], tournaments: Tournament[], rules: Rules): number {
  const min = rules.qualification.minEvents;
  if (!min) return 0;
  const weekOf = (date: string) => Math.floor((Date.parse(`${date}T00:00:00Z`) / 86_400_000 + 4) / 7); // a Sunday start belongs to the next week
  const open = tournaments.filter((t) => t.status === 'upcoming' && min.categories.includes(t.category) && !results.some((r) => r.tournamentId === t.id));
  return new Set(open.map((t) => weekOf(t.startDate))).size;
}

/** True when the player won (reached the last round of the points table) an event in the champion categories. */
export function isChampion(results: Result[], tournaments: Tournament[], rules: Rules): boolean {
  const place = rules.qualification.championPlace;
  if (!place) return false;
  return results.some((r) => {
    const t = findTournament(tournaments, r.tournamentId);
    if (!place.categories.includes(t.category)) return false;
    const table = pointsTable(rules, t.drawType);
    return table[table.length - 1].round === r.round;
  });
}

export function selectQualifiers(candidates: QualifierCandidate[], rules: Rules): Map<string, QualifierKind> {
  const { places, championPlace } = rules.qualification;
  const eligible = [...candidates].sort((a, b) => a.rank - b.rank).filter((c) => c.eligible);
  const directPlaces = championPlace ? places - 1 : places;
  const result = new Map<string, QualifierKind>();
  for (const c of eligible.slice(0, directPlaces)) result.set(c.playerId, 'direct');
  if (championPlace) {
    const rest = eligible.slice(directPlaces);
    const champion = rest.find((c) => c.champion && c.rank >= championPlace.fromRank && c.rank <= championPlace.toRank);
    if (champion) result.set(champion.playerId, 'champion');
    else if (rest[0]) result.set(rest[0].playerId, 'direct');
  }
  return result;
}
