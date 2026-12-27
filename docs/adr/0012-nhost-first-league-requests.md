# ADR-0012: League Requests Save to Nhost First, with the Sheet as a Backup

**Status:** Accepted  
**Date:** 2026-12-27  
**Supersedes:** [ADR-0011](0011-mirror-league-repository.md)

## Context

[Core ADR 0009](https://github.com/vesa-gg/core/blob/main/docs/adr/0009-sub-and-roster-change-requests-are-checked-in-core-and-saved-to-nhost-first.md) makes Nhost the primary for sub requests and roster changes. Under ADR-0011, the bot saved to the sheet first and only sent an alert when the copy to Nhost failed, so Nhost could be missing requests that teams were told went through. League admins will soon decide requests from Nhost. Core's roster changes migration also relies on Nhost being able to refuse a request before it reaches the sheet.

Placement day subs weren't saved at all. The bot only posted them in Discord.

The brief is [Save sub requests and roster changes to Nhost first](../features/nhost-first-requests.md).

## Decision

- `services/index.ts` gives `MirrorLeagueRepository` the Nhost repository as primary and the sheet repository as shadow. If Nhost refuses, the command fails and nothing reaches the sheet. If only the sheet fails, the request stands and an alert is sent.
- `/sub-request` sends placement day subs to core like any other week's, so the same rules apply.
- `AlertService` cuts messages to Discord's 2,000 character limit. An alert is now the only sign that a sheet save failed, and Discord refuses longer ones.

## Alternatives considered

- **Keep the sheet as primary:** Nhost would keep missing requests whenever its copy failed.
- **Drop the sheet:** League admins still use it to decide requests, and it stays as a backup.
- **Keep league scrim prio on the roster sheet,** with a second `LeagueService` for it. Rejected because Nhost has every team as soon as it signs up. Approved roster changes don't reach Nhost until core's roster changes feature ships, which is planned to be before the season starts.

## Consequences

- League scrim prio reads rosters from Nhost, because `MirrorLeagueRepository` serves reads from its primary. Every team signed up this season counts, including dropped and rejected ones until [core's scrim prio fix](https://github.com/vesa-gg/core/blob/main/docs/specs/players-on-two-teams.md#league-scrim-prio) ships.
- The success messages no longer have the sheet row number and link. The code that shows them stays, so undoing this is one small change.
- Placement day subs from a higher division than the team's are refused, where they used to be posted unchecked.
- The sheet can be missing a request. The alert doesn't name it, but the bot's post in Discord does.
