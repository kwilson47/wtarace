# Data sources: 2027 Race to the WTA Finals (singles)

The finished 2026 season, with its own sources and rulings, is in `data/archive/2026/`. Its [SOURCES.md](archive/2026/SOURCES.md) also has the conventions for rounds, zero-pointers and feeds that still apply.

## Rules (`rules.json`): provisional

**The 2027 rulebook wasn't published when this season was set up (checked 2026-12-31).** https://www.wtatennis.com/wta-rules still linked the 2026 rulebook, 7-27-2026 revision. Everything is carried over from 2026 except:

| Field | Value | Source |
|---|---|---|
| `wta500Requirement` | 4 (was 6) | [A] |
| `display.certainty`, `display.chances` | false | Ours: see below |

- **[A]** WTA, 1 October 2026: https://www.wtatennis.com/news/4585126/wta-announces-2027-calendar-equal-prize-money-milestone-and-player-tournament-led-enhancements. A one-year pilot for 2027.

**Not modelled yet:** [A] also allows "players to replace one eligible WTA 1000 tournament result with a stronger WTA 500 or 250 result on their ranking". Which results are eligible, and whether it applies to the Race, needs the rulebook.

**To check against the 2027 rulebook when it's out:** `maxCountedResults`, `requiredGroups`, every points table (the United Cup's included), `tiebreakers`, `qualification`, `wta500Requirement` and who it covers, medical credits and exemptions, the race year's dates, and the swap above.

**Before turning `display.certainty` on:** besides the rules, the Q/Out/Max search tries every combination of remaining weeks, so with most of a season left it won't finish. Turn it on late in the season, or make the search cheaper first. `display.chances` can go on once most events to come have entry lists; players without one are simulated as not playing.

## Calendar (`tournaments.json`)

- From the WTA calendar feed on 2026-12-31, by `scripts/start-season.ts`.
- **Race year:** the week of 2026-11-02 (Hong Kong, Chennai) to 2027-10-31 (Tokyo, Guangzhou). The start is confirmed by the WTA's own 2027 race list, first published 2026-11-23, which counts Hong Kong and Chennai. The end follows the 2026 pattern: Manila and Hong Kong (from 2027-11-01) are left to the 2028 race.
- Combined and WTA-only 1000s are told apart as in 2026. Doha, Dubai and Wuhan are the WTA-only ones.

## Players (`players.json`)

- The 46 players tracked at the end of 2026, at 0 points until they earn some (the race list has only players with points), plus everyone on the race list. On 2026-12-31 that was 42 players, 6 of them already tracked, and every total and event count reproduced.
- **Long-Term Injury** carried over from 2026 because no end was published: Mboko (from 2026-06-08) and Baptiste (from 2026-05-24). Add a `to` date once they return.
