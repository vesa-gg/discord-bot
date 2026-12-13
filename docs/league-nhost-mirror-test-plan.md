# League Nhost Mirror — Local Test Plan

Tests that the `MirrorLeagueRepository` correctly writes to both Google Sheets (primary) and Nhost (shadow) for sub requests and roster changes.

> **Updated December 2026:** league signups moved to the website, so the signup (Phase 1) and shadow failure (Phase 4) tests no longer apply to the bot.

---

## Prerequisites

Before running any commands, confirm:

1. Local Nhost is running from the [`core`](https://github.com/vesa-gg/core) repo (`npm run nhost` in core; this repo's `nhost/` is deprecated)
2. An active league season exists in the DB with `signup_prio_end_date` in the future and `start_date` in the future
3. Sheets credentials are configured and the signup, sub, and roster change sheets are accessible

---

## Phase 1 — League Signup (obsolete)

`/league-signup` no longer takes a signup. It only links to the website, so the bot can't be used to test signup writes. The original signup tests (1.1 to 1.4) are in this file's git history.

Phases 2 and 3 still need a team to resolve by name. Add one to the local DB, using your active season's name:

```sql
INSERT INTO league_teams (season_id, team_name, days_unable_to_play, comp_knowledge)
SELECT id, 'Test Team Beta', 'None', 'Test team'
FROM league_seasons WHERE name = 'S14';
```

---

## Phase 2 — Sub Request

### Test 2.1 — Placement week (no DB write expected)

```
/sub-request team-name: Test Team Beta team-division: Division4 week-number: PlacementDay1 player-out: @Newton-test player-in: @Nefericus player-in-overstat-link: None player-in-division: Division4
```

**Expected**: Discord confirmation message is sent

**Verify in Nhost**: `league_sub_requests` has no new row — the command returns early for placement days before calling the service

---

### Test 2.2 — Regular week, team name resolves to known team

```
/sub-request team-name: Test Team Beta team-division: Division4 week-number: Week1 player-out: @Newton-test player-in: @Nefericus player-in-overstat-link: None player-in-division: Division4 additional-comments: Test sub 1
```

**Expected Discord response**: confirmation with sheet row info

**Verify in Nhost**:
- 1 row in `league_sub_requests`
- `team_id` is populated (resolved from `team_name = 'Test Team Beta'`)
- `player_out_id`, `player_in_id`, and `requested_by_id` all set correctly
- `week_number = 'Week1'`

**Verify in Sheets**: row in the sub sheet

---

### Test 2.3 — Regular week, team name does not resolve

```
/sub-request team-name: Unknown Team XYZ team-division: Division4 week-number: Week1 player-out: @Newton-test player-in: @Nefericus player-in-overstat-link: None player-in-division: Division4 additional-comments: Test sub unresolved team
```

**Expected Discord response**: confirmation still succeeds

**Verify in Nhost**: row in `league_sub_requests` with `team_id = null` and `team_name = 'Unknown Team XYZ'`

---

### Test 2.4 — Rejection: player in higher division than team

```
/sub-request team-name: Test Team Beta team-division: Division4 week-number: Week1 player-out: @Newton-test player-in: @Nefericus player-in-overstat-link: None player-in-division: Division1
```

**Expected**: invisible error "player subbing in is in Division1 which is a higher division than the team's division". No rows written.

---

## Phase 3 — Roster Change

### Test 3.1 — Happy path, player-out overstat omitted

```
/roster-change team-name: Test Team Beta team-division: Division4 player-out: @Newton-test player-in: @Nefericus player-in-overstat-link: None additional-comments: Test roster change 1
```

*(Leave `player-out-overstat-link` blank)*

**Expected Discord response**: confirmation

**Verify in Nhost**:
- 1 row in `league_roster_changes`
- `team_id` resolved from `team_name = 'Test Team Beta'`
- `player_out_overstat_link = null`, `player_in_overstat_link = null`

**Verify in Sheets**: row in the roster change sheet

---

### Test 3.2 — Player-out overstat explicitly set to None

```
/roster-change team-name: Test Team Beta team-division: Division4 player-out: @Newton-test player-in: @Nefericus player-in-overstat-link: None player-out-overstat-link: None additional-comments: Test roster change 2
```

**Expected**: succeeds

**Verify in Nhost**: both `player_out_overstat_link` and `player_in_overstat_link` are `null`

---

## Phase 4 — Shadow Failure Resilience (obsolete)

This test stopped Nhost and ran `/league-signup` to check that the Sheets write still succeeded. The command no longer writes anything, and no bot command replaces it here.

---

## Phase 5 — Roster Map Read (getRosterDiscordIds)

Run a scrim `/signup` command for a player whose Discord ID appears in the season's roster sheet and verify that prio or league-member logic is applied correctly. This confirms `getRosterDiscordIds` is reading the roster sheet successfully (reads come from the primary only, not the Nhost shadow).

---

## Expected DB State After All Tests

| Table | Expected rows |
|---|---|
| `league_teams` | 1 row (Beta, added in Phase 1) |
| `league_sub_requests` | 2 rows (Tests 2.2 and 2.3) |
| `league_roster_changes` | 2 rows (Tests 3.1 and 3.2) |
| `players` | @TheHeuman, @Newton-test, @Nefericus all upserted |
