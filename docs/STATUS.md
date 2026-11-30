# Where things stand (2026-11-30)

A snapshot for picking the work up again. The feature history is in [ROADMAP.md](ROADMAP.md), the server API in
[MULTIPLAYER.md](MULTIPLAYER.md), the game designs in [GAME_PLAN.md](GAME_PLAN.md).

## Live

https://usaciv.mark-ollila.workers.dev: the `main` branch as of the last commit, deployed by hand (see below). D1
migrations 0001–0017 are applied to the remote database.

## What's in the Play menu (14 modes)

| Daily puzzles (a board each, practice by seed, races) | Strategy games |
|---|---|
| Which Metro?, Pinpoint, Metro Duel, Road Trip, Lens Detective, Metro Ranking, State Shapes, Ballpark, Rail Link, Settle, Districts, Mystery State | Mainline (scenarios, daily, versus vs AI or online), Founders (solo, daily, AI / hotseat / online) |

Every daily's score is recomputed on the server from the same `web/js/games/<mode>/sim` code. Login: passkeys and
device codes (Google built, off until its secrets exist).

## How to work on it

- Tests: `node --test tests/js/*.test.mjs` (194 passing) and `uv run python -m unittest discover -s tests -q`.
- Local, everything (boards, races, login): `uv run python -m pipeline package`, then
  `npx wrangler@4 d1 migrations apply usaciv --local`, then `npx wrangler@4 dev --port 8788`. The dev server serves
  `dist/usaciv`, so run `pipeline package` again after editing `web/`.
- Local, single player only: `uv run python -m pipeline serve`.
- Deploy (manual until the `CLOUDFLARE_API_TOKEN` GitHub secret exists): from a clean export of `HEAD`
  (`git archive HEAD | tar -x -C <dir>`), run `uv run python -m pipeline package`,
  `npx wrangler@4 d1 migrations apply usaciv --remote`, `npx wrangler@4 deploy`. New routes can 404 for ~10 s.
- After a deploy: `node scripts/smoke/smoke-<mode>.mjs` ([scripts/smoke/README.md](../scripts/smoke/README.md)).
- Adding a daily: `worker/daily.js` (`makeDaily`) does the board; then wire `worker/index.js` routes,
  `worker/today.js`, `worker/stats.js`, `worker/auth.js` (merge and delete), `worker/racegames.js`,
  `web/js/games/host.js` (FMT), `web/js/app/account.js`, `web/js/games/registry.js` (`group: "daily"`),
  `web/js/games/shared/nextdaily.js`, a migration, and the game list in `tests/js/duel.test.mjs`.

## Latest (2026-11-30)

Ready for players: phone fixes (top bar, shrinkable game sheet, Pinpoint place-then-lock), "Today's five" in the Play
menu, `/play/<game>` share links with per-game previews, and anonymous play counts. To see how the games are played:
`curl https://usaciv.mark-ollila.workers.dev/api/plays?days=14` (starts and finished dailies per game per day).

## Earlier (2026-11-29)

Playtest round (see ROADMAP "Playtest and three redesigns"): Road Trip, Rail Link and Settle have new rules from the
2026-11-30 puzzles (versioned by date in their sims: `versionOf(seed)`, `V2_FROM`); many small fixes. Verdict from the
playtest: strongest are Which Metro?, Metro Ranking, Metro Duel, Mystery State, Ballpark; Districts promising but long.

New daily **Mystery State** (six guesses; distance, direction and higher/lower Census numbers; `web/js/games/mystery/`,
migration 0016, `scripts/smoke/smoke-mystery.mjs`). Districts, Settle and Mystery State have **Download image**.
New daily **Districts** (split a state into equal-population districts by dragging borders; `web/js/games/districts/`,
migration 0015, `scripts/smoke/smoke-districts.mjs`). Rail Link got **✂ Remove** (a whole stretch of track). The
account record shows a streak across all dailies. The map has a drag-to-paint hook for games (`paintstart`,
`paintmove`, `paintend` in main.js). Adding a daily now also means a row in `worker/today.js` and `DAILY_HISTORY`. Fixed: a `#play=` link could be dropped on a cold load
(the first camera fit rewrote the hash before the games host registered `play`); unregistered keys from the URL now
survive for 15 s (`web/js/app/api.js`, `tests/js/hashstate.test.mjs`).

## Server review (2026-11-28)

The five newer daily endpoints (`worker/daily.js` and rank, shapes, guess, link, settle) and their race scorers were
reviewed for validation, cost and account merge/delete coverage. Fixed: Settle accepted five copies of one hex (about
1.5× par); a race finish that waited on a data load could be overtaken by a second finish. Checked and fine: inputs are
bounded (16 KB bodies, 32 KB race messages); Rail Link's par takes about 17 ms per puzzle (cached per seed) and a
worst-case 3,000-link submission about 5 ms; 3,000 practice seeds per game build without errors; every new table is
covered by merge, delete, stats and `/api/today`. A second, cross-model review (OpenAI Codex, read-only) then found
three more, all fixed: an old daily could be cherry-picked onto a board through an account merge (merged dailies now go
to the account's record only, `merged_daily`); a race finish was accepted after the 30 minutes if the alarm ran late;
live race scores were self-reported (the six games that can score partial answers now send them and the room scores
them). Known and accepted: the sims and data are public, so a determined
player can compute any day's answers; the boards trust that, as the older dailies always have.

## Waiting on the owner

- `CLOUDFLARE_API_TOKEN` GitHub secret, for automatic deploys from `main`.
- `GOOGLE_CLIENT_ID` / `GOOGLE_CLIENT_SECRET` Worker secrets, to switch on Google sign-in
  (redirect URI `https://usaciv.mark-ollila.workers.dev/api/auth/google/callback`).
- The open data-refresh pull request, poro/usaciv#1.

## Ideas not started

- A "today's results" page to share (the Play menu already copies a text summary of the day).
- Share images for the remaining short modes (Pinpoint, Road Trip, Districts, Settle and Mystery State have them).
- Districts: a harder variant (the big states, or a compactness-only mode); show the real congressional map after.
- Settle: a harder variant (more settlements, wider spacing) or the whole country.
- Founders: more improvements and a simple AI neighbour (Phase 2 in the roadmap).
- Mainline online rejoin framing (reported once, not reproduced).
