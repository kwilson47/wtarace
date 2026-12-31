import { parseOrThrow, type Season } from './schema';

// Loaded only by an archived season's pages, so the current season's pages don't carry it.
const files = import.meta.glob<{ default: unknown }>('../../data/archive/*/{meta,players,rules,tournaments}.json');

/** The season a page belongs to: an archived year, or the current season when there's none. */
export async function loadSeason(archived?: number): Promise<Season> {
  if (archived === undefined) return (await import('./season')).season;
  const read = async (name: string) => (await files[`../../data/archive/${archived}/${name}.json`]!()).default;
  const [rules, tournaments, players, meta] = await Promise.all(['rules', 'tournaments', 'players', 'meta'].map(read));
  return parseOrThrow({ rules, tournaments, players, meta });
}
