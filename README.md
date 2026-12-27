# VESA Apex Discord bot
A multipurpose bot to track scrim signups, low prio and player performance among other things

[![Pull request build check](https://github.com/vesa-gg/discord-bot/actions/workflows/pr-check.yml/badge.svg)](https://github.com/vesa-gg/discord-bot/actions/workflows/pr-check.yml)

## Usage

This bot has commands for admins and members

* [Members](/usage/members.md)
* [Admins](/usage/admins.md)

## Contributing

Read [AGENTS.md](AGENTS.md) first, whether you're a person or a coding agent: it covers the architecture, conventions and gotchas. The business rules live in [core's docs](https://github.com/vesa-gg/core/blob/main/docs/README.md), which are also installed at `node_modules/@vesa-gg/core/docs/` for the core version this repo pins.

### Setup
Install dependencies
```sh
npm install
```

To run the tests, you'll need to add a config.json file to the root directory. To use anything that touches Google Sheets (`/sub-request`, `/roster-change`, and prio in league scrims), you'll also need a service-account-key.json file there.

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
2. Clone core next to this repo and start the backend from there:
   ```sh
   git clone https://github.com/vesa-gg/core.git
   cd core
   npm install
   npm run nhost   # nhost up --apply-seeds
   ```
   Open the dashboard link it prints to check it's running.
3. Core's seeds include a sample league season, some static values, and the VESA `Scrim admin` role with every permission. Your test server's roles and channels aren't seeded: add them in the local Hasura console (see the checklist below).

The bot always runs against the core version pinned in `package.json`. Run core's `main` (or that tag) locally, so the local schema matches the code the bot uses.

**Local nhost DNS setup (required once per machine)**

nhost-js generates URLs like `https://local.graphql.nhost.run` for `subdomain: "local"`, but the actual local services run at `*.local.nhost.run` (e.g. `local.graphql.local.nhost.run`). The browser resolves these via DNS-over-HTTPS, but Node.js uses the system DNS resolver which won't have these records.

Two one-time setup steps are required:

1. Add the nhost domains to `/etc/hosts`:
```sh
sudo sh -c 'echo "127.0.0.1 local.graphql.local.nhost.run local.auth.local.nhost.run local.storage.local.nhost.run" >> /etc/hosts'
```

2. Add these env vars to your shell profile (`~/.zshrc` or `~/.bash_profile`):
```sh
export NHOST_GRAPHQL_URL=https://local.graphql.local.nhost.run/v1
export NHOST_AUTH_URL=https://local.auth.local.nhost.run/v1
export NHOST_STORAGE_URL=https://local.storage.local.nhost.run/v1
```

Then reload your shell (`source ~/.zshrc`) and restart nhost.

You'll also need to either create a new discord bot, or ask me (TheHeuman) for my test bot credentials and then input those in the dev section of the config file

Before merge to main, test your new or updated commands on a private discord server, update your config.json file dev property with that servers discord info and insert necessary data into your local nhost from core (`role_permissions` rows granting your test admin role the permissions your commands need, and a `signup_channel` row in `static_key_value`).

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

Between steps 2 and 3, production runs the new schema with the old bot code. So schema changes must be backward compatible: add first, move the bot over, and drop old columns or tables only in a later core PR once no pinned consumer uses them. See core's `vesa-backend-migration-plan.md` §3 for details.

## Install on discord server:

bot permission integers: 395405503504
