# Member Commands

Commands any member can use

## /league-signup
Links you to the league signup page on the website, https://vesa.gg/league/signup

League signups, including any application questions for the season, are done on the website. One player signs up the whole team there. They must be one of the team's three players, and all three must be in the league Discord.

## /sub-request
Request a substitute player for a specific week

![sub request command](/usage/assets/league/sub-request.png)

The bot posts your request in the channel. It no longer includes the sheet link shown here:

![sub request success](/usage/assets/league/sub-request-success.png)

Fill out the required fields: team-name, team-division, week-number, player-out, player-in, player-in-overstat-link, player-in-division

Optionally: player-out-overstat-link (only needed if not already linked), additional-comments

The player-in must be in the league Discord. If they aren't, the bot tells you privately and the request isn't made. The player-out can have left.

Placement days follow the same rules as other weeks: the sub can't be from a higher division than the team, and the player going out needs an Overstat link (or "None").

## /roster-change
Request a permanent roster change

![roster change command](/usage/assets/league/roster-change.png)

The bot posts your request in the channel. It no longer includes the sheet link shown here:

![roster change success](/usage/assets/league/roster-change-success.png)

Fill out the required fields: team-name, team-division, player-out, player-in, player-in-overstat-link

Optionally: player-out-overstat-link (only needed if not already linked), additional-comments

The player-in must be in the league Discord. If they aren't, the bot tells you privately and the request isn't made. The player-out can have left.

## /link-overstat
Links an overstat overview url to your discord account so we can gauge your skill level

![link overstat example image](/usage/assets/link-overstat.png)

![success image](/usage/assets/link-overstat-success.png)


Can be used in a specific bot channel #link-overstat

Fill out the required field: overstat, the link to your player page (https://overstat.gg/player/...)

Running it again replaces your current link. Everyone in the channel can see the reply when it works

Linking another player with the optional player field needs the `manage_player_links` permission

## /get-overstat
Shows the overstat link for your discord account. Only you can see the reply

Looking up another player with the optional player field needs the `manage_player_links` permission
