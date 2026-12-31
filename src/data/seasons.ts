/** The season the site is about: data/ holds it, and its pages are at the site root. */
export const CURRENT_SEASON = 2027;
/** Finished seasons, newest first: data/archive/<year>/, with pages under /<year>/. */
export const ARCHIVED_SEASONS: readonly number[] = [2026];

/** The path every page of a season starts with. Tournament pages are the exception: their ids already have the year. */
export const seasonBase = (year: number) => (ARCHIVED_SEASONS.includes(year) ? `/${year}` : '');
