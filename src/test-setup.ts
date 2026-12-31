import '@testing-library/jest-dom/vitest';
import { cleanup } from '@testing-library/react';
import { afterEach, vi } from 'vitest';

afterEach(() => cleanup());

// The fixtures are a 2026 season. Tests treat it as the current one, whatever year the site is really on; tests of
// archived pages mock this module themselves.
vi.mock('./data/seasons', () => ({ CURRENT_SEASON: 2026, ARCHIVED_SEASONS: [], seasonBase: () => '' }));
