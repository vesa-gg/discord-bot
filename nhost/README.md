# DEPRECATED: do not use

This directory is a stale copy of the VESA Nhost project and will be deleted.

The real Nhost project (migrations, Hasura metadata, seeds) lives in
[`vesa-gg/core`](https://github.com/vesa-gg/core) under `nhost/`. Its
schema was pulled from production, and merging to core's `main` deploys it to
production. Nothing here is deployed anywhere.

- **Running a local DB for the bot:** clone core and run `npm run nhost` there.
  See this repo's README, "Test commands on a server".
- **Changing the schema:** make the change in core. See this repo's README,
  "Database changes".

Don't run `nhost up` from here. This schema is out of date (for example, it has
no `role_permissions` table, so admin commands fail against it).
