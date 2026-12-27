# ADR-0004: Authorization Enforced by Command Subclass, Not by Each Command

**Status:** Accepted  
**Date:** 2026-05-14

## Context

Some commands should only be executable by admins. The authorization check could be placed:

1. **In each command's `run()` method** — every admin command calls `authService.memberIsAdmin()` itself.
2. **In the framework** — a base class handles the check before `run()` is ever called.

Option 1 means authorization is opt-in: a developer writing a new admin command must remember to add the check. Forgetting it silently produces an unprotected command.

## Decision

Two abstract subclasses of `Command` enforce the authorization boundary:

- **`AdminCommand`**: `childExecute()` sends an ephemeral acknowledgment, checks `authService.can(toActor(interaction), permission)` for the permission the command passes to its constructor (originally `memberIsAdmin()`, then always `"scrim_admin"`), and only calls `run()` if the check passes. Unauthorized callers receive an ephemeral error and `run()` is never invoked.
- **`MemberCommand`**: `childExecute()` calls `run()` directly with no auth check.

Which class a command extends decides whether it's checked at all, and the permission an `AdminCommand` passes to its constructor decides who gets through. There is no check to add in `run()`, but the permission has to be the right one: too broad a choice lets in the wrong people.

## Consequences

- Authorization is opt-out by structure: to write an admin command, you extend `AdminCommand`. It is impossible to forget the check.
- `run()` can assume the caller is authorized. No auth logic appears in business logic methods.
- Restricting a command to a different group (e.g. moderators only) means passing a different permission, not adding a subclass. A new permission is added in core first (its `PERMISSIONS` list and a migration).
- `AdminCommand` adds one round-trip to the DB (`can()`, which reads `role_permissions`) before any command work begins. For admin commands this is acceptable; if latency became a concern, the result could be cached (core's `AuthService` has no cache today, so role changes apply on the next command).
