# League Staff DB Roadmap

> **Belongs in core.** The league schema and rules live in [core](https://github.com/vesa-gg/core), so any of this work happens there. [Core's docs](https://github.com/vesa-gg/core/blob/main/docs/README.md) win wherever this differs. The SQL below is a design sketch: make the change as a migration in core's `nhost/`, never by hand.

What staff would need to manage the league through the database and website. Google Sheets stays as a backup. Items 1, 2, 3 and 7 are settled by core's specs; items 4, 5 and 6 aren't covered there yet.

---

## What Already Works

- **Team roster lookup** — `league_team_players → league_teams → players` gives name, slot, rank, platform, overstat link for every signed-up team.
- **Signup history** — `league_teams` with `status`, `submitted_at`, and `days_unable_to_play` / `comp_knowledge` / `additional_comments`. Signup number is derived at query time by ranking teams within the season by `submitted_at`, excluding dropped teams.
- **Sub request and roster change records** — tables exist with `status` fields and full player details.

---

## Gaps and What to Build

**Lobby tracking doesn't work yet.** The `league_lobbies` and `league_team_lobbies` tables exist, but no code reads or writes them. Sorting teams into lobbies is the job of core's lobby board (not merged yet), which takes its teams from `league_teams` and stores placements in its own tables. It records where teams were sorted, not which games they played.

### 1. Unique Team Names Within a Season

**Settled by core: don't add a unique index.** Team names aren't unique, even within a season. Core's [sub requests spec](https://github.com/vesa-gg/core/blob/main/docs/specs/sub-requests.md#sending-a-request-shared) (approved, not built yet) finds the team from the requester instead of a typed name, and sends admins to the website when a name matches more than one team.

---

### 2. Current Division on a Team

**Settled by core: don't add a `division` column to `league_teams`.** A team's division comes from its lobby in the last published lobby board round it was in. See the [sub requests spec](https://github.com/vesa-gg/core/blob/main/docs/specs/sub-requests.md#sending-a-request-shared) (approved, not built yet).

---

### 3. Approval Audit Trail on Sub Requests and Roster Changes

**Covered by core.** The [sub requests](https://github.com/vesa-gg/core/blob/main/docs/specs/sub-requests.md#deciding-requests-shared) and [roster changes](https://github.com/vesa-gg/core/blob/main/docs/specs/roster-changes.md#rollout-and-testing) specs (approved, not built yet) define what a decision records and the migrations that add it.

---

### 4. Scoring Layer

> **Table design undecided.** The SQL below builds on `league_lobbies`, which nothing fills in. Whoever builds this first has to choose between filling the old lobby tables from the lobby board and core's planned season schedule, or replacing them with new game tables. That choice belongs in a core brief for league game data.

**Problem:** There is no way to record match results. `league_lobbies` has an `overstat_id` but nothing is stored locally. Without stored results, there are no per-week point totals, no standings table, and no basis for manual adjustments.

**The data model:**

```sql
-- One row per individual game within a lobby (lobbies typically run 6–8 games).
CREATE TABLE public.league_games (
  id             uuid        DEFAULT gen_random_uuid() NOT NULL PRIMARY KEY,
  lobby_id       uuid        NOT NULL REFERENCES public.league_lobbies(id) ON UPDATE RESTRICT ON DELETE RESTRICT,
  game_number    integer     NOT NULL,
  overstat_game_id text,
  created_at     timestamptz NOT NULL DEFAULT now(),
  UNIQUE (lobby_id, game_number)
);

-- One row per team per game: the raw result used to compute points.
CREATE TABLE public.league_game_results (
  id          uuid    DEFAULT gen_random_uuid() NOT NULL PRIMARY KEY,
  game_id     uuid    NOT NULL REFERENCES public.league_games(id)  ON UPDATE RESTRICT ON DELETE RESTRICT,
  team_id     uuid    NOT NULL REFERENCES public.league_teams(id)  ON UPDATE RESTRICT ON DELETE RESTRICT,
  placement   integer NOT NULL,
  kills       integer NOT NULL,
  points      integer NOT NULL,  -- calculated at insert time: placement_points + kill_points
  UNIQUE (game_id, team_id)
);

CREATE INDEX league_game_results_team_id_idx ON public.league_game_results(team_id);
```

Weekly totals and season standings are derived by aggregating `points` over `league_game_results` joined through `league_games → league_lobbies`. No denormalized totals column is needed — Hasura aggregate queries handle this efficiently.

**Note on overstat:** The `overstat_id` on `league_lobbies` and `overstat_game_id` on `league_games` leave room to cross-reference with the Overstat API for validation, but results should be stored locally so the website doesn't depend on a third-party API being up.

---

### 5. Manual Point Adjustments

**Problem:** Staff need to apply point deductions (or additions) for infractions — e.g. a team fielded an ineligible player, a team forfeited without notice, a team violated a conduct rule. These should be auditable and must not corrupt the raw match data in `league_game_results`.

**Fix:** A separate adjustments table that is summed alongside game results when computing standings.

```sql
CREATE TABLE public.league_point_adjustments (
  id          uuid        DEFAULT gen_random_uuid() NOT NULL PRIMARY KEY,
  season_id   uuid        NOT NULL REFERENCES public.league_seasons(id) ON UPDATE RESTRICT ON DELETE RESTRICT,
  team_id     uuid        NOT NULL REFERENCES public.league_teams(id)   ON UPDATE RESTRICT ON DELETE RESTRICT,
  week_number integer,            -- null = applies to the whole season total
  amount      integer     NOT NULL,  -- negative for deductions, positive for bonuses
  reason      text        NOT NULL,
  applied_by_id uuid      NOT NULL REFERENCES public.players(id) ON UPDATE RESTRICT ON DELETE RESTRICT,
  applied_at  timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX league_point_adjustments_team_id_idx ON public.league_point_adjustments(season_id, team_id);
```

A team's true point total for a week = `SUM(game_results.points)` + `SUM(adjustments.amount WHERE week_number = N)`. Season total = sum of all weeks plus adjustments where `week_number IS NULL`.

---

### 6. Forfeit and No-Show Tracking

> **Table design undecided.** The SQL below builds on `league_team_lobbies`, which nothing fills in. Whoever builds this first has to choose between filling the old lobby tables from the lobby board and core's planned season schedule, or replacing them with new game tables. That choice belongs in a core brief for league game data.

**Problem:** There is no way to record that a team didn't play a given week (bye, no-show, forfeit). This matters because a team that forfeits still needs a lobby row for that week so the absence is recorded, but they should receive 0 points rather than be omitted from standings.

**Fix:** Add a `status` column to `league_team_lobbies`:

```sql
ALTER TABLE public.league_team_lobbies
  ADD COLUMN status text NOT NULL DEFAULT 'played'
  CONSTRAINT team_lobby_status_check CHECK (status IN ('played', 'forfeit', 'bye', 'no_show'));
```

When computing standings, a row with `status != 'played'` contributes 0 game points for that week (adjustments can still apply independently).

---

### 7. Lobby Scheduling (Time of Day)

**Covered by core, don't add a time column to `league_lobbies`.** Start times will live in the season's week schedule, one per division for each match day. See core's [season schedule and settings spec](https://github.com/vesa-gg/core/blob/main/docs/specs/season-schedule-and-settings.md#week-schedule) (approved, not built yet), and [core ADR 0007](https://github.com/vesa-gg/core/blob/main/docs/adr/0007-seasons-have-an-end-date-a-week-schedule-and-rule-settings.md) for why they aren't on lobbies.

---

## Summary — Migration Order

The scoring layer (items 4 and 5) should be built together since point adjustments are only meaningful once raw game points exist.

| Item | What | Complexity |
|----------|------|------------|
| 1 | Unique team names within a season | None — core keeps names non-unique |
| 2 | A team's division | None here — comes from core's lobby board |
| 3 | Approval audit trail on sub/roster tables | None here — covered by core's specs |
| 4 | `league_games` + `league_game_results` | Medium — table design undecided, plus a way to enter results |
| 5 | `league_point_adjustments` | Low once scoring exists — new table, one staff command |
| 6 | Forfeit/no-show status on `league_team_lobbies` | Depends on item 4 — needs a record of who was due to play each match day |
| 7 | Match start times | None here — covered by core's season schedule |

Items 4 and 6 both need a record of each match day's lobbies first, so settle that design before building either. Items 4–6 also need a way for staff to enter data without database access.
