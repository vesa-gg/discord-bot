# VESA Apex Discord bot
A multipurpose bot to track scrim signups, low prio and player performance among other things

[![Pull request build check](https://github.com/vesa-gg/discord-bot/actions/workflows/pr-check.yml/badge.svg)](https://github.com/vesa-gg/discord-bot/actions/workflows/pr-check.yml)

## Usage

This bot has commands for admins and members

* [Members](/usage/members.md)
* [Admins](/usage/admins.md)
* [League members](/usage/league/members.md)
* [League signup how-to](/usage/league/league-signup-how-to.md)

## Contributing

Read [AGENTS.md](AGENTS.md) first, whether you're a person or a coding agent: it covers the architecture, conventions and gotchas. The business rules live in [core's docs](https://github.com/vesa-gg/core/blob/main/docs/README.md), which are also installed at `node_modules/@vesa-gg/core/docs/` for the core version this repo pins.

### Setup
Install dependencies
```sh
npm install
```

To run the tests, you'll need to add a config.json file to the root directory. `/sub-request` and `/roster-change` also save to Google Sheets, which needs a service-account-key.json file there. Without it they still save to Nhost, and send an alert.

The config file should contain:
```json
{
  "dev": {
    "lobbySize": 3,
    "discord": {
      "token": "DEV_DISCORD_BOT_TOKEN",
      "clientId": "DEV_DISCORD_CLIENT_ID",
      "guildId": {
        "scrim": "DEV_DISCORD_GUILD_ID_SCRIMS",
        "league": "DEV_DISCORD_GUILD_ID_LEAGUE"
      }
    },
    "nhost": {
      "adminSecret": "nhost-admin-secret",
      "subdomain": "local",
      "region": "local"
    },
    "huggingFaceToken": "HUGGING_FACE_TOKEN",
    "websiteUrl": "https://dev.vesa.gg"
  },
  "prod": {
    "lobbySize": 20,
    "discord": {
      "token": "DISCORD_BOT_TOKEN",
      "clientId": "DISCORD_CLIENT_ID",
      "guildId": {
        "scrim": "DISCORD_GUILD_ID_SCRIMS",
        "league": "DISCORD_GUILD_ID_LEAGUE"
      }
    },
    "nhost": {
      "adminSecret": "NHOST_SECRET",
      "subdomain": "NHOST_SUBDOMAIN",
      "region": "NHOST_REGION"
    },
    "huggingFaceToken": "HUGGING_FACE_TOKEN",
    "websiteUrl": "https://vesa.gg"
  }
}
```
Where DISCORD_BOT_TOKEN is the bot token taken from the discord application portal bot page
DISCORD_CLIENT_ID is the application ID from the discord application portal general information page
DISCORD_GUILD_ID is the server ID of the server the bot is running in

`websiteUrl` is the website `/league-signup` links to. It must include `https://`, and defaults to https://vesa.gg if left out.

> **Don't submit test signups on dev.vesa.gg or vesa.gg.** Both use production data, not your local database, so a team signed up there is real.

`service-account-key.json` is the Google service account key the bot uses for Google Sheets. It's only read the first time the bot uses Sheets.

You can create templates of both files by running: (need to have jq installed)
`
npm run create-config
`

This script will default to generic placeholders but can use environment variables of the same names to populate the values. 
The script will warn you which variables are missing and you can re run it to get the correct values.

Then you can run tests with 

`npm run test` or `npm run test:watch`

### Commands
All commands are in the commands directory and further information can be found in the README in that directory

They depend on services in the services/ directory

## Deploying

The `main` branch of [vesa-gg/discord-bot](https://github.com/vesa-gg/discord-bot) is tracked by heroku (GitHub integration, automatic deploys) and automatically deploys.

### Test commands on a server

You need a local copy of the database so testing doesn't touch prod. **The local backend runs from the [`vesa-gg/core`](https://github.com/vesa-gg/core) repo, not this one.** Core owns the Nhost project (schema migrations, Hasura metadata, seeds), so you need core cloned to test the bot against a local DB.

> This repo's `nhost/` directory is **deprecated**. Don't run it or edit it: its schema is out of date (for example, it has no `role_permissions` table, so every admin command fails against it). It will be deleted. `npm run nhost` here now just tells you to use core.

1. Install the [Nhost CLI](https://github.com/nhost/nhost/tree/main/cli) (something like `sudo curl -L https://raw.githubusercontent.com/nhost/nhost/main/cli/get.sh | bash`) and Docker.
2. Clone core next to this repo:
   ```sh
   git clone https://github.com/vesa-gg/core.git
   cd core
   npm install
   ```
3. Create a `.secrets` file in core's root. It's gitignored, so a fresh clone doesn't have one, and Nhost won't start without it. These are local-only values:
   ```
   HASURA_GRAPHQL_ADMIN_SECRET = 'nhost-admin-secret'
   HASURA_GRAPHQL_JWT_SECRET = 'any-random-string-of-at-least-32-characters'
   NHOST_WEBHOOK_SECRET = 'nhost-webhook-secret'
   GRAFANA_ADMIN_PASSWORD = 'grafana-admin-password'
   DISCORD_CLIENT_ID = 'placeholder'
   DISCORD_CLIENT_SECRET = 'placeholder'
   ```
   `HASURA_GRAPHQL_ADMIN_SECRET` must match `dev.nhost.adminSecret` in the bot's config.json. The Discord values are only for signing in to the website, so the bot works with placeholders.
4. Start it with `npm run nhost` (in core). Open the dashboard link it prints to check it's running.

The bot always runs against the core version pinned in `package.json`. Run core's `main` (or that tag) locally, so the local schema matches the code the bot uses.

**Point the bot at local Nhost (required once per machine)**

For `subdomain: "local"`, the Nhost SDK core uses builds URLs like `https://local.graphql.nhost.run`, but the CLI serves them at `https://local.graphql.local.nhost.run`. Override them in your shell profile (`~/.zshrc` or `~/.bash_profile`), then reload it (`source ~/.zshrc`) and restart the bot:
```sh
export NHOST_GRAPHQL_URL=https://local.graphql.local.nhost.run/v1
export NHOST_AUTH_URL=https://local.auth.local.nhost.run/v1
export NHOST_STORAGE_URL=https://local.storage.local.nhost.run/v1
```
The SDK only reads these when the subdomain is `local`, so they don't affect production.

Those hostnames publicly resolve to 127.0.0.1, but some routers and DNS servers block names that point at your own machine. If the bot can't find the host, add them to `/etc/hosts`:
```sh
sudo sh -c 'echo "127.0.0.1 local.graphql.local.nhost.run local.auth.local.nhost.run local.storage.local.nhost.run" >> /etc/hosts'
```

**Add your test server's data**

Core's seeds use TheHeuman's test server. For your own, add these in the local Hasura console:

* **Permissions** (needed for every admin command). In the SQL tab, give your test admin role every permission:
  ```sql
  INSERT INTO role_permissions (discord_role_id, role_name, permission)
  SELECT 'YOUR_ROLE_ID', 'Test admin', name FROM permissions;
  ```
* **`static_key_value` rows** (`name`, `value`), depending on what you're testing:

  | Name | Needed for | Seeded? |
  |---|---|---|
  | `signups_instruction_text` | `/create-scrim`, regular scrims | Yes |
  | `tournament_signups_instruction_text`, `league_signups_instruction_text` | `/create-scrim` for those types, which fails without it | No |
  | `scrim_pass_role_id` | Scrim pass prio in `/get-signups` and `/current-position` | No |
  | `scrim_scores_channel_id` | The scores post after `/compute-scrim` | No |
  | `sub_approval_role_id` | The role pinged by `/sub-request` and `/roster-change` | Yes, with TheHeuman's test role |
  | `alert_channel_id`, `alert_ping_user_id` | Alerts in Discord. Without them, alerts only go to the console | No |
  | `require_overstat_for_signup` | Set to `false` to sign up players without Overstat | No (defaults to `true`) |

**Things that catch people out locally**

* **`/sub-request` and `/roster-change` need an open season:** its signups have opened and its `end_date` hasn't passed. Otherwise they fail with "No league season is open right now". The seeded test season, `S15 (local test)`, ends about 10 weeks after it's first seeded, and seeding again doesn't move the dates: change its `end_date` in the console. If two seasons are open and the team name and start dates don't settle which one is meant, the commands save nothing and say to ask a League admin.
* **Google Sheets has no local version.** The seeded seasons point at a real spreadsheet, so those two commands write to it, and your service account needs access.
* **`/compute-scrim` uploads to the real VESA Hugging Face dataset** if `dev.huggingFaceToken` is a real token. Leave the placeholder in: the upload fails with an alert, but the scrim is still computed.
* **MMR columns in `/get-signups` are empty** because the MMR file isn't in local storage. Start the bot with `FETCH_MMR_FROM_APM=1` to fetch it from the APM website instead. The result is cached in `mmr-cache.json` for 12 hours.

**Set up a test bot**

You'll also need to either create a new discord bot, or ask me (TheHeuman) for my test bot credentials and then input those in the dev section of the config file

Before merge to main, test your new or updated commands on a private discord server. Put that server's discord info in the dev section of your config.json, and add its data to your local database (see above).

Deploy commands to your private server by first building `npm run build` and the deploying the commands `npm run deploy-commands`

The bot can use hot reloads `npm run start:watch` or you can run it normally from the dist folder with `npm run start` (make sure to build first)

### Deploy to prod

After merge to main heroku will automatically start a new build. This build consists of 
* `heroku-prebuild` script in package.json, heroku has secrets as env variables so they are auto populated by the script
* Then runs `npm install` and `npm run build` automatically,
* Then runs the release task in the `Procfile` to deploy the commands
* Finally it starts the new worker specified in the same `Procfile`

A bot deploy never changes the database.

### Database changes

All schema, permission and Hasura metadata changes go in **core** (`core/nhost/`), never in this repo:

1. Make the change in your local Hasura console (core's `npm run nhost`), so it's saved as migration/metadata files in core. Never edit the production Nhost dashboard: the next deploy overwrites it.
2. Open a PR in core. **Merging to core's `main` deploys the migration to production Nhost** (Nhost Git integration) and tags a new core release.
3. Bump the pinned `github:vesa-gg/core#vX.Y.Z` in this repo's `package.json` to pick up code that uses the change, then merge here to deploy the bot.

Between steps 2 and 3, production runs the new schema with the old bot code. So schema changes must be backward compatible: add first, move the bot over, and drop old columns or tables only in a later core PR once no pinned consumer uses them. Core has approved two exceptions that affect the bot, listed in [AGENTS.md](AGENTS.md#database-changes). See core's `vesa-backend-migration-plan.md` §3 for details.

## Install on discord server:

bot permission integers: 395405503504
