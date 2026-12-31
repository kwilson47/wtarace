import { ARCHIVED_SEASONS, CURRENT_SEASON, seasonBase } from '../data/seasons';

/** Links to the same page in every season that has it. `path` is the page's path within a season, e.g. "/players/". */
export function SeasonPicker({ season, path, seasons = [CURRENT_SEASON, ...ARCHIVED_SEASONS] }: { season: number; path: string; seasons?: readonly number[] }) {
  if (seasons.length < 2) return null;
  return (
    <nav className="season-picker" aria-label="Season">
      {seasons.map((year) => (
        <a key={year} href={`${seasonBase(year)}${path}`} aria-current={year === season ? 'page' : undefined}>{year}</a>
      ))}
    </nav>
  );
}
