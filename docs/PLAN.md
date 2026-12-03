# Work pool tournament website — plan

## Context

Hayley runs a pool tournament at work for about 13 people (not final). It runs for about 6 weeks over Christmas, so games will be delayed. The site must draw pools and matches, let players enter results, and show status and results at any time. The admin controls when each phase becomes visible. It must be hosted for the length of the tournament.

## Decisions

- Format: 4 pools, round-robin inside each pool, pool winners to semi-finals.
- Phases are admin-controlled, including every pool round.
- Unplayed games stay open as catch-up games until the admin publishes the semi-finals.
- Sign-in: none for players. One admin password protects admin actions.
- Stack: Next.js App Router + Tailwind on Vercel. Neon Postgres (from Vercel Marketplace) through Drizzle ORM. PGlite for local development and tests. Vitest.
- Code: new folder `~/WebDev/Github/pool-tournament`, later pushed to a new repo on Hayley's own GitHub.
- Build order: build and test locally first. Hayley creates accounts at the end.

## Format

- 4 pools of 3–4 players by random draw. 13 → 4, 3, 3, 3. Supports 12–16 players. The draw refuses other counts.
- Each pool plays a round-robin in 3 rounds (circle method). Pool of 4: 3 games each. Pool of 3: 2 games and 1 bye each.
- Pool games are best of 1. Semi-finals and final are best of 3.
- Pool ranking: wins, then head-to-head. A tie that head-to-head cannot break goes to a play-off frame. The admin enters its winner.
- Semi-finals: winner A v winner D, winner B v winner C. Final: the 2 semi-final winners.
- Example calendar: R1 week 1, R2 weeks 2–3 (Christmas), R3 week 4, semis week 5, final week 6. The admin sets target dates.

## Phases

`setup → drawn → r1 → r2 → r3 → semis → final → finished`

- `setup`: admin adds players. Nothing public except "Draw coming soon".
- `drawn`: the site draws pools and all 3 rounds of fixtures. Only the admin sees them. The admin can re-draw in this phase.
- `r1`, `r2`, `r3`: publishing a round makes its fixtures and the pool tables visible. Earlier unplayed games show under "Catch-up" and stay open.
- Publishing `semis`: the site lists any open pool games. The admin settles each one (walkover to a player, or void). The site works out the pool winners. If a pool needs a play-off, the admin enters the winner first. The admin checks the proposed semi-finals and publishes. Pool results then lock.
- Publishing `final`: needs both semi-final results. Semi-final results then lock.
- `finished`: needs the final result. Shows the champion.
- The admin cannot go back a phase. The admin can still edit results in the current phase.

Rule: inside a phase, standings are computed live from results. A phase change stores the next phase's matches. Players never see an unpublished round or match.

## Data model (Drizzle schema)

- `tournament` (single row): name, `phase`, target dates per round, semis and final dates.
- `players`: id, name, pool (A–D, null before the draw).
- `matches`: id, stage (`pool` | `semi` | `final`), pool, round (1–3 for pool), player_a, player_b, games_a, games_b, winner_id, outcome (`played` | `walkover` | `void`), played_at, updated_at.
- `tiebreaks`: pool, winner_id.
- `result_log`: match id, before, after, changed_at, by (`player` | `admin`).

Visibility comes from `tournament.phase` alone: a pool match is visible when its round ≤ the current round. Knockout matches exist only after they are published.

## Pure logic (`lib/tournament/`, no database access)

- `drawPools(players, rng)`: shuffle, split into 4 pools of sizes ⌊N/4⌋ or ⌈N/4⌉.
- `poolSchedule(poolPlayers)`: circle method, 3 rounds, a bye for a pool of 3.
- `standings(players, matches, tiebreak)`: played, wins, losses, rank, and a "needs play-off" flag.
- `poolWinner(...)`: player, `pending` or `needs-playoff`.
- `proposeSemis(winners)`, `proposeFinal(semiResults)`.
- `validateResult(stage, gamesA, gamesB)`: pool 1–0. Best of 3: 2–0 or 2–1.
- `canAdvance(phase, state)`: returns what blocks the next phase (open games, play-offs, missing knockout results).
- `visibleMatches(phase, matches)`.

## Pages

- `/`: status. Current phase, pool tables, this round's fixtures, catch-up games, bracket, champion.
- `/schedule`: published fixtures by round, with status.
- `/results`: played matches, newest first.
- `/match/[id]`: enter or change a result, with a confirm step. Pool: pick the winner. Knockout: pick 2–0 or 2–1 and who won. Locked matches are read-only.
- `/admin` (password in `ADMIN_PASSWORD`, HTTP-only signed cookie): players, dates, draw and re-draw, publish next phase (shows blockers and a preview first), settle open games, play-off winners, edit any result in the current phase, result log.

All pages are dynamic (no caching), so results show at once. Mobile-first layout.

## Steps

1. Get access to the new folder. Create the Next.js + Tailwind + Drizzle + Vitest project. `git init`.
2. Write `lib/tournament/` with Vitest tests.
3. Write the Drizzle schema and migrations. The database client uses PGlite when `DATABASE_URL` is not set, and Neon when it is.
4. Build server actions and pages.
5. Run a fake 13-player tournament in the browser pane at phone width. Hayley reviews.
6. Hayley creates the GitHub repo and the Vercel project, adds Neon from the Vercel Marketplace and sets `ADMIN_PASSWORD`. We run the migrations and deploy.
7. Short test on the Vercel URL. Reset the data before the real draw.

## Verification

- Unit tests: draw sizes for 12–16 players. Every pair in a pool meets once. Pool of 3 has 1 bye each. Standings and tie-breaks, including a 3-way tie. Walkover and void. `canAdvance` blockers. Result validation. Visibility per phase.
- Local run: full fake tournament through every phase, including a late R1 game entered during R3, a walkover, and a play-off.
- Player views never show an unpublished round or match (check the pages and server action responses).
- Admin pages and admin actions refuse requests without the password cookie.
- After deploy: short repeat on the Vercel URL.
