# VESA Apex Discord Bot: notes for coding agents

Instructions for any coding agent (and any developer) working in this repo. Agent-specific files such as `CLAUDE.md` point here.

A TypeScript Discord bot for the VESA Apex community (repo: [vesa-gg/discord-bot](https://github.com/vesa-gg/discord-bot)). Manages scrim signups, priority (prio) tracking, player bans, MMR, and league sub requests and roster changes. League signups are on the website; the bot only links there. Integrates with Nhost (Hasura/GraphQL) as the database, Overstat for Apex tournament stats, HuggingFace for match data uploads, and Google Sheets for league rosters.

Deploys automatically to Heroku from the `main` branch.

**Domain and DB logic lives in [`@vesa-gg/core`](https://github.com/vesa-gg/core)**, not in this repo: the `DB`/`NhostDb` layer, models, repositories, and every service except `DiscordService` and `AlertService`. scrim-bot pins an exact core tag in `package.json` (`github:vesa-gg/core#vX.Y.Z`) and keeps only the Discord-specific glue: commands, events, the Discord client, and the two Discord-backed services. Changes to business logic, DB queries, or `DbTable` go in core, then get picked up here by bumping the pinned tag.

### Core's rules apply here too

**Read core's docs before changing anything core covers** (league signups, change requests, applications, permissions, scrims rules). They're installed with the package:

- `node_modules/@vesa-gg/core/docs/README.md`: an index of core's feature briefs, specs and ADRs.
- `business-rules.md` (same folder): a map of the rules core has today, area by area.
- `feature-workflow.md` (same folder): which docs a new feature needs, and who signs them off, before any code.
- Then the spec (or the brief, if there's no spec) and every ADR the change touches.

These docs match the core version this repo pins, but not everything in them is built. `business-rules.md` describes what core does today. Many specs and ADRs are approved but not built yet (core's `README.md` marks which): follow them when building that feature, but don't treat them as current behavior.

Some rules core can't enforce itself, because they need Discord, so the bot has to. For example, core ADR 0006: only players new to a team must be in the League Discord. The bot no longer takes league signups, but `/roster-change` adds a player to a team, so the rule applies there. Core's approved [sub requests spec](https://github.com/vesa-gg/core/blob/main/docs/specs/sub-requests.md#hard-checks) (not built yet) requires the same of the incoming player in `/sub-request`. Both commands check it before saving anything, with `interaction.options.getMember(name)`, which is null for someone who isn't in the server. Being a League Discord command isn't enough, because Discord's user inputs also accept the ID of someone outside the server, and `getUser()` returns them like anyone else. Don't check the player going out: they may have left already. `/signup` (all three players) and `/sub-player` (the one coming in) do the same check for the scrim server, for admins too. (Core v0.11.1's docs still say the bot doesn't check this yet.)

If the bot needs a rule to change, change the doc in core first.

If `node_modules/@vesa-gg/core/docs/` is missing, your install is older than the pin: run `npm ci`. Core ships its docs from v0.10.2 on.

---

## Project Structure

```
src/
  commands/       # Discord slash commands, one file per command
    scrims/
      admin/      # Admin-only commands (prio, bans, scrim CRUD)
      signup/     # Member commands (signup, dropout, sub, etc.)
    league/
      admin/      # League admin commands (role-assign)
    overstat/     # Overstat linking and lookup commands
    permissions/  # Grant, revoke and list role permissions
    utility/      # Ping, user info
    command.ts    # Abstract base classes: Command, AdminCommand, MemberCommand
    interaction.ts # CustomInteraction wrapper
    index.ts      # Instantiates and exports commonCommands, scrimCommands, leagueCommands
  services/
    index.ts      # Builds core's services (and NhostDb) with this app's config — wired together here
    discord.ts    # DiscordService — implements core's ScrimNotifier
    alert.ts      # AlertService — implements core's AlertSink
  events/         # Discord event handlers (ready, interactionCreate)
  utility/        # Discord helpers (type guards, toActor, scrim text variables)
  config.ts       # Reads config.json (dev) or env vars (prod)

test/
  services/       # DiscordService, AlertService and league wiring tests (service + DB tests live in core)
  commands/       # Jest unit tests for commands
  mocks/          # Mock classes (magickal-mock, command mocks)

docs/
  adr/            # Architecture Decision Records (ADR-0001 through ADR-0012)
  features/       # Feature briefs
  league-staff-db-roadmap.md          # Ideas for staff management via Nhost (the work belongs in core)
  league-tables-migration.md          # Historical: how the league tables were first added by hand

nhost/            # DEPRECATED: stale copy of the Nhost project. Don't run it or edit it; the real one is core's nhost/. Will be deleted.
```

---

## Architecture & Key Patterns

### Commands

All commands extend one of two abstract classes — never `Command` directly:

- **`AdminCommand`** — `childExecute()` sends an ephemeral acknowledgment, checks `authService.can(toActor(interaction), this.permission)` for the permission passed to its constructor (e.g. `"scrim_admin"`, `"manage_signups"`; see core's `PERMISSIONS`) (role → permission mappings live in core's `role_permissions` table), and only calls `run()` if the check passes. Unauthorized callers receive an ephemeral error and `run()` is never invoked. Implement `run(interaction)`. Use `interaction.editReply()` in `run()` (not `reply()`).
- **`MemberCommand`** — no auth check. Implement `run(interaction)`. Must reply within 3 seconds — use `interaction.invisibleReply("Working on it...")` immediately, then `interaction.editReply()` or `interaction.followUp()`.

The execution chain is a template method pattern:
```
execute()         ← called by the event handler; logs the interaction; catches unhandled errors
  └─ childExecute()  ← AdminCommand checks auth; MemberCommand calls run() directly
       └─ run()       ← concrete command business logic
```

Unhandled errors in `execute()` are caught, reported to `AlertService`, and surfaced to the user as an ephemeral message — commands do not need their own top-level try/catch.

All commands receive `alertService` as their **first** constructor argument, before `authService` or any domain services:
```ts
constructor(alertService: AlertService, authService: AuthService, private myService: MyService) {
  super(alertService, authService, "scrim_admin", "my-command", "Does a thing");
}
```

Command inputs are registered in the constructor using parent helper methods:
- `this.addStringInput(name, description, { isRequired, minLength, maxLength })`
- `this.addUserInput(name, description, isRequired)`
- `this.addIntegerInput(name, description, { isRequired, minValue, maxValue })`
- `this.addNumberInput(name, description, isRequired)`
- `this.addBooleanInput(name, description, isRequired)`
- `this.addRoleInput(name, description, isRequired)`
- `this.addChannelInput(name, description, { isRequired, channelTypes })`
- `this.addChoiceInput(name, description, EnumObject, isRequired)`
- `this.addDateInput(name, description, isRequired)` — stored as string, parsed via `interaction.options.getDateTime()`

Required inputs must be added before optional ones.

All inputs registered through these methods are automatically included in the audit log — no extra code needed.

Store input names in an `inputNames` object on the class to avoid magic strings:
```ts
inputNames = {
  teamName: "teamname",
  player: "player",
};
```

The `Command` base class also provides formatting helpers available to all subclasses:
- `this.formatTeam(team)` — formats a team entry for Discord display
- `this.formatPlayer(player)` — renders `<@discordId>`
- `this.formatDate(date)` — formats a `Date` for Discord display
- `this.formatTime(date)` — formats a `Date` time portion for Discord display

### Adding a New Command

1. Create a new file in the appropriate `src/commands/` subdirectory
2. Extend `AdminCommand` or `MemberCommand`
3. Inject needed services via constructor (`alertService` always first)
4. Register inputs in the constructor
5. Implement `run(interaction: CustomInteraction)`
6. Import and add an instance to `commonCommands`, `scrimCommands`, or `leagueCommands` in `src/commands/index.ts`
7. Run `npm run deploy-commands` to register with Discord (only needed when command signature changes)

Example admin command skeleton:
```ts
export class MyCommand extends AdminCommand {
  inputNames = { target: "target" };

  constructor(alertService: AlertService, authService: AuthService, private myService: MyService) {
    super(alertService, authService, "scrim_admin", "my-command", "Does a thing");
    this.addUserInput(this.inputNames.target, "The target user", true);
  }

  async run(interaction: CustomInteraction) {
    const user = interaction.options.getUser(this.inputNames.target, true);
    await this.myService.doThing(user.id);
    await interaction.editReply(`Done for <@${user.id}>`);
  }
}
```

### Multi-Guild Command Deployment

Commands are organized into three groups in `src/commands/index.ts`:

- **`commonCommands`** — relevant to both communities (ping, user info, overstat, permission management).
- **`scrimCommands`** — scrim-specific (signup, dropout, sub-player, change-team-name, prio, bans, scrim CRUD).
- **`leagueCommands`** — league-specific (league-signup, roster-change, sub-request, role-assign).

`deploy-commands.ts` deploys `commonCommands + scrimCommands` to the scrim guild and `commonCommands + leagueCommands` to the league guild.

**Dev mode**: if `guildId.scrim === guildId.league` in config, all commands are deployed to the single dev guild.

When adding a command, choose the correct group. Commands that span both communities go in `commonCommands`.

### Interaction Acknowledgment

Default to `invisibleReply()` for async commands (see ADR-0001). The `deferReply()` pattern is reserved for the existing league commands (`roster-change`, `sub-request`) which defer publicly as soon as they've read their inputs. On an error they delete the deferred reply and send the reason as an ephemeral follow-up (`LeagueCommandHelper.REPLY_PRIVATELY`). `/dropout`, `/change-team-name` and `/sub-player` are also exceptions: they use a public `reply()`, so their errors are public too.

### Services

Services contain all business logic and live in `@vesa-gg/core` (except `DiscordService` and `AlertService`). They are constructed as singletons in `src/services/index.ts` and injected into commands via constructor. When adding a new service, add it to core, then wire it up in `services/index.ts` and inject it into any commands that need it.

Core services take a transport-agnostic `Actor` (`{ id, displayName, roleIds }`) or plain `roleIds` instead of discord.js types. Build the invoking user's `Actor` with `toActor(interaction)` in `src/utility/utility.ts`; it takes the interaction rather than a member so permission checks always use the caller's roles.

### Database Layer

The DB layer lives in `@vesa-gg/core`. All DB access goes through its abstract `DB` class. In this repo, never reference `NhostDb` outside `services/index.ts`.

Use the query builder methods for standard operations:
```ts
// Get
await this.db.get(DbTable.players, { fieldName: "discord_id", comparator: "eq", value: discordId }, ["id", "display_name"])

// Post (returns array of new IDs)
await this.db.post(DbTable.prio, [{ player_id: id, amount: 1, reason: "late" }])

// Update
await this.db.update(DbTable.scrims, { fieldName: "id", comparator: "eq", value: scrimId }, { active: false }, ["id"])

// Delete
await this.db.delete(DbTable.scrimSignups, { fieldName: "scrim_id", comparator: "eq", value: scrimId }, ["id"])
```

For complex queries not supported by the builder, use `this.db.customQuery(graphqlString)` with raw Hasura GraphQL.

DB column names are **snake_case**. TypeScript model field names are **camelCase**. Map between them explicitly.

Compound expressions:
```ts
// AND
{ operator: "and", expressions: [expr1, expr2] }

// OR
{ operator: "or", expressions: [expr1, expr2] }
```

**Escaping**: the query builder escapes string values. `customQuery` sends its string as is, so never interpolate raw user input into one; core escapes values with its internal `gqlString`, so a query that needs user input belongs in core.

**Known limitation — DB class size**: The single `DB` class mixes generic CRUD, domain-specific helpers, hand-written GraphQL mutations, and file operations. A future refactor should break it into domain-scoped interfaces (`ScrimDb`, `PlayerDb`, `LeagueDb`). See ADR-0007 for the full write-up.

### CustomInteraction

`CustomInteraction` wraps Discord's `ChatInputCommandInteraction`. Always use this, not the raw Discord interaction. Key methods:

- `interaction.reply()` — visible reply
- `interaction.invisibleReply(msg)` — ephemeral reply (only visible to the user who ran the command)
- `interaction.editReply()` — edit a previous reply
- `interaction.followUp()` — send an additional message after the initial reply
- `interaction.options.getDateTime(name)` — parses date string to `Date`
- `interaction.options.getChoice(name, EnumType)` — parses choice back to enum value

`member` is typed as `GuildMember` (not nullable) — the constructor throws if the interaction was not triggered from a guild, eliminating null-checks in commands.

### AlertService

`AlertService` routes operational errors to a configured Discord channel. Two methods:

- `alertService.warn(message)` — logs to console and posts to the alert channel.
- `alertService.error(message)` — logs to console, pings a configured user, and posts to the alert channel.

Both cut the Discord message to 2,000 characters. The console gets all of it.

Inject into every service that can encounter unexpected errors. The top-level `execute()` on `Command` also calls `alertService.error()` for any unhandled exception. If the alert channel is not configured, it silently no-ops.

---

## Testing

Tests live in `test/` and mirror the `src/` structure. Run with `npm run test` or `npm run test:watch`.

Service and DB tests (and `DbMock`) live in `@vesa-gg/core`. Tests here cover commands and `DiscordService`; they mock core services with `provideMagickalMock()` and `jest.spyOn(...)`.

When adding a new service method that touches the DB, add it to `DbMock` in core's `test/mocks/db.mock.ts` and write tests there covering the happy path and key error cases.

Use `jest.mock("../../src/config", ...)` at the top of test files that reference `appConfig` to avoid needing real credentials.

---

## Config & Secrets

- `config.json` at root is used for local dev (never committed with real secrets)
- Production runs on Heroku with env variables auto-populated by `scripts/create-config.sh` during `heroku-prebuild`
- Two environments: `dev` and `prod`, selected by `NODE_ENV`
- Key config values: Discord token, guild IDs (separate for scrims and league), Nhost credentials, HuggingFace token, website URL (`websiteUrl`, from `WEBSITE_URL` in prod, defaults to https://vesa.gg)

---

## Deployment

- **Local dev**: `npm run build && npm run start` (or `npm run start:watch` for hot reload)
- **Local DB**: needs a clone of [`vesa-gg/core`](https://github.com/vesa-gg/core). Run `npm run nhost` **in core** (Nhost via Docker, with seeds). This repo's `nhost/` is deprecated and its schema is stale, and `npm run nhost` here only prints a pointer to core. See README "Test commands on a server".
- **Deploy commands**: `npm run deploy-commands` (dev) or `npm run deploy-commands:prod`
- **Production**: Push/merge to `main` → Heroku auto-deploys via the `Procfile`. A bot deploy never changes the database.
- Build output goes to `dist/` (TypeScript → JavaScript)

Test new or modified commands on a private Discord server before merging to `main`.

### Database changes

Schema, Hasura metadata and permission changes live only in core's `nhost/` (migrations + metadata). Never add them here, and never edit the production Nhost dashboard: deploys overwrite it.

- **Merging to core's `main` deploys the migration to production Nhost** (Nhost Git integration) and tags a core release. The bot picks up code that uses the change only when its pinned `github:vesa-gg/core#vX.Y.Z` is bumped.
- So production runs the new schema with the old pinned bot code for a while. Schema changes must be backward compatible: add first, bump the bot, and drop old columns or tables only in a later core PR.
- Core's approved plans make two exceptions that affect the bot. Neither has shipped yet:
  - The [roster changes](https://github.com/vesa-gg/core/blob/main/docs/specs/roster-changes.md#rollout-and-testing) migration drops columns the old bot still writes, so Nhost refuses its roster changes until the new bot is out. The [Nhost-first bot release](https://github.com/vesa-gg/core/blob/main/docs/specs/sub-requests.md#bot-release-nhost-first-shared) must be live before that migration, so teams are told the change failed.
  - The rename of `manage_signups` to `manage_signups_scrims` ([core ADR 0004](https://github.com/vesa-gg/core/blob/main/docs/adr/0004-signup-permissions-are-split-into-scrims-and-league.md)) must deploy together with the bot release that uses the new name. Until both are out, scrim staff are refused.
- A bot PR that relies on a new table or column must not merge before the core PR containing its migration has merged.

---

## Domain Concepts

- **Scrim**: A practice match session. Tied to a Discord channel. Can be `active` or closed. Has a `scrimType` (regular, tournament, league).
- **Signup**: A team signing up for a scrim. Always 3 players + a signup player (who may also be one of the 3). Team name max 25 chars.
- **Prio (Priority)**: An amount applied to a player for a date range, with a reason. In regular scrims, positive moves their team up the signup order and negative (low prio) moves it down. League scrims ignore positive prio and rank teams by league roster instead, but low prio still applies. Tournaments ignore prio entirely.
- **Ban**: Prevents a player from signing up for scrims during a date range.
- **Overstat**: Third-party Apex stats platform. Players link their Overstat profile to get stats tracked.
- **MMR**: Player skill rating used to seed scrim lobbies (`/get-signups`). It isn't in the database tables: core's `MmrService` reads it from a file in Nhost storage (or from APM if `FETCH_MMR_FROM_APM` is set), matches players by Overstat ID, and caches it for 12 hours.
- **ELO**: A separate rating, stored on the `players` table.
- **League**: A structured league season, separate from scrims. Teams sign up on the website. The bot's sub requests and roster changes save to Nhost first, then to Google Sheets as a backup (ADR-0012).

---

## Gotchas & Things to Know

- Discord requires a response within 3 seconds. Always `invisibleReply` or `deferReply` immediately for any async command.
- `AdminCommand` already sends an initial invisible reply during auth check, so `run()` should use `editReply()` not `reply()`.
- The scrim guild and league guild are **separate Discord servers** with separate guild IDs.
- `lobbySize` is 20 in prod, 1–3 in dev (set in config).
- When adding a new DB table, add its migration and metadata to core's `nhost/` and add it to the `DbTable` enum in core's `src/db/types.ts`. Nothing DB-related goes in this repo's deprecated `nhost/`.
- `insertPlayers` de-duplicates by `discordId` before inserting — safe to call with overlapping player lists.
- HuggingFace uploads are best-effort: errors are caught and sent to the alert channel but don't fail the operation.
- The `@ts-expect-error` in `logInteraction` (dynamic Discord getter call by method name string) is intentional — leave it.
- All command constructors take `alertService` as the first argument. Check `src/commands/index.ts` for instantiation examples when adding a new command.

---

## Architecture Decision Records

The `docs/adr/` directory contains detailed write-ups of the key design decisions in this codebase:

| ADR | Decision |
|-----|----------|
| ADR-0001 | Use `invisibleReply()` for interaction acknowledgment (not `deferReply()`) |
| ADR-0002 | Manual dependency injection in `services/index.ts` over a DI framework |
| ADR-0003 | Commands extend `SlashCommandBuilder`; `execute()→childExecute()→run()` template method |
| ADR-0004 | Authorization enforced by command subclass (`AdminCommand` / `MemberCommand`), not per-command |
| ADR-0005 | `CustomInteraction` wraps Discord's interaction via composition, not inheritance |
| ADR-0006 | Custom input builder (`addXInput`) and getter (`getDateTime`, `getChoice`) API on `Command` / `CustomInteraction` |
| ADR-0007 | Abstract `DB` class as the database interface; known issue: class is growing unwieldy |
| ADR-0008 | `AlertService` routes operational errors to a Discord channel |
| ADR-0009 | Commands deployed to separate scrim and league guilds via three command arrays |
| ADR-0010 | Custom GraphQL query builder |
| ADR-0011 | Mirror league repository — Sheets primary, Nhost shadow (superseded by ADR-0012) |
| ADR-0012 | League requests save to Nhost first, with the sheet as a backup; sheet failures are hidden from users but sent to the alert channel |
