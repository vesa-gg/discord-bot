# Save sub requests and roster changes to Nhost first

_Status: approved (2026-12-27). ADR: [0012](../adr/0012-nhost-first-league-requests.md)._

_This is step 2 of the league build order. It carries out core's [ADR 0009](https://github.com/vesa-gg/core/blob/main/docs/adr/0009-sub-and-roster-change-requests-are-checked-in-core-and-saved-to-nhost-first.md) and the [bot release section](https://github.com/vesa-gg/core/blob/main/docs/specs/sub-requests.md#bot-release-nhost-first-shared) of the sub requests spec, both accepted._

_Depends on: core v0.11.0 ([season schedule and settings](https://github.com/vesa-gg/core/blob/main/docs/specs/season-schedule-and-settings.md)), whose version bump ships in the same bot release (decided 2026-12-27). Must be live before the roster changes migration (step 6)._

## Problem

`/sub-request` and `/roster-change` save to the Google Sheet first, then copy to Nhost. If the Nhost copy fails, the team is told the request went through, but Nhost doesn't have it. The coming admin queue reads from Nhost, so it would miss that request. The roster changes migration also relies on Nhost being able to refuse the old bot's requests.

Subs for placement days aren't saved at all. The bot only posts them in Discord, so teams would have to send them again once the queue ships.

## Users

- **Teams:** send the same commands, with the same options.
- **League admins:** still decide requests from the sheet and Discord until the queue ships.
- **Scrim staff:** see league scrim prio change (below).

## Requirements

Must have:

1. Both commands save to Nhost first, then the sheet.
2. If Nhost refuses or can't be reached, the team is privately told the request wasn't made, and nothing goes to the sheet.
3. If only the sheet fails, the request stands, the team sees the normal message, and the alert channel is told.
4. Alerts longer than Discord's 2,000 character limit are cut to fit. Today Discord rejects them, and the error is swallowed. That matters more now, because a sheet failure is no longer shown to the team.
5. Placement day subs are saved like any other week's, to Nhost and then the sheet (decided 2026-12-27).

## What changes for people

| | Today | After |
|---|---|---|
| Nhost save fails | Team told it worked, alert sent | Team told it wasn't made |
| Sheet save fails | Team told it wasn't made | Request stands, alert sent |
| Success message | Has the sheet row number and link | Doesn't have them (accepted 2026-12-26) |
| Placement day subs | Only posted in Discord | Saved to Nhost and to the sheet's "DIV n Log" tab for the division picked |
| League scrim prio | Rosters from the roster sheet's "DIV n" tabs | Rosters from Nhost: every team signed up this season, including dropped and rejected ones for now (accepted 2026-12-26) |

## Rules and edge cases

- **Nhost down:** this doesn't add an outage risk. Both commands already need Nhost to find the season and the players' Overstat links. No alert is sent, because the bot reads the alert channel's ID from Nhost too. Teams ping admins in Discord.
- **Sheet row missing:** the alert doesn't name the request, but the bot's Discord post does, and arrives at about the same time. An admin can add the row by hand.
- **Same request sent twice** (for example, Nhost saved it but the reply was lost): both are saved, and admins ignore one. The duplicate check comes with sub requests.
- **Placement day subs follow the regular sub rules** (decided 2026-12-27):
  - A sub from a higher division than the team's is refused, where today that isn't checked. The team's division is the division or placement lobby the requester picks. Teams ask an admin about a refused one. Step 5 turns this into a flag.
  - The player going out needs an Overstat link: already linked, given in the command, or "None".
  - If the player coming in has no Overstat link, the bot asks for rank screenshots, as for other weeks.
- **Placement day subs sent before this release** were never saved, so those teams still have to send them again.
- **Scrim prio needs step 6 live by January 4.** Nothing updates the team in Nhost when admins approve a roster change until step 6 ships, so from the season start, a swapped-in player wouldn't count toward their new team in league scrims. Step 6 will be live before then, so there's no fallback to the roster sheet (decided 2026-12-27). Until January 4, teams change players through their signup, which does update Nhost.
- **Season lookup** doesn't change here. Both sides find the season the same way, before and after core v0.11.0.

## Non-goals

- Checking who sent a request, or whether the team exists.
- Checking that the incoming player is in the League Discord. It's a known gap in both commands, and is covered by steps 5 and 6.
- New wording for Nhost errors. That comes with typed errors.
- Any core code or website change. Core only gets a docs update.

## The work

A scrim-bot PR, which also moves the bot to core v0.11.0:

- `src/services/index.ts`: swap the two repositories passed to `MirrorLeagueRepository`.
- `src/services/alert.ts`: cut long alerts to fit.
- `src/commands/league/sub-request.ts`: remove the separate path for placement days, and the Overstat service only it used.
- Leave the commands' sheet link code in place. It does nothing when there's no link, and keeping it makes undoing the swap one small change.
- Tests: placement day subs sent to core like other weeks, the message without a sheet link for both commands, long alerts, and a wiring test that Nhost is written first and a refusal never reaches the sheet.
- Docs: a new ADR 0012 superseding scrim-bot's 0011, plus `AGENTS.md`, `README.md` and `usage/league/members.md` (its success screenshots show the sheet link).

A small core docs PR: the sub requests spec and `business-rules.md` say placement day subs are never saved. They need to say that's only true of ones sent before this release, and that step 5's migration also matches `PlacementDay1` to `PlacementDay4` to their match days.

## Testing and rollout

1. On the dev bot with local Nhost: send a regular week sub, a placement day sub and a roster change and check both places. Then break the sheet ID and check the request stands and the alert arrives. Then stop Nhost and check the sheet gets nothing. Check a league scrim's prio with a signed-up team.
2. Merge after core v0.11.0 is released, since the bot reads the season columns it adds. Then deploy to Heroku. No migration, no downtime beyond the restart.
3. After the first real request, check that it's in Nhost and the sheet.
4. **To undo:** revert the PR and redeploy. Requests saved in between stay in both places.

**Evidence that Nhost can take this over:** the December 13 production backup has 708 sub requests and 91 roster changes copied to Nhost across Seasons 14 and 15. None has a team ID, since those seasons' teams weren't matched in Nhost. That isn't checked here and doesn't block a save. The backup can't show whether any copies failed.

## Open questions

None.
