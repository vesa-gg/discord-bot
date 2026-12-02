# VESA Apex Discord bot
A multipurpose bot to track scrim signups, low prio and player performance among other things

[![Pull request build check](https://github.com/vesa-gg/discord-bot/actions/workflows/pr-check.yml/badge.svg)](https://github.com/vesa-gg/discord-bot/actions/workflows/pr-check.yml)

## Usage

This bot has commands for admins and members

* [Members](/usage/members.md)
* [Admins](/usage/admins.md)

## Contributing
### Setup
Install dependencies
```sh
npm install
```

To run the tests, you'll need to add a config.json and a service-account-key.json file to the root directory. 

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
    }
  },
  "prod": {
    "lobbySize": 20,
    "discord": {
      "token": "DISCORD_BOT_TOKEN",
      "guildId": {
        "scrim": "DISCORD_GUILD_ID_SCRIMS",
        "league": "DISCORD_GUILD_ID_LEAGUE"
      }
    },
    "nhost": {
      "adminSecret": "NHOST_SECRET",
      "subdomain": "NHOST_SUBDOMAIN",
      "region": "NHOST_REGION"
    }
  }
}
```
Where DISCORD_BOT_TOKEN is the bot token taken from the discord application portal bot page
DISCORD_CLIENT_ID is the application ID from the discord application portal general information page
DISCORD_GUILD_ID is the server ID of the server the bot is running in

The key file 
You can create the template config files by running: (need to have jq installed)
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

We need to install nhost to get a local version of the db up and running (so when you test it doesn't connect to prod db)

Refer to the [official nhost documentation](https://github.com/nhost/nhost/tree/main/cli) before executing the steps below, but it should look something like
* `sudo curl -L https://raw.githubusercontent.com/nhost/nhost/main/cli/get.sh | bash`
* make sure to also have docker installed

Start nhost by running the `npm run nhost` command, you can then navigate to the dashboard link the command gives you to see that its running correctly

> The Nhost project is moving to [`vesa-gg/core`](https://github.com/vesa-gg/core) (`core/nhost/`, pulled from production). Until that lands on core's `main`, this repo's `nhost/` still works; afterwards, run `npm run nhost` from `core` instead. This repo's `nhost/` gets removed in the migration's cleanup step.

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

Before merge to main, test your new or updated commands on a private discord server, update your config.json file dev property with that servers discord info and insert necessary data into nhost (a `role_permissions` row granting `scrim_admin` to your test admin role, and static_key_values.signup_channel).

Deploy commands to your private server by first building `npm run build` and the deploying the commands `npm run deploy-commands`

The bot can use hot reloads `npm run start:watch` or you can run it normally from the dist folder with `npm run start` (make sure to build first)

### Deploy to prod

After merge to main heroku will automatically start a new build. This build consists of 
* `heroku-prebuild` script in package.json, heroku has secrets as env variables so they are auto populated by the script
* Then runs `npm install` and `npm run build` automatically,
* Then runs the worker specified in the `Procfile`
* Finally it runs the release task in the same Procfile to deploy the commands.

## Install on discord server:

bot permission integers: 395405503504
